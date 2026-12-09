import { api, json } from "../_lib/http";

export const onRequestGet = api(async ({ request, env }) => {
  const month = new URL(request.url).searchParams.get("month") ?? "";
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return json({ error: "월 형식이 이상해요." }, 400);
  const year = Number(match[1]);
  const mo = Number(match[2]);
  if (mo < 1 || mo > 12 || year < 2000 || year > 2100) return json({ error: "월 형식이 이상해요." }, 400);
  const start = `${year}-${String(mo).padStart(2, "0")}-01`;
  const nextYear = mo === 12 ? year + 1 : year;
  const nextMonth = mo === 12 ? 1 : mo + 1;
  const end = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`;
  const rows = await env.DB.prepare(
    `SELECT taken_date AS date,
            COUNT(*) AS count,
            (
              SELECT p1.id FROM photos p1
              WHERE p1.taken_date = photos.taken_date
                AND p1.status = 'ready'
                AND p1.thumb_key IS NOT NULL
                AND (
                  CASE WHEN p1.batch_id IS NOT NULL AND trim(p1.batch_id) != '' THEN trim(p1.batch_id)
                       ELSE 'g:' || CASE WHEN p1.member_id IS NOT NULL AND trim(p1.member_id) != '' THEN trim(p1.member_id) ELSE trim(p1.uploader_name) END || ':' || trim(p1.taken_date)
                  END
                ) = (
                  SELECT CASE WHEN p2.batch_id IS NOT NULL AND trim(p2.batch_id) != '' THEN trim(p2.batch_id)
                              ELSE 'g:' || CASE WHEN p2.member_id IS NOT NULL AND trim(p2.member_id) != '' THEN trim(p2.member_id) ELSE trim(p2.uploader_name) END || ':' || trim(p2.taken_date)
                         END
                  FROM photos p2
                  WHERE p2.taken_date = photos.taken_date
                    AND p2.status = 'ready'
                    AND p2.thumb_key IS NOT NULL
                  ORDER BY p2.taken_at DESC, p2.id DESC
                  LIMIT 1
                )
              ORDER BY p1.taken_at ASC, p1.id ASC
              LIMIT 1
            ) AS thumb_photo_id
     FROM photos
     WHERE status = 'ready' AND taken_date >= ? AND taken_date < ?
     GROUP BY taken_date
     ORDER BY taken_date ASC`,
  )
    .bind(start, end)
    .all<{ date: string; count: number; thumb_photo_id: string | null }>();
  return json({
    month: `${year}-${String(mo).padStart(2, "0")}`,
    days: (rows.results ?? []).map((row) => ({
      date: row.date,
      count: Number(row.count),
      thumbPhotoId: row.thumb_photo_id,
    })),
  });
});
