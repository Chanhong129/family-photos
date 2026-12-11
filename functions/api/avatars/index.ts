import { requireActor } from "../../_lib/access";
import { api, json } from "../../_lib/http";

const icons = new Set([
  "bear", "rabbit", "puppy", "cat", "sun", "moon", "star", "flower",
  "heart", "camera", "sprout", "cloud", "bottle", "crown", "chick", "leaf",
]);
const colors = new Set([
  "#f8c9b8", "#f6d7a7", "#f3c6d8", "#cde8d4", "#c9d8f2", "#e7d4f5", "#f7e3c4", "#d5e8e4",
]);

export async function ensureAvatarTable(env: { DB: D1Database }) {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS uploader_avatars (
      name TEXT PRIMARY KEY,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
  ).run();
}

export function avatarAllowed(icon: string, color: string) {
  return icons.has(icon) && colors.has(color);
}

export const onRequestGet = api(async ({ env }) => {
  await ensureAvatarTable(env);
  const rows = await env.DB.prepare(`SELECT name, icon, color FROM uploader_avatars`).all<{
    name: string;
    icon: string;
    color: string;
  }>();
  return json({
    items: (rows.results ?? []).map((row) => ({ name: row.name, icon: row.icon, color: row.color })),
  });
});

export const onRequestPut = api(async ({ request, env }) => {
  const who = await requireActor(env, request);
  if (who instanceof Response) return who;
  let body: { icon?: string; color?: string } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "아이콘을 읽어내지 못했어요." }, 400);
  }
  const icon = String(body.icon ?? "");
  const color = String(body.color ?? "").toLowerCase();
  if (!avatarAllowed(icon, color)) return json({ error: "고를 수 있는 아이콘이 아니에요." }, 400);
  await ensureAvatarTable(env);
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO uploader_avatars (name, icon, color, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(name) DO UPDATE SET icon = excluded.icon, color = excluded.color, updated_at = excluded.updated_at`,
  )
    .bind(who.name, icon, color, now)
    .run();
  return json({ name: who.name, icon, color });
});
