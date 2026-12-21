import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { describe, it } from 'node:test'
import worker from '../worker/index.ts'
import type { Env } from '../worker/types.ts'

function createSqliteD1(sqlite = new DatabaseSync(':memory:')) {
  function prepare(sql: string, bound: unknown[] = []): D1PreparedStatement {
    const normalize = (v: unknown) =>
      v === undefined ? null : v instanceof Uint8Array ? v : (v as number | string | null)

    const stmt = {
      bind(...values: unknown[]) {
        return prepare(sql, values.map(normalize))
      },
      async first<T = unknown>(colName?: string): Promise<T | null> {
        const s = sqlite.prepare(sql)
        const row = s.get(...(bound as never[])) as Record<string, unknown> | undefined
        if (!row) return null
        if (colName) return ((row[colName] as T) ?? null)
        return row as T
      },
      async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        const s = sqlite.prepare(sql)
        const isReader = /^\s*(SELECT|PRAGMA|WITH)\b/i.test(sql) || /\bRETURNING\b/i.test(sql)
        if (isReader) {
          const results = s.all(...(bound as never[])) as T[]
          return {
            results,
            success: true,
            meta: {
              duration: 0,
              changes: results.length,
              last_row_id: 0,
              changed_db: /\b(INSERT|UPDATE|DELETE)\b/i.test(sql),
              size_after: 0,
              rows_read: results.length,
              rows_written: 0,
            },
          }
        }
        const info = s.run(...(bound as never[]))
        return {
          results: [],
          success: true,
          meta: {
            duration: 0,
            changes: Number(info.changes),
            last_row_id: Number(info.lastInsertRowid),
            changed_db: Number(info.changes) > 0,
            size_after: 0,
            rows_read: 0,
            rows_written: Number(info.changes),
          },
        }
      },
      async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        const s = sqlite.prepare(sql)
        const info = s.run(...(bound as never[]))
        return {
          results: [],
          success: true,
          meta: {
            duration: 0,
            changes: Number(info.changes),
            last_row_id: Number(info.lastInsertRowid),
            changed_db: Number(info.changes) > 0,
            size_after: 0,
            rows_read: 0,
            rows_written: Number(info.changes),
          },
        }
      },
      async raw<T = unknown[]>(): Promise<T[]> {
        const res = await (stmt.all as () => Promise<D1Result<Record<string, unknown>>>)()
        return res.results.map((r) => Object.values(r)) as T[]
      },
    }
    return stmt as unknown as D1PreparedStatement
  }

  const db = {
    prepare: (sql: string) => prepare(sql),
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      const out: D1Result<T>[] = []
      for (const s of statements) {
        out.push(await s.all<T>())
      }
      return out
    },
    async exec(sql: string) {
      sqlite.exec(sql)
      return { count: 1, duration: 0 }
    },
    async dump() {
      return new ArrayBuffer(0)
    },
    withSession() {
      return db as unknown as D1DatabaseSession
    },
  }
  return { db: db as unknown as D1Database, sqlite }
}

function makeEnv(overrides: Partial<Env['Bindings']> = {}) {
  const { db, sqlite } = createSqliteD1()
  const pending: Promise<unknown>[] = []
  const ctx = {
    waitUntil(promise: Promise<unknown>) {
      pending.push(promise)
    },
    passThroughOnException() {},
    props: {},
  } as unknown as ExecutionContext
  const env: Env['Bindings'] = {
    DB: db,
    ASSETS: {
      fetch: async () => new Response('Not found', { status: 404 }),
    } as unknown as Fetcher,
    ...overrides,
  }
  return { env, sqlite, ctx, flush: () => Promise.all(pending) }
}

function postJson(url: string, body: unknown, headers: Record<string, string> = {}) {
  const origin = new URL(url).origin
  return new Request(url, {
    method: 'POST',
    headers: {
      Origin: origin,
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify(body),
  })
}

describe('Worker production hardening, routing, stats, SSE, OG cards, and cron cleanup', () => {
  it('auto-upgrades legacy 5-column handles table without losing existing records', async () => {
    const sqlite = new DatabaseSync(':memory:')
    sqlite.exec(`
      CREATE TABLE stats (id INTEGER PRIMARY KEY, total INTEGER);
      INSERT INTO stats VALUES (1, 7);
      CREATE TABLE passkeys (id TEXT PRIMARY KEY, publicKey BLOB, counter INTEGER);
      CREATE TABLE handles (handle TEXT PRIMARY KEY, owner TEXT UNIQUE, time INTEGER, style TEXT, did TEXT);
      INSERT INTO handles VALUES ('legacy-meat', 'demo:dev-1', 1700000000000, 'bell', 'did:plc:aaaaaaaaaaaaaaaaaaaaaaaa');
    `)
    const { db } = createSqliteD1(sqlite)
    const { env, ctx } = makeEnv({ DB: db })

    const res = await worker.fetch(
      new Request('http://localhost/api/cert/legacy-meat'),
      env,
      ctx,
    )
    assert.equal(res.status, 200)
    const cert = (await res.json()) as Record<string, unknown>
    assert.equal(cert.handle, 'legacy-meat')
    assert.equal(cert.style, 'bell')
    assert.equal(cert.totalBoops, 1)
    assert.equal(cert.createdAt, 1700000000000)
    assert.equal(cert.did, undefined)
  })

  it('enforces canonical www/trailing-slash redirects and read-only trophy domain isolation', async () => {
    const { env, ctx } = makeEnv()

    const r1 = await worker.fetch(new Request('https://www.botscantboop.com/b/abc12345'), env, ctx)
    assert.equal(r1.status, 301)
    assert.equal(r1.headers.get('location'), 'https://botscantboop.com/b/abc12345')

    const registryEnv = { ...env, ASSETS: { fetch: async () => new Response('Registry') } as unknown as Fetcher }
    const r2 = await worker.fetch(new Request('https://ismadeofmeat.com/'), registryEnv, ctx)
    assert.equal(r2.status, 200)
    assert.equal(await r2.text(), 'Registry')
    const www = await worker.fetch(new Request('https://www.ismadeofmeat.com/'), env, ctx)
    assert.equal(www.headers.get('location'), 'https://ismadeofmeat.com/')

    const r3 = await worker.fetch(new Request('https://ismadeofmeat.com/naval/'), env, ctx)
    assert.equal(r3.status, 301)
    assert.equal(r3.headers.get('location'), 'https://ismadeofmeat.com/naval')

    const r4 = await worker.fetch(new Request('https://www.ismadeofmeat.com/naval/'), env, ctx)
    assert.equal(r4.status, 301)
    assert.equal(r4.headers.get('location'), 'https://ismadeofmeat.com/naval')

    // Reject POST writes on trophy domain and cross-origin requests on action domain
    const trophyPost = await worker.fetch(
      postJson('https://ismadeofmeat.com/api/boop', { style: 'cat', ms: 500, device: 'd1' }),
      env,
      ctx,
    )
    assert.equal(trophyPost.status, 401)

    const crossOrigin = await worker.fetch(
      new Request('https://botscantboop.com/api/boop', {
        method: 'POST',
        headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
        body: JSON.stringify({ style: 'cat', ms: 500 }),
      }),
      env,
      ctx,
    )
    assert.equal(crossOrigin.status, 401)

    // Malformed JSON returns 400 instead of 500
    const badJson = await worker.fetch(
      new Request('http://localhost/api/boop', {
        method: 'POST',
        headers: { Origin: 'http://localhost', 'Content-Type': 'application/json' },
        body: '{not-valid-json',
      }),
      env,
      ctx,
    )
    assert.equal(badJson.status, 400)
  })

  it('tracks extended certificate stats and preserves Bluesky atproto-did even when stale >30 days', async () => {
    const { env, sqlite, ctx } = makeEnv()

    // First boop (1100ms) & claim
    const b1 = await (
      await worker.fetch(
        postJson('http://localhost/api/boop', { style: 'cat', ms: 1100, device: 'player-a' }),
        env,
        ctx,
      )
    ).json() as { token: string; boop: { number: number } }
    assert.equal(b1.boop.number, 14893)

    const claimed = await (
      await worker.fetch(
        postJson(
          'http://localhost/api/claim',
          { handle: 'naval' },
          { Authorization: `Bearer ${b1.token}` },
        ),
        env,
        ctx,
      )
    ).json() as { handle: string; totalBoops: number; bestReflexMs: number; createdAt: number }
    assert.equal(claimed.handle, 'naval')
    assert.equal(claimed.totalBoops, 1)
    assert.equal(claimed.bestReflexMs, 1100)
    assert.ok(claimed.createdAt > 0)

    // Set Bluesky DID
    const did = 'did:plc:' + 'b'.repeat(24)
    const bskyRes = await worker.fetch(
      postJson(
        'http://localhost/api/bluesky',
        { did },
        { Authorization: `Bearer ${b1.token}` },
      ),
      env,
      ctx,
    )
    assert.equal(bskyRes.status, 200)

    // Faster boop (740ms) then slower boop (1500ms)
    await worker.fetch(
      postJson('http://localhost/api/boop', { style: 'stamp', ms: 740, device: 'player-a' }),
      env,
      ctx,
    )
    const b3 = await (
      await worker.fetch(
        postJson('http://localhost/api/boop', { style: 'arcade', ms: 1500, device: 'player-a' }),
        env,
        ctx,
      )
    ).json() as { cert: { totalBoops: number; bestReflexMs: number; style: string; did: string } }

    assert.equal(b3.cert.totalBoops, 3)
    assert.equal(b3.cert.bestReflexMs, 740)
    assert.equal(b3.cert.style, 'arcade')
    assert.equal(b3.cert.did, did)

    // Age certificate 45 days into "Check the Date" & verify Soft Grace Rule on atproto-did
    const fortyFiveDaysAgo = Date.now() - 45 * 86_400_000
    sqlite.prepare('UPDATE handles SET time = ? WHERE handle = ?').run(fortyFiveDaysAgo, 'naval')

    const didRes = await worker.fetch(
      new Request('https://naval.ismadeofmeat.com/.well-known/atproto-did'),
      env,
      ctx,
    )
    assert.equal(didRes.status, 200)
    assert.equal(await didRes.text(), did)
  })

  it('validates and persists 1-to-1 rel="me" bound profile URLs', async () => {
    const { env, ctx } = makeEnv()

    const scan = (await (
      await worker.fetch(
        postJson('http://localhost/api/boop', { style: 'cat', ms: 850, device: 'relme-dev' }),
        env,
        ctx,
      )
    ).json()) as { token: string }

    await worker.fetch(
      postJson(
        'http://localhost/api/claim',
        { handle: 'relme-user' },
        { Authorization: `Bearer ${scan.token}` },
      ),
      env,
      ctx,
    )

    // Reject unsafe, non-HTTPS, credentialed, and self-referential URLs
    for (const badUrl of [
      'javascript:alert(1)',
      'http://gravatar.com/naval',
      'https://user:pass@gravatar.com/naval',
      'https://ismadeofmeat.com/relme-user',
      'https://localhost/profile',
    ]) {
      const res = await worker.fetch(
        postJson(
          'http://localhost/api/profile',
          { url: badUrl },
          { Authorization: `Bearer ${scan.token}` },
        ),
        env,
        ctx,
      )
      assert.equal(res.status, 400, `Expected 400 for ${badUrl}`)
    }

    // Save valid external HTTPS profile URL
    const saved = await worker.fetch(
      postJson(
        'http://localhost/api/profile',
        { url: 'https://gravatar.com/naval' },
        { Authorization: `Bearer ${scan.token}` },
      ),
      env,
      ctx,
    )
    assert.equal(saved.status, 200)
    assert.deepEqual(await saved.json(), { profileUrl: 'https://gravatar.com/naval' })

    // Public cert endpoint exposes profileUrl so visitors can catch bot bio reuse
    const pubCert = (await (
      await worker.fetch(new Request('http://localhost/api/cert/relme-user'), env, ctx)
    ).json()) as { profileUrl?: string }
    assert.equal(pubCert.profileUrl, 'https://gravatar.com/naval')

    // Clearing with empty string removes the binding
    const cleared = await worker.fetch(
      postJson(
        'http://localhost/api/profile',
        { url: '' },
        { Authorization: `Bearer ${scan.token}` },
      ),
      env,
      ctx,
    )
    assert.equal(cleared.status, 200)
    const afterClear = (await (
      await worker.fetch(new Request('http://localhost/api/cert/relme-user'), env, ctx)
    ).json()) as { profileUrl?: string | null }
    assert.equal(afterClear.profileUrl, null)
  })

  it('pushes real-time duel replies immediately over SSE (/api/duel/:id/stream)', async () => {
    const { env, ctx } = makeEnv()

    const senderScan = await (
      await worker.fetch(
        postJson('http://localhost/api/boop', { style: 'bell', ms: 920, device: 'sender-1' }),
        env,
        ctx,
      )
    ).json() as { token: string }

    const duel = await (
      await worker.fetch(
        postJson(
          'http://localhost/api/duel',
          { name: 'Naval' },
          { Authorization: `Bearer ${senderScan.token}` },
        ),
        env,
        ctx,
      )
    ).json() as { id: string }

    const abortController = new AbortController()
    const streamRes = await worker.fetch(
      new Request(`http://localhost/api/duel/${duel.id}/stream`, {
        signal: abortController.signal,
      }),
      env,
      ctx,
    )
    assert.equal(streamRes.status, 200)
    assert.match(streamRes.headers.get('content-type') || '', /text\/event-stream/)

    const reader = streamRes.body!.getReader()
    const decoder = new TextDecoder()

    // Trigger friend boop-back asynchronously while reading stream
    setTimeout(() => {
      void worker.fetch(
        postJson('http://localhost/api/boop', {
          style: 'cat',
          ms: 680,
          device: 'friend-2',
          duel: duel.id,
        }),
        env,
        ctx,
      )
    }, 20)

    let transcript = ''
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      transcript += decoder.decode(value, { stream: true })
    }

    assert.match(transcript, /retry: 1500/)
    const dataLine = transcript
      .split('\n')
      .find((line) => line.startsWith('data: '))
    assert.ok(dataLine, 'Expected SSE data frame')
    const resolved = JSON.parse(dataLine.slice(6)) as { reply?: { ms: number; style: string } }
    assert.equal(resolved.reply?.ms, 680)
    assert.equal(resolved.reply?.style, 'cat')
  })

  it('pre-blocks registration options on the 4th attempt from an IP before minting a passkey', async () => {
    const { env, sqlite, ctx } = makeEnv({
      PASSKEYS: 'true',
      TURNSTILE_SECRET: 'secret-test',
    })

    // Seed 3 uses on today's IP registration bucket
    await worker.fetch(new Request('https://botscantboop.com/api/health'), env, ctx)
    const slot = Math.floor(Date.now() / 86_400_000)
    sqlite
      .prepare('INSERT INTO limits (bucket, uses, expires) VALUES (?, 3, ?)')
      .run(`register:203.0.113.9:${slot}`, (slot + 1) * 86_400_000)

    // Attempt 4th registration from same IP -> rejected 429 BEFORE Turnstile or WebAuthn create!
    const blocked = await worker.fetch(
      postJson(
        'https://botscantboop.com/api/options',
        { turnstile: 'tok' },
        { 'CF-Connecting-IP': '203.0.113.9' },
      ),
      env,
      ctx,
    )
    assert.equal(blocked.status, 429)

    // Synced passkey recovery (mode: 'get') from the same IP STILL succeeds without Turnstile!
    const recovery = await worker.fetch(
      postJson(
        'https://botscantboop.com/api/options',
        { mode: 'get' },
        { 'CF-Connecting-IP': '203.0.113.9' },
      ),
      env,
      ctx,
    )
    assert.equal(recovery.status, 200)
    const body = (await recovery.json()) as { kind: string; options: { allowCredentials?: unknown } }
    assert.equal(body.kind, 'get')
    assert.equal(body.options.allowCredentials, undefined)
  })

  it('renders valid 1200x630 dynamic PNG OpenGraph cards for duels and all 4 freshness grades', async () => {
    const { env, sqlite, ctx } = makeEnv()

    const scan = await (
      await worker.fetch(
        postJson('http://localhost/api/boop', { style: 'cat', ms: 880, device: 'og-tester' }),
        env,
        ctx,
      )
    ).json() as { token: string }

    await worker.fetch(
      postJson(
        'http://localhost/api/claim',
        { handle: 'steak' },
        { Authorization: `Bearer ${scan.token}` },
      ),
      env,
      ctx,
    )

    const duel = await (
      await worker.fetch(
        postJson(
          'http://localhost/api/duel',
          { name: 'Naval' },
          { Authorization: `Bearer ${scan.token}` },
        ),
        env,
        ctx,
      )
    ).json() as { id: string }

    const duelPngRes = await worker.fetch(
      new Request(`http://localhost/api/og/duel/${duel.id}.png`),
      env,
      ctx,
    )
    assert.equal(duelPngRes.status, 200)
    assert.equal(duelPngRes.headers.get('content-type'), 'image/png')
    const duelBuf = Buffer.from(await duelPngRes.arrayBuffer())
    assert.equal(duelBuf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.equal(duelBuf.readUInt32BE(16), 1200)
    assert.equal(duelBuf.readUInt32BE(20), 630)

    // Verify all 4 freshness grades produce distinct valid 1200x630 PNGs
    const hashes = new Set<string>()
    for (const ageDays of [0, 3, 14, 45]) {
      sqlite
        .prepare('UPDATE handles SET time = ? WHERE handle = ?')
        .run(Date.now() - ageDays * 86_400_000, 'steak')
      const certRes = await worker.fetch(
        new Request('http://localhost/api/og/cert/steak.png'),
        env,
        ctx,
      )
      assert.equal(certRes.status, 200)
      const buf = Buffer.from(await certRes.arrayBuffer())
      assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
      assert.equal(buf.readUInt32BE(16), 1200)
      assert.equal(buf.readUInt32BE(20), 630)
      hashes.add(`${buf.length}:${buf.subarray(64, 128).toString('hex')}`)
    }
    assert.equal(hashes.size, 4, 'Each freshness grade should render a distinct OG card')
  })

  it('cleans up expired challenges, sessions, duels, and limits via scheduled() cron trigger', async () => {
    const { env, sqlite, ctx, flush } = makeEnv()
    await worker.fetch(new Request('http://localhost/api/health'), env, ctx)

    const past = Date.now() - 10_000
    const future = Date.now() + 60_000
    sqlite.prepare("INSERT INTO challenges VALUES ('c-old', 'ch', 'get', ?), ('c-live', 'ch', 'get', ?)").run(past, future)
    sqlite.prepare("INSERT INTO sessions VALUES ('s-old', 'o', '{}', ?), ('s-live', 'o', '{}', ?)").run(past, future)
    sqlite
      .prepare(
        "INSERT INTO duels (id, owner, name, greeting, sender, reply, note, expires, created_at) VALUES ('d-old', 'o', 'N', NULL, '{}', NULL, NULL, ?, 0), ('d-live', 'o', 'N', NULL, '{}', NULL, NULL, ?, 0)",
      )
      .run(past, future)
    sqlite
      .prepare(
        "INSERT INTO groups (id, owner, title, host_name, greeting, style, expires, created_at) VALUES ('g-old', 'o', 'Old', 'N', NULL, 'santa', ?, 0), ('g-live', 'o', 'Live', 'N', NULL, 'santa', ?, 0)",
      )
      .run(past, future)
    sqlite
      .prepare(
        "INSERT INTO group_entries (group_id, owner, name, style, ms, time, kind, note) VALUES ('g-old', 'o', 'N', 'santa', 700, 1, 'boop', NULL), ('g-live', 'o', 'N', 'santa', 700, 1, 'boop', NULL)",
      )
      .run()
    sqlite.prepare("INSERT INTO limits VALUES ('l-old', 1, ?), ('l-live', 1, ?)").run(past, future)

    await worker.scheduled({ cron: '0 * * * *', scheduledTime: Date.now(), noRetry() {} }, env, ctx)
    await flush()

    for (const table of ['challenges', 'sessions', 'duels', 'groups', 'group_entries', 'limits']) {
      const count = (sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n
      assert.equal(count, 1, `Expected only active row remaining in ${table}`)
    }
  })

  it('supports Santa boops, Holiday greeting duels, Group Roll-Calls over SSE, and Group OG PNGs', async () => {
    const { env, ctx } = makeEnv()

    const hostScan = (await (
      await worker.fetch(
        postJson('http://localhost/api/boop', { style: 'santa', ms: 840, device: 'santa-host' }),
        env,
        ctx,
      )
    ).json()) as { token: string; boop: { style: string } }
    assert.equal(hostScan.boop.style, 'santa')

    // 1-on-1 duel doubling as a Christmas / New Year card
    const cardDuel = (await (
      await worker.fetch(
        postJson(
          'http://localhost/api/duel',
          { name: 'Naval', greeting: 'Merry Christmas — 100% human!' },
          { Authorization: `Bearer ${hostScan.token}` },
        ),
        env,
        ctx,
      )
    ).json()) as { id: string; greeting?: string }
    assert.equal(cardDuel.greeting, 'Merry Christmas — 100% human!')

    const cardPng = await worker.fetch(
      new Request(`http://localhost/api/og/duel/${cardDuel.id}.png?g=1`),
      env,
      ctx,
    )
    assert.equal(cardPng.status, 200)
    const cardBuf = Buffer.from(await cardPng.arrayBuffer())
    assert.equal(cardBuf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.equal(cardBuf.readUInt32BE(16), 1200)
    assert.equal(cardBuf.readUInt32BE(20), 630)

    // Group Chat Roll-Call creation + live SSE join + bot confession + Group OG PNG
    const group = (await (
      await worker.fetch(
        postJson(
          'http://localhost/api/group',
          {
            name: 'Naval',
            title: 'Family Holiday Roll-Call',
            greeting: 'Happy 2027 — tap Santa!',
          },
          { Authorization: `Bearer ${hostScan.token}` },
        ),
        env,
        ctx,
      )
    ).json()) as { id: string; title: string; entries: { name: string; ms: number; kind: string }[] }
    assert.equal(group.title, 'Family Holiday Roll-Call')
    assert.equal(group.entries.length, 1)

    // Join as a faster friend via /api/boop with group
    const friendJoin = (await (
      await worker.fetch(
        postJson('http://localhost/api/boop', {
          style: 'bell',
          ms: 520,
          device: 'cousin-priya',
          group: group.id,
          name: 'Priya',
        }),
        env,
        ctx,
      )
    ).json()) as { group: { entries: { name: string; ms: number }[] } }
    assert.equal(friendJoin.group.entries.length, 2)
    assert.equal(friendJoin.group.entries[0].name, 'Priya')
    assert.equal(friendJoin.group.entries[0].ms, 520)

    // Confess as a holiday bot in the same group
    const botRes = (await (
      await worker.fetch(
        postJson(`http://localhost/api/group/${group.id}/note`, {
          name: 'Auto-Responder',
          note: 'Out of office until 2027!',
        }),
        env,
        ctx,
      )
    ).json()) as { group: { entries: { name: string; kind: string; note?: string }[] } }
    assert.equal(botRes.group.entries.length, 3)
    assert.equal(botRes.group.entries[2].kind, 'bot')
    assert.equal(botRes.group.entries[2].note, 'Out of office until 2027!')

    // Dynamic 1200x630 Group Roll-Call OG PNG
    const groupPng = await worker.fetch(
      new Request(`http://localhost/api/og/group/${group.id}.png`),
      env,
      ctx,
    )
    assert.equal(groupPng.status, 200)
    assert.equal(groupPng.headers.get('content-type'), 'image/png')
    const gBuf = Buffer.from(await groupPng.arrayBuffer())
    assert.equal(gBuf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.equal(gBuf.readUInt32BE(16), 1200)
    assert.equal(gBuf.readUInt32BE(20), 630)

    // Trophy domain redirects /g/:id and /how-it-works to action domain
    const redirGroup = await worker.fetch(
      new Request(`https://ismadeofmeat.com/g/${group.id}`),
      env,
      ctx,
    )
    assert.equal(redirGroup.status, 302)
    assert.equal(redirGroup.headers.get('location'), `https://botscantboop.com/g/${group.id}`)

    const redirGuide = await worker.fetch(
      new Request('https://ismadeofmeat.com/how-it-works'),
      env,
      ctx,
    )
    assert.equal(redirGuide.status, 302)
    assert.equal(redirGuide.headers.get('location'), 'https://botscantboop.com/how-it-works')

    // GET /api/session restores active 30-min session + latest duel without incrementing total boops
    const sessionRes = await worker.fetch(
      new Request('http://localhost/api/session', {
        headers: { Authorization: `Bearer ${hostScan.token}` },
      }),
      env,
      ctx,
    )
    assert.equal(sessionRes.status, 200)
    const restored = (await sessionRes.json()) as {
      token: string
      boop: { style: string }
      duel: { id: string; greeting?: string } | null
    }
    assert.equal(restored.token, hostScan.token)
    assert.equal(restored.boop.style, 'santa')
    assert.equal(restored.duel?.id, cardDuel.id)
    assert.equal(restored.duel?.greeting, 'Merry Christmas — 100% human!')

    // Claiming a handle automatically provides the default duel sender name when omitted,
    // while explicit empty string still allows anonymous "Someone".
    await worker.fetch(
      postJson(
        'http://localhost/api/claim',
        { handle: 'santa-clause' },
        { Authorization: `Bearer ${hostScan.token}` },
      ),
      env,
      ctx,
    )
    const autoNamed = (await (
      await worker.fetch(
        postJson('http://localhost/api/duel', {}, { Authorization: `Bearer ${hostScan.token}` }),
        env,
        ctx,
      )
    ).json()) as { name: string }
    assert.equal(autoNamed.name, 'santa-clause')

    const explicitAnon = (await (
      await worker.fetch(
        postJson(
          'http://localhost/api/duel',
          { name: '' },
          { Authorization: `Bearer ${hostScan.token}` },
        ),
        env,
        ctx,
      )
    ).json()) as { name: string }
    assert.equal(explicitAnon.name, 'Someone')
  })
})

it('keeps artwork separate from freshness and restricts holiday artwork to seasonal records', async () => {
  const {renderCertificateOgPng} = await import('../worker/og.ts')
  const {availableEditions, selectEdition} = await import('../src/editions.ts')
  const now = Date.UTC(2026,11,25)
  const cert = {handle:'booper', time:now, style:'cat' as const}
  const plain = {...cert,time:Date.UTC(2026,8,25)}
  assert.equal(selectEdition(plain,'holiday'),'prime')
  assert.equal(selectEdition(plain,'constructor'),'prime')
  assert.equal(selectEdition({...plain,createdAt:now},'holiday'),'holiday')
  const images = availableEditions(cert).map(key=>Buffer.from(renderCertificateOgPng(cert,now,key)).toString('base64'))
  assert.equal(new Set(images).size,6)
})

it('stores a bounded greeting with stationery, hides the note in previews and restores it with the session', async () => {
  const { env, ctx } = makeEnv()
  const scan = await worker.fetch(
    postJson('http://localhost/api/boop', { style: 'cat', ms: 980, device: 'card-sender' }),
    env,
    ctx,
  )
  const { token } = (await scan.json()) as { token: string }
  const headers = { Authorization: 'Bearer ' + token }
  const makeCard = (design: string, greeting: string) =>
    worker.fetch(postJson('http://localhost/api/duel', { design, greeting, to: '  Jo  ', name: 'Sam' }, headers), env, ctx)
  assert.equal((await makeCard('constructor', 'Hello')).status, 400)
  const note = 'x'.repeat(180)
  const first = (await (await makeCard('sky', note)).json()) as { id: string }
  const session = await worker.fetch(new Request('http://localhost/api/session', { headers }), env, ctx)
  const { duel } = (await session.json()) as { duel: { id: string; greeting: string; card: unknown } }
  assert.equal(duel.id, first.id)
  assert.equal(duel.greeting, note.slice(0, 160))
  assert.deepEqual(duel.card, { design: 'sky', to: 'Jo' })
  const second = (await (await makeCard('sky', 'A surprise')).json()) as { id: string }
  const preview = async (id: string) => {
    const response = await worker.fetch(new Request('http://localhost/api/og/duel/'+id+'.png'), env, ctx)
    assert.equal(response.status, 200)
    return Buffer.from(await response.arrayBuffer())
  }
  assert.deepEqual(await preview(first.id), await preview(second.id))
})

it('tracks multiple sent and received challenges with target labels, responder names, and batch lookup', async () => {
  const { env, sqlite, ctx } = makeEnv()

  const sender = (await (
    await worker.fetch(
      postJson('http://localhost/api/boop', { style: 'cat', ms: 1200, device: 'tracker-sender' }),
      env,
      ctx,
    )
  ).json()) as { token: string }
  const senderAuth = { Authorization: 'Bearer ' + sender.token }

  const d1 = (await (
    await worker.fetch(
      postJson(
        'http://localhost/api/duel',
        { name: 'Naval', target: 'Priya', greeting: 'Bet you can’t beat my time!' },
        senderAuth,
      ),
      env,
      ctx,
    )
  ).json()) as { id: string; target?: string; expires?: number; createdAt?: number }
  assert.equal(d1.target, 'Priya')
  assert.ok((d1.expires ?? 0) > Date.now())
  assert.ok((d1.createdAt ?? 0) > 0)

  const d2 = (await (
    await worker.fetch(
      postJson('http://localhost/api/duel', { name: 'Naval', target: 'Sam' }, senderAuth),
      env,
      ctx,
    )
  ).json()) as { id: string }

  // Priya replies with her name and a faster time
  const replyRes = (await (
    await worker.fetch(
      postJson('http://localhost/api/boop', {
        style: 'bell',
        ms: 850,
        device: 'tracker-priya',
        duel: d1.id,
        name: 'Priya',
      }),
      env,
      ctx,
    )
  ).json()) as { token: string; duel?: { id: string; replyName?: string } }
  assert.equal(replyRes.duel?.id, d1.id)
  assert.equal(replyRes.duel?.replyName, 'Priya')

  // Sender's /api/duels lists both sent duels (one replied with replyName, one waiting)
  const senderHistory = (await (
    await worker.fetch(new Request('http://localhost/api/duels', { headers: senderAuth }), env, ctx)
  ).json()) as { sent: { id: string; replyName?: string; target?: string }[]; received: unknown[] }
  assert.equal(senderHistory.sent.length, 2)
  assert.equal(senderHistory.received.length, 0)
  const repliedItem = senderHistory.sent.find((d) => d.id === d1.id)
  assert.equal(repliedItem?.replyName, 'Priya')
  assert.equal(repliedItem?.target, 'Priya')

  // Priya's /api/duels lists the duel she answered under received
  const priyaHistory = (await (
    await worker.fetch(
      new Request('http://localhost/api/duels', {
        headers: { Authorization: 'Bearer ' + replyRes.token },
      }),
      env,
      ctx,
    )
  ).json()) as { sent: unknown[]; received: { id: string; name: string; replyName?: string }[] }
  assert.equal(priyaHistory.sent.length, 0)
  assert.equal(priyaHistory.received.length, 1)
  assert.equal(priyaHistory.received[0].id, d1.id)
  assert.equal(priyaHistory.received[0].name, 'Naval')
  assert.equal(priyaHistory.received[0].replyName, 'Priya')

  // Batch lookup returns only active non-expired duels
  sqlite.prepare('UPDATE duels SET expires = ? WHERE id = ?').run(Date.now() - 1000, d2.id)
  const lookup = (await (
    await worker.fetch(
      new Request(`http://localhost/api/duels/lookup?ids=${d1.id},${d2.id},missing999`),
      env,
      ctx,
    )
  ).json()) as { duels: { id: string }[] }
  assert.deepEqual(
    lookup.duels.map((d) => d.id),
    [d1.id],
  )

  // Cross-device ownership detection on GET /api/duel/:id and cancel endpoint for unanswered duels
  const d3 = (await (
    await worker.fetch(
      postJson('http://localhost/api/duel', { name: 'Naval', target: 'Alex' }, senderAuth),
      env,
      ctx,
    )
  ).json()) as { id: string }

  const asOwner = (await (
    await worker.fetch(new Request(`http://localhost/api/duel/${d3.id}`, { headers: senderAuth }), env, ctx)
  ).json()) as { mine?: boolean }
  assert.equal(asOwner.mine, true)

  const asStranger = (await (
    await worker.fetch(new Request(`http://localhost/api/duel/${d3.id}`), env, ctx)
  ).json()) as { mine?: boolean }
  assert.equal(asStranger.mine, undefined)

  // Cannot cancel an already-answered duel
  const cancelAnswered = await worker.fetch(
    postJson(`http://localhost/api/duel/${d1.id}/cancel`, {}, senderAuth),
    env,
    ctx,
  )
  assert.equal(cancelAnswered.status, 404)

  // Non-owner cannot cancel someone else's waiting duel
  const cancelOther = await worker.fetch(
    postJson(
      `http://localhost/api/duel/${d3.id}/cancel`,
      {},
      { Authorization: 'Bearer ' + replyRes.token },
    ),
    env,
    ctx,
  )
  assert.equal(cancelOther.status, 404)

  // Owner can cancel their waiting duel and it disappears immediately
  const cancelOk = await worker.fetch(
    postJson(`http://localhost/api/duel/${d3.id}/cancel`, {}, senderAuth),
    env,
    ctx,
  )
  assert.equal(cancelOk.status, 200)
  const afterCancel = await worker.fetch(new Request(`http://localhost/api/duel/${d3.id}`), env, ctx)
  assert.equal(afterCancel.status, 404)

  // Group races are included in /api/duels and /api/groups/lookup
  const race = (await (
    await worker.fetch(
      postJson('http://localhost/api/group', { name: 'Naval', title: 'Friday Sprint' }, senderAuth),
      env,
      ctx,
    )
  ).json()) as { id: string }

  const withGroups = (await (
    await worker.fetch(new Request('http://localhost/api/duels', { headers: senderAuth }), env, ctx)
  ).json()) as { groups: { id: string; title: string }[] }
  assert.equal(withGroups.groups.length, 1)
  assert.equal(withGroups.groups[0].id, race.id)

  const gLookup = (await (
    await worker.fetch(new Request(`http://localhost/api/groups/lookup?ids=${race.id},missing`), env, ctx)
  ).json()) as { groups: { id: string }[] }
  assert.deepEqual(
    gLookup.groups.map((g) => g.id),
    [race.id],
  )
})
