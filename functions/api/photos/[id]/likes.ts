import { requireActor } from "../../../_lib/access";
import { api, isId, json, one } from "../../../_lib/http";
import { getPhoto } from "../../../_lib/photos";

export const onRequestPost = api(async ({ params, request, env }) => {
  const id = one(params.id);
  if (!isId(id)) return json({ error: "사진을 찾지 못했어요." }, 404);
  const photo = await getPhoto(env, id);
  if (!photo || photo.status !== "ready") return json({ error: "사진을 찾지 못했어요." }, 404);
  const who = await requireActor(env, request);
  if (who instanceof Response) return who;

  const existing = await env.DB.prepare(`SELECT 1 AS ok FROM likes WHERE photo_id = ? AND liker_name = ?`)
    .bind(id, who.name)
    .first<{ ok: number }>();
  if (existing) {
    await env.DB.prepare(`DELETE FROM likes WHERE photo_id = ? AND liker_name = ?`).bind(id, who.name).run();
  } else {
    await env.DB.prepare(`INSERT INTO likes (photo_id, liker_name, created_at, member_id, device_id) VALUES (?, ?, ?, ?, ?)`)
      .bind(id, who.name, new Date().toISOString(), who.id, who.deviceId)
      .run();
  }
  const count = await env.DB.prepare(`SELECT COUNT(*) AS n FROM likes WHERE photo_id = ?`)
    .bind(id)
    .first<{ n: number }>();
  return json({ liked: !existing, likeCount: Number(count?.n ?? 0) });
});
