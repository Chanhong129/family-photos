import { api, isId, json, one } from "../../../_lib/http";
import { getPhoto } from "../../../_lib/photos";
import type { PhotoRow } from "../../../_lib/types";

function extOf(type: string | null, key: string): string {
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  if (type === "image/heic") return "heic";
  if (type === "image/heif") return "heif";
  if (type === "image/gif") return "gif";
  if (key.endsWith(".png")) return "png";
  return "jpg";
}

function pick(photo: PhotoRow, variant: string): { key: string; type: string | null } | null {
  if (variant === "thumb" && photo.thumb_key) return { key: photo.thumb_key, type: photo.thumb_content_type };
  if (variant === "original") {
    if (photo.original_key) return { key: photo.original_key, type: photo.original_content_type };
    if (photo.display_key) return { key: photo.display_key, type: photo.display_content_type };
    if (photo.thumb_key) return { key: photo.thumb_key, type: photo.thumb_content_type };
    return null;
  }
  if (photo.display_key) return { key: photo.display_key, type: photo.display_content_type };
  if (photo.original_key) return { key: photo.original_key, type: photo.original_content_type };
  if (photo.thumb_key) return { key: photo.thumb_key, type: photo.thumb_content_type };
  return null;
}

export const onRequestGet = api(async ({ params, request, env }) => {
  const id = one(params.id);
  if (!isId(id)) return json({ error: "사진을 찾지 못했어요." }, 404);
  const photo = await getPhoto(env, id);
  if (!photo || photo.status !== "ready") return json({ error: "사진을 찾지 못했어요." }, 404);
  const variant = new URL(request.url).searchParams.get("variant") ?? "display";
  const chosen = pick(photo, variant);
  if (!chosen) return json({ error: "파일이 없어요." }, 404);
  const object = await env.PHOTOS.get(chosen.key);
  if (!object) return json({ error: "파일이 없어요." }, 404);
  const type = object.httpMetadata?.contentType || chosen.type || "application/octet-stream";
  const headers = new Headers();
  headers.set("content-type", type);
  headers.set("cache-control", "private, max-age=3600");
  const download = new URL(request.url).searchParams.get("download");
  if (download === "1") {
    const filename = `baby-${photo.taken_date}.${extOf(type, chosen.key)}`;
    headers.set("content-disposition", `attachment; filename="${filename}"`);
  }
  return new Response(object.body, { headers });
});
