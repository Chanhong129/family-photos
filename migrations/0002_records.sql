-- 한 번에 올린 사진 묶음, 성장, 첫 경험, 가족이 공유하는 설정.

ALTER TABLE photos ADD COLUMN batch_id TEXT;

CREATE INDEX IF NOT EXISTS idx_photos_batch ON photos (batch_id);

CREATE TABLE IF NOT EXISTS growth_entries (
  id TEXT PRIMARY KEY,
  measured_on TEXT NOT NULL,
  height_cm REAL,
  weight_kg REAL,
  head_cm REAL,
  memo TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_growth_date ON growth_entries (measured_on);

CREATE TABLE IF NOT EXISTS milestones (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  happened_on TEXT NOT NULL,
  memo TEXT,
  photo_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_milestones_date ON milestones (happened_on);

CREATE TABLE IF NOT EXISTS family_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT OR IGNORE INTO family_settings (key, value) VALUES ('birth_date', '2026-08-14');
INSERT OR IGNORE INTO family_settings (key, value) VALUES ('child_name', '딸');
