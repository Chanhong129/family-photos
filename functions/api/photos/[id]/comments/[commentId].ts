import { requireOwner } from "../../../../_lib/access";
import { api, clip, isId, json, one } from "../../../../_lib/http";

export const onRequestPatch = api(async ({ params, request, env }) => {
  const photoId = one(params.id);
  const commentId = one(params.commentId);
  if (!isId(photoId) || !isId(commentId)) return json({ error: "댓글을 찾지 못했어요." }, 404);
  const row = await env.DB.prepare(
    `SELECT id, member_id, author_name, body FROM comments WHERE id = ? AND photo_id = ?`,
  )
    .bind(commentId, photoId)
    .first<{ id: string; member_id: string | null; author_name: string; body: string }>();
  if (!row) return json({ error: "댓글을 찾지 못했어요." }, 404);
  const who = await requireOwner(env, request, row.member_id, row.author_name);
  if (who instanceof Response) return who;
  let body: { body?: string } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "댓글을 읽어내지 못했어요." }, 400);
  }
  const text = clip(body.body, 500);
  if (!text) return json({ error: "댓글이 비어 있어요." }, 400);
  await env.DB.prepare(`UPDATE comments SET body = ? WHERE id = ?`).bind(text, commentId).run();
  return json({ ok: true, body: text });
});

export const onRequestDelete = api(async ({ params, request, env }) => {
  const photoId = one(params.id);
  const commentId = one(params.commentId);
  if (!isId(photoId) || !isId(commentId)) return json({ error: "댓글을 찾지 못했어요." }, 404);
  const row = await env.DB.prepare(`SELECT id, member_id, author_name FROM comments WHERE id = ? AND photo_id = ?`)
    .bind(commentId, photoId)
    .first<{ id: string; member_id: string | null; author_name: string }>();
  if (!row) return json({ error: "댓글을 찾지 못했어요." }, 404);
  const who = await requireOwner(env, request, row.member_id, row.author_name);
  if (who instanceof Response) return who;
  await env.DB.prepare(`DELETE FROM comments WHERE id = ?`).bind(commentId).run();
  return json({ ok: true });
});
