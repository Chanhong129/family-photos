import { requireActor } from "../../_lib/access";
import { api, json } from "../../_lib/http";

export const onRequestGet = api(async ({ request, env }) => {
  const who = await requireActor(env, request);
  if (who instanceof Response) return who;
  const since = new URL(request.url).searchParams.get("since") ?? "";
  const after = Number.isFinite(Date.parse(since)) ? new Date(since).toISOString() : "1970-01-01T00:00:00.000Z";

  const row = await env.DB.prepare(
    `SELECT
      (SELECT COUNT(*) FROM comments WHERE created_at > ? AND IFNULL(member_id, '') != ? AND author_name != ?)
      + (SELECT COUNT(*) FROM likes WHERE created_at > ? AND IFNULL(member_id, '') != ? AND liker_name != ?)
      + (SELECT COUNT(*) FROM milestone_comments WHERE created_at > ? AND IFNULL(member_id, '') != ? AND author_name != ?)
      + (SELECT COUNT(*) FROM milestone_likes WHERE created_at > ? AND IFNULL(member_id, '') != ? AND liker_name != ?)
      AS n`,
  )
    .bind(after, who.id, who.name, after, who.id, who.name, after, who.id, who.name, after, who.id, who.name)
    .first<{ n: number }>();
  return json({ count: Number(row?.n ?? 0) });
});
