import { adminCode, adminEnabled, codesMatch, deviceId, loadDevice, touchDevice } from "../../_lib/access";
import { api, json } from "../../_lib/http";

export const onRequestPost = api(async ({ request, env }) => {
  if (!adminEnabled(env)) return json({ error: "서버에 관리자 암호가 아직 설정되지 않았어요." }, 503);
  const id = deviceId(request);
  if (!id) return json({ error: "기기를 알 수 없어요." }, 400);
  const existing = await loadDevice(env, id);
  if (existing?.revoked === 1) return json({ error: "이 기기는 막혀 있어요." }, 403);
  let body: { code?: string } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "암호를 읽어내지 못했어요." }, 400);
  }
  if (!codesMatch(String(body.code ?? ""), adminCode(env))) return json({ error: "관리자 암호가 맞지 않아요." }, 401);
  await touchDevice(env, id, null);
  await env.DB.prepare(`UPDATE devices SET is_admin = 1 WHERE id = ?`).bind(id).run();
  return json({ ok: true, isAdmin: true });
});
