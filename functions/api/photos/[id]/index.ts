import { requireOwnerOrAdmin } from "../../../_lib/access";
import { api, clip, isId, json, one } from "../../../_lib/http";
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
  let body: { memo?: string; editorName?: string } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "메모를 읽어내지 못했어요." }, 400);
  }
  const denied = await requireOwnerOrAdmin(env, request, photo.device_id ?? null);
  if (denied) return denied;
  const memo = clip(body.memo, 140);
  const editor = clip(body.editorName, 40) || "가족";
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(`UPDATE photos SET memo = ? WHERE id = ?`).bind(memo || null, id),
    env.DB.prepare(
      `INSERT INTO upload_log (id, photo_id, uploader_name, action, detail, created_at)
       VALUES (?, ?, ?, 'memo_edit', ?, ?)`,
    ).bind(crypto.randomUUID(), id, editor, JSON.stringify({ memo, before: photo.memo }), now),
  ]);
  return json({ ok: true, memo: memo || null });
});

export const onRequestDelete = api(async ({ params, env, request }) => {
  const id = one(params.id);
  const photo = await getPhoto(env, id);
  if (!photo || photo.status !== "ready") return json({ error: "사진을 찾지 못했어요." }, 404);
  const denied = await requireOwnerOrAdmin(env, request, photo.device_id ?? null);
  if (denied) return denied;
  const by = clip(new URL(request.url).searchParams.get("by") ?? "", 40) || "가족";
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
