import { requireAdmin } from "../../../_lib/access";
import { parseLocations } from "../../../_lib/device";
import { api, json } from "../../../_lib/http";

export const onRequestGet = api(async ({ request, env }) => {
  const who = await requireAdmin(env, request);
  if (who instanceof Response) return who;
  const rows = await env.DB.prepare(
    `SELECT d.id, d.member_id, m.name, d.description, d.user_agent, d.first_seen_at, d.last_seen_at,
            d.location_label, d.locations,
            (SELECT COUNT(*) FROM photos p WHERE p.device_id = d.id) AS photos,
            (SELECT COUNT(*) FROM comments c WHERE c.device_id = d.id)
              + (SELECT COUNT(*) FROM milestone_comments c WHERE c.device_id = d.id) AS comments,
            (SELECT COUNT(*) FROM likes l WHERE l.device_id = d.id)
              + (SELECT COUNT(*) FROM milestone_likes l WHERE l.device_id = d.id) AS likes,
            (SELECT COUNT(*) FROM photo_views v WHERE v.device_id = d.id) AS views,
            (SELECT COUNT(*) FROM sessions s WHERE s.device_label = d.id AND s.revoked = 0) AS sessions
     FROM devices d
     JOIN members m ON m.id = d.member_id
     ORDER BY m.name, d.last_seen_at DESC, d.id`,
  ).all<{
    id: string;
    member_id: string;
    name: string;
    description: string;
    user_agent: string | null;
    first_seen_at: string;
    last_seen_at: string;
    location_label: string | null;
    locations: string | null;
    photos: number;
    comments: number;
    likes: number;
    views: number;
    sessions: number;
  }>();

  return json({
    items: (rows.results ?? []).map((row) => deviceDto(row, who.deviceId)),
  });
});

export function deviceDto(
  row: {
    id: string;
    member_id: string;
    name: string;
    description: string;
    first_seen_at: string;
    last_seen_at: string;
    location_label: string | null;
    locations: string | null;
    photos?: number;
    comments?: number;
    likes?: number;
    views?: number;
    sessions?: number;
  },
  selfId: string | null,
) {
  return {
    id: row.id,
    memberId: row.member_id,
    name: row.name,
    description: row.description,
    firstSeenAt: row.first_seen_at,
    lastSeenAt: row.last_seen_at,
    location: row.location_label || "",
    locations: parseLocations(row.locations).map((item) => ({ label: item.label, at: item.at })),
    sessionCount: Number(row.sessions ?? 0),
    movableRecords: Number(row.photos ?? 0) + Number(row.comments ?? 0) + Number(row.likes ?? 0) + Number(row.views ?? 0),
    self: row.id === selfId,
  };
}
