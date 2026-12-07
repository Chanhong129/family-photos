import { deviceId, loadDevice, requireAdmin } from "../../../_lib/access";
import { api, isId, json, one } from "../../../_lib/http";

export const onRequestPatch = api(async ({ params, request, env }) => {
  const denied = await requireAdmin(env, request);
  if (denied) return denied;
  const id = one(params.id).toLowerCase();
  if (!isId(id)) return json({ error: "기기를 찾지 못했어요." }, 404);
  const self = deviceId(request);
  if (id === self) return json({ error: "이 기기는 관리자 모드 나가기로 해제해요." }, 400);
  const existing = await loadDevice(env, id);
  if (!existing) return json({ error: "기기를 찾지 못했어요." }, 404);
  let body: { isAdmin?: boolean; revoked?: boolean } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "내용을 읽어내지 못했어요." }, 400);
  }
  const isAdmin = body.isAdmin === undefined ? existing.is_admin === 1 : Boolean(body.isAdmin);
  const revoked = body.revoked === undefined ? existing.revoked === 1 : Boolean(body.revoked);
  await env.DB.prepare(`UPDATE devices SET is_admin = ?, revoked = ? WHERE id = ?`)
    .bind(isAdmin ? 1 : 0, revoked ? 1 : 0, id)
    .run();
  return json({ ok: true, isAdmin, revoked });
});
