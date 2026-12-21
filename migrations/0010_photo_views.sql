-- 사진을 열어 본 기록. 같은 구성원이 5분 안에 같은 사진을 다시 보면 한 번만 셉니다.

CREATE TABLE IF NOT EXISTS photo_views (
  id TEXT PRIMARY KEY,
  photo_id TEXT NOT NULL,
  viewer_name TEXT NOT NULL,
  member_id TEXT,
  viewed_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_photo_views_photo ON photo_views (photo_id, viewed_at);
CREATE INDEX IF NOT EXISTS idx_photo_views_member ON photo_views (member_id, photo_id, viewed_at);
CREATE INDEX IF NOT EXISTS idx_photo_views_viewed ON photo_views (viewed_at);
