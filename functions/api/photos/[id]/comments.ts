import { api, clip, isId, json, one } from "../../../_lib/http";
import { getPhoto } from "../../../_lib/photos";

export const onRequestGet = api(async ({ params, env }) => {
  const id = one(params.id);
  if (!isId(id)) return json({ error: "사진을 찾지 못했어요." }, 404);
  const photo = await getPhoto(env, id);
  if (!photo || photo.status !== "ready") return json({ error: "사진을 찾지 못했어요." }, 404);
  const rows = await env.DB.prepare(
    `SELECT id, photo_id, author_name, body, created_at
     FROM comments WHERE photo_id = ? ORDER BY created_at ASC LIMIT 200`,
  )
    .bind(id)
    .all<{ id: string; photo_id: string; author_name: string; body: string; created_at: string }>();
  return json({
    items: (rows.results ?? []).map((row) => ({
      id: row.id,
      photoId: row.photo_id,
      authorName: row.author_name,
      body: row.body,
      createdAt: row.created_at,
    })),
  });
});

export const onRequestPost = api(async ({ params, request, env }) => {
  const id = one(params.id);
  if (!isId(id)) return json({ error: "사진을 찾지 못했어요." }, 404);
  const photo = await getPhoto(env, id);
  if (!photo || photo.status !== "ready") return json({ error: "사진을 찾지 못했어요." }, 404);
  let body: { authorName?: string; body?: string } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "댓글을 읽어내지 못했어요." }, 400);
  }
  const authorName = clip(body.authorName, 40);
  const text = clip(body.body, 500);
  if (!authorName) return json({ error: "이름을 먼저 정해 주세요." }, 400);
  if (!text) return json({ error: "댓글이 비어 있어요." }, 400);
  const comment = {
    id: crypto.randomUUID(),
    photoId: id,
    authorName,
    body: text,
    createdAt: new Date().toISOString(),
  };
  await env.DB.prepare(
    `INSERT INTO comments (id, photo_id, author_name, body, created_at) VALUES (?, ?, ?, ?, ?)`,
  )
    .bind(comment.id, id, authorName, text, comment.createdAt)
    .run();
  return json(comment, 201);
});
