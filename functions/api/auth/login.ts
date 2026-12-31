import {
  codeFailed,
  codeLock,
  codeRole,
  codeSucceeded,
  createSession,
  deviceLabel,
  memberName,
  revokeToken,
} from "../../_lib/access";
import { api, json } from "../../_lib/http";

export const onRequestPost = api(async ({ request, env }) => {
  let body: { code?: string; name?: string } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "로그인 내용을 읽어내지 못했어요." }, 400);
  }
  const device = deviceLabel(request);
  const locked = await codeLock(env, device);
  if (locked) return json({ error: locked }, 429);
  const role = codeRole(env, String(body.code ?? ""));
  if (!role) {
    const error = await codeFailed(env, device);
    return json({ error }, error.includes("잠겼") ? 429 : 401);
  }
  const name = memberName(body.name);
  if (!name) return json({ error: "이름을 적어 주세요." }, 400);
  await codeSucceeded(env, device);
  let member = await env.DB.prepare(`SELECT id, name FROM members WHERE name = ?`).bind(name).first<{ id: string; name: string }>();
  const now = new Date().toISOString();
  if (!member) {
    const id = crypto.randomUUID();
    await env.DB.prepare(`INSERT INTO members (id, name, created_at, last_seen_at) VALUES (?, ?, ?, ?)`)
      .bind(id, name, now, now)
      .run();
    member = { id, name };
  }
  await revokeToken(env, request.headers.get("X-Session-Token") ?? "");
  const token = await createSession(env, member.id, device, role === "admin", request);
  return json({
    token,
    member: { id: member.id, name: member.name },
    admin: role === "admin",
  });
});
