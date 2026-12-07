import { deviceId, requireWritable } from "../../../_lib/access";
import { api, clip, isId, json, one } from "../../../_lib/http";
import { getPhoto } from "../../../_lib/photos";

export const onRequestPost = api(async ({ params, request, env }) => {
  const id = one(params.id);
  if (!isId(id)) return json({ error: "사진을 찾지 못했어요." }, 404);
  const photo = await getPhoto(env, id);
  if (!photo || photo.status !== "ready") return json({ error: "사진을 찾지 못했어요." }, 404);
  let body: { likerName?: string } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "이름을 읽어내지 못했어요." }, 400);
  }
  const denied = await requireWritable(env, request);
  if (denied) return denied;
  const name = clip(body.likerName, 40);
  if (!name) return json({ error: "이름을 먼저 정해 주세요." }, 400);
  const owner = deviceId(request);

  const existing = await env.DB.prepare(`SELECT 1 AS ok FROM likes WHERE photo_id = ? AND liker_name = ?`)
    .bind(id, name)
    .first<{ ok: number }>();
  if (existing) {
    await env.DB.prepare(`DELETE FROM likes WHERE photo_id = ? AND liker_name = ?`).bind(id, name).run();
  } else {
    await env.DB.prepare(`INSERT INTO likes (photo_id, liker_name, created_at, device_id) VALUES (?, ?, ?, ?)`)
      .bind(id, name, new Date().toISOString(), owner)
      .run();
  }
  const count = await env.DB.prepare(`SELECT COUNT(*) AS n FROM likes WHERE photo_id = ?`)
    .bind(id)
    .first<{ n: number }>();
  return json({ liked: !existing, likeCount: Number(count?.n ?? 0) });
});
