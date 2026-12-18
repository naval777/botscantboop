import { Hono, type Context } from 'hono'
import { HTTPException } from 'hono/http-exception'
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  type RegistrationResponseJSON,
  type AuthenticationResponseJSON,
  verifyRegistrationResponse,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server'
import {
  freshness,
  grades,
  handleError,
  styles,
  type Boop,
  type Certificate,
  type Duel,
} from '../src/shared'

type Env = {
  Bindings: {
    DB: D1Database
    ASSETS: Fetcher
    PASSKEYS?: string
    TURNSTILE_SECRET?: string
    TURNSTILE_SITE_KEY?: string
  }
  Variables: { demo: boolean; local: boolean }
}
type Ctx = Context<Env>
const app = new Hono<Env>()
const day = 86400000
const uuid = () => crypto.randomUUID().replaceAll('-', '')
function reject(message: string, status: 400 | 401 | 404 | 409 | 429 | 503 = 400): never {
  throw new HTTPException(status, { message })
}

// Lazy initialization also makes a clean local checkout immediately playable.
async function initialize(db: D1Database) {
  const schema = [
    'CREATE TABLE IF NOT EXISTS stats (id INTEGER PRIMARY KEY, total INTEGER)',
    'INSERT OR IGNORE INTO stats VALUES (1,0)',
    'CREATE TABLE IF NOT EXISTS passkeys (id TEXT PRIMARY KEY, publicKey BLOB, counter INTEGER)',
    'CREATE TABLE IF NOT EXISTS challenges (id TEXT PRIMARY KEY, challenge TEXT, kind TEXT, expires INTEGER)',
    'CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, owner TEXT, boop TEXT, expires INTEGER)',
    'CREATE TABLE IF NOT EXISTS handles (handle TEXT PRIMARY KEY, owner TEXT UNIQUE, time INTEGER, style TEXT, did TEXT)',
    'CREATE TABLE IF NOT EXISTS duels (id TEXT PRIMARY KEY, owner TEXT, name TEXT, sender TEXT, reply TEXT, note TEXT, expires INTEGER)',
    'CREATE TABLE IF NOT EXISTS limits (bucket TEXT PRIMARY KEY, uses INTEGER, expires INTEGER)',
  ]
  await db.batch(schema.map((q) => db.prepare(q)))
}
let ready: Promise<void> | undefined
app.use('*', async (c, next) => {
  const { hostname, origin, pathname } = new URL(c.req.url)
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(hostname)
  const action = hostname === 'botscantboop.com' || local || import.meta.env.DEV
  c.set('local', local)
  c.set('demo', (local || import.meta.env.DEV) && c.env.PASSKEYS !== 'true')
  if (
    c.req.method === 'POST' &&
    (!action ||
      c.req.header('Origin') !== origin ||
      !c.req.header('Content-Type')?.startsWith('application/json'))
  )
    reject('Boop from the game page.', 401)
  if (pathname.startsWith('/api/') || pathname === '/.well-known/atproto-did') {
    c.header('Cache-Control', 'no-store')
    ready ??= initialize(c.env.DB).catch((e) => {
      ready = undefined
      throw e
    })
    await ready
  }
  await next()
})
app.onError((error, c) => {
  if (error instanceof HTTPException) return c.json({ error: error.message }, error.status)
  console.error(error)
  return c.json({ error: 'The probes lost the signal. Please try again.' }, 500)
})

app.get('/api/stats', async (c) => {
  const total = await c.env.DB.prepare('SELECT total FROM stats WHERE id=1').first<number>('total')
  const demo = c.get('demo')
  return c.json({
    count: (total ?? 0) + (demo ? 14892 : 0),
    demo,
    siteKey: !demo && c.env.TURNSTILE_SITE_KEY,
  })
})

async function limit(c: Ctx, key: string, max: number) {
  const today = Math.floor(Date.now() / day)
  const res = await c.env.DB.prepare(
    'INSERT INTO limits VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET uses=uses+1 WHERE uses<?',
  )
    .bind(key + ':' + today, (today + 1) * day, max)
    .run()
  if (!res.meta.changes) reject('Daily limit reached. Give that finger a rest until tomorrow!', 429)
}

app.post('/api/options', async (c) => {
  const { hint, turnstile } = await c.req.json<{ hint?: string; turnstile?: string }>()
  const rpID = new URL(c.req.url).hostname
  const known =
    typeof hint === 'string' &&
    (await c.env.DB.prepare('SELECT id FROM passkeys WHERE id=?').bind(hint).first())
  if (!known && !c.get('local')) {
    if (!c.env.TURNSTILE_SECRET || !turnstile)
      reject('The registration check is unavailable. Try again later.', 503)
    const result = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: c.env.TURNSTILE_SECRET, response: turnstile }),
    }).then((r) => r.json<{ success: boolean; hostname: string }>())
    if (!result.success || result.hostname !== rpID) reject('The registration check expired. Try again.')
  }
  const kind = known ? 'get' : 'create'
  const options = known
    ? await generateAuthenticationOptions({
        rpID,
        allowCredentials: [{ id: hint }],
        userVerification: 'required',
      })
    : await generateRegistrationOptions({
        rpID,
        rpName: "Bots Can't Boop",
        userName: 'Booper ' + uuid().slice(0, 6),
        attestationType: 'none',
        authenticatorSelection: { userVerification: 'required', residentKey: 'preferred' },
      })
  const id = uuid()
  await c.env.DB.prepare('INSERT INTO challenges VALUES (?,?,?,?)')
    .bind(id, options.challenge, kind, Date.now() + 180000)
    .run()
  return c.json({ id, options, kind })
})

async function authenticate(c: Ctx, id: string, response: unknown) {
  const db = c.env.DB
  const check = await db
    .prepare('DELETE FROM challenges WHERE id=? AND expires>? RETURNING challenge,kind')
    .bind(id, Date.now())
    .first<{ challenge: string; kind: string }>()
  if (
    !check ||
    typeof response !== 'object' ||
    !response ||
    !('id' in response) ||
    typeof response.id !== 'string'
  )
    reject('That scan expired. Boop again.', 401)
  const url = new URL(c.req.url)
  const verification = {
    expectedOrigin: url.origin,
    expectedRPID: url.hostname,
    expectedChallenge: check.challenge,
    requireUserVerification: true,
  }
  if (check.kind === 'create') {
    const result = await verifyRegistrationResponse({
      ...verification,
      response: response as RegistrationResponseJSON,
    }).catch(() => null)
    if (!result?.verified) reject('Passkey creation failed. Please try again.', 401)
    const { credential } = result.registrationInfo
    if (!c.get('local')) await limit(c, 'register:' + c.req.header('CF-Connecting-IP'), 3)
    await db
      .prepare('INSERT INTO passkeys VALUES (?,?,?)')
      .bind(credential.id, credential.publicKey, credential.counter)
      .run()
    return credential.id
  }
  const key = await db
    .prepare('SELECT * FROM passkeys WHERE id=?')
    .bind(response.id)
    .first<{ id: string; publicKey: number[]; counter: number }>()
  if (!key) reject('Unknown passkey.', 401)
  const result = await verifyAuthenticationResponse({
    ...verification,
    response: response as AuthenticationResponseJSON,
    credential: { ...key, publicKey: new Uint8Array(key.publicKey) },
  }).catch(() => null)
  if (!result?.verified) reject('The passkey did not match. Try again.', 401)
  await db
    .prepare('UPDATE passkeys SET counter=? WHERE id=?')
    .bind(result.authenticationInfo.newCounter, key.id)
    .run()
  return key.id
}

async function session(c: Ctx) {
  const token = c.req.header('Authorization')?.split(' ')[1] || ''
  const row = await c.env.DB.prepare('SELECT * FROM sessions WHERE token=? AND expires>?')
    .bind(token, Date.now())
    .first<{ owner: string; boop: string }>()
  if (!row) reject('Your scan expired. Boop again to continue.', 401)
  return { owner: row.owner, boop: JSON.parse(row.boop) as Boop }
}

app.post('/api/boop', async (c) => {
  const { style, ms, id, response, device, duel } = await c.req.json<{
    style: Boop['style']
    ms: number
    id: string
    response: unknown
    device: string
    duel?: string
  }>()
  if (!styles.includes(style) || !Number.isSafeInteger(ms) || ms < 0) reject('Unknown boop.')
  const demo = c.get('demo')
  const owner = demo ? 'demo:' + String(device) : await authenticate(c, id, response)
  const db = c.env.DB,
    time = Date.now(),
    token = uuid()
  const count = await db
    .prepare('UPDATE stats SET total=total+1 WHERE id=1 RETURNING total')
    .first<number>('total')
  const boop: Boop = { style, ms, time, number: count! + (demo ? 14892 : 0) }
  const cert = await db
    .prepare('UPDATE handles SET time=?,style=? WHERE owner=? RETURNING handle,time,style,did')
    .bind(time, style, owner)
    .first<Certificate>()
  await db
    .prepare('INSERT INTO sessions VALUES (?,?,?,?)')
    .bind(token, owner, JSON.stringify(boop), time + 1800000)
    .run()
  if (Math.random() < 0.05)
    await db.batch(
      ['sessions', 'challenges', 'duels', 'limits'].map((t) =>
        db.prepare('DELETE FROM ' + t + ' WHERE expires<?').bind(time),
      ),
    )
  if (duel) {
    const update = await db
      .prepare(
        'UPDATE duels SET reply=? WHERE id=? AND reply IS NULL AND note IS NULL AND expires>? AND owner!=?',
      )
      .bind(JSON.stringify(boop), duel, time, owner)
      .run()
    if (!update.meta.changes)
      reject('This link is yours, expired or already answered. Start a fresh boop!', 409)
  }
  return c.json({ token, boop, cert })
})

app.post('/api/duel', async (c) => {
  const { owner, boop } = await session(c)
  const name =
    String((await c.req.json<Record<string, unknown>>()).name || '')
      .replace(/[<>"&]/g, '')
      .trim()
      .slice(0, 28) || 'Someone'
  const id = uuid().slice(0, 14)
  await limit(c, 'share:' + owner, 15)
  await c.env.DB.prepare('INSERT INTO duels VALUES (?,?,?,?,NULL,NULL,?)')
    .bind(id, owner, name, JSON.stringify(boop), Date.now() + day * 7)
    .run()
  return c.json({ id, name, sender: boop })
})
app.get('/api/duel/:id', async (c) => {
  const row = await c.env.DB.prepare(
    'SELECT id,name,sender,reply,note FROM duels WHERE id=? AND expires>?',
  )
    .bind(c.req.param('id'), Date.now())
    .first<{ id: string; name: string; sender: string; reply: string; note: string }>()
  if (!row) reject('This boop has drifted out of orbit. Links last seven days.', 404)
  return c.json({
    ...row,
    sender: JSON.parse(row.sender),
    reply: row.reply && JSON.parse(row.reply),
  } as Duel)
})
app.post('/api/duel/:id/note', async (c) => {
  const note =
    String((await c.req.json<Record<string, unknown>>()).note || '')
      .trim()
      .slice(0, 280) || 'Beep boop.'
  const update = await c.env.DB.prepare(
    'UPDATE duels SET note=? WHERE id=? AND expires>? AND reply IS NULL AND note IS NULL',
  )
    .bind(note, c.req.param('id'), Date.now())
    .run()
  if (!update.meta.changes) reject('This link expired or already has a reply.', 409)
  return c.json({ note })
})
app.post('/api/claim', async (c) => {
  const { owner, boop } = await session(c)
  const handle = String((await c.req.json<Record<string, unknown>>()).handle || '')
    .trim()
    .toLowerCase()
  const error = handleError(handle)
  if (error) reject(error)
  const insert = await c.env.DB.prepare('INSERT OR IGNORE INTO handles VALUES (?,?,?,?,NULL)')
    .bind(handle, owner, boop.time, boop.style)
    .run()
  if (!insert.meta.changes) reject('Name taken or you already have a certificate.', 409)
  return c.json({ handle, time: boop.time, style: boop.style })
})
app.post('/api/bluesky', async (c) => {
  const { owner } = await session(c)
  const did = String((await c.req.json<Record<string, unknown>>()).did || '').trim()
  if (did && !/^did:plc:[a-z2-7]{24}$/.test(did)) reject('Paste your complete did:plc: identifier.')
  const update = await c.env.DB.prepare('UPDATE handles SET did=? WHERE owner=?')
    .bind(did || null, owner)
    .run()
  if (!update.meta.changes) reject('Claim a certificate first.')
  return c.json({ did })
})
app.get('/api/cert/:handle', async (c) => {
  const record = await c.env.DB.prepare('SELECT handle,time,style FROM handles WHERE handle=?')
    .bind(c.req.param('handle').toLowerCase())
    .first<Certificate>()
  if (!record) reject('No specimen found under that name.', 404)
  return c.json(record)
})
app.get('/.well-known/atproto-did', async (c) => {
  const handle = new URL(c.req.url).hostname.match(/^([a-z0-9-]+)\.ismadeofmeat\.com$/)?.[1]
  if (!handle) return c.notFound()
  const did = await c.env.DB.prepare('SELECT did FROM handles WHERE handle=?')
    .bind(handle)
    .first<string>('did')
  return did ? c.text(did) : c.notFound()
})
// The link unfurler sees the same booper the friend will meet in the game.
app.get('*', async (c) => {
  const { hostname, pathname, origin } = new URL(c.req.url)
  const id = pathname.match(/^\/b\/([a-z0-9]+)\/?$/)?.[1]
  const handle = hostname.endsWith('.ismadeofmeat.com')
    ? hostname.split('.')[0]
    : hostname === 'ismadeofmeat.com'
      ? pathname.slice(1)
      : pathname.match(/^\/c\/([a-z0-9-]+)\/?$/i)?.[1]
  if (hostname === 'ismadeofmeat.com' && pathname === '/') return c.redirect('https://botscantboop.com/')
  const response = await c.env.ASSETS.fetch(c.req.raw)
  if (!response.headers.get('content-type')?.includes('text/html') || (!handle && !id)) return response
  ready ??= initialize(c.env.DB).catch((e) => {
    ready = undefined
    throw e
  })
  await ready
  let title, description, style
  if (id) {
    const row = await c.env.DB.prepare(
      'SELECT sender,name,reply,note FROM duels WHERE id=? AND expires>?',
    )
      .bind(id, Date.now())
      .first<{ sender: string; name: string; reply: string; note: string }>()
    if (!row) return response
    const boop: Boop = JSON.parse(row.sender)
    title = row.reply ? 'Mutual Boop!' : row.note ? 'Bot note' : row.name + ' booped. Your turn!'
    description = 'Appendage reflex ' + (boop.ms / 1000).toFixed(2) + 's · Bots Can’t Boop'
    style = boop.style
  } else {
    const row = await c.env.DB.prepare('SELECT handle,time,style FROM handles WHERE handle=?')
      .bind(handle!.toLowerCase())
      .first<Certificate>()
    if (!row) return response
    title = row.handle + ' is made of meat.'
    description = 'Meat Certificate · ' + grades[freshness(row.time)]
    style = row.style
  }
  const meta = (value: string) => ({
    element(el: Element) {
      el.setAttribute('content', value)
    },
  })
  return new HTMLRewriter()
    .on('title', {
      element(el) {
        el.setInnerContent(title)
      },
    })
    .on('meta[property="og:title"]', meta(title))
    .on('meta[property="og:description"]', meta(description))
    .on('meta[property="og:image"]', meta(origin + '/share/' + style + '.png'))
    .transform(response)
})
export default app
