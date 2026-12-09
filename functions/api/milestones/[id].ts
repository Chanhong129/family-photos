import { requireAdmin } from "../../_lib/access";
import { api, clip, isId, json, one, parseTakenDate } from "../../_lib/http";

export const onRequestPatch = api(async ({ params, request, env }) => {
  const denied = await requireAdmin(env, request);
  if (denied instanceof Response) return denied;
  const id = one(params.id);
  if (!isId(id)) return json({ error: "기록을 찾지 못했어요." }, 404);
  const existing = await env.DB.prepare(`SELECT id FROM milestones WHERE id = ?`).bind(id).first();
  if (!existing) return json({ error: "기록을 찾지 못했어요." }, 404);
  let body: { title?: string; happenedOn?: string; memo?: string; photoId?: string | null; mediaKind?: string | null; clearMedia?: boolean } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "기록을 읽어내지 못했어요." }, 400);
  }
  if (body.mediaKind === "video") return json({ error: "영상은 올릴 수 없어요. 사진만 남겨 주세요." }, 415);
  const title = clip(body.title, 40);
  const happenedOn = parseTakenDate(body.happenedOn);
  if (!title || !happenedOn) return json({ error: "이름과 날짜가 필요해요." }, 400);
  const photoId = body.photoId && isId(String(body.photoId)) ? String(body.photoId) : null;
  const now = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE milestones SET title = ?, happened_on = ?, memo = ?, updated_at = ? WHERE id = ?`,
  )
    .bind(title, happenedOn, clip(body.memo, 200) || null, now, id)
    .run();
  if (body.clearMedia) {
    const files = await env.DB.prepare(`SELECT media_key, poster_key FROM milestones WHERE id = ?`)
      .bind(id)
      .first<{ media_key: string | null; poster_key: string | null }>();
    if (files?.media_key) await env.PHOTOS.delete(files.media_key);
    if (files?.poster_key) await env.PHOTOS.delete(files.poster_key);
    await env.DB.prepare(
      `UPDATE milestones SET photo_id = NULL, media_kind = NULL, media_key = NULL, poster_key = NULL, media_content_type = NULL, media_bytes = 0 WHERE id = ?`,
    ).bind(id).run();
  } else if (body.mediaKind === "photo") {
    const files = await env.DB.prepare(`SELECT media_key, poster_key FROM milestones WHERE id = ?`)
      .bind(id)
      .first<{ media_key: string | null; poster_key: string | null }>();
    if (files?.media_key) await env.PHOTOS.delete(files.media_key);
    if (files?.poster_key) await env.PHOTOS.delete(files.poster_key);
    await env.DB.prepare(
      `UPDATE milestones SET photo_id = NULL, media_kind = ?, media_key = NULL, poster_key = NULL, media_content_type = NULL, media_bytes = 0 WHERE id = ?`,
    ).bind(body.mediaKind, id).run();
  } else if (photoId) {
    await env.DB.prepare(`UPDATE milestones SET photo_id = ?, media_kind = NULL, media_key = NULL WHERE id = ?`)
      .bind(photoId, id)
      .run();
  }
  return json({ ok: true });
});

export const onRequestDelete = api(async ({ params, request, env }) => {
  const denied = await requireAdmin(env, request);
  if (denied instanceof Response) return denied;
  const id = one(params.id);
  if (!isId(id)) return json({ error: "기록을 찾지 못했어요." }, 404);
  const row = await env.DB.prepare(`SELECT media_key, poster_key FROM milestones WHERE id = ?`)
    .bind(id)
    .first<{ media_key: string | null; poster_key: string | null }>();
  if (row?.media_key) await env.PHOTOS.delete(row.media_key);
  if (row?.poster_key) await env.PHOTOS.delete(row.poster_key);
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM milestone_likes WHERE milestone_id = ?`).bind(id),
    env.DB.prepare(`DELETE FROM milestone_comments WHERE milestone_id = ?`).bind(id),
    env.DB.prepare(`DELETE FROM milestones WHERE id = ?`).bind(id),
  ]);
  return json({ ok: true });
});
