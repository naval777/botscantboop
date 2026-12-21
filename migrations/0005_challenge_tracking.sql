-- Track optional challenge recipient label, responder name, and responder passkey owner for 7-day My Challenges history.
ALTER TABLE duels ADD COLUMN target TEXT;
ALTER TABLE duels ADD COLUMN reply_name TEXT;
ALTER TABLE duels ADD COLUMN reply_owner TEXT;
CREATE INDEX IF NOT EXISTS idx_duels_reply_owner ON duels (reply_owner);
