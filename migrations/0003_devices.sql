-- 구성원과 세션. 관리자는 구성원이 아니라, 관리자 암호로 연 세션입니다.
-- member_id 가 비어 있는 예전 행은 올린 사람 이름이 같은 구성원의 것이고, 그런 구성원이 없으면 관리자 세션만 고칩니다.

CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  member_id TEXT NOT NULL,
  device_label TEXT,
  is_admin INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  revoked INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_sessions_member ON sessions (member_id);

CREATE TABLE IF NOT EXISTS code_attempts (
  device_label TEXT PRIMARY KEY,
  failures INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT
);

ALTER TABLE photos ADD COLUMN member_id TEXT;
ALTER TABLE comments ADD COLUMN member_id TEXT;
ALTER TABLE likes ADD COLUMN member_id TEXT;

CREATE INDEX IF NOT EXISTS idx_photos_member ON photos (member_id);
