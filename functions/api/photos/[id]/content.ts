import { requireOwner } from "../../../_lib/access";
import { api, isId, json, one } from "../../../_lib/http";
import { getPhoto } from "../../../_lib/photos";

const limits: Record<string, number> = {
  display: 2_000_000,
  thumb: 250_000,
  original: 30_000_000,
};

const displayTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const originalTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/gif"]);

export const onRequestPut = api(async ({ params, request, env }) => {
  const id = one(params.id);
  if (!isId(id)) return json({ error: "사진을 찾지 못했어요." }, 404);
  const photo = await getPhoto(env, id);
  if (!photo || (photo.status !== "pending" && photo.status !== "ready")) {
    return json({ error: "올릴 수 있는 사진이 아니에요." }, 404);
  }
  if (photo.status === "ready") {
    const who = await requireOwner(env, request, photo.member_id, photo.uploader_name);
    if (who instanceof Response) return who;
  }
  if (typeStartsVideo(request)) return json({ error: "영상은 올릴 수 없어요. 사진만 바꿔 주세요." }, 415);

  const variant = new URL(request.url).searchParams.get("variant") ?? "";
  const max = limits[variant];
  if (!max) return json({ error: "파일 종류를 알 수 없어요." }, 400);
  if (variant === "original" && !photo.original_content_type) {
    return json({ error: "원본은 이번 업로드에 포함되지 않았어요." }, 400);
  }

  const type = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const allowed = variant === "original" ? originalTypes : displayTypes;
  if (!allowed.has(type)) return json({ error: "이 형식은 받지 않아요." }, 400);

  const declared = Number(request.headers.get("content-length") ?? "0");
  if (!Number.isFinite(declared) || declared <= 0) return json({ error: "파일이 비어 있어요." }, 400);
  if (declared > max) return json({ error: "파일이 너무 커요." }, 413);
  if (!request.body) return json({ error: "파일이 비어 있어요." }, 400);

  const key = `${variant}/${id}`;
  const stored = await env.PHOTOS.put(key, request.body, {
    httpMetadata: { contentType: type },
  });
  const size = stored?.size ?? declared;
  if (size > max) {
    await env.PHOTOS.delete(key);
    return json({ error: "파일이 너무 커요." }, 413);
  }

  if (variant === "display") {
    await env.DB.prepare(
      `UPDATE photos SET display_key = ?, display_bytes = ?, display_content_type = ?, display_pruned_at = NULL WHERE id = ?`,
    )
      .bind(key, size, type, id)
      .run();
  } else if (variant === "thumb") {
    await env.DB.prepare(`UPDATE photos SET thumb_key = ?, thumb_bytes = ?, thumb_content_type = ? WHERE id = ?`)
      .bind(key, size, type, id)
      .run();
  } else {
    await env.DB.prepare(`UPDATE photos SET original_key = ?, original_bytes = ?, original_content_type = ? WHERE id = ?`)
      .bind(key, size, type, id)
      .run();
  }
  return json({ ok: true, bytes: size });
});

function typeStartsVideo(request: Request) {
  const type = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  return type.startsWith("video/");
}
