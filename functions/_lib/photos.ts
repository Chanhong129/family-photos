import { encodeCursor, isId } from "./http";
import type { Env, PhotoRow } from "./types";

export function toPhoto(row: PhotoRow) {
  return {
    id: row.id,
    mediaKind: row.media_kind,
    uploaderName: row.uploader_name,
    uploadedAt: row.uploaded_at,
    takenAt: row.taken_at,
    takenDate: row.taken_date,
    memo: row.memo?.trim() ? row.memo : null,
    width: row.width,
    height: row.height,
    likeCount: Number(row.like_count ?? 0),
    commentCount: Number(row.comment_count ?? 0),
    likedByMe: Number(row.liked_by_me ?? 0) === 1,
    hasOriginal: Boolean(row.original_key),
    displayPruned: Boolean(row.display_pruned_at),
    hasDisplay: Boolean(row.display_key),
    hasThumb: Boolean(row.thumb_key),
    batchId: row.batch_id ?? null,
    memberId: row.member_id ?? null,
    sortOrder: row.sort_order ?? null,
  };
}

let sortReady = false;
export async function ensureSortOrder(env: Env) {
  if (sortReady) return;
  const row = await env.DB.prepare(`SELECT 1 AS ok FROM pragma_table_info('photos') WHERE name = 'sort_order'`).first<{ ok: number }>();
  if (!row) await env.DB.prepare(`ALTER TABLE photos ADD COLUMN sort_order INTEGER`).run();
  sortReady = true;
}

const columns = `
  p.id, p.media_kind, p.status, p.uploader_name, p.uploaded_at, p.taken_at, p.taken_date,
  p.memo, p.display_key, p.thumb_key, p.original_key, p.display_bytes, p.thumb_bytes,
  p.original_bytes, p.width, p.height, p.display_content_type, p.thumb_content_type,
  p.original_content_type, p.display_pruned_at, p.batch_id, p.member_id, p.sort_order,
  (SELECT COUNT(*) FROM likes l WHERE l.photo_id = p.id) AS like_count,
  (SELECT COUNT(*) FROM comments c WHERE c.photo_id = p.id) AS comment_count,
  CASE WHEN EXISTS (
    SELECT 1 FROM likes l WHERE l.photo_id = p.id AND l.liker_name = ?1
  ) THEN 1 ELSE 0 END AS liked_by_me
`;

export async function getPhoto(env: Env, id: string): Promise<PhotoRow | null> {
  if (!isId(id)) return null;
  return env.DB.prepare(`SELECT * FROM photos WHERE id = ?`).bind(id).first<PhotoRow>();
}

export async function listPhotos(
  env: Env,
  options: {
    liker: string;
    date: string | null;
    order: "asc" | "desc";
    sort: "taken" | "uploaded";
    cursor: { a: string; b: string } | null;
    limit: number;
  },
): Promise<{ items: ReturnType<typeof toPhoto>[]; nextCursor: string | null }> {
  await ensureSortOrder(env);
  const cmp = options.order === "asc" ? ">" : "<";
  const dir = options.order === "asc" ? "ASC" : "DESC";
  const sortColumn = options.sort === "uploaded" ? "p.uploaded_at" : "p.taken_at";
  const cursorColumn = options.sort === "uploaded" ? "uploaded_at" : "taken_at";
  const sql = `
    SELECT ${columns}
    FROM photos p
    WHERE p.status = 'ready'
      AND (?2 IS NULL OR p.taken_date = ?2)
      AND (
        ?3 IS NULL
        OR ${sortColumn} ${cmp} ?3
        OR (${sortColumn} = ?3 AND p.id ${cmp} ?4)
      )
    ORDER BY ${sortColumn} ${dir}, p.id ${dir}
    LIMIT ?5
  `;
  const cursor = options.cursor && isId(options.cursor.b) ? options.cursor : null;
  const result = await env.DB.prepare(sql)
    .bind(
      options.liker,
      options.date,
      cursor?.a ?? null,
      cursor?.b ?? null,
      options.limit,
    )
    .all<PhotoRow>();
  const rows = result.results ?? [];
  const items = rows.map(toPhoto);
  const last = rows.at(-1);
  const cursorValue = last ? (cursorColumn === "uploaded_at" ? last.uploaded_at : last.taken_at) : null;
  const nextCursor =
    rows.length === options.limit && cursorValue
      ? encodeCursor(cursorValue, last!.id)
      : null;
  return { items, nextCursor };
}
