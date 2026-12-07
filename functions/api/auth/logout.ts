import { revokeToken, sessionToken } from "../../_lib/access";
import { api, json } from "../../_lib/http";

export const onRequestPost = api(async ({ request, env }) => {
  await revokeToken(env, sessionToken(request));
  return json({ ok: true });
});