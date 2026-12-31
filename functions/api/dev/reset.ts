import { api, json } from "../../_lib/http";

/** 로컬 시드 전용. ALLOW_DEV_SEED=true 가 아니면 없는 주소처럼 응답합니다. */
export const onRequestPost = api(async ({ env }) => {
  if (env.ALLOW_DEV_SEED !== "true") return json({ error: "없는 주소예요." }, 404);
  let cursor: string | undefined;
  do {
    const listed = await env.PHOTOS.list({ cursor, limit: 500 });
    if (listed.objects.length) await env.PHOTOS.delete(listed.objects.map((object) => object.key));
    cursor = listed.truncated ? listed.cursor : undefined;
  } while (cursor);
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM comments`),
    env.DB.prepare(`DELETE FROM likes`),
    env.DB.prepare(`DELETE FROM upload_log`),
    env.DB.prepare(`DELETE FROM photos`),
    env.DB.prepare(`DELETE FROM growth_entries`),
    env.DB.prepare(`DELETE FROM milestones`),
    env.DB.prepare(`DELETE FROM photo_views`),
    env.DB.prepare(`DELETE FROM milestone_comments`),
    env.DB.prepare(`DELETE FROM milestone_likes`),
    env.DB.prepare(`DELETE FROM sessions`),
    env.DB.prepare(`DELETE FROM devices`),
    env.DB.prepare(`DELETE FROM code_attempts`),
    env.DB.prepare(`DELETE FROM members`),
  ]);
  return json({ ok: true });
});
