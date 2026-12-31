import { requireActor } from "../../_lib/access";
import { api, clip, decodeCursor, isId, json, parseTakenAt, parseTakenDate } from "../../_lib/http";
import { listPhotos } from "../../_lib/photos";
import { cleanupStalePending } from "../../_lib/prune";

const displayTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const originalTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/gif"]);

interface Meta {
  uploaderName?: string;
  memo?: string;
  takenAt?: string;
  takenDate?: string;
  width?: number;
  height?: number;
  mediaKind?: string;
  displayContentType?: string;
  thumbContentType?: string;
  originalContentType?: string | null;
  batchId?: string | null;
}

export const onRequestGet = api(async ({ request, env }) => {
  const url = new URL(request.url);
  const dateRaw = url.searchParams.get("date");
  const date = dateRaw ? parseTakenDate(dateRaw) : null;
  if (dateRaw && !date) return json({ error: "날짜 형식이 이상해요." }, 400);
  const order = url.searchParams.get("order") === "asc" ? "asc" : "desc";
  const sort = url.searchParams.get("sort") === "uploaded" ? "uploaded" : "taken";
  const limitRaw = Number(url.searchParams.get("limit") ?? "20");
  const limit = Number.isFinite(limitRaw) ? Math.min(60, Math.max(1, Math.floor(limitRaw))) : 20;
  const cursorRaw = url.searchParams.get("cursor");
  const cursor = cursorRaw ? decodeCursor(cursorRaw) : null;
  if (cursorRaw && (!cursor || !isId(cursor.b))) return json({ error: "다음 페이지를 열지 못했어요." }, 400);
  const who = await requireActor(env, request);
  if (who instanceof Response) return who;
  const page = await listPhotos(env, { liker: who.name, date, order, sort, cursor, limit });
  return json(page);
});

export const onRequestPost = api(async ({ request, env }) => {
  let meta: Meta;
  try {
    meta = await request.json();
  } catch {
    return json({ error: "사진 정보를 읽어내지 못했어요." }, 400);
  }

  // 동영상은 아직 받지 않습니다. 나중에 mediaKind === "video" 분기에서
  // 원본을 R2에 넣고, 브라우저가 만든 포스터를 thumb 로 저장하면 됩니다.
  // 표와 media_kind 컬럼은 이미 그 자리를 남겨 두었습니다.
  if (meta.mediaKind === "video") {
    return json({ error: "동영상은 아직 올릴 수 없어요.", code: "video_not_supported" }, 415);
  }
  if (meta.mediaKind && meta.mediaKind !== "photo") {
    return json({ error: "지원하지 않는 종류예요." }, 400);
  }

  const memo = clip(meta.memo, 140);
  const takenDate = parseTakenDate(meta.takenDate);
  if (!takenDate) return json({ error: "찍은 날짜가 필요해요." }, 400);
  const takenAt = parseTakenAt(meta.takenAt) ?? `${takenDate}T00:00:00.000Z`;
  const width = numberOrNull(meta.width);
  const height = numberOrNull(meta.height);
  const displayType = (meta.displayContentType || "image/jpeg").toLowerCase();
  const thumbType = (meta.thumbContentType || "image/jpeg").toLowerCase();
  if (!displayTypes.has(displayType) || !displayTypes.has(thumbType)) {
    return json({ error: "표시용 사진은 JPEG, PNG, WebP 만 받을 수 있어요." }, 400);
  }
  let originalType: string | null = null;
  if (meta.originalContentType) {
    originalType = meta.originalContentType.toLowerCase();
    if (!originalTypes.has(originalType)) {
      return json({ error: "이 원본 형식은 받지 않아요." }, 400);
    }
  }

  const who = await requireActor(env, request);
  if (who instanceof Response) return who;
  // 올린 쪽이 보낸 batchId 는 쓰지 않습니다. 묶음은 구성원과 찍은 날짜뿐입니다.
  const batchId = groupKey(who.id, who.name, takenDate);
  await cleanupStalePending(env);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO photos (
       id, media_kind, status, uploader_name, uploaded_at, taken_at, taken_date, memo,
       width, height, display_content_type, thumb_content_type, original_content_type, batch_id, member_id, device_id
     ) VALUES (?, 'photo', 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      who.name,
      now,
      takenAt,
      takenDate,
      memo || null,
      width,
      height,
      displayType,
      thumbType,
      originalType,
      batchId,
      who.id,
      who.deviceId,
    )
    .run();

  return json({ id }, 201);
});

function groupKey(memberId: string, name: string, takenDate: string): string {
  const who = memberId.trim() || name.trim();
  return `g:${who}:${takenDate.trim()}`;
}

function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 20000) return null;
  return n;
}
