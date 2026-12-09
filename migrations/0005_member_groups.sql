-- 예전 사진은 구성원 번호가 비어 묶음 키가 이름입니다. 새 사진은 구성원 번호입니다.
-- 이름이 아직 구성원인 사진만 번호를 채웁니다. 그 이름의 구성원이 없으면 그대로 둡니다.
-- 예를 들어 '아빠' 사진만 있고 그 이름의 구성원이 없으면 다른 사람과 합치지 않습니다.
-- 묶음 키는 0004와 같은 식입니다. 다시 실행해도 같은 값이 됩니다.

UPDATE photos
SET member_id = (
  SELECT m.id FROM members m WHERE m.name = photos.uploader_name
)
WHERE member_id IS NULL
  AND EXISTS (
    SELECT 1 FROM members m WHERE m.name = photos.uploader_name
  );

UPDATE photos
SET batch_id = 'g:' || CASE
    WHEN member_id IS NOT NULL AND trim(member_id) != '' THEN trim(member_id)
    ELSE trim(uploader_name)
  END || ':' || trim(taken_date)
WHERE taken_date IS NOT NULL AND trim(taken_date) != '';
