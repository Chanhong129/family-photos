-- 기기별 소유와 관리자. device_id 가 없는 예전 행은 관리자만 고칩니다.

CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  nickname TEXT,
  is_admin INTEGER NOT NULL DEFAULT 0,
  revoked INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

ALTER TABLE photos ADD COLUMN device_id TEXT;
ALTER TABLE comments ADD COLUMN device_id TEXT;
ALTER TABLE likes ADD COLUMN device_id TEXT;

CREATE INDEX IF NOT EXISTS idx_photos_device ON photos (device_id);
