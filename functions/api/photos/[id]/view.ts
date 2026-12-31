import { requireActor } from "../../../_lib/access";
import { api, isId, json, one } from "../../../_lib/http";
import { getPhoto } from "../../../_lib/photos";

const REPEAT_MS = 5 * 60 * 1000;

export const onRequestPost = api(async ({ params, request, env }) => {
  const id = one(params.id);
  if (!isId(id)) return json({ error: "사진을 찾지 못했어요." }, 404);
  const photo = await getPhoto(env, id);
  if (!photo || photo.status !== "ready") return json({ error: "사진을 찾지 못했어요." }, 404);
  const who = await requireActor(env, request);
  if (who instanceof Response) return who;

  const recent = await env.DB.prepare(
    `SELECT viewed_at FROM photo_views
     WHERE photo_id = ? AND (member_id = ? OR (member_id IS NULL AND viewer_name = ?))
     ORDER BY viewed_at DESC LIMIT 1`,
  )
    .bind(id, who.id, who.name)
    .first<{ viewed_at: string }>();
  if (recent && Date.now() - Date.parse(recent.viewed_at) < REPEAT_MS) {
    return json({ counted: false });
  }

  await env.DB.prepare(
    `INSERT INTO photo_views (id, photo_id, viewer_name, member_id, viewed_at, device_id) VALUES (?, ?, ?, ?, ?, ?)`,
  )
    .bind(crypto.randomUUID(), id, who.name, who.id, new Date().toISOString(), who.deviceId)
    .run();
  return json({ counted: true });
});
