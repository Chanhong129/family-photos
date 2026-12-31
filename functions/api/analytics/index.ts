import { requireActor } from "../../_lib/access";
import { eachKstDate, kstDate, parseRange, windowFor } from "../../_lib/analytics";
import { api, json } from "../../_lib/http";

type CountRow = { n: number };
type DayRow = { day: string; n: number };

function inRange(column: string, start: string | null, end: string) {
  return start ? `${column} >= '${start}' AND ${column} < '${end}'` : `${column} <= '${end}'`;
}

async function count(env: { DB: D1Database }, sql: string, binds: unknown[] = []) {
  const row = await env.DB.prepare(sql).bind(...binds).first<CountRow>();
  return Number(row?.n ?? 0);
}

function mergeDays(...maps: Map<string, number>[]) {
  const out = new Map<string, number>();
  for (const map of maps) {
    for (const [day, n] of map) out.set(day, (out.get(day) ?? 0) + n);
  }
  return out;
}

async function dayCounts(env: { DB: D1Database }, sql: string) {
  const rows = await env.DB.prepare(sql).all<DayRow>();
  const map = new Map<string, number>();
  for (const row of rows.results ?? []) map.set(row.day, Number(row.n ?? 0));
  return map;
}

export const onRequestGet = api(async ({ request, env }) => {
  const who = await requireActor(env, request);
  if (who instanceof Response) return who;
  const url = new URL(request.url);
  const range = parseRange(url.searchParams.get("range"));
  const since = url.searchParams.get("since") ?? "";
  const seen = Number.isFinite(Date.parse(since)) ? new Date(since).toISOString() : "";
  const win = windowFor(range);
  const start = win.start;
  const end = win.end;

  const viewsSql = (from: string | null, to: string) =>
    `SELECT COUNT(*) AS n FROM photo_views WHERE ${inRange("viewed_at", from, to)}`;
  const likesSql = (from: string | null, to: string) =>
    `SELECT (
        (SELECT COUNT(*) FROM likes WHERE ${inRange("created_at", from, to)})
        + (SELECT COUNT(*) FROM milestone_likes WHERE ${inRange("created_at", from, to)})
      ) AS n`;
  const commentsSql = (from: string | null, to: string) =>
    `SELECT (
        (SELECT COUNT(*) FROM comments WHERE ${inRange("created_at", from, to)})
        + (SELECT COUNT(*) FROM milestone_comments WHERE ${inRange("created_at", from, to)})
      ) AS n`;
  const uploadsSql = (from: string | null, to: string) =>
    `SELECT COUNT(*) AS n FROM photos WHERE status = 'ready' AND ${inRange("uploaded_at", from, to)}`;
  const activeCount = async (from: string | null, to: string) => {
    const ids = new Set<string>();
    const parts = [
      `SELECT DISTINCT member_id AS id FROM photo_views WHERE member_id IS NOT NULL AND ${inRange("viewed_at", from, to)}`,
      `SELECT DISTINCT member_id AS id FROM likes WHERE member_id IS NOT NULL AND ${inRange("created_at", from, to)}`,
      `SELECT DISTINCT member_id AS id FROM comments WHERE member_id IS NOT NULL AND ${inRange("created_at", from, to)}`,
      `SELECT DISTINCT member_id AS id FROM milestone_likes WHERE member_id IS NOT NULL AND ${inRange("created_at", from, to)}`,
      `SELECT DISTINCT member_id AS id FROM milestone_comments WHERE member_id IS NOT NULL AND ${inRange("created_at", from, to)}`,
      `SELECT DISTINCT member_id AS id FROM photos WHERE status = 'ready' AND member_id IS NOT NULL AND ${inRange("uploaded_at", from, to)}`,
    ];
    for (const sql of parts) {
      const rows = await env.DB.prepare(sql).all<{ id: string }>();
      for (const row of rows.results ?? []) if (row.id) ids.add(row.id);
    }
    return ids.size;
  };

  const summaryNow = {
    views: await count(env, viewsSql(start, end)),
    likes: await count(env, likesSql(start, end)),
    comments: await count(env, commentsSql(start, end)),
    uploads: await count(env, uploadsSql(start, end)),
    activeMembers: await activeCount(start, end),
  };
  const previous = win.prevStart && win.prevEnd
    ? {
        views: await count(env, viewsSql(win.prevStart, win.prevEnd)),
        likes: await count(env, likesSql(win.prevStart, win.prevEnd)),
        comments: await count(env, commentsSql(win.prevStart, win.prevEnd)),
        uploads: await count(env, uploadsSql(win.prevStart, win.prevEnd)),
        activeMembers: await activeCount(win.prevStart, win.prevEnd),
      }
    : null;

  const firstDates = await Promise.all([
    env.DB.prepare(`SELECT MIN(viewed_at) AS at FROM photo_views`).first<{ at: string | null }>(),
    env.DB.prepare(`SELECT MIN(created_at) AS at FROM likes`).first<{ at: string | null }>(),
    env.DB.prepare(`SELECT MIN(created_at) AS at FROM comments`).first<{ at: string | null }>(),
    env.DB.prepare(`SELECT MIN(uploaded_at) AS at FROM photos WHERE status = 'ready'`).first<{ at: string | null }>(),
  ]);
  const seriesStart = start ?? firstDates.map((row) => row?.at).filter((at): at is string => !!at).sort()[0] ?? end;

  const viewDays = await dayCounts(env, `SELECT date(viewed_at, '+9 hours') AS day, COUNT(*) AS n FROM photo_views WHERE ${inRange("viewed_at", start, end)} GROUP BY day`);
  const likeDays = mergeDays(
    await dayCounts(env, `SELECT date(created_at, '+9 hours') AS day, COUNT(*) AS n FROM likes WHERE ${inRange("created_at", start, end)} GROUP BY day`),
    await dayCounts(env, `SELECT date(created_at, '+9 hours') AS day, COUNT(*) AS n FROM milestone_likes WHERE ${inRange("created_at", start, end)} GROUP BY day`),
  );
  const commentDays = mergeDays(
    await dayCounts(env, `SELECT date(created_at, '+9 hours') AS day, COUNT(*) AS n FROM comments WHERE ${inRange("created_at", start, end)} GROUP BY day`),
    await dayCounts(env, `SELECT date(created_at, '+9 hours') AS day, COUNT(*) AS n FROM milestone_comments WHERE ${inRange("created_at", start, end)} GROUP BY day`),
  );
  const uploadDays = await dayCounts(env, `SELECT date(uploaded_at, '+9 hours') AS day, COUNT(*) AS n FROM photos WHERE status = 'ready' AND ${inRange("uploaded_at", start, end)} GROUP BY day`);

  const series = eachKstDate(seriesStart, end).map((date) => ({
    date,
    views: viewDays.get(date) ?? 0,
    likes: likeDays.get(date) ?? 0,
    comments: commentDays.get(date) ?? 0,
    uploads: uploadDays.get(date) ?? 0,
  }));

  const activitySql = [
    `SELECT 'comment' AS kind, 'photo' AS target, c.photo_id AS target_id, c.author_name AS actor_name, c.member_id, c.body, c.created_at AS at,
            p.taken_date AS taken_date, p.memo AS title, p.id AS thumb_photo_id, p.thumb_key IS NOT NULL AS has_thumb
     FROM comments c JOIN photos p ON p.id = c.photo_id AND p.status = 'ready'
     WHERE ${inRange("c.created_at", start, end)} ORDER BY c.created_at DESC LIMIT 80`,
    `SELECT 'like' AS kind, 'photo' AS target, l.photo_id AS target_id, l.liker_name AS actor_name, l.member_id, NULL AS body, l.created_at AS at,
            p.taken_date AS taken_date, p.memo AS title, p.id AS thumb_photo_id, p.thumb_key IS NOT NULL AS has_thumb
     FROM likes l JOIN photos p ON p.id = l.photo_id AND p.status = 'ready'
     WHERE ${inRange("l.created_at", start, end)} ORDER BY l.created_at DESC LIMIT 80`,
    `SELECT 'comment' AS kind, 'moment' AS target, c.milestone_id AS target_id, c.author_name AS actor_name, c.member_id, c.body, c.created_at AS at,
            m.happened_on AS taken_date, m.title AS title, m.photo_id AS thumb_photo_id, (m.photo_id IS NOT NULL OR m.poster_key IS NOT NULL) AS has_thumb
     FROM milestone_comments c JOIN milestones m ON m.id = c.milestone_id
     WHERE ${inRange("c.created_at", start, end)} ORDER BY c.created_at DESC LIMIT 80`,
    `SELECT 'like' AS kind, 'moment' AS target, l.milestone_id AS target_id, l.liker_name AS actor_name, l.member_id, NULL AS body, l.created_at AS at,
            m.happened_on AS taken_date, m.title AS title, m.photo_id AS thumb_photo_id, (m.photo_id IS NOT NULL OR m.poster_key IS NOT NULL) AS has_thumb
     FROM milestone_likes l JOIN milestones m ON m.id = l.milestone_id
     WHERE ${inRange("l.created_at", start, end)} ORDER BY l.created_at DESC LIMIT 80`,
  ];
  const activityCollected = [];
  for (const sql of activitySql) {
    const rows = await env.DB.prepare(sql).all<{
      kind: string;
      target: string;
      target_id: string;
      actor_name: string;
      member_id: string | null;
      body: string | null;
      at: string;
      taken_date: string | null;
      title: string | null;
      thumb_photo_id: string | null;
      has_thumb: number;
    }>();
    activityCollected.push(...(rows.results ?? []));
  }
  const activityRows = { results: activityCollected.sort((a, b) => String(b.at ?? "").localeCompare(String(a.at ?? ""))).slice(0, 80) };

  const photos = await env.DB.prepare(
    `SELECT p.id, p.taken_date, p.memo, p.thumb_key IS NOT NULL AS has_thumb,
        (SELECT COUNT(*) FROM photo_views v WHERE v.photo_id = p.id AND ${inRange("v.viewed_at", start, end)}) AS views,
        (SELECT COUNT(*) FROM likes l WHERE l.photo_id = p.id AND ${inRange("l.created_at", start, end)}) AS likes,
        (SELECT COUNT(*) FROM comments c WHERE c.photo_id = p.id AND ${inRange("c.created_at", start, end)}) AS comments,
        MAX(
          IFNULL((SELECT MAX(viewed_at) FROM photo_views WHERE photo_id = p.id), ''),
          IFNULL((SELECT MAX(created_at) FROM likes WHERE photo_id = p.id), ''),
          IFNULL((SELECT MAX(created_at) FROM comments WHERE photo_id = p.id), '')
        ) AS latest_activity_at
     FROM photos p
     WHERE p.status = 'ready'
     ORDER BY views DESC, likes DESC, p.taken_date DESC
     LIMIT 40`,
  ).all<{
    id: string;
    taken_date: string;
    memo: string | null;
    has_thumb: number;
    views: number;
    likes: number;
    comments: number;
    latest_activity_at: string | null;
  }>();

  const moments = await env.DB.prepare(
    `SELECT m.id, m.happened_on, m.title, m.memo, m.photo_id, m.poster_key IS NOT NULL AS has_poster,
        (SELECT COUNT(*) FROM milestone_likes l WHERE l.milestone_id = m.id AND ${inRange("l.created_at", start, end)}) AS likes,
        (SELECT COUNT(*) FROM milestone_comments c WHERE c.milestone_id = m.id AND ${inRange("c.created_at", start, end)}) AS comments,
        MAX(
          IFNULL((SELECT MAX(created_at) FROM milestone_likes WHERE milestone_id = m.id), ''),
          IFNULL((SELECT MAX(created_at) FROM milestone_comments WHERE milestone_id = m.id), '')
        ) AS latest_activity_at
     FROM milestones m
     ORDER BY likes DESC, m.happened_on DESC
     LIMIT 20`,
  ).all<{
    id: string;
    happened_on: string;
    title: string;
    memo: string | null;
    photo_id: string | null;
    has_poster: number;
    likes: number;
    comments: number;
    latest_activity_at: string | null;
  }>();

  const members = await env.DB.prepare(
    `SELECT m.id, m.name, m.last_seen_at,
        (SELECT COUNT(*) FROM photo_views v WHERE v.member_id = m.id AND ${inRange("v.viewed_at", start, end)}) AS views,
        (SELECT COUNT(*) FROM likes l WHERE l.member_id = m.id AND ${inRange("l.created_at", start, end)})
          + (SELECT COUNT(*) FROM milestone_likes l WHERE l.member_id = m.id AND ${inRange("l.created_at", start, end)}) AS likes,
        (SELECT COUNT(*) FROM comments c WHERE c.member_id = m.id AND ${inRange("c.created_at", start, end)})
          + (SELECT COUNT(*) FROM milestone_comments c WHERE c.member_id = m.id AND ${inRange("c.created_at", start, end)}) AS comments,
        (SELECT COUNT(*) FROM photos p WHERE p.member_id = m.id AND p.status = 'ready' AND ${inRange("p.uploaded_at", start, end)}) AS uploads
     FROM members m
     ORDER BY
       CASE WHEN m.last_seen_at IS NULL OR trim(m.last_seen_at) = '' THEN 1 ELSE 0 END,
       m.last_seen_at DESC,
       m.name`,
  ).all<{
    id: string;
    name: string;
    last_seen_at: string;
    views: number;
    likes: number;
    comments: number;
    uploads: number;
  }>();

  return json({
    range,
    summary: {
      ...summaryNow,
      previous,
      delta: previous
        ? {
            views: summaryNow.views - previous.views,
            likes: summaryNow.likes - previous.likes,
            comments: summaryNow.comments - previous.comments,
            uploads: summaryNow.uploads - previous.uploads,
            activeMembers: summaryNow.activeMembers - previous.activeMembers,
          }
        : null,
    },
    series,
    activity: (activityRows.results ?? []).map((row) => ({
      kind: row.kind,
      target: row.target,
      targetId: row.target_id,
      actorName: row.actor_name,
      memberId: row.member_id,
      body: row.body,
      at: row.at,
      takenDate: row.taken_date,
      title: row.title,
      thumbPhotoId: row.thumb_photo_id,
      hasThumb: row.has_thumb === 1,
      isNew: (!seen || row.at > seen) && row.member_id !== who.id && row.actor_name !== who.name,
    })),
    topContent: [
      ...(photos.results ?? []).map((row) => ({
        kind: "photo",
        id: row.id,
        views: Number(row.views ?? 0),
        likes: Number(row.likes ?? 0),
        comments: Number(row.comments ?? 0),
        latestActivityAt: row.latest_activity_at,
        takenDate: row.taken_date,
        title: row.memo,
        thumbPhotoId: row.id,
        hasThumb: row.has_thumb === 1,
      })),
      ...(moments.results ?? []).map((row) => ({
        kind: "moment",
        id: row.id,
        views: 0,
        likes: Number(row.likes ?? 0),
        comments: Number(row.comments ?? 0),
        latestActivityAt: row.latest_activity_at,
        takenDate: row.happened_on,
        title: row.title || row.memo,
        thumbPhotoId: row.photo_id,
        hasThumb: !!row.photo_id || row.has_poster === 1,
      })),
    ],
    audience: (members.results ?? []).map((row) => ({
      memberId: row.id,
      name: row.name,
      lastSeenAt: row.last_seen_at,
      views: Number(row.views ?? 0),
      likes: Number(row.likes ?? 0),
      comments: Number(row.comments ?? 0),
      uploads: Number(row.uploads ?? 0),
    })),
  });
});
