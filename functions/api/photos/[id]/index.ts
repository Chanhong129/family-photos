import { canDeletePhoto, requireActor, requireOwner } from "../../../_lib/access";
import { api, clip, isId, json, one, parseTakenDate } from "../../../_lib/http";
import { getPhoto, toPhoto } from "../../../_lib/photos";

export const onRequestGet = api(async ({ params, env, request }) => {
  const id = one(params.id);
  if (!isId(id)) return json({ error: "사진을 찾지 못했어요." }, 404);
  const url = new URL(request.url);
  const liker = clip(url.searchParams.get("liker") ?? "", 40);
  const row = await env.DB.prepare(
    `SELECT p.*,
        (SELECT COUNT(*) FROM likes l WHERE l.photo_id = p.id) AS like_count,
        (SELECT COUNT(*) FROM comments c WHERE c.photo_id = p.id) AS comment_count,
        CASE WHEN EXISTS (
          SELECT 1 FROM likes l WHERE l.photo_id = p.id AND l.liker_name = ?2
        ) THEN 1 ELSE 0 END AS liked_by_me
     FROM photos p
     WHERE p.id = ?1 AND p.status = 'ready'`,
  )
    .bind(id, liker)
    .first<Parameters<typeof toPhoto>[0]>();
  if (!row) return json({ error: "사진을 찾지 못했어요." }, 404);
  return json(toPhoto(row));
});

export const onRequestPatch = api(async ({ params, env, request }) => {
  const id = one(params.id);
  const photo = await getPhoto(env, id);
  if (!photo || photo.status !== "ready") return json({ error: "사진을 찾지 못했어요." }, 404);
  let body: { memo?: string; editorName?: string; takenDate?: string; width?: number; height?: number } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "메모를 읽어내지 못했어요." }, 400);
  }
  const who = await requireOwner(env, request, photo.member_id, photo.uploader_name);
  if (who instanceof Response) return who;
  const memo = clip(body.memo, 140);
  let takenDate = photo.taken_date;
  if (body.takenDate) {
    const parsed = parseTakenDate(body.takenDate);
    if (!parsed) return json({ error: "날짜 형식이 이상해요." }, 400);
    takenDate = parsed;
  }
  const width = numberOrNull(body.width) ?? photo.width;
  const height = numberOrNull(body.height) ?? photo.height;
  const takenAt = shiftDate(photo.taken_at, takenDate);
  const batchId = groupKey(photo.member_id, photo.uploader_name, takenDate);
  const editor = who.name;
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(
      `UPDATE photos SET memo = ?, taken_date = ?, taken_at = ?, batch_id = ?, width = ?, height = ? WHERE id = ?`,
    ).bind(memo || null, takenDate, takenAt, batchId, width, height, id),
    env.DB.prepare(
      `INSERT INTO upload_log (id, photo_id, uploader_name, action, detail, created_at)
       VALUES (?, ?, ?, 'memo_edit', ?, ?)`,
    ).bind(crypto.randomUUID(), id, editor, JSON.stringify({ memo, before: photo.memo, takenDate }), now),
  ]);
  return json({ ok: true, memo: memo || null, takenDate, takenAt, batchId, width, height });
});

function numberOrNull(value: unknown): number | null {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 20000) return null;
  return n;
}

function shiftDate(takenAt: string | null, date: string) {
  if (!takenAt || takenAt.length < 11) return `${date}T12:00:00.000Z`;
  return date + takenAt.slice(10);
}

function groupKey(memberId: string | null, name: string, date: string) {
  const who = memberId && memberId.trim() ? memberId.trim() : (name || "").trim();
  return `g:${who}:${date.trim()}`;
}

export const onRequestDelete = api(async ({ params, env, request }) => {
  const id = one(params.id);
  const photo = await getPhoto(env, id);
  if (!photo || photo.status !== "ready") return json({ error: "사진을 찾지 못했어요." }, 404);
  const who = await requireActor(env, request);
  if (who instanceof Response) return who;
  if (!canDeletePhoto(who, photo.member_id, photo.uploader_name)) {
    return json({ error: "본인이 올린 사진만 지울 수 있어요." }, 403);
  }
  const by = who.name;
  const keys = [photo.display_key, photo.thumb_key, photo.original_key].filter((k): k is string => Boolean(k));
  if (keys.length) await env.PHOTOS.delete(keys);
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM comments WHERE photo_id = ?`).bind(id),
    env.DB.prepare(`DELETE FROM likes WHERE photo_id = ?`).bind(id),
    env.DB.prepare(`DELETE FROM photos WHERE id = ?`).bind(id),
    env.DB.prepare(
      `INSERT INTO upload_log (id, photo_id, uploader_name, action, detail, created_at)
       VALUES (?, ?, ?, 'delete', ?, ?)`,
    ).bind(
      crypto.randomUUID(),
      id,
      by,
      JSON.stringify({ memo: photo.memo, takenDate: photo.taken_date }),
      now,
    ),
  ]);
  return json({ ok: true });
});
