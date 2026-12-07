import { codeFailed, codeLock, codeRole, codeSucceeded, deviceLabel } from "../../_lib/access";
import { api, json } from "../../_lib/http";

export const onRequestPost = api(async ({ request, env }) => {
  let body: { code?: string } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "암호를 읽어내지 못했어요." }, 400);
  }
  const device = deviceLabel(request);
  const locked = await codeLock(env, device);
  if (locked) return json({ error: locked }, 429);
  const role = codeRole(env, String(body.code ?? ""));
  if (!role) {
    const error = await codeFailed(env, device);
    return json({ error }, error.includes("잠겼") ? 429 : 401);
  }
  await codeSucceeded(env, device);
  const rows = await env.DB.prepare(`SELECT name FROM members ORDER BY name COLLATE NOCASE, name`).all<{ name: string }>();
  return json({
    admin: role === "admin",
    members: (rows.results ?? []).map((row) => row.name),
  });
});
