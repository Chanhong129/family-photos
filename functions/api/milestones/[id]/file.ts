import { api, isId, json, one } from "../../../_lib/http";

export const onRequestGet = api(async ({ params, request, env }) => {
  const id = one(params.id);
  if (!isId(id)) return json({ error: "기록을 찾지 못했어요." }, 404);
  const row = await env.DB.prepare(
    `SELECT media_key, poster_key, media_content_type, media_kind, happened_on FROM milestones WHERE id = ?`,
  )
    .bind(id)
    .first<{
      media_key: string | null;
      poster_key: string | null;
      media_content_type: string | null;
      media_kind: string | null;
      happened_on: string;
    }>();
  if (!row) return json({ error: "기록을 찾지 못했어요." }, 404);
  const variant = new URL(request.url).searchParams.get("variant") ?? "media";
  const key = variant === "poster" ? row.poster_key : row.media_key;
  if (!key) return json({ error: "파일이 없어요." }, 404);
  const object = await env.PHOTOS.get(key);
  if (!object) return json({ error: "파일이 없어요." }, 404);
  const type = object.httpMetadata?.contentType || row.media_content_type || "application/octet-stream";
  const headers = new Headers();
  headers.set("content-type", type);
  headers.set("cache-control", "private, max-age=3600");
  if (new URL(request.url).searchParams.get("download") === "1") {
    const ext = type.includes("mp4") ? "mp4" : type.includes("webm") ? "webm" : type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
    headers.set("content-disposition", `attachment; filename="moment-${row.happened_on}.${ext}"`);
  }
  return new Response(object.body, { headers });
});
