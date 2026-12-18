-- Bots Can't Boop × Department of Ambient Meat
-- D1 initial schema and operational indexes

CREATE TABLE IF NOT EXISTS stats (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  total INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO stats (id, total) VALUES (1, 0);

CREATE TABLE IF NOT EXISTS passkeys (
  id TEXT PRIMARY KEY,
  publicKey BLOB NOT NULL,
  counter INTEGER NOT NULL DEFAULT 0,
  transports TEXT,
  created_at INTEGER NOT NULL DEFAULT 0,
  last_used_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS challenges (
  id TEXT PRIMARY KEY,
  challenge TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('create', 'get')),
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_challenges_expires ON challenges (expires);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  boop TEXT NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions (expires);
CREATE INDEX IF NOT EXISTS idx_sessions_owner ON sessions (owner);

CREATE TABLE IF NOT EXISTS handles (
  handle TEXT PRIMARY KEY,
  owner TEXT NOT NULL UNIQUE,
  time INTEGER NOT NULL,
  style TEXT NOT NULL DEFAULT 'cat',
  did TEXT,
  total_boops INTEGER NOT NULL DEFAULT 1,
  best_reflex_ms INTEGER,
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_handles_owner ON handles (owner);

CREATE TABLE IF NOT EXISTS duels (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT 'Someone',
  sender TEXT NOT NULL,
  reply TEXT,
  note TEXT,
  expires INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_duels_expires ON duels (expires);
CREATE INDEX IF NOT EXISTS idx_duels_owner ON duels (owner);

CREATE TABLE IF NOT EXISTS limits (
  bucket TEXT PRIMARY KEY,
  uses INTEGER NOT NULL DEFAULT 1,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_limits_expires ON limits (expires);
