import { adminEnabled, deviceId, loadDevice } from "../../_lib/access";
import { api, json } from "../../_lib/http";

export const onRequestGet = api(async ({ request, env }) => {
  const id = deviceId(request);
  const row = id ? await loadDevice(env, id) : null;
  return json({
    deviceId: id,
    nickname: row?.nickname ?? null,
    isAdmin: Boolean(row && row.is_admin === 1 && row.revoked !== 1),
    revoked: row?.revoked === 1,
    adminEnabled: adminEnabled(env),
  });
});
