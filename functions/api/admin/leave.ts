import { deviceId, requireAdmin } from "../../_lib/access";
import { api, json } from "../../_lib/http";

export const onRequestPost = api(async ({ request, env }) => {
  const denied = await requireAdmin(env, request);
  if (denied) return denied;
  const id = deviceId(request)!;
  await env.DB.prepare(`UPDATE devices SET is_admin = 0 WHERE id = ?`).bind(id).run();
  return json({ ok: true, isAdmin: false });
});
