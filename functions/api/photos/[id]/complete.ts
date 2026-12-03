import { api, isId, json, one, storageLimit } from "../../../_lib/http";
import { getPhoto } from "../../../_lib/photos";
import { cleanupStalePending, pruneDisplays } from "../../../_lib/prune";

export const onRequestPost = api(async ({ params, env }) => {
  const id = one(params.id);
  if (!isId(id)) return json({ error: "사진을 찾지 못했어요." }, 404);
  const photo = await getPhoto(env, id);
  if (!photo) return json({ error: "사진을 찾지 못했어요." }, 404);
  if (photo.status === "ready") return json({ ok: true, id });
  if (!photo.display_key || !photo.thumb_key) {
    return json({ error: "표시용 사진과 썸네일이 필요해요." }, 400);
  }
  if (photo.original_content_type && !photo.original_key) {
    return json({ error: "원본 파일이 빠졌어요." }, 400);
  }

  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(`UPDATE photos SET status = 'ready' WHERE id = ? AND status = 'pending'`).bind(id),
    env.DB.prepare(
      `INSERT INTO upload_log (id, photo_id, uploader_name, action, detail, created_at)
       VALUES (?, ?, ?, 'upload', ?, ?)`,
    ).bind(
      crypto.randomUUID(),
      id,
      photo.uploader_name,
      JSON.stringify({
        memo: photo.memo,
        takenDate: photo.taken_date,
        displayBytes: photo.display_bytes,
        thumbBytes: photo.thumb_bytes,
        originalBytes: photo.original_bytes,
      }),
      now,
    ),
  ]);

  const pruned = await pruneDisplays(env, storageLimit(env));
  await cleanupStalePending(env);
  return json({ ok: true, id, pruned });
});
