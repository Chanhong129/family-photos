import { api, decodeCursor, encodeCursor, isId, json } from "../_lib/http";

export const onRequestGet = api(async ({ request, env }) => {
  const url = new URL(request.url);
  const limitRaw = Number(url.searchParams.get("limit") ?? "40");
  const limit = Number.isFinite(limitRaw) ? Math.min(80, Math.max(1, Math.floor(limitRaw))) : 40;
  const cursorRaw = url.searchParams.get("cursor");
  const cursor = cursorRaw ? decodeCursor(cursorRaw) : null;
  if (cursorRaw && (!cursor || !isId(cursor.b))) return json({ error: "다음 기록을 열지 못했어요." }, 400);
  const rows = await env.DB.prepare(
    `SELECT l.id, l.photo_id, l.uploader_name, l.action, l.detail, l.created_at,
            CASE WHEN p.thumb_key IS NOT NULL THEN 1 ELSE 0 END AS has_thumb,
            p.taken_date AS taken_date
     FROM upload_log l
     LEFT JOIN photos p ON p.id = l.photo_id AND p.status = 'ready'
     WHERE (
       ?1 IS NULL
       OR l.created_at < ?1
       OR (l.created_at = ?1 AND l.id < ?2)
     )
     ORDER BY l.created_at DESC, l.id DESC
     LIMIT ?3`,
  )
    .bind(cursor?.a ?? null, cursor?.b ?? null, limit)
    .all<{
      id: string;
      photo_id: string | null;
      uploader_name: string;
      action: string;
      detail: string | null;
      created_at: string;
      has_thumb: number;
      taken_date: string | null;
    }>();
  const items = (rows.results ?? []).map((row) => ({
    id: row.id,
    photoId: row.photo_id,
    uploaderName: row.uploader_name,
    action: row.action,
    detail: row.detail,
    createdAt: row.created_at,
    hasThumb: Number(row.has_thumb) === 1,
    takenDate: row.taken_date,
  }));
  const last = (rows.results ?? []).at(-1);
  const nextCursor = (rows.results ?? []).length === limit && last ? encodeCursor(last.created_at, last.id) : null;
  return json({ items, nextCursor });
});
