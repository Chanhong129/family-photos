import { canEdit, requireActor } from "../../_lib/access";
import { api, isId, json } from "../../_lib/http";
import { ensureSortOrder, getPhoto } from "../../_lib/photos";

export const onRequestPost = api(async ({ request, env }) => {
  const who = await requireActor(env, request);
  if (who instanceof Response) return who;
  let body: { ids?: string[] } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "순서를 읽어내지 못했어요." }, 400);
  }
  const ids = (body.ids ?? []).filter((id) => isId(id));
  if (ids.length < 2) return json({ error: "순서를 바꿀 사진이 없어요." }, 400);
  await ensureSortOrder(env);
  for (const id of ids) {
    const photo = await getPhoto(env, id);
    if (!photo || photo.status !== "ready") return json({ error: "사진을 찾지 못했어요." }, 404);
    if (!canEdit(who, photo.member_id, photo.uploader_name)) {
      return json({ error: "본인이 남긴 것만 고칠 수 있어요." }, 403);
    }
  }
  await env.DB.batch(ids.map((id, index) => env.DB.prepare(`UPDATE photos SET sort_order = ? WHERE id = ?`).bind(index, id)));
  return json({ ok: true, ids });
});
