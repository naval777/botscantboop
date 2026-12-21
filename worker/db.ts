import { DAY_MS, HOUR_MS, reject } from './types.ts'

const BASE_SCHEMA = [
  'CREATE TABLE IF NOT EXISTS stats (id INTEGER PRIMARY KEY CHECK (id = 1), total INTEGER NOT NULL DEFAULT 0)',
  'INSERT OR IGNORE INTO stats (id, total) VALUES (1, 0)',
  'CREATE TABLE IF NOT EXISTS passkeys (id TEXT PRIMARY KEY, publicKey BLOB NOT NULL, counter INTEGER NOT NULL DEFAULT 0, transports TEXT, created_at INTEGER NOT NULL DEFAULT 0, last_used_at INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS challenges (id TEXT PRIMARY KEY, challenge TEXT NOT NULL, kind TEXT NOT NULL, expires INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS idx_challenges_expires ON challenges (expires)',
  'CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, owner TEXT NOT NULL, boop TEXT NOT NULL, expires INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions (expires)',
  'CREATE INDEX IF NOT EXISTS idx_sessions_owner ON sessions (owner)',
  "CREATE TABLE IF NOT EXISTS handles (handle TEXT PRIMARY KEY, owner TEXT NOT NULL UNIQUE, time INTEGER NOT NULL, style TEXT NOT NULL DEFAULT 'cat', did TEXT, profile_url TEXT, total_boops INTEGER NOT NULL DEFAULT 1, best_reflex_ms INTEGER, created_at INTEGER NOT NULL DEFAULT 0)",
  'CREATE INDEX IF NOT EXISTS idx_handles_owner ON handles (owner)',
  "CREATE TABLE IF NOT EXISTS duels (id TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL DEFAULT 'Someone', target TEXT, greeting TEXT, card TEXT, sender TEXT NOT NULL, reply TEXT, reply_name TEXT, reply_owner TEXT, note TEXT, expires INTEGER NOT NULL, created_at INTEGER NOT NULL DEFAULT 0)",
  'CREATE INDEX IF NOT EXISTS idx_duels_expires ON duels (expires)',
  'CREATE INDEX IF NOT EXISTS idx_duels_owner ON duels (owner)',
  "CREATE TABLE IF NOT EXISTS groups (id TEXT PRIMARY KEY, owner TEXT NOT NULL, title TEXT NOT NULL, host_name TEXT NOT NULL DEFAULT 'Someone', greeting TEXT, style TEXT NOT NULL DEFAULT 'santa', expires INTEGER NOT NULL, created_at INTEGER NOT NULL DEFAULT 0)",
  'CREATE INDEX IF NOT EXISTS idx_groups_expires ON groups (expires)',
  'CREATE INDEX IF NOT EXISTS idx_groups_owner ON groups (owner)',
  "CREATE TABLE IF NOT EXISTS group_entries (group_id TEXT NOT NULL, owner TEXT NOT NULL, name TEXT NOT NULL DEFAULT 'Someone', style TEXT NOT NULL DEFAULT 'cat', ms INTEGER NOT NULL DEFAULT 0, time INTEGER NOT NULL, kind TEXT NOT NULL DEFAULT 'boop', note TEXT, PRIMARY KEY (group_id, owner))",
  'CREATE INDEX IF NOT EXISTS idx_group_entries_group ON group_entries (group_id, kind, ms)',
  'CREATE TABLE IF NOT EXISTS limits (bucket TEXT PRIMARY KEY, uses INTEGER NOT NULL DEFAULT 1, expires INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS idx_limits_expires ON limits (expires)',
]

type ColumnRow = { name: string }

// Idempotent bootstrapper that also auto-upgrades pre-migration local D1 tables.
export async function initializeDb(db: D1Database): Promise<void> {
  await db.batch(BASE_SCHEMA.map((sql) => db.prepare(sql)))

  const [passkeyCols, handleCols, duelCols] = await db.batch<ColumnRow>([
    db.prepare('PRAGMA table_info(passkeys)'),
    db.prepare('PRAGMA table_info(handles)'),
    db.prepare('PRAGMA table_info(duels)'),
  ])

  const has = (res: D1Result<ColumnRow>, col: string) =>
    (res.results || []).some((r) => r.name === col)

  const upgrades: D1PreparedStatement[] = []

  if (!has(passkeyCols, 'transports')) {
    upgrades.push(db.prepare('ALTER TABLE passkeys ADD COLUMN transports TEXT'))
  }
  if (!has(passkeyCols, 'created_at')) {
    upgrades.push(db.prepare('ALTER TABLE passkeys ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0'))
  }
  if (!has(passkeyCols, 'last_used_at')) {
    upgrades.push(
      db.prepare('ALTER TABLE passkeys ADD COLUMN last_used_at INTEGER NOT NULL DEFAULT 0'),
    )
  }

  if (!has(handleCols, 'profile_url')) {
    upgrades.push(db.prepare('ALTER TABLE handles ADD COLUMN profile_url TEXT'))
  }
  if (!has(handleCols, 'total_boops')) {
    upgrades.push(
      db.prepare('ALTER TABLE handles ADD COLUMN total_boops INTEGER NOT NULL DEFAULT 1'),
    )
  }
  if (!has(handleCols, 'best_reflex_ms')) {
    upgrades.push(db.prepare('ALTER TABLE handles ADD COLUMN best_reflex_ms INTEGER'))
  }
  if (!has(handleCols, 'created_at')) {
    upgrades.push(
      db.prepare('ALTER TABLE handles ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0'),
      db.prepare('UPDATE handles SET created_at = time WHERE created_at = 0'),
    )
  }

  if (!has(duelCols, 'card')) {
    upgrades.push(db.prepare('ALTER TABLE duels ADD COLUMN card TEXT'))
  }
  if (!has(duelCols, 'greeting')) {
    upgrades.push(db.prepare('ALTER TABLE duels ADD COLUMN greeting TEXT'))
  }
  if (!has(duelCols, 'created_at')) {
    upgrades.push(db.prepare('ALTER TABLE duels ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0'))
  }
  if (!has(duelCols, 'target')) {
    upgrades.push(db.prepare('ALTER TABLE duels ADD COLUMN target TEXT'))
  }
  if (!has(duelCols, 'reply_name')) {
    upgrades.push(db.prepare('ALTER TABLE duels ADD COLUMN reply_name TEXT'))
  }
  if (!has(duelCols, 'reply_owner')) {
    upgrades.push(db.prepare('ALTER TABLE duels ADD COLUMN reply_owner TEXT'))
  }

  if (upgrades.length > 0) {
    await db.batch(upgrades)
  }
  await db.prepare('CREATE INDEX IF NOT EXISTS idx_duels_reply_owner ON duels (reply_owner)').run()
}

const bucketForWindow = (key: string, windowMs: number, now: number) => {
  const slot = Math.floor(now / windowMs)
  return { bucket: `${key}:${slot}`, expires: (slot + 1) * windowMs }
}

export async function peekLimit(
  db: D1Database,
  key: string,
  max: number,
  windowMs = DAY_MS,
  message = 'Daily limit reached. Give that finger a rest until tomorrow!',
  now = Date.now(),
): Promise<void> {
  const { bucket } = bucketForWindow(key, windowMs, now)
  const uses = await db
    .prepare('SELECT uses FROM limits WHERE bucket = ? AND expires > ?')
    .bind(bucket, now)
    .first<number>('uses')
  if ((uses ?? 0) >= max) reject(message, 429)
}

export async function consumeLimit(
  db: D1Database,
  key: string,
  max: number,
  windowMs = DAY_MS,
  message = 'Daily limit reached. Give that finger a rest until tomorrow!',
  now = Date.now(),
): Promise<void> {
  const { bucket, expires } = bucketForWindow(key, windowMs, now)
  const res = await db
    .prepare(
      'INSERT INTO limits (bucket, uses, expires) VALUES (?, 1, ?) ON CONFLICT(bucket) DO UPDATE SET uses = CASE WHEN limits.expires <= ? THEN 1 ELSE limits.uses + 1 END, expires = excluded.expires WHERE limits.expires <= ? OR limits.uses < ?',
    )
    .bind(bucket, expires, now, now, max)
    .run()
  if (!res.meta.changes) reject(message, 429)
}

export async function consumeHourlyLimit(
  db: D1Database,
  key: string,
  max: number,
  now = Date.now(),
): Promise<void> {
  await consumeLimit(
    db,
    key,
    max,
    HOUR_MS,
    'Too many attempts right now. Try again later.',
    now,
  )
}

export type CleanupStats = {
  challenges: number
  sessions: number
  duels: number
  groups: number
  groupEntries: number
  limits: number
}

export async function cleanupExpired(db: D1Database, now = Date.now()): Promise<CleanupStats> {
  const [challenges, sessions, duels, groupEntries, groups, limits] = await db.batch([
    db.prepare('DELETE FROM challenges WHERE expires < ?').bind(now),
    db.prepare('DELETE FROM sessions WHERE expires < ?').bind(now),
    db.prepare('DELETE FROM duels WHERE expires < ?').bind(now),
    db.prepare(
      'DELETE FROM group_entries WHERE group_id IN (SELECT id FROM groups WHERE expires < ?)',
    ).bind(now),
    db.prepare('DELETE FROM groups WHERE expires < ?').bind(now),
    db.prepare('DELETE FROM limits WHERE expires < ?').bind(now),
  ])
  return {
    challenges: challenges.meta.changes ?? 0,
    sessions: sessions.meta.changes ?? 0,
    duels: duels.meta.changes ?? 0,
    groups: groups.meta.changes ?? 0,
    groupEntries: groupEntries.meta.changes ?? 0,
    limits: limits.meta.changes ?? 0,
  }
}
