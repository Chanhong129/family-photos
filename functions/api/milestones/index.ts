import { requireAdmin } from "../../_lib/access";
import { api, clip, isId, json, parseTakenDate } from "../../_lib/http";

export const onRequestGet = api(async ({ request, env }) => {
  const url = new URL(request.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const rows = await env.DB.prepare(
    `SELECT id, title, happened_on, memo, photo_id, created_at, updated_at
     FROM milestones
     WHERE (?1 IS NULL OR happened_on >= ?1) AND (?2 IS NULL OR happened_on < ?2)
     ORDER BY happened_on ASC, id ASC`,
  )
    .bind(from && parseTakenDate(from) ? from : null, to && parseTakenDate(to) ? to : null)
    .all<{
      id: string;
      title: string;
      happened_on: string;
      memo: string | null;
      photo_id: string | null;
      created_at: string;
      updated_at: string;
    }>();
  return json({
    items: (rows.results ?? []).map((row) => ({
      id: row.id,
      title: row.title,
      happenedOn: row.happened_on,
      memo: row.memo,
      photoId: row.photo_id && isId(row.photo_id) ? row.photo_id : null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
  });
});

export const onRequestPost = api(async ({ request, env }) => {
  const denied = await requireAdmin(env, request);
  if (denied instanceof Response) return denied;
  let body: { title?: string; happenedOn?: string; memo?: string; photoId?: string | null } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "기록을 읽어내지 못했어요." }, 400);
  }
  const title = clip(body.title, 40);
  const happenedOn = parseTakenDate(body.happenedOn);
  if (!title || !happenedOn) return json({ error: "이름과 날짜가 필요해요." }, 400);
  const photoId = body.photoId && isId(body.photoId) ? body.photoId : null;
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO milestones (id, title, happened_on, memo, photo_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, title, happenedOn, clip(body.memo, 200) || null, photoId, now, now)
    .run();
  return json({ id, title, happenedOn, memo: clip(body.memo, 200) || null, photoId }, 201);
});
