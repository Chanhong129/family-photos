import { api, json, parseTakenDate } from "../_lib/http";

const defaults: Record<string, string> = {
  birth_date: "2026-08-14",
  child_name: "딸",
};

export const onRequestGet = api(async ({ env }) => {
  const rows = await env.DB.prepare(`SELECT key, value FROM family_settings`).all<{ key: string; value: string }>();
  const map = { ...defaults };
  for (const row of rows.results ?? []) map[row.key] = row.value;
  return json({ birthDate: map.birth_date, childName: map.child_name });
});

export const onRequestPut = api(async ({ request, env }) => {
  let body: { birthDate?: string; childName?: string } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "설정을 읽어내지 못했어요." }, 400);
  }
  const birth = parseTakenDate(body.birthDate);
  if (!birth) return json({ error: "생일 형식이 이상해요." }, 400);
  const name = String(body.childName ?? "딸").trim().slice(0, 20) || "딸";
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO family_settings (key, value) VALUES ('birth_date', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(birth),
    env.DB.prepare(`INSERT INTO family_settings (key, value) VALUES ('child_name', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(name),
  ]);
  return json({ birthDate: birth, childName: name });
});
