import { requireActor, requireAdmin } from "../../../../_lib/access";
import { api, clip, isId, json, one } from "../../../../_lib/http";

export const onRequestGet = api(async ({ params, env }) => {
  const id = one(params.id);
  if (!isId(id)) return json({ error: "기록을 찾지 못했어요." }, 404);
  const rows = await env.DB.prepare(
    `SELECT id, author_name, body, created_at, member_id FROM milestone_comments WHERE milestone_id = ? ORDER BY created_at ASC`,
  )
    .bind(id)
    .all<{ id: string; author_name: string; body: string; created_at: string; member_id: string | null }>();
  return json({
    items: (rows.results ?? []).map((row) => ({
      id: row.id,
      authorName: row.author_name,
      body: row.body,
      createdAt: row.created_at,
      memberId: row.member_id,
    })),
  });
});

export const onRequestPost = api(async ({ params, request, env }) => {
  const id = one(params.id);
  if (!isId(id)) return json({ error: "기록을 찾지 못했어요." }, 404);
  const found = await env.DB.prepare(`SELECT id FROM milestones WHERE id = ?`).bind(id).first();
  if (!found) return json({ error: "기록을 찾지 못했어요." }, 404);
  const who = await requireActor(env, request);
  if (who instanceof Response) return who;
  let body: { body?: string } = {};
  try { body = await request.json(); } catch { return json({ error: "댓글을 읽어내지 못했어요." }, 400); }
  const text = clip(body.body, 140);
  if (!text) return json({ error: "댓글을 적어 주세요." }, 400);
  const commentId = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO milestone_comments (id, milestone_id, author_name, member_id, body, created_at, device_id) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(commentId, id, who.name, who.id, text, now, who.deviceId)
    .run();
  return json({ id: commentId, authorName: who.name, body: text, createdAt: now, memberId: who.id }, 201);
});

export const onRequestDelete = api(async ({ params, request, env }) => {
  const who = await requireAdmin(env, request);
  if (who instanceof Response) return who;
  const id = one(params.id);
  const url = new URL(request.url);
  const commentId = url.searchParams.get("comment") ?? "";
  if (!isId(id) || !isId(commentId)) return json({ error: "댓글을 찾지 못했어요." }, 404);
  await env.DB.prepare(`DELETE FROM milestone_comments WHERE id = ? AND milestone_id = ?`).bind(commentId, id).run();
  return json({ ok: true });
});
