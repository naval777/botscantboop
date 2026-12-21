import { selectEdition } from '../src/editions.ts'
import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import {
  boopTime,
  cardText,
  cardMessage,
  stationery,
  type Design,
  freshness,
  grades,
  handleError,
  normalizeProfileUrl,
  styles,
  type Boop,
  type Certificate,
  type Duel,
  type GroupRollCall,
  type Style,
} from '../src/shared.ts'
import { cleanupExpired, consumeLimit, initializeDb } from './db.ts'
import { renderCertificateOgPng, renderDuelOgPng, renderGroupOgPng } from './og.ts'
import {
  DUEL_COLUMNS,
  loadDuel,
  loadDuelsByIds,
  loadGroupsByIds,
  loadOwnerDuels,
  loadOwnerGroups,
  readDuel,
  type DuelRow,
  loadGroup,
  publishDuelExpired,
  publishDuelUpdate,
  publishGroupUpdate,
  streamDuel,
  streamGroup,
} from './stream.ts'
import {
  clientIp,
  DEMO_OFFSET,
  DUEL_TTL_MS,
  readJson,
  reject,
  SESSION_TTL_MS,
  uuid,
  type Ctx,
  type Env,
} from './types.ts'
import { createWebAuthnOptions, verifyWebAuthnBoop } from './webauthn.ts'

const app = new Hono<Env>()

let dbReady: Promise<void> | undefined
let currentDb: D1Database | undefined
function ensureDb(db: D1Database): Promise<void> {
  if (currentDb !== db) {
    currentDb = db
    dbReady = undefined
  }
  dbReady ??= initializeDb(db).catch((err) => {
    dbReady = undefined
    throw err
  })
  return dbReady
}

let lastOpportunisticCleanup = 0
function scheduleOpportunisticCleanup(c: Ctx, now: number) {
  if (now - lastOpportunisticCleanup < 10 * 60_000) return
  lastOpportunisticCleanup = now
  const task = cleanupExpired(c.env.DB, now).catch((err) => {
    console.error('Background cleanup failed:', err)
  })
  try {
    c.executionCtx.waitUntil(task)
  } catch {
    void task
  }
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function escapeHtmlAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function sanitizeShortText(value: unknown, maxLen: number): string {
  return String(value ?? '')
    .replace(/[<>"&\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen)
}

app.use('*', async (c, next) => {
  const actionDomain = (c.env.ACTION_DOMAIN || 'botscantboop.com').toLowerCase()
  const trophyDomain = (c.env.TROPHY_DOMAIN || 'ismadeofmeat.com').toLowerCase()
  const url = new URL(c.req.url)
  const hostname = url.hostname.toLowerCase()
  const { origin, pathname, search } = url

  const isDev = Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV)
  const local =
    ['localhost', '127.0.0.1', '[::1]', '::1'].includes(hostname) || hostname.endsWith('.localhost')
  const action = hostname === actionDomain || local || isDev

  c.set('local', local)
  c.set('demo', (local || isDev) && c.env.PASSKEYS !== 'true')
  c.set('actionDomain', actionDomain)
  c.set('trophyDomain', trophyDomain)

  c.header('X-Content-Type-Options', 'nosniff')
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin')
  c.header('X-Frame-Options', 'DENY')
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')

  // Canonical host and trailing-slash redirects on safe read requests
  if (c.req.method === 'GET' || c.req.method === 'HEAD') {
    if (hostname === 'www.' + actionDomain) {
      return c.redirect(`https://${actionDomain}${pathname}${search}`, 301)
    }
    if (hostname === 'www.' + trophyDomain) {
      const cleanPath = pathname.replace(/\/+$/, '') || '/'
      return c.redirect(`https://${trophyDomain}${cleanPath}${search}`, 301)
    }
    if (hostname === trophyDomain) {
      if (pathname.startsWith('/b/') || pathname.startsWith('/g/')) {
        return c.redirect(`https://${actionDomain}${pathname}${search}`, 302)
      }
      if (/^\/how-it-works\/?$/i.test(pathname)) {
        return c.redirect(`https://${actionDomain}/how-it-works${search}`, 302)
      }
      if (/^\/[a-z0-9-]+\/+$/i.test(pathname)) {
        return c.redirect(`https://${trophyDomain}${pathname.replace(/\/+$/, '')}${search}`, 301)
      }
    }
  }

  // Strict CSRF, content-type, and action-domain enforcement on all state-changing requests
  if (c.req.method === 'POST') {
    if (
      !action ||
      c.req.header('Origin') !== origin ||
      !c.req.header('Content-Type')?.toLowerCase().startsWith('application/json')
    ) {
      reject('Boop from the game page.', 401)
    }
  } else if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
    reject('Method not allowed.', 400)
  }

  if (pathname.startsWith('/api/') || pathname === '/.well-known/atproto-did') {
    if (!pathname.startsWith('/api/og/')) {
      c.header('Cache-Control', 'no-store')
    }
    await ensureDb(c.env.DB)
  }

  await next()
})

app.onError((error, c) => {
  if (error instanceof HTTPException) return c.json({ error: error.message }, error.status)
  console.error(error)
  return c.json({ error: 'Something went wrong. Please try again.' }, 500)
})

app.get('/api/health', async (c) => {
  await c.env.DB.prepare('SELECT 1 AS ok').first()
  return c.json({ ok: true, time: Date.now() })
})

app.get('/api/stats', async (c) => {
  const total = await c.env.DB.prepare('SELECT total FROM stats WHERE id = 1').first<number>('total')
  const demo = c.get('demo')
  return c.json({
    count: (total ?? 0) + (demo ? DEMO_OFFSET : 0),
    demo,
    siteKey: !demo && !c.get('local') ? c.env.TURNSTILE_SITE_KEY : undefined,
  })
})

app.post('/api/options', async (c) => {
  const body = await readJson<{ hint?: unknown; turnstile?: unknown; mode?: unknown }>(c)
  return c.json(await createWebAuthnOptions(c, body))
})

async function requireSession(c: Ctx): Promise<{ token: string; owner: string; boop: Boop }> {
  const auth = c.req.header('Authorization') || ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
  if (!token) reject('Your session ended. Boop again to continue.', 401)
  const row = await c.env.DB.prepare(
    'SELECT owner, boop FROM sessions WHERE token = ? AND expires > ?',
  )
    .bind(token, Date.now())
    .first<{ owner: string; boop: string }>()
  if (!row) reject('Your session ended. Boop again to continue.', 401)
  return { token, owner: row.owner, boop: JSON.parse(row.boop) as Boop }
}

async function optionalSessionOwner(c: Ctx): Promise<string | undefined> {
  const auth = c.req.header('Authorization') || ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
  if (!token) return undefined
  const row = await c.env.DB.prepare('SELECT owner FROM sessions WHERE token = ? AND expires > ?')
    .bind(token, Date.now())
    .first<{ owner: string }>()
  return row?.owner
}

app.get('/api/session', async (c) => {
  const { token, owner, boop } = await requireSession(c)
  const cert = await c.env.DB.prepare(
    `SELECT handle, time, style, did,
            profile_url AS profileUrl,
            total_boops AS totalBoops,
            best_reflex_ms AS bestReflexMs,
            created_at AS createdAt
     FROM handles
     WHERE owner = ?`,
  )
    .bind(owner)
    .first<Certificate>()

  const [duelHistory, groups] = await Promise.all([
    loadOwnerDuels(c.env.DB, owner),
    loadOwnerGroups(c.env.DB, owner),
  ])
  const duel = duelHistory.sent[0] ?? null
  return c.json({ token, boop, cert: cert ?? null, duel, history: { ...duelHistory, groups } })
})

app.post('/api/boop', async (c) => {
  const body = await readJson<{
    style?: unknown
    ms?: unknown
    id?: unknown
    response?: unknown
    device?: unknown
    duel?: unknown
    group?: unknown
    name?: unknown
  }>(c)

  const style = body.style as Style
  const ms = body.ms
  if (
    !styles.includes(style) ||
    typeof ms !== 'number' ||
    !Number.isSafeInteger(ms) ||
    ms < 0 ||
    ms > 600_000
  ) {
    reject('Unknown boop.')
  }

  const hasDuel = body.duel !== undefined && body.duel !== null && body.duel !== ''
  const hasGroup = body.group !== undefined && body.group !== null && body.group !== ''
  if (hasDuel && hasGroup) {
    reject('Choose one challenge or group race.', 400)
  }

  let duelId: string | undefined
  if (hasDuel) {
    if (typeof body.duel !== 'string' || !/^[a-z0-9]{6,32}$/i.test(body.duel)) {
      reject('This link is yours, expired or already answered. Start a fresh boop!', 409)
    }
    duelId = body.duel
  }

  let groupId: string | undefined
  if (hasGroup) {
    if (typeof body.group !== 'string' || !/^[a-z0-9]{6,32}$/i.test(body.group)) {
      reject('This race link is missing or expired. Links last 7 days.', 404)
    }
    groupId = body.group
  }

  const demo = c.get('demo')
  let owner: string
  if (demo) {
    const rawDevice = typeof body.device === 'string' ? body.device.trim() : ''
    if (!rawDevice || rawDevice.length > 80) reject('Unknown device.')
    owner = 'demo:' + rawDevice
  } else {
    owner = await verifyWebAuthnBoop(c, body.id, body.response)
  }

  const db = c.env.DB
  const time = Date.now()

  // Pre-verify duel/group availability before mutating global stats so rejected replies don't inflate counts
  if (duelId) {
    const check = await db
      .prepare('SELECT owner, reply, note, expires FROM duels WHERE id = ?')
      .bind(duelId)
      .first<{ owner: string; reply: string | null; note: string | null; expires: number }>()
    if (!check || check.reply !== null || check.note !== null || check.expires <= time || check.owner === owner) {
      reject('This link is yours, expired or already answered. Start a fresh boop!', 409)
    }
  }

  if (groupId) {
    const check = await db
      .prepare(
        `SELECT g.expires AS expires,
                (SELECT COUNT(*) FROM group_entries WHERE group_id = g.id) AS total,
                EXISTS(SELECT 1 FROM group_entries WHERE group_id = g.id AND owner = ?) AS joined
         FROM groups g
         WHERE g.id = ?`,
      )
      .bind(owner, groupId)
      .first<{ expires: number; total: number; joined: number }>()
    if (!check || check.expires <= time) {
      reject('This race link is missing or expired. Links last 7 days.', 404)
    }
    if (!check.joined && check.total >= 25) {
      reject('This race is full. All 25 spots are taken.', 409)
    }
  }

  const count = await db
    .prepare('UPDATE stats SET total = total + 1 WHERE id = 1 RETURNING total')
    .first<number>('total')
  const boop: Boop = { style, ms, time, number: (count ?? 1) + (demo ? DEMO_OFFSET : 0) }

  let duelData: Duel | null = null
  if (duelId) {
    const cleanedReplyName = sanitizeShortText(body.name, 28)
    let replyName: string | null = cleanedReplyName || null
    if (!replyName && body.name === undefined) {
      replyName =
        (await db
          .prepare('SELECT handle FROM handles WHERE owner = ?')
          .bind(owner)
          .first<string>('handle')) || null
    }
    const updatedDuel = await db
      .prepare(
        `UPDATE duels SET reply = ?, reply_name = ?, reply_owner = ? WHERE id = ? AND reply IS NULL AND note IS NULL AND expires > ? AND owner != ? RETURNING ${DUEL_COLUMNS}`,
      )
      .bind(JSON.stringify(boop), replyName, owner, duelId, time, owner)
      .first<DuelRow>()
    if (!updatedDuel) {
      reject('This link is yours, expired or already answered. Start a fresh boop!', 409)
    }
    duelData = readDuel(updatedDuel)
    publishDuelUpdate(duelData)
  }

  const cert = await db
    .prepare(
      `UPDATE handles
       SET time = ?,
           style = ?,
           total_boops = total_boops + 1,
           best_reflex_ms = CASE
             WHEN best_reflex_ms IS NULL OR ? < best_reflex_ms THEN ?
             ELSE best_reflex_ms
           END
       WHERE owner = ?
       RETURNING handle, time, style, did,
                 profile_url AS profileUrl,
                 total_boops AS totalBoops,
                 best_reflex_ms AS bestReflexMs,
                 created_at AS createdAt`,
    )
    .bind(time, style, ms, ms, owner)
    .first<Certificate>()

  let groupData: GroupRollCall | null = null
  if (groupId) {
    const entryName =
      sanitizeShortText(body.name, 28) || (body.name === undefined ? cert?.handle : '') || 'Someone'
    await db
      .prepare(
        `INSERT INTO group_entries (group_id, owner, name, style, ms, time, kind, note)
         VALUES (?, ?, ?, ?, ?, ?, 'boop', NULL)
         ON CONFLICT(group_id, owner) DO UPDATE SET
           name = excluded.name,
           style = excluded.style,
           ms = CASE WHEN group_entries.kind = 'boop' AND group_entries.ms < excluded.ms THEN group_entries.ms ELSE excluded.ms END,
           time = excluded.time,
           kind = 'boop',
           note = NULL`,
      )
      .bind(groupId, owner, entryName, style, ms, time)
      .run()

    groupData = await loadGroup(db, groupId, time)
    if (groupData) {
      publishGroupUpdate(groupData)
    }
  }

  const token = uuid()
  await db
    .prepare('INSERT INTO sessions (token, owner, boop, expires) VALUES (?, ?, ?, ?)')
    .bind(token, owner, JSON.stringify(boop), time + SESSION_TTL_MS)
    .run()

  scheduleOpportunisticCleanup(c, time)
  return c.json({
    token,
    boop,
    cert: cert ?? null,
    ...(duelData ? { duel: duelData } : {}),
    ...(groupData ? { group: groupData } : {}),
  })
})

async function resolveSenderName(
  db: D1Database,
  owner: string,
  rawName: unknown,
): Promise<string> {
  const cleaned = sanitizeShortText(rawName, 28)
  if (cleaned) return cleaned
  if (rawName === undefined || rawName === null) {
    const handle = await db
      .prepare('SELECT handle FROM handles WHERE owner = ?')
      .bind(owner)
      .first<string>('handle')
    if (handle) return handle
  }
  return 'Someone'
}

app.post('/api/duel', async (c) => {
  const { owner, boop } = await requireSession(c)
  const body = await readJson<{
    name?: unknown
    target?: unknown
    greeting?: unknown
    design?: unknown
    to?: unknown
  }>(c)
  if (
    body.design !== undefined &&
    (typeof body.design !== 'string' || !Object.hasOwn(stationery, body.design))
  ) {
    reject('Choose a card design.', 400)
  }
  const card = body.design ? { design: body.design as Design, to: cardText(body.to, 28) } : undefined
  const name = await resolveSenderName(c.env.DB, owner, body.name)
  const target = card ? '' : sanitizeShortText(body.target, 28)
  const greeting = card
    ? cardMessage(body.greeting) || stationery[card.design].wish
    : sanitizeShortText(body.greeting, 80)

  await consumeLimit(c.env.DB, 'share:' + owner, 15)

  const id = uuid().slice(0, 14)
  const now = Date.now()
  const expires = now + DUEL_TTL_MS
  await c.env.DB.prepare(
    'INSERT INTO duels (id, owner, name, target, greeting, card, sender, reply, reply_name, reply_owner, note, expires, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, ?, ?)',
  )
    .bind(
      id,
      owner,
      name,
      target || null,
      greeting || null,
      card ? JSON.stringify(card) : null,
      JSON.stringify(boop),
      expires,
      now,
    )
    .run()

  return c.json({
    id,
    name,
    ...(target ? { target } : {}),
    ...(greeting ? { greeting } : {}),
    ...(card ? { card } : {}),
    sender: boop,
    createdAt: now,
    expires,
  } satisfies Duel)
})

app.get('/api/duels', async (c) => {
  const { owner } = await requireSession(c)
  const [duels, groups] = await Promise.all([
    loadOwnerDuels(c.env.DB, owner),
    loadOwnerGroups(c.env.DB, owner),
  ])
  return c.json({ ...duels, groups })
})

app.get('/api/duels/lookup', async (c) => {
  const raw = c.req.query('ids') || ''
  const ids = raw
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
  return c.json({ duels: await loadDuelsByIds(c.env.DB, ids) })
})

app.get('/api/groups/lookup', async (c) => {
  const raw = c.req.query('ids') || ''
  const ids = raw
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
  return c.json({ groups: await loadGroupsByIds(c.env.DB, ids) })
})

app.post('/api/duel/:id/cancel', async (c) => {
  const { owner } = await requireSession(c)
  const id = c.req.param('id')
  const res = await c.env.DB.prepare(
    'DELETE FROM duels WHERE id = ? AND owner = ? AND reply IS NULL AND note IS NULL',
  )
    .bind(id, owner)
    .run()
  if (!res.meta.changes) {
    reject('Challenge not found or already answered.', 404)
  }
  publishDuelExpired(id)
  return c.json({ ok: true, id })
})

app.get('/api/duel/:id', async (c) => {
  const viewerOwner = await optionalSessionOwner(c)
  const duel = await loadDuel(c.env.DB, c.req.param('id'), Date.now(), viewerOwner)
  if (!duel) reject('This link is missing or expired. Links last 7 days.', 404)
  return c.json(duel)
})

app.get('/api/duel/:id/stream', async (c) => {
  return streamDuel(c, c.req.param('id'))
})

app.post('/api/duel/:id/note', async (c) => {
  const ip = clientIp(c)
  if (!c.get('local') && ip) {
    await consumeLimit(c.env.DB, 'note:' + ip, 20)
  }

  const body = await readJson<{ note?: unknown }>(c)
  const note =
    String(body.note ?? '')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .trim()
      .slice(0, 280) || 'Beep boop.'

  const row = await c.env.DB.prepare(
    `UPDATE duels SET note = ? WHERE id = ? AND expires > ? AND reply IS NULL AND note IS NULL RETURNING ${DUEL_COLUMNS}`,
  )
    .bind(note, c.req.param('id'), Date.now())
    .first<DuelRow>()

  if (!row) reject('This link expired or already has a reply.', 409)

  publishDuelUpdate(readDuel(row))

  return c.json({ note: row.note })
})

app.post('/api/group', async (c) => {
  const { owner, boop } = await requireSession(c)
  const body = await readJson<{ title?: unknown; name?: unknown; greeting?: unknown }>(c)
  const hostName = await resolveSenderName(c.env.DB, owner, body.name)
  const title = sanitizeShortText(body.title, 48) || `${hostName}'s race`
  const greeting = sanitizeShortText(body.greeting, 80)

  await consumeLimit(c.env.DB, 'group:' + owner, 10)

  const id = uuid().slice(0, 14)
  const now = Date.now()
  const expires = now + DUEL_TTL_MS

  await c.env.DB.batch([
    c.env.DB.prepare(
      'INSERT INTO groups (id, owner, title, host_name, greeting, style, expires, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    ).bind(id, owner, title, hostName, greeting || null, boop.style, expires, now),
    c.env.DB.prepare(
      "INSERT INTO group_entries (group_id, owner, name, style, ms, time, kind, note) VALUES (?, ?, ?, ?, ?, ?, 'boop', NULL)",
    ).bind(id, owner, hostName, boop.style, boop.ms, boop.time),
  ])

  const groupData: GroupRollCall = {
    id,
    title,
    hostName,
    ...(greeting ? { greeting } : {}),
    style: boop.style,
    createdAt: now,
    expiresAt: expires,
    entries: [
      {
        name: hostName,
        style: boop.style,
        ms: boop.ms,
        time: boop.time,
        kind: 'boop',
      },
    ],
  }

  return c.json(groupData)
})

app.get('/api/group/:id', async (c) => {
  const group = await loadGroup(c.env.DB, c.req.param('id'))
  if (!group) reject('This race link is missing or expired. Links last 7 days.', 404)
  return c.json(group)
})

app.get('/api/group/:id/stream', async (c) => {
  return streamGroup(c, c.req.param('id'))
})

app.post('/api/group/:id/note', async (c) => {
  const ip = clientIp(c)
  if (!c.get('local') && ip) {
    await consumeLimit(c.env.DB, 'note:' + ip, 20)
  }

  const groupId = c.req.param('id')
  if (!/^[a-z0-9]{6,32}$/i.test(groupId)) {
    reject('This race link is missing or expired. Links last 7 days.', 404)
  }

  const body = await readJson<{ name?: unknown; note?: unknown }>(c)
  const name = sanitizeShortText(body.name, 28) || 'Honest Bot'
  const note =
    String(body.note ?? '')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .trim()
      .slice(0, 160) || 'Beep boop. Happy holidays!'

  const now = Date.now()
  const check = await c.env.DB.prepare(
    `SELECT g.expires AS expires,
            (SELECT COUNT(*) FROM group_entries WHERE group_id = g.id) AS total
     FROM groups g
     WHERE g.id = ?`,
  )
    .bind(groupId)
    .first<{ expires: number; total: number }>()

  if (!check || check.expires <= now) {
    reject('This race link is missing or expired. Links last 7 days.', 404)
  }
  if (check.total >= 25) {
    reject('This race is full. All 25 spots are taken.', 409)
  }

  const botOwner = 'bot:' + uuid().slice(0, 14)
  await c.env.DB.prepare(
    "INSERT INTO group_entries (group_id, owner, name, style, ms, time, kind, note) VALUES (?, ?, ?, 'cat', 0, ?, 'bot', ?)",
  )
    .bind(groupId, botOwner, name, now, note)
    .run()

  const group = await loadGroup(c.env.DB, groupId, now)
  if (!group) {
    reject('This race link is missing or expired. Links last 7 days.', 404)
  }

  publishGroupUpdate(group)
  return c.json({ group })
})

app.post('/api/claim', async (c) => {
  const { owner, boop } = await requireSession(c)
  const body = await readJson<{ handle?: unknown }>(c)
  const handle = String(body.handle ?? '')
    .trim()
    .toLowerCase()
  const error = handleError(handle)
  if (error) reject(error)

  const ip = clientIp(c)
  if (!c.get('local') && ip) {
    await consumeLimit(c.env.DB, 'claim:' + ip, 10)
  }

  const insert = await c.env.DB.prepare(
    'INSERT OR IGNORE INTO handles (handle, owner, time, style, did, total_boops, best_reflex_ms, created_at) VALUES (?, ?, ?, ?, NULL, 1, ?, ?)',
  )
    .bind(handle, owner, boop.time, boop.style, boop.ms, boop.time)
    .run()

  if (!insert.meta.changes) {
    const existingMine = await c.env.DB.prepare('SELECT handle FROM handles WHERE owner = ?')
      .bind(owner)
      .first<{ handle: string }>()
    if (existingMine) {
      reject(`You already claimed ${existingMine.handle}.`, 409)
    }
    reject('Name taken or you already have a certificate.', 409)
  }

  return c.json({
    handle,
    time: boop.time,
    style: boop.style,
    totalBoops: 1,
    bestReflexMs: boop.ms,
    createdAt: boop.time,
  } satisfies Certificate)
})

app.post('/api/bluesky', async (c) => {
  const { owner } = await requireSession(c)
  const body = await readJson<{ did?: unknown }>(c)
  const did = String(body.did ?? '').trim()
  if (
    did &&
    !/^did:plc:[a-z2-7]{24}$/.test(did) &&
    !(did.length <= 128 && /^did:web:[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(did))
  ) {
    reject('Paste your complete did:plc: identifier.')
  }

  const update = await c.env.DB.prepare('UPDATE handles SET did = ? WHERE owner = ?')
    .bind(did || null, owner)
    .run()
  if (!update.meta.changes) reject('Claim a certificate first.')
  return c.json({ did })
})

app.post('/api/profile', async (c) => {
  const { owner } = await requireSession(c)
  const body = await readJson<{ url?: unknown }>(c)
  const checked = normalizeProfileUrl(String(body.url ?? ''))
  if (checked.error) reject(checked.error)
  const profileUrl = checked.url || ''

  const update = await c.env.DB.prepare('UPDATE handles SET profile_url = ? WHERE owner = ?')
    .bind(profileUrl || null, owner)
    .run()
  if (!update.meta.changes) reject('Claim a certificate first.')
  return c.json({ profileUrl })
})

app.get('/api/cert/:handle', async (c) => {
  const record = await c.env.DB.prepare(
    `SELECT handle, time, style,
            profile_url AS profileUrl,
            total_boops AS totalBoops,
            best_reflex_ms AS bestReflexMs,
            created_at AS createdAt
     FROM handles
     WHERE handle = ?`,
  )
    .bind(c.req.param('handle').toLowerCase())
    .first<Certificate>()
  if (!record) reject('No certificate found for that name.', 404)
  return c.json(record)
})

app.get('/api/og/duel/:file', async (c) => {
  const id = c.req.param('file').replace(/\.png$/i, '')
  const duel = await loadDuel(c.env.DB, id)
  if (!duel) return c.notFound()
  const png = renderDuelOgPng(duel)
  const resolved = Boolean(duel.reply || duel.note)
  return new Response(png as unknown as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': resolved
        ? 'public, max-age=3600, s-maxage=86400'
        : 'public, max-age=30, s-maxage=60',
    },
  })
})

app.get('/api/og/group/:file', async (c) => {
  const id = c.req.param('file').replace(/\.png$/i, '')
  const group = await loadGroup(c.env.DB, id)
  if (!group) return c.notFound()
  const png = renderGroupOgPng(group)
  return new Response(png as unknown as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=20, s-maxage=45',
    },
  })
})

app.get('/api/og/cert/:file', async (c) => {
  const handle = c.req.param('file').replace(/\.png$/i, '').toLowerCase()
  if (!/^[a-z0-9-]{1,24}$/.test(handle)) return c.notFound()
  const cert = await c.env.DB.prepare(
    `SELECT handle, time, style,
            total_boops AS totalBoops,
            best_reflex_ms AS bestReflexMs,
            created_at AS createdAt
     FROM handles
     WHERE handle = ?`,
  )
    .bind(handle)
    .first<Certificate>()
  if (!cert) return c.notFound()
  const png = renderCertificateOgPng(cert, Date.now(), c.req.query('edition'))
  return new Response(png as unknown as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=300, s-maxage=600',
    },
  })
})

app.get('/.well-known/atproto-did', async (c) => {
  const trophyDomain = c.get('trophyDomain')
  const url = new URL(c.req.url)
  const subdomainMatch = url.hostname
    .toLowerCase()
    .match(new RegExp(`^([a-z0-9-]+)\\.${escapeRegex(trophyDomain)}$`))?.[1]
  const handle = subdomainMatch || (c.get('local') ? url.searchParams.get('handle')?.toLowerCase() : undefined)
  if (!handle || handle === 'www') return c.notFound()

  // Soft Grace Rule: missing a check-in never disables Bluesky handle verification
  const did = await c.env.DB.prepare('SELECT did FROM handles WHERE handle = ?')
    .bind(handle)
    .first<string>('did')
  return did ? c.text(did) : c.notFound()
})

// Dynamic OpenGraph unfurling so link previews mirror live duels, group roll-calls, guide, or freshness grade.
app.get('*', async (c) => {
  const trophyDomain = c.get('trophyDomain')
  const url = new URL(c.req.url)
  const hostname = url.hostname.toLowerCase()
  const { pathname, origin } = url

  const duelId = pathname.match(/^\/b\/([a-z0-9]+)\/?$/i)?.[1]
  const groupId = pathname.match(/^\/g\/([a-z0-9]+)\/?$/i)?.[1]
  const isGuide = /^\/how-it-works\/?$/i.test(pathname)
  const subHandle = hostname.match(new RegExp(`^([a-z0-9-]+)\\.${escapeRegex(trophyDomain)}$`))?.[1]
  const handle =
    subHandle && subHandle !== 'www'
      ? subHandle
      : hostname === trophyDomain
        ? pathname.match(/^\/([a-z0-9-]+)\/?$/i)?.[1]
        : pathname.match(/^\/c\/([a-z0-9-]+)\/?$/i)?.[1]

  const registry = (hostname === trophyDomain && pathname === '/') || (c.get('local') && /^\/c\/?$/.test(pathname))
  const response = await c.env.ASSETS.fetch(c.req.raw)
  if (
    !response.headers.get('content-type')?.includes('text/html') ||
    (!handle && !duelId && !groupId && !isGuide && !registry)
  ) {
    return response
  }

  let title: string
  let description: string
  let imageUrl: string | undefined
  let relMeUrl: string | undefined

  if (registry) {
    title = 'Department of Ambient Meat'
    description = 'Find a Meat Certificate and see when the player last booped.'
    imageUrl = origin + '/share/department.png'
  } else if (isGuide) {
    title = "How Bots Can't Boop Works"
    description =
      'See how to play, ping an AI chatbot and save a Meat Certificate with a passkey.'
  } else {
    await ensureDb(c.env.DB)

    if (duelId) {
      const duel = await loadDuel(c.env.DB, duelId)
      if (!duel) return response
      title = duel.reply
        ? 'Mutual Boop!'
        : duel.note
          ? 'Bot note'
          : duel.card
            ? `${duel.name} sent you a card!`
            : `${duel.name} booped. Your turn!`
      if (duel.card) {
        description = 'Open your card at Bots Can’t Boop' + (duel.reply || duel.note ? '.' : ' and send a boop back!')
      } else {
        const greetingPrefix = duel.greeting ? `“${duel.greeting}” · ` : ''
        const replyLabel = duel.replyName || 'Friend'
        description = duel.reply
          ? `${greetingPrefix}${duel.name} (${boopTime(duel.sender.ms)}) & ${replyLabel} (${boopTime(duel.reply.ms)}) · Bots Can’t Boop`
          : duel.note
            ? `“${duel.note.slice(0, 110)}”${duel.greeting ? ` · ${duel.greeting}` : ''} · Bots Can’t Boop`
            : `${greetingPrefix}Beat ${boopTime(duel.sender.ms)} or leave a bot note · Bots Can’t Boop`
      }
      const stateTag = duel.reply ? 'm' : duel.note ? 'n' : 'p'
      imageUrl = `${origin}/api/og/duel/${encodeURIComponent(duel.id)}.png?s=${stateTag}${duel.greeting ? '&g=1' : ''}`
    } else if (groupId) {
      const group = await loadGroup(c.env.DB, groupId)
      if (!group) return response
      const humans = group.entries.filter((e) => e.kind === 'boop')
      const humanCount = humans.length
      const fastest = humans.reduce<number | undefined>(
        (best, e) => (best === undefined || e.ms < best ? e.ms : best),
        undefined,
      )
      title = `${group.title} · Bots Can't Boop`
      description = `${humanCount} ${humanCount === 1 ? 'player' : 'players'} checked in${fastest != null ? ' · Fastest ' + boopTime(fastest) : ''}${group.greeting ? ' · ' + group.greeting : ''}`
      imageUrl = `${origin}/api/og/group/${encodeURIComponent(group.id)}.png?n=${group.entries.length}`
    } else {
      const cert = await c.env.DB.prepare(
        `SELECT handle, time, style,
                profile_url AS profileUrl,
                total_boops AS totalBoops,
                best_reflex_ms AS bestReflexMs, created_at AS createdAt
         FROM handles
         WHERE handle = ?`,
      )
        .bind(handle!.toLowerCase())
        .first<Certificate>()
      if (!cert) return response
      const level = freshness(cert.time)
      title = `${cert.handle} is made of meat.`
      const statsSuffix =
        cert.totalBoops && cert.totalBoops > 1 ? ` · ${cert.totalBoops} boops` : ''
      description = `Meat Certificate · ${grades[level]}${statsSuffix}`
      imageUrl = `${origin}/api/og/cert/${encodeURIComponent(cert.handle)}.png?g=${level}&b=${cert.totalBoops ?? 1}&edition=${selectEdition(cert, url.searchParams.get('edition'))}`
      relMeUrl = cert.profileUrl || undefined
    }
  }

  const meta = (value: string) => ({
    element(el: Element) {
      el.setAttribute('content', value)
    },
  })

  const extraHeadTags =
    (imageUrl
      ? '<meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta property="og:image:type" content="image/png" />'
      : '') + (relMeUrl ? `<link rel="me" href="${escapeHtmlAttr(relMeUrl)}" />` : '')

  let rewriter = new HTMLRewriter()
    .on('title', {
      element(el) {
        el.setInnerContent(title)
      },
    })
    .on('meta[name="description"]', meta(description))
    .on('meta[property="og:title"]', meta(title))
    .on('meta[property="og:description"]', meta(description))

  if (handle || registry) {
    rewriter = rewriter
      .on('meta[name="theme-color"]', meta('#f6f0dd'))
      .on('link[rel="icon"]', { element(el) { el.setAttribute('href', '/inspector.svg') } })
      .on('body', { element(el) { el.setAttribute('style', 'margin:0;background:#f6f0dd') } })
  }
  if (imageUrl) {
    rewriter = rewriter.on('meta[property="og:image"]', meta(imageUrl))
  }
  if (extraHeadTags) {
    rewriter = rewriter.on('head', {
      element(el) {
        el.append(extraHeadTags, { html: true })
      },
    })
  }

  return rewriter.transform(response)
})

export { app }

export default {
  fetch: app.fetch,
  async scheduled(_controller: ScheduledController, env: Env['Bindings'], ctx: ExecutionContext) {
    ctx.waitUntil(
      ensureDb(env.DB).then(() =>
        cleanupExpired(env.DB).then((stats) => {
          console.log('Scheduled D1 cleanup complete:', stats)
        }),
      ),
    )
  },
} satisfies ExportedHandler<Env['Bindings']>
