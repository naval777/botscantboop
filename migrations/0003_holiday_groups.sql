-- Holiday card greetings on duels + Group Chat Roll-Call (/g/:id)
ALTER TABLE duels ADD COLUMN greeting TEXT;

CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  title TEXT NOT NULL,
  host_name TEXT NOT NULL DEFAULT 'Someone',
  greeting TEXT,
  style TEXT NOT NULL DEFAULT 'santa',
  expires INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_groups_expires ON groups (expires);
CREATE INDEX IF NOT EXISTS idx_groups_owner ON groups (owner);

CREATE TABLE IF NOT EXISTS group_entries (
  group_id TEXT NOT NULL,
  owner TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT 'Someone',
  style TEXT NOT NULL DEFAULT 'cat',
  ms INTEGER NOT NULL DEFAULT 0,
  time INTEGER NOT NULL,
  kind TEXT NOT NULL DEFAULT 'boop' CHECK (kind IN ('boop', 'bot')),
  note TEXT,
  PRIMARY KEY (group_id, owner)
);
CREATE INDEX IF NOT EXISTS idx_group_entries_group ON group_entries (group_id, kind, ms);
