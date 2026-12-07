import { adminEnabled, deviceId, touchDevice } from "../../_lib/access";
import { api, clip, json } from "../../_lib/http";

export const onRequestPost = api(async ({ request, env }) => {
  const id = deviceId(request);
  if (!id) return json({ error: "기기를 알 수 없어요." }, 400);
  let body: { nickname?: string } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const row = await touchDevice(env, id, clip(body.nickname, 40) || null);
  return json({
    deviceId: id,
    nickname: row?.nickname ?? null,
    isAdmin: row?.is_admin === 1 && row.revoked !== 1,
    revoked: row?.revoked === 1,
    adminEnabled: adminEnabled(env),
  });
});
