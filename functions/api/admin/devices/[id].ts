import { memberName, refreshMemberLastSeen, requireAdmin } from "../../../_lib/access";
import { api, isId, json, one } from "../../../_lib/http";
import type { Env } from "../../../_lib/types";

export const onRequestPatch = api(async ({ params, request, env }) => {
  const who = await requireAdmin(env, request);
  if (who instanceof Response) return who;
  const id = one(params.id).toLowerCase();
  if (!isId(id)) return json({ error: "기기를 찾지 못했어요." }, 404);
  const device = await env.DB.prepare(`SELECT id, member_id FROM devices WHERE id = ?`)
    .bind(id)
    .first<{ id: string; member_id: string }>();
  if (!device) return json({ error: "기기를 찾지 못했어요." }, 404);

  let body: { name?: string; moveRecords?: boolean } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "내용을 읽어내지 못했어요." }, 400);
  }
  const name = memberName(body.name);
  if (!name) return json({ error: "이름을 적어 주세요." }, 400);

  const from = await env.DB.prepare(`SELECT id, name FROM members WHERE id = ?`)
    .bind(device.member_id)
    .first<{ id: string; name: string }>();
  if (!from) return json({ error: "지금 이름을 찾지 못했어요." }, 404);

  let target = await env.DB.prepare(`SELECT id, name FROM members WHERE name = ?`).bind(name).first<{ id: string; name: string }>();
  const now = new Date().toISOString();
  if (!target) {
    const memberId = crypto.randomUUID();
    await env.DB.prepare(`INSERT INTO members (id, name, created_at, last_seen_at) VALUES (?, ?, ?, ?)`)
      .bind(memberId, name, now, now)
      .run();
    target = { id: memberId, name };
  }

  await env.DB.batch([
    env.DB.prepare(`UPDATE devices SET member_id = ? WHERE id = ?`).bind(target.id, id),
    env.DB.prepare(`UPDATE sessions SET member_id = ? WHERE device_label = ? AND revoked = 0`).bind(target.id, id),
  ]);

  let moved = { photos: 0, comments: 0, likes: 0, views: 0 };
  if (body.moveRecords) {
    moved = await moveDeviceRecords(env, id, target.id, target.name);
  }

  await refreshMemberLastSeen(env, from.id);
  await refreshMemberLastSeen(env, target.id);

  return json({
    ok: true,
    deviceId: id,
    from: { id: from.id, name: from.name },
    member: { id: target.id, name: target.name },
    movedRecords: body.moveRecords === true,
    moved,
    pastRecordsNeedDeviceId: true,
  });
});

async function moveDeviceRecords(env: Env, deviceId: string, memberId: string, name: string) {
  const photos = await env.DB.prepare(`UPDATE photos SET member_id = ?, uploader_name = ? WHERE device_id = ?`)
    .bind(memberId, name, deviceId)
    .run();
  await env.DB.prepare(
    `UPDATE photos SET batch_id = 'g:' || trim(member_id) || ':' || trim(taken_date)
     WHERE device_id = ? AND member_id = ? AND taken_date IS NOT NULL AND trim(taken_date) != ''`,
  )
    .bind(deviceId, memberId)
    .run();

  const comments = await env.DB.prepare(`UPDATE comments SET member_id = ?, author_name = ? WHERE device_id = ?`)
    .bind(memberId, name, deviceId)
    .run();
  const momentComments = await env.DB.prepare(`UPDATE milestone_comments SET member_id = ?, author_name = ? WHERE device_id = ?`)
    .bind(memberId, name, deviceId)
    .run();

  await env.DB.prepare(
    `DELETE FROM likes WHERE device_id = ? AND EXISTS (
       SELECT 1 FROM likes k WHERE k.photo_id = likes.photo_id AND k.liker_name = ? AND IFNULL(k.device_id, '') != ?
     )`,
  )
    .bind(deviceId, name, deviceId)
    .run();
  const likes = await env.DB.prepare(`UPDATE likes SET member_id = ?, liker_name = ? WHERE device_id = ?`)
    .bind(memberId, name, deviceId)
    .run();

  await env.DB.prepare(
    `DELETE FROM milestone_likes WHERE device_id = ? AND EXISTS (
       SELECT 1 FROM milestone_likes k
       WHERE k.milestone_id = milestone_likes.milestone_id AND k.liker_name = ? AND IFNULL(k.device_id, '') != ?
     )`,
  )
    .bind(deviceId, name, deviceId)
    .run();
  const momentLikes = await env.DB.prepare(`UPDATE milestone_likes SET member_id = ?, liker_name = ? WHERE device_id = ?`)
    .bind(memberId, name, deviceId)
    .run();

  const views = await env.DB.prepare(`UPDATE photo_views SET member_id = ?, viewer_name = ? WHERE device_id = ?`)
    .bind(memberId, name, deviceId)
    .run();

  return {
    photos: Number(photos.meta.changes ?? 0),
    comments: Number(comments.meta.changes ?? 0) + Number(momentComments.meta.changes ?? 0),
    likes: Number(likes.meta.changes ?? 0) + Number(momentLikes.meta.changes ?? 0),
    views: Number(views.meta.changes ?? 0),
  };
}
