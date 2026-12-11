-- 묶음 안 사진 순서. 비어 있으면 찍은 시각 순을 그대로 씁니다.
ALTER TABLE photos ADD COLUMN sort_order INTEGER;
