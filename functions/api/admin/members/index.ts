import { requireAdmin } from "../../../_lib/access";
import { api, json } from "../../../_lib/http";

export const onRequestGet = api(async ({ request, env }) => {
  const who = await requireAdmin(env, request);
  if (who instanceof Response) return who;
  const rows = await env.DB.prepare(
    `SELECT m.id, m.name, m.last_seen_at,
            (SELECT COUNT(*) FROM sessions s WHERE s.member_id = m.id AND s.revoked = 0) AS sessions
     FROM members m
     ORDER BY m.name COLLATE NOCASE, m.name`,
  ).all<{ id: string; name: string; last_seen_at: string; sessions: number }>();
  return json({
    items: (rows.results ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      lastSeenAt: row.last_seen_at,
      sessionCount: Number(row.sessions ?? 0),
      self: row.id === who.id,
    })),
  });
});
