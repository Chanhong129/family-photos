import { requireActor, requireAdmin } from "../../_lib/access";
import { api, clip, isId, json, parseTakenDate } from "../../_lib/http";

type Row = {
  id: string;
  title: string;
  happened_on: string;
  memo: string | null;
  photo_id: string | null;
  created_at: string;
  updated_at: string;
  media_kind: string | null;
  media_content_type: string | null;
  media_bytes: number | null;
  like_count: number;
  comment_count: number;
  liked_by_me: number;
};

function item(row: Row) {
  const kind = row.media_kind === "video" || row.media_kind === "photo" ? row.media_kind : null;
  return {
    id: row.id,
    title: row.title,
    happenedOn: row.happened_on,
    memo: row.memo,
    photoId: row.photo_id && isId(row.photo_id) ? row.photo_id : null,
    mediaKind: kind,
    mediaContentType: row.media_content_type,
    mediaBytes: Number(row.media_bytes ?? 0),
    hasMedia: Boolean(kind),
    likeCount: Number(row.like_count ?? 0),
    commentCount: Number(row.comment_count ?? 0),
    likedByMe: Number(row.liked_by_me ?? 0) === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const onRequestGet = api(async ({ request, env }) => {
  const who = await requireActor(env, request);
  if (who instanceof Response) return who;
  const url = new URL(request.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const rows = await env.DB.prepare(
    `SELECT m.id, m.title, m.happened_on, m.memo, m.photo_id, m.created_at, m.updated_at,
            m.media_kind, m.media_content_type, m.media_bytes,
            (SELECT COUNT(*) FROM milestone_likes l WHERE l.milestone_id = m.id) AS like_count,
            (SELECT COUNT(*) FROM milestone_comments c WHERE c.milestone_id = m.id) AS comment_count,
            CASE WHEN EXISTS (
              SELECT 1 FROM milestone_likes l WHERE l.milestone_id = m.id AND l.liker_name = ?3
            ) THEN 1 ELSE 0 END AS liked_by_me
     FROM milestones m
     WHERE (?1 IS NULL OR m.happened_on >= ?1) AND (?2 IS NULL OR m.happened_on < ?2)
     ORDER BY m.happened_on ASC, m.id ASC`,
  )
    .bind(from && parseTakenDate(from) ? from : null, to && parseTakenDate(to) ? to : null, who.name)
    .all<Row>();
  return json({ items: (rows.results ?? []).map(item) });
});

export const onRequestPost = api(async ({ request, env }) => {
  const who = await requireAdmin(env, request);
  if (who instanceof Response) return who;
  let body: { title?: string; happenedOn?: string; memo?: string; photoId?: string | null; mediaKind?: string | null } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "기록을 읽어내지 못했어요." }, 400);
  }
  const title = clip(body.title, 40);
  const happenedOn = parseTakenDate(body.happenedOn);
  if (!title || !happenedOn) return json({ error: "이름과 날짜가 필요해요." }, 400);
  const photoId = body.photoId && isId(body.photoId) ? body.photoId : null;
  if (body.mediaKind === "video") return json({ error: "영상은 올릴 수 없어요. 사진만 남겨 주세요." }, 415);
  const mediaKind = body.mediaKind === "photo" ? "photo" : null;
  if (photoId && mediaKind) return json({ error: "사진과 영상은 하나만 넣을 수 있어요." }, 400);
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO milestones (id, title, happened_on, memo, photo_id, media_kind, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, title, happenedOn, clip(body.memo, 200) || null, photoId, mediaKind, now, now)
    .run();
  return json({ id, title, happenedOn, memo: clip(body.memo, 200) || null, photoId, mediaKind }, 201);
});
