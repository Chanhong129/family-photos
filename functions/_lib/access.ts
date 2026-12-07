import { codeIsValidFormat, isId, json, timingSafeEqual } from "./http";
import type { Env } from "./types";

export interface DeviceRow {
  id: string;
  nickname: string | null;
  is_admin: number;
  revoked: number;
  created_at: string;
  last_seen_at: string;
}

export function adminCode(env: Env): string {
  return (env.ADMIN_ACCESS_CODE ?? "").trim();
}

export function adminEnabled(env: Env): boolean {
  const code = adminCode(env);
  return code.length > 0 && codeIsValidFormat(code);
}

export function deviceId(request: Request): string | null {
  const id = (request.headers.get("X-Device-Id") ?? "").trim().toLowerCase();
  return isId(id) ? id : null;
}

export async function loadDevice(env: Env, id: string): Promise<DeviceRow | null> {
  return env.DB.prepare(
    `SELECT id, nickname, is_admin, revoked, created_at, last_seen_at FROM devices WHERE id = ?`,
  )
    .bind(id)
    .first<DeviceRow>();
}

export async function touchDevice(env: Env, id: string, nickname?: string | null): Promise<DeviceRow | null> {
  const now = new Date().toISOString();
  const name = nickname?.trim() ? nickname.trim() : null;
  await env.DB.prepare(
    `INSERT INTO devices (id, nickname, is_admin, revoked, created_at, last_seen_at)
     VALUES (?1, ?2, 0, 0, ?3, ?3)
     ON CONFLICT(id) DO UPDATE SET
       nickname = COALESCE(?2, devices.nickname),
       last_seen_at = ?3`,
  )
    .bind(id, name, now)
    .run();
  return loadDevice(env, id);
}

export async function isAdminDevice(env: Env, id: string | null): Promise<boolean> {
  if (!id) return false;
  const row = await loadDevice(env, id);
  return Boolean(row && row.is_admin === 1 && row.revoked !== 1);
}

export async function requireWritable(env: Env, request: Request): Promise<Response | null> {
  const id = deviceId(request);
  if (!id) return json({ error: "기기를 알 수 없어요. 페이지를 새로고침해 주세요." }, 400);
  const row = await loadDevice(env, id);
  if (row?.revoked === 1) return json({ error: "이 기기는 관리자가 막았어요." }, 403);
  if (!row) await touchDevice(env, id, null);
  return null;
}

export async function requireAdmin(env: Env, request: Request): Promise<Response | null> {
  const blocked = await requireWritable(env, request);
  if (blocked) return blocked;
  if (!(await isAdminDevice(env, deviceId(request)))) return json({ error: "관리자만 할 수 있어요." }, 403);
  return null;
}

export async function requireOwnerOrAdmin(env: Env, request: Request, owner: string | null): Promise<Response | null> {
  const blocked = await requireWritable(env, request);
  if (blocked) return blocked;
  const id = deviceId(request);
  if (await isAdminDevice(env, id)) return null;
  if (owner && id && owner === id) return null;
  return json(
    { error: owner ? "이 기기로 남긴 것만 고칠 수 있어요." : "예전 기록은 관리자만 고칠 수 있어요." },
    403,
  );
}

export function codesMatch(given: string, expected: string): boolean {
  const got = given.trim();
  if (!codeIsValidFormat(got) || !codeIsValidFormat(expected)) return false;
  return timingSafeEqual(got, expected);
}
