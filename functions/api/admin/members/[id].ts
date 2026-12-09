import { memberName, requireAdmin } from "../../../_lib/access";
import { api, isId, json, one } from "../../../_lib/http";
import type { Env } from "../../../_lib/types";

export const onRequestPatch = api(async ({ params, request, env }) => {
  const who = await requireAdmin(env, request);
  if (who instanceof Response) return who;
  const id = one(params.id).toLowerCase();
  if (!isId(id)) return json({ error: "구성원을 찾지 못했어요." }, 404);
  const existing = await env.DB.prepare(`SELECT id, name FROM members WHERE id = ?`).bind(id).first<{ id: string; name: string }>();
  if (!existing) return json({ error: "구성원을 찾지 못했어요." }, 404);
  let body: { name?: string; mergeInto?: string } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "내용을 읽어내지 못했어요." }, 400);
  }
  if (body.mergeInto) {
    const into = body.mergeInto.toLowerCase();
    if (!isId(into) || into === id) return json({ error: "합칠 구성원을 골라 주세요." }, 400);
    const target = await env.DB.prepare(`SELECT id, name FROM members WHERE id = ?`).bind(into).first<{ id: string; name: string }>();
    if (!target) return json({ error: "합칠 구성원을 찾지 못했어요." }, 404);
    await retarget(env, id, existing.name, target.id, target.name);
    await env.DB.batch([
      env.DB.prepare(`UPDATE sessions SET revoked = 1 WHERE member_id = ?`).bind(id),
      env.DB.prepare(`DELETE FROM members WHERE id = ?`).bind(id),
    ]);
    return json({ ok: true, mergedInto: target.id });
  }
  if (body.name !== undefined) {
    const name = memberName(body.name);
    if (!name) return json({ error: "이름을 적어 주세요." }, 400);
    const clash = await env.DB.prepare(`SELECT id FROM members WHERE name = ? AND id <> ?`).bind(name, id).first();
    if (clash) return json({ error: "이미 있는 이름이에요. 합치기를 사용해 주세요." }, 409);
    await env.DB.prepare(`UPDATE members SET name = ? WHERE id = ?`).bind(name, id).run();
    await retarget(env, id, existing.name, id, name);
  }
  return json({ ok: true });
});

async function retarget(env: Env, fromId: string, fromName: string, toId: string, toName: string) {
  const db = env.DB;
  const photoWhere = `(member_id = ?1 OR ((member_id IS NULL OR trim(member_id) = '') AND trim(uploader_name) = ?2))`;
  await db.prepare(`UPDATE photos SET member_id = ?3, uploader_name = ?4 WHERE ${photoWhere}`).bind(fromId, fromName, toId, toName).run();
  await db.prepare(
    `UPDATE photos SET batch_id = 'g:' || trim(member_id) || ':' || trim(taken_date)
     WHERE member_id = ? AND taken_date IS NOT NULL AND trim(taken_date) != ''`,
  ).bind(toId).run();
  const commentWhere = `(member_id = ?1 OR ((member_id IS NULL OR trim(member_id) = '') AND trim(author_name) = ?2))`;
  await db.prepare(`UPDATE comments SET member_id = ?3, author_name = ?4 WHERE ${commentWhere}`).bind(fromId, fromName, toId, toName).run();
  await db.prepare(`UPDATE milestone_comments SET member_id = ?3, author_name = ?4 WHERE ${commentWhere}`).bind(fromId, fromName, toId, toName).run();
  await db.prepare(
    `DELETE FROM likes WHERE rowid IN (
       SELECT l.rowid FROM likes l
       WHERE (l.member_id = ?1 OR ((l.member_id IS NULL OR trim(l.member_id) = '') AND trim(l.liker_name) = ?2))
         AND EXISTS (SELECT 1 FROM likes k WHERE k.photo_id = l.photo_id AND k.liker_name = ?3 AND k.rowid != l.rowid)
     )`,
  ).bind(fromId, fromName, toName).run();
  const likeWhere = `(member_id = ?1 OR ((member_id IS NULL OR trim(member_id) = '') AND trim(liker_name) = ?2))`;
  await db.prepare(`UPDATE likes SET member_id = ?3, liker_name = ?4 WHERE ${likeWhere}`).bind(fromId, fromName, toId, toName).run();
  await db.prepare(
    `DELETE FROM milestone_likes WHERE rowid IN (
       SELECT l.rowid FROM milestone_likes l
       WHERE (l.member_id = ?1 OR ((l.member_id IS NULL OR trim(l.member_id) = '') AND trim(l.liker_name) = ?2))
         AND EXISTS (SELECT 1 FROM milestone_likes k WHERE k.milestone_id = l.milestone_id AND k.liker_name = ?3 AND k.rowid != l.rowid)
     )`,
  ).bind(fromId, fromName, toName).run();
  await db.prepare(`UPDATE milestone_likes SET member_id = ?3, liker_name = ?4 WHERE ${likeWhere}`).bind(fromId, fromName, toId, toName).run();
  await db.prepare(`UPDATE upload_log SET uploader_name = ? WHERE trim(uploader_name) = ?`).bind(toName, fromName).run();
}

export const onRequestDelete = api(async ({ params, request, env }) => {
  const who = await requireAdmin(env, request);
  if (who instanceof Response) return who;
  const id = one(params.id).toLowerCase();
  if (!isId(id)) return json({ error: "구성원을 찾지 못했어요." }, 404);
  if (id === who.id) return json({ error: "지금 로그인한 구성원은 여기서 지우지 못해요." }, 400);
  const existing = await env.DB.prepare(`SELECT id FROM members WHERE id = ?`).bind(id).first();
  if (!existing) return json({ error: "구성원을 찾지 못했어요." }, 404);
  await env.DB.batch([
    env.DB.prepare(`UPDATE photos SET member_id = NULL WHERE member_id = ?`).bind(id),
    env.DB.prepare(`UPDATE comments SET member_id = NULL WHERE member_id = ?`).bind(id),
    env.DB.prepare(`UPDATE likes SET member_id = NULL WHERE member_id = ?`).bind(id),
    env.DB.prepare(`DELETE FROM sessions WHERE member_id = ?`).bind(id),
    env.DB.prepare(`DELETE FROM members WHERE id = ?`).bind(id),
  ]);
  return json({ ok: true });
});
