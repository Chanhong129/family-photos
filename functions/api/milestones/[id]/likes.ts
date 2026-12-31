import { requireActor } from "../../../_lib/access";
import { api, isId, json, one } from "../../../_lib/http";

export const onRequestPost = api(async ({ params, request, env }) => {
  const id = one(params.id);
  if (!isId(id)) return json({ error: "기록을 찾지 못했어요." }, 404);
  const row = await env.DB.prepare(`SELECT id FROM milestones WHERE id = ?`).bind(id).first();
  if (!row) return json({ error: "기록을 찾지 못했어요." }, 404);
  const who = await requireActor(env, request);
  if (who instanceof Response) return who;
  const existing = await env.DB.prepare(`SELECT 1 AS ok FROM milestone_likes WHERE milestone_id = ? AND liker_name = ?`)
    .bind(id, who.name)
    .first<{ ok: number }>();
  if (existing) {
    await env.DB.prepare(`DELETE FROM milestone_likes WHERE milestone_id = ? AND liker_name = ?`).bind(id, who.name).run();
  } else {
    await env.DB.prepare(`INSERT INTO milestone_likes (milestone_id, liker_name, member_id, created_at, device_id) VALUES (?, ?, ?, ?, ?)`)
      .bind(id, who.name, who.id, new Date().toISOString(), who.deviceId)
      .run();
  }
  const count = await env.DB.prepare(`SELECT COUNT(*) AS n FROM milestone_likes WHERE milestone_id = ?`).bind(id).first<{ n: number }>();
  return json({ liked: !existing, likeCount: Number(count?.n ?? 0) });
});
