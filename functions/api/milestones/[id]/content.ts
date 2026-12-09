import { requireAdmin } from "../../../_lib/access";
import { api, isId, json, one } from "../../../_lib/http";

const photoTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const videoTypes = new Set(["video/mp4", "video/webm", "video/quicktime"]);
const PHOTO_MAX = 15_000_000;
const VIDEO_MAX = 100_000_000;
const POSTER_MAX = 2_000_000;

export const onRequestPut = api(async ({ params, request, env }) => {
  const who = await requireAdmin(env, request);
  if (who instanceof Response) return who;
  const id = one(params.id);
  if (!isId(id)) return json({ error: "기록을 찾지 못했어요." }, 404);
  const row = await env.DB.prepare(`SELECT id, media_kind FROM milestones WHERE id = ?`)
    .bind(id)
    .first<{ id: string; media_kind: string | null }>();
  if (!row) return json({ error: "기록을 찾지 못했어요." }, 404);
  const variant = new URL(request.url).searchParams.get("variant") ?? "media";
  const type = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (!request.body || !Number.isFinite(declared) || declared <= 0) return json({ error: "파일이 비어 있어요." }, 400);

  if (variant === "poster") {
    if (!photoTypes.has(type)) return json({ error: "표지는 JPEG, PNG, WebP 만 받을 수 있어요." }, 400);
    if (declared > POSTER_MAX) return json({ error: "표지가 너무 커요." }, 413);
    const key = `moment-poster/${id}`;
    const stored = await env.PHOTOS.put(key, request.body, { httpMetadata: { contentType: type } });
    const size = stored?.size ?? declared;
    if (size > POSTER_MAX) {
      await env.PHOTOS.delete(key);
      return json({ error: "표지가 너무 커요." }, 413);
    }
    await env.DB.prepare(`UPDATE milestones SET poster_key = ?, updated_at = ? WHERE id = ?`)
      .bind(key, new Date().toISOString(), id)
      .run();
    return json({ ok: true, bytes: size });
  }

  const kind = row.media_kind;
  if (kind !== "photo" && kind !== "video") return json({ error: "이 순간에는 파일을 넣을 수 없어요." }, 400);
  const allowed = kind === "video" ? videoTypes : photoTypes;
  const max = kind === "video" ? VIDEO_MAX : PHOTO_MAX;
  if (!allowed.has(type)) {
    return json({ error: kind === "video" ? "영상은 MP4, WebM, MOV 만 받을 수 있어요." : "사진은 JPEG, PNG, WebP 만 받을 수 있어요." }, 400);
  }
  if (declared > max) {
    return json({
      error: kind === "video"
        ? "영상이 100MB보다 커요. 더 짧게 줄이거나 압축한 뒤 올려 주세요."
        : "사진이 너무 커요.",
    }, 413);
  }
  const key = `moment/${id}`;
  const stored = await env.PHOTOS.put(key, request.body, { httpMetadata: { contentType: type } });
  const size = stored?.size ?? declared;
  if (size > max) {
    await env.PHOTOS.delete(key);
    return json({
      error: kind === "video"
        ? "영상이 100MB보다 커요. 더 짧게 줄이거나 압축한 뒤 올려 주세요."
        : "사진이 너무 커요.",
    }, 413);
  }
  await env.DB.prepare(
    `UPDATE milestones SET media_key = ?, media_content_type = ?, media_bytes = ?, photo_id = NULL, updated_at = ? WHERE id = ?`,
  )
    .bind(key, type, size, new Date().toISOString(), id)
    .run();
  return json({ ok: true, bytes: size });
});
