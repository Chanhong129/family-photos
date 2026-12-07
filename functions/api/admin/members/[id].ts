import { memberName, requireAdmin } from "../../../_lib/access";
import { api, isId, json, one } from "../../../_lib/http";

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
    await env.DB.batch([
      env.DB.prepare(`UPDATE photos SET member_id = ?, uploader_name = ? WHERE member_id = ?`).bind(target.id, target.name, id),
      env.DB.prepare(`UPDATE comments SET member_id = ?, author_name = ? WHERE member_id = ?`).bind(target.id, target.name, id),
      env.DB.prepare(`UPDATE likes SET member_id = ?, liker_name = ? WHERE member_id = ?`).bind(target.id, target.name, id),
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
    await env.DB.batch([
      env.DB.prepare(`UPDATE members SET name = ? WHERE id = ?`).bind(name, id),
      env.DB.prepare(`UPDATE photos SET uploader_name = ? WHERE member_id = ?`).bind(name, id),
      env.DB.prepare(`UPDATE comments SET author_name = ? WHERE member_id = ?`).bind(name, id),
      env.DB.prepare(`UPDATE likes SET liker_name = ? WHERE member_id = ?`).bind(name, id),
    ]);
  }
  return json({ ok: true });
});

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
