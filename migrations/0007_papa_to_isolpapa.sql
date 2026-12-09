-- 올린 사람 이름이 '아빠'인 사진·댓글·좋아요를 구성원 '이솔파파'에 붙입니다.
-- 그 구성원이 없으면 아무 것도 바꾸지 않습니다. 다른 이름은 건드리지 않습니다.
-- 다시 실행하면 이미 '이솔파파'라서 같은 행을 다시 고르지 않습니다.

UPDATE photos
SET uploader_name = '이솔파파',
    member_id = (SELECT id FROM members WHERE name = '이솔파파'),
    batch_id = 'g:' || (SELECT id FROM members WHERE name = '이솔파파') || ':' || trim(taken_date)
WHERE trim(uploader_name) = '아빠'
  AND taken_date IS NOT NULL
  AND trim(taken_date) != ''
  AND EXISTS (SELECT 1 FROM members WHERE name = '이솔파파');

UPDATE comments
SET author_name = '이솔파파',
    member_id = (SELECT id FROM members WHERE name = '이솔파파')
WHERE trim(author_name) = '아빠'
  AND EXISTS (SELECT 1 FROM members WHERE name = '이솔파파');

DELETE FROM likes
WHERE rowid IN (
  SELECT l.rowid FROM likes l
  WHERE trim(l.liker_name) = '아빠'
    AND EXISTS (
      SELECT 1 FROM likes k
      WHERE k.photo_id = l.photo_id AND k.liker_name = '이솔파파'
    )
)
AND EXISTS (SELECT 1 FROM members WHERE name = '이솔파파');

UPDATE likes
SET liker_name = '이솔파파',
    member_id = (SELECT id FROM members WHERE name = '이솔파파')
WHERE trim(liker_name) = '아빠'
  AND EXISTS (SELECT 1 FROM members WHERE name = '이솔파파');

DELETE FROM milestone_likes
WHERE rowid IN (
  SELECT l.rowid FROM milestone_likes l
  WHERE trim(l.liker_name) = '아빠'
    AND EXISTS (
      SELECT 1 FROM milestone_likes k
      WHERE k.milestone_id = l.milestone_id AND k.liker_name = '이솔파파'
    )
)
AND EXISTS (SELECT 1 FROM members WHERE name = '이솔파파');

UPDATE milestone_likes
SET liker_name = '이솔파파',
    member_id = (SELECT id FROM members WHERE name = '이솔파파')
WHERE trim(liker_name) = '아빠'
  AND EXISTS (SELECT 1 FROM members WHERE name = '이솔파파');

UPDATE milestone_comments
SET author_name = '이솔파파',
    member_id = (SELECT id FROM members WHERE name = '이솔파파')
WHERE trim(author_name) = '아빠'
  AND EXISTS (SELECT 1 FROM members WHERE name = '이솔파파');

UPDATE upload_log
SET uploader_name = '이솔파파'
WHERE trim(uploader_name) = '아빠'
  AND EXISTS (SELECT 1 FROM members WHERE name = '이솔파파');
