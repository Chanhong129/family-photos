import type { Env } from "./types";

/**
 * 표시용 사진 용량 한도.
 * 합계가 limitBytes 를 넘으면 올린 시각이 오래된 display 객체부터 R2에서 지웁니다.
 * 썸네일과 원본은 남깁니다. 원본은 가족이 따로 백업해 둔다고 가정합니다.
 * 동영상 파이프라인을 넣더라도 이 함수는 photo 의 display 만 대상으로 두면 됩니다.
 * 크론 워커를 나중에 붙이면 이 함수만 호출하면 됩니다.
 */
export async function pruneDisplays(env: Env, limitBytes: number): Promise<number> {
  const row = await env.DB.prepare(
    `SELECT COALESCE(SUM(display_bytes), 0) AS total
     FROM photos
     WHERE status = 'ready' AND display_pruned_at IS NULL AND display_key IS NOT NULL`,
  ).first<{ total: number }>();
  let total = Number(row?.total ?? 0);
  if (total <= limitBytes) return 0;

  let pruned = 0;
  for (let round = 0; round < 4 && total > limitBytes; round++) {
    const list = await env.DB.prepare(
      `SELECT id, display_key, display_bytes
       FROM photos
       WHERE status = 'ready' AND display_pruned_at IS NULL AND display_key IS NOT NULL
       ORDER BY uploaded_at ASC, id ASC
       LIMIT 25`,
    ).all<{ id: string; display_key: string; display_bytes: number }>();
    const rows = list.results ?? [];
    if (rows.length === 0) break;
    for (const photo of rows) {
      if (total <= limitBytes) break;
      await env.PHOTOS.delete(photo.display_key);
      const now = new Date().toISOString();
      await env.DB.batch([
        env.DB.prepare(
          `UPDATE photos
           SET display_key = NULL, display_bytes = 0, display_pruned_at = ?
           WHERE id = ?`,
        ).bind(now, photo.id),
        env.DB.prepare(
          `INSERT INTO upload_log (id, photo_id, uploader_name, action, detail, created_at)
           VALUES (?, ?, '시스템', 'prune_display', ?, ?)`,
        ).bind(
          crypto.randomUUID(),
          photo.id,
          JSON.stringify({ freedBytes: Number(photo.display_bytes) || 0 }),
          now,
        ),
      ]);
      total -= Number(photo.display_bytes) || 0;
      pruned++;
    }
  }
  return pruned;
}

export async function cleanupStalePending(env: Env): Promise<void> {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const old = await env.DB.prepare(
    `SELECT id, display_key, thumb_key, original_key
     FROM photos
     WHERE status = 'pending' AND uploaded_at < ?
     LIMIT 50`,
  )
    .bind(cutoff)
    .all<{ id: string; display_key: string | null; thumb_key: string | null; original_key: string | null }>();
  for (const photo of old.results ?? []) {
    const keys = [photo.display_key, photo.thumb_key, photo.original_key].filter((k): k is string => Boolean(k));
    if (keys.length) await env.PHOTOS.delete(keys);
    await env.DB.prepare(`DELETE FROM photos WHERE id = ? AND status = 'pending'`).bind(photo.id).run();
  }
}

export async function storageSummary(env: Env, limitBytes: number) {
  const row = await env.DB.prepare(
    `SELECT
       COALESCE(SUM(display_bytes), 0) AS display_bytes,
       COALESCE(SUM(CASE WHEN display_pruned_at IS NULL THEN display_bytes ELSE 0 END), 0) AS active_display_bytes,
       COALESCE(SUM(thumb_bytes), 0) AS thumb_bytes,
       COALESCE(SUM(original_bytes), 0) AS original_bytes,
       COALESCE(SUM(CASE WHEN display_pruned_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS pruned_count,
       COALESCE(SUM(CASE WHEN status = 'ready' THEN 1 ELSE 0 END), 0) AS photo_count
     FROM photos`,
  ).first<{
    display_bytes: number;
    active_display_bytes: number;
    thumb_bytes: number;
    original_bytes: number;
    pruned_count: number;
    photo_count: number;
  }>();
  return {
    displayBytes: Number(row?.display_bytes ?? 0),
    activeDisplayBytes: Number(row?.active_display_bytes ?? 0),
    thumbBytes: Number(row?.thumb_bytes ?? 0),
    originalBytes: Number(row?.original_bytes ?? 0),
    limitBytes,
    prunedCount: Number(row?.pruned_count ?? 0),
    photoCount: Number(row?.photo_count ?? 0),
    prunedJustNow: 0,
  };
}
