-- 기기 설명에 모델 힌트를 쓰고, 대략적인 접속 위치(도시·통신사)를 남깁니다.
-- 위치는 Cloudflare 요청의 도시 수준이며, 최근 서로 다른 몇 곳만 보관합니다.

ALTER TABLE devices ADD COLUMN model TEXT;
ALTER TABLE devices ADD COLUMN platform TEXT;
ALTER TABLE devices ADD COLUMN location_label TEXT;
ALTER TABLE devices ADD COLUMN location_city TEXT;
ALTER TABLE devices ADD COLUMN location_region TEXT;
ALTER TABLE devices ADD COLUMN location_country TEXT;
ALTER TABLE devices ADD COLUMN location_org TEXT;
ALTER TABLE devices ADD COLUMN location_at TEXT;
ALTER TABLE devices ADD COLUMN locations TEXT;
