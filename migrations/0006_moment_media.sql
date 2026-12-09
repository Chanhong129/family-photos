-- 첫 순간은 사진 한 장 또는 짧은 영상 하나를 가질 수 있습니다.
-- 앨범 사진 올리기에는 영상을 받지 않습니다.

ALTER TABLE milestones ADD COLUMN media_kind TEXT;
ALTER TABLE milestones ADD COLUMN media_key TEXT;
ALTER TABLE milestones ADD COLUMN poster_key TEXT;
ALTER TABLE milestones ADD COLUMN media_content_type TEXT;
ALTER TABLE milestones ADD COLUMN media_bytes INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS milestone_likes (
  milestone_id TEXT NOT NULL,
  liker_name TEXT NOT NULL,
  member_id TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (milestone_id, liker_name)
);

CREATE TABLE IF NOT EXISTS milestone_comments (
  id TEXT PRIMARY KEY,
  milestone_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  member_id TEXT,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_milestone_comments ON milestone_comments (milestone_id, created_at);
