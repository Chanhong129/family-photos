-- 올린 사람이 고른 아이콘과 파스텔 색. 없으면 앱이 이름으로 기본값을 정합니다.
CREATE TABLE IF NOT EXISTS uploader_avatars (
  name TEXT PRIMARY KEY,
  icon TEXT NOT NULL,
  color TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
