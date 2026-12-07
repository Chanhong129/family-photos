import { requireAdmin } from "../../_lib/access";
import { api, clip, isId, json, one, parseTakenDate } from "../../_lib/http";

export const onRequestPatch = api(async ({ params, request, env }) => {
  const denied = await requireAdmin(env, request);
  if (denied instanceof Response) return denied;
  const id = one(params.id);
  if (!isId(id)) return json({ error: "기록을 찾지 못했어요." }, 404);
  const existing = await env.DB.prepare(`SELECT id FROM milestones WHERE id = ?`).bind(id).first();
  if (!existing) return json({ error: "기록을 찾지 못했어요." }, 404);
  let body: { title?: string; happenedOn?: string; memo?: string; photoId?: string | null } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "기록을 읽어내지 못했어요." }, 400);
  }
  const title = clip(body.title, 40);
  const happenedOn = parseTakenDate(body.happenedOn);
  if (!title || !happenedOn) return json({ error: "이름과 날짜가 필요해요." }, 400);
  const photoId = body.photoId && isId(String(body.photoId)) ? String(body.photoId) : null;
  const now = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE milestones SET title = ?, happened_on = ?, memo = ?, photo_id = ?, updated_at = ? WHERE id = ?`,
  )
    .bind(title, happenedOn, clip(body.memo, 200) || null, photoId, now, id)
    .run();
  return json({ ok: true });
});

export const onRequestDelete = api(async ({ params, request, env }) => {
  const denied = await requireAdmin(env, request);
  if (denied instanceof Response) return denied;
  const id = one(params.id);
  if (!isId(id)) return json({ error: "기록을 찾지 못했어요." }, 404);
  await env.DB.prepare(`DELETE FROM milestones WHERE id = ?`).bind(id).run();
  return json({ ok: true });
});
