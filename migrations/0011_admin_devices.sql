-- 기기마다 고정 번호, 지금 쓰는 이름, 첫 접속과 최근 접속을 남깁니다.
-- 예전 사진·댓글·좋아요·조회는 이름만 있어서 device_id 가 비어 있습니다.
-- 이번 배포 뒤에 남는 기록부터 기기 번호를 적습니다.

CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL,
  user_agent TEXT,
  description TEXT NOT NULL,
  first_seen_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_devices_member ON devices (member_id);
CREATE INDEX IF NOT EXISTS idx_devices_last_seen ON devices (last_seen_at);

INSERT OR IGNORE INTO devices (id, member_id, user_agent, description, first_seen_at, last_seen_at)
SELECT s.device_label, s.member_id, NULL, '알 수 없는 기기', MIN(s.created_at), MAX(s.last_seen_at)
FROM sessions s
JOIN (
  SELECT device_label, MAX(last_seen_at) AS last_seen_at
  FROM sessions
  WHERE revoked = 0
    AND device_label IS NOT NULL
    AND device_label != 'unknown'
  GROUP BY device_label
) latest ON latest.device_label = s.device_label AND latest.last_seen_at = s.last_seen_at
WHERE s.revoked = 0
  AND s.device_label IS NOT NULL
  AND s.device_label != 'unknown'
GROUP BY s.device_label;

ALTER TABLE photos ADD COLUMN device_id TEXT;
ALTER TABLE comments ADD COLUMN device_id TEXT;
ALTER TABLE likes ADD COLUMN device_id TEXT;
ALTER TABLE photo_views ADD COLUMN device_id TEXT;
ALTER TABLE milestone_comments ADD COLUMN device_id TEXT;
ALTER TABLE milestone_likes ADD COLUMN device_id TEXT;

CREATE INDEX IF NOT EXISTS idx_photos_device ON photos (device_id);
CREATE INDEX IF NOT EXISTS idx_comments_device ON comments (device_id);
CREATE INDEX IF NOT EXISTS idx_likes_device ON likes (device_id);
CREATE INDEX IF NOT EXISTS idx_photo_views_device ON photo_views (device_id);
