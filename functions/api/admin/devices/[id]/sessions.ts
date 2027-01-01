import { requireAdmin } from "../../../../_lib/access";
import { api, isId, json, one } from "../../../../_lib/http";

export const onRequestDelete = api(async ({ params, request, env }) => {
  const who = await requireAdmin(env, request);
  if (who instanceof Response) return who;
  const id = one(params.id).toLowerCase();
  if (!isId(id)) return json({ error: "기기를 찾지 못했어요." }, 404);
  const device = await env.DB.prepare(`SELECT id, member_id FROM devices WHERE id = ?`)
    .bind(id)
    .first<{ id: string; member_id: string }>();
  if (!device) return json({ error: "기기를 찾지 못했어요." }, 404);
  const result = await env.DB.prepare(`UPDATE sessions SET revoked = 1 WHERE device_label = ? AND revoked = 0`)
    .bind(id)
    .run();
  return json({
    ok: true,
    deviceId: id,
    revoked: Number(result.meta.changes ?? 0),
    self: id === who.deviceId,
  });
});
