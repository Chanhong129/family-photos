import { deviceId, loadDevice, requireAdmin, type DeviceRow } from "../../../_lib/access";
import { api, json } from "../../../_lib/http";

export const onRequestGet = api(async ({ request, env }) => {
  const denied = await requireAdmin(env, request);
  if (denied) return denied;
  const self = deviceId(request);
  const rows = await env.DB.prepare(
    `SELECT id, nickname, is_admin, revoked, created_at, last_seen_at
     FROM devices ORDER BY last_seen_at DESC LIMIT 200`,
  ).all<DeviceRow>();
  return json({
    items: (rows.results ?? []).map((row) => ({
      id: row.id,
      nickname: row.nickname,
      isAdmin: row.is_admin === 1,
      revoked: row.revoked === 1,
      createdAt: row.created_at,
      lastSeenAt: row.last_seen_at,
      self: row.id === self,
    })),
  });
});
