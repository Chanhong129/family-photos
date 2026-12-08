-- 묶음은 올린 사람(구성원 번호, 없으면 이름)과 찍은 날짜입니다.
-- 같은 식은 PhotoGroups.Key 와 같습니다. 다시 실행해도 같은 값이 됩니다.

UPDATE photos
SET batch_id = 'g:' || CASE
    WHEN member_id IS NOT NULL AND trim(member_id) != '' THEN trim(member_id)
    ELSE trim(uploader_name)
  END || ':' || trim(taken_date)
WHERE taken_date IS NOT NULL AND trim(taken_date) != '';
