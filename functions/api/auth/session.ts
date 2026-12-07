import { actorFromRequest } from "../../_lib/access";
import { api, json } from "../../_lib/http";

export const onRequestGet = api(async ({ request, env }) => {
  const who = await actorFromRequest(env, request);
  if (!who) return json({ error: "로그인이 필요해요." }, 401);
  return json({ member: { id: who.id, name: who.name }, admin: who.admin });
});
