import { requireAdmin } from "../../../../_lib/access";
import { api, isId, json, one } from "../../../../_lib/http";

export const onRequestDelete = api(async ({ params, request, env }) => {
  const who = await requireAdmin(env, request);
  if (who instanceof Response) return who;
  const id = one(params.id).toLowerCase();
  if (!isId(id)) return json({ error: "구성원을 찾지 못했어요." }, 404);
  await env.DB.prepare(`UPDATE sessions SET revoked = 1, admin_until = NULL WHERE member_id = ?`).bind(id).run();
  return json({ ok: true });
});
