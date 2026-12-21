import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server'
import { HTTPException } from 'hono/http-exception'
import { consumeHourlyLimit, consumeLimit, peekLimit } from './db.ts'
import { CHALLENGE_TTL_MS, clientIp, reject, uuid, type Ctx } from './types.ts'

export type OptionsMode = 'auto' | 'get' | 'create'

const VALID_TRANSPORTS = ['ble', 'cable', 'hybrid', 'internal', 'nfc', 'smart-card', 'usb'] as const

type PasskeyTransport = (typeof VALID_TRANSPORTS)[number]

const VALID_TRANSPORT_SET = new Set<string>(VALID_TRANSPORTS)

const OPTIONS_HOURLY_LIMIT = 45
const REGISTER_DAILY_LIMIT = 3
const REGISTRATION_LIMIT_MESSAGE =
  'This network has reached today’s limit for new passkeys. Use an existing passkey or try tomorrow.'
const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const TURNSTILE_TIMEOUT_MS = 5_000
const MAX_CREDENTIAL_ID_LEN = 512

type KnownPasskeyRow = {
  id: string
  transports: string | null
}

type StoredPasskeyRow = {
  id: string
  publicKey: unknown
  counter: number
  transports: string | null
}

type ChallengeRow = {
  challenge: string
  kind: string
}

type TurnstileVerifyResult = {
  success?: boolean
  hostname?: string
}

function extractValidTransports(raw: unknown): PasskeyTransport[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: PasskeyTransport[] = []
  const seen = new Set<PasskeyTransport>()
  for (const item of raw) {
    if (typeof item === 'string' && VALID_TRANSPORT_SET.has(item)) {
      const transport = item as PasskeyTransport
      if (!seen.has(transport)) {
        seen.add(transport)
        out.push(transport)
      }
    }
  }
  return out.length > 0 ? out : undefined
}

function parseStoredTransports(raw: string | null | undefined): PasskeyTransport[] | undefined {
  if (typeof raw !== 'string' || raw.length === 0) return undefined
  try {
    return extractValidTransports(JSON.parse(raw))
  } catch {
    return undefined
  }
}

function toPublicKeyBytes(raw: unknown): Uint8Array<ArrayBuffer> {
  if (raw instanceof Uint8Array) {
    return new Uint8Array(raw)
  }
  if (raw instanceof ArrayBuffer) {
    return new Uint8Array(raw)
  }
  if (ArrayBuffer.isView(raw)) {
    return new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength).slice()
  }
  if (Array.isArray(raw) && raw.every((b) => typeof b === 'number')) {
    return new Uint8Array(raw)
  }
  if (
    raw &&
    typeof raw === 'object' &&
    'data' in raw &&
    Array.isArray((raw as { data: unknown }).data)
  ) {
    return new Uint8Array((raw as { data: number[] }).data)
  }
  reject('Unknown passkey.', 401)
}

function parseMode(raw: unknown): OptionsMode {
  if (raw === undefined || raw === null) return 'auto'
  if (raw === 'auto' || raw === 'get' || raw === 'create') return raw
  reject('Invalid passkey mode.', 400)
}

async function verifyTurnstileToken(
  secret: string,
  token: string,
  rpID: string,
  ip: string | null,
): Promise<void> {
  let result: TurnstileVerifyResult
  try {
    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret,
        response: token,
        ...(ip ? { remoteip: ip } : {}),
      }),
      signal: AbortSignal.timeout(TURNSTILE_TIMEOUT_MS),
    })
    if (!res.ok) {
      reject('The registration check timed out. Try again.', 503)
    }
    result = await res.json<TurnstileVerifyResult>()
  } catch (err) {
    if (err instanceof HTTPException) throw err
    reject('The registration check timed out. Try again.', 503)
  }

  if (!result.success || result.hostname !== rpID) {
    reject('The registration check expired. Try again.', 400)
  }
}

export async function createWebAuthnOptions(
  c: Ctx,
  input: { hint?: unknown; turnstile?: unknown; mode?: unknown },
): Promise<{
  id: string
  options: PublicKeyCredentialCreationOptionsJSON | PublicKeyCredentialRequestOptionsJSON
  kind: 'create' | 'get'
}> {
  const mode = parseMode(input.mode)
  const rpID = new URL(c.req.url).hostname
  const db = c.env.DB
  const local = c.get('local')
  const ip = clientIp(c)

  if (!local && ip) {
    await consumeHourlyLimit(db, 'options:' + ip, OPTIONS_HOURLY_LIMIT)
  }

  const known =
    mode !== 'create' &&
    typeof input.hint === 'string' &&
    input.hint.length > 0 &&
    input.hint.length <= MAX_CREDENTIAL_ID_LEN
      ? await db
          .prepare('SELECT id, transports FROM passkeys WHERE id = ?')
          .bind(input.hint)
          .first<KnownPasskeyRow>()
      : null

  const transports = known ? parseStoredTransports(known.transports) : undefined

  let kind: 'create' | 'get'
  let options: PublicKeyCredentialCreationOptionsJSON | PublicKeyCredentialRequestOptionsJSON

  if (mode === 'get') {
    kind = 'get'
    options = await generateAuthenticationOptions({
      rpID,
      userVerification: 'required',
      ...(known
        ? {
            allowCredentials: [
              {
                id: known.id,
                ...(transports ? { transports } : {}),
              },
            ],
          }
        : {}),
    })
  } else if (known && mode !== 'create') {
    kind = 'get'
    options = await generateAuthenticationOptions({
      rpID,
      userVerification: 'required',
      allowCredentials: [
        {
          id: known.id,
          ...(transports ? { transports } : {}),
        },
      ],
    })
  } else {
    kind = 'create'
    if (!local && ip) {
      await peekLimit(
        db,
        'register:' + ip,
        REGISTER_DAILY_LIMIT,
        undefined,
        REGISTRATION_LIMIT_MESSAGE,
      )
    }
    if (!local) {
      if (
        !c.env.TURNSTILE_SECRET ||
        typeof input.turnstile !== 'string' ||
        input.turnstile.length === 0
      ) {
        reject('The registration check is unavailable. Try again later.', 503)
      }
      await verifyTurnstileToken(c.env.TURNSTILE_SECRET, input.turnstile, rpID, ip)
    }
    options = await generateRegistrationOptions({
      rpID,
      rpName: "Bots Can't Boop",
      userName: 'Booper ' + uuid().slice(0, 6),
      attestationType: 'none',
      authenticatorSelection: {
        userVerification: 'required',
        residentKey: 'preferred',
      },
    })
  }

  const id = uuid()
  await db
    .prepare('INSERT INTO challenges (id, challenge, kind, expires) VALUES (?, ?, ?, ?)')
    .bind(id, options.challenge, kind, Date.now() + CHALLENGE_TTL_MS)
    .run()

  return { id, options, kind }
}

export async function verifyWebAuthnBoop(
  c: Ctx,
  challengeId: unknown,
  response: unknown,
): Promise<string> {
  if (
    typeof challengeId !== 'string' ||
    challengeId.length === 0 ||
    typeof response !== 'object' ||
    response === null ||
    Array.isArray(response) ||
    !('id' in response) ||
    typeof response.id !== 'string' ||
    response.id.length === 0 ||
    response.id.length > MAX_CREDENTIAL_ID_LEN
  ) {
    reject('That passkey check expired. Boop again.', 401)
  }

  const responseId = response.id
  const db = c.env.DB
  const now = Date.now()

  const check = await db
    .prepare('DELETE FROM challenges WHERE id = ? AND expires > ? RETURNING challenge, kind')
    .bind(challengeId, now)
    .first<ChallengeRow>()

  if (!check) {
    reject('That passkey check expired. Boop again.', 401)
  }

  const url = new URL(c.req.url)
  const verification = {
    expectedOrigin: url.origin,
    expectedRPID: url.hostname,
    expectedChallenge: check.challenge,
    requireUserVerification: true,
  }

  if (check.kind === 'create') {
    const registrationResponse = response as RegistrationResponseJSON
    const result = await verifyRegistrationResponse({
      ...verification,
      response: registrationResponse,
    }).catch(() => null)

    if (!result?.verified) {
      reject('Passkey creation failed. Please try again.', 401)
    }

    const local = c.get('local')
    const ip = clientIp(c)
    if (!local && ip) {
      await consumeLimit(
        db,
        'register:' + ip,
        REGISTER_DAILY_LIMIT,
        undefined,
        REGISTRATION_LIMIT_MESSAGE,
      )
    }

    const { credential } = result.registrationInfo
    const transports = extractValidTransports(registrationResponse.response?.transports)
    const transportsJson = transports ? JSON.stringify(transports) : null
    const storedAt = Date.now()

    const insert = await db
      .prepare(
        'INSERT OR IGNORE INTO passkeys (id, publicKey, counter, transports, created_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .bind(
        credential.id,
        new Uint8Array(credential.publicKey),
        credential.counter,
        transportsJson,
        storedAt,
        storedAt,
      )
      .run()

    if (!insert.meta.changes) {
      reject('This passkey is already registered.', 409)
    }

    return credential.id
  }

  if (check.kind === 'get') {
    const key = await db
      .prepare('SELECT id, publicKey, counter, transports FROM passkeys WHERE id = ?')
      .bind(responseId)
      .first<StoredPasskeyRow>()

    if (!key) {
      reject('Unknown passkey.', 401)
    }

    const pubKeyBytes = toPublicKeyBytes(key.publicKey)
    if (pubKeyBytes.byteLength === 0) {
      reject('Unknown passkey.', 401)
    }

    const transports = parseStoredTransports(key.transports)
    const result = await verifyAuthenticationResponse({
      ...verification,
      response: response as AuthenticationResponseJSON,
      credential: {
        id: key.id,
        publicKey: pubKeyBytes,
        counter: key.counter,
        ...(transports ? { transports } : {}),
      },
    }).catch(() => null)

    if (!result?.verified) {
      reject('The passkey did not match. Try again.', 401)
    }

    await db
      .prepare('UPDATE passkeys SET counter = ?, last_used_at = ? WHERE id = ?')
      .bind(result.authenticationInfo.newCounter, Date.now(), key.id)
      .run()

    return key.id
  }

  reject('That passkey check expired. Boop again.', 401)
}
