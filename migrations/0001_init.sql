-- 아기 사진첩 초기 스키마
-- media_kind: 지금은 photo. video 는 나중에 같은 테이블에 올립니다.

CREATE TABLE IF NOT EXISTS photos (
  id TEXT PRIMARY KEY,
  media_kind TEXT NOT NULL DEFAULT 'photo',
  status TEXT NOT NULL DEFAULT 'pending',
  uploader_name TEXT NOT NULL,
  uploaded_at TEXT NOT NULL,
  taken_at TEXT,
  taken_date TEXT NOT NULL,
  memo TEXT,
  display_key TEXT,
  thumb_key TEXT,
  original_key TEXT,
  display_bytes INTEGER NOT NULL DEFAULT 0,
  thumb_bytes INTEGER NOT NULL DEFAULT 0,
  original_bytes INTEGER NOT NULL DEFAULT 0,
  width INTEGER,
  height INTEGER,
  display_content_type TEXT,
  thumb_content_type TEXT,
  original_content_type TEXT,
  display_pruned_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_photos_ready_taken ON photos (status, taken_at, id);
CREATE INDEX IF NOT EXISTS idx_photos_taken_date ON photos (taken_date);
CREATE INDEX IF NOT EXISTS idx_photos_uploaded ON photos (uploaded_at);

CREATE TABLE IF NOT EXISTS likes (
  photo_id TEXT NOT NULL,
  liker_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (photo_id, liker_name)
);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  photo_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_comments_photo ON comments (photo_id, created_at);

CREATE TABLE IF NOT EXISTS upload_log (
  id TEXT PRIMARY KEY,
  photo_id TEXT,
  uploader_name TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_upload_log_created ON upload_log (created_at, id);
