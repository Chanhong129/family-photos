import { accessRequired, api, codeIsValidFormat, json, timingSafeEqual } from "../../_lib/http";

export const onRequestPost = api(async ({ request, env }) => {
  let body: { code?: string } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "암호를 읽어내지 못했어요." }, 400);
  }
  if (!accessRequired(env)) return json({ ok: true, accessCodeRequired: false });
  if (!env.FAMILY_ACCESS_CODE) {
    return json({ error: "서버에 가족 암호가 아직 설정되지 않았어요." }, 503);
  }
  const code = (body.code ?? "").trim();
  if (!codeIsValidFormat(code) || !timingSafeEqual(code, env.FAMILY_ACCESS_CODE)) {
    return json({ error: "암호가 맞지 않아요." }, 401);
  }
  return json({ ok: true, accessCodeRequired: true });
});
