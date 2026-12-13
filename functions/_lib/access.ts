import { codeIsValidFormat, clip, familyCode, isId, json, timingSafeEqual } from "./http";
import type { Env } from "./types";

const LOCK_MS = 10 * 60 * 1000;
const MAX_FAILURES = 5;

export interface Actor {
  id: string;
  name: string;
  admin: boolean;
  tokenHash: string;
}

export function adminCode(env: Env): string {
  return (env.ADMIN_ACCESS_CODE ?? "").trim();
}

export function adminEnabled(env: Env): boolean {
  const code = adminCode(env);
  return code.length > 0 && codeIsValidFormat(code);
}

export function codesMatch(given: string, expected: string): boolean {
  const got = given.trim();
  if (!codeIsValidFormat(got) || !codeIsValidFormat(expected)) return false;
  return timingSafeEqual(got, expected);
}

export function deviceLabel(request: Request): string {
  const id = (request.headers.get("X-Device-Id") ?? "").trim().toLowerCase();
  return isId(id) ? id : "unknown";
}

export function sessionToken(request: Request): string {
  return (request.headers.get("X-Session-Token") ?? "").trim();
}

export function memberName(value: unknown): string {
  return clip(value, 40);
}

/** 가족 암호면 member, 관리자 암호면 admin. 둘 다 아니면 null. */
export function codeRole(env: Env, given: string): "admin" | "member" | null {
  const code = given.trim();
  if (!codeIsValidFormat(code)) return null;
  if (adminEnabled(env) && codesMatch(code, adminCode(env))) return "admin";
  const family = familyCode(env);
  if (family && codeIsValidFormat(family) && codesMatch(code, family)) return "member";
  return null;
}

export function canEdit(actor: Actor, ownerId: string | null | undefined, legacyName: string | null | undefined): boolean {
  if (actor.admin) return true;
  if (ownerId && ownerId === actor.id) return true;
  if (!ownerId && legacyName && legacyName === actor.name) return true;
  return false;
}

export function normName(value: string | null | undefined): string {
  return (value ?? "").trim().replace(/\s+/g, " ");
}

/** 관리자는 모두, 그 외에는 같은 구성원이거나 올린 사람 이름이 같을 때만 지울 수 있습니다. */
export function canDeletePhoto(actor: Actor, ownerId: string | null | undefined, uploaderName: string | null | undefined): boolean {
  if (actor.admin) return true;
  if (ownerId && ownerId === actor.id) return true;
  const mine = normName(actor.name);
  const theirs = normName(uploaderName);
  return mine.length > 0 && mine === theirs;
}

async function sha256Hex(value: string): Promise<string> {
  const bits = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bits)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function actorFromRequest(env: Env, request: Request): Promise<Actor | null> {
  const token = sessionToken(request);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.DB.prepare(
    `SELECT m.id, m.name, s.is_admin, s.token_hash, s.last_seen_at
     FROM sessions s
     JOIN members m ON m.id = s.member_id
     WHERE s.token_hash = ? AND s.revoked = 0`,
  )
    .bind(tokenHash)
    .first<{ id: string; name: string; is_admin: number; token_hash: string; last_seen_at: string }>();
  if (!row) return null;
  if (Date.now() - Date.parse(row.last_seen_at) > 60_000) {
    const now = new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare(`UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?`).bind(now, tokenHash),
      env.DB.prepare(`UPDATE members SET last_seen_at = ? WHERE id = ?`).bind(now, row.id),
    ]);
  }
  return { id: row.id, name: row.name, admin: row.is_admin === 1, tokenHash };
}

export async function requireActor(env: Env, request: Request): Promise<Actor | Response> {
  const who = await actorFromRequest(env, request);
  if (!who) return json({ error: "로그인이 필요해요." }, 401);
  return who;
}

export async function requireAdmin(env: Env, request: Request): Promise<Actor | Response> {
  const who = await requireActor(env, request);
  if (who instanceof Response) return who;
  if (!who.admin) return json({ error: "관리자로 들어간 뒤에만 할 수 있어요." }, 403);
  return who;
}

export async function requireOwner(
  env: Env,
  request: Request,
  ownerId: string | null | undefined,
  legacyName: string | null | undefined,
): Promise<Actor | Response> {
  const who = await requireActor(env, request);
  if (who instanceof Response) return who;
  if (!canEdit(who, ownerId, legacyName)) return json({ error: "본인이 남긴 것만 고칠 수 있어요." }, 403);
  return who;
}

export async function createSession(env: Env, memberId: string, device: string, admin: boolean): Promise<string> {
  const token = newToken();
  const tokenHash = await sha256Hex(token);
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO sessions (token_hash, member_id, device_label, is_admin, created_at, last_seen_at, revoked)
     VALUES (?, ?, ?, ?, ?, ?, 0)`,
  )
    .bind(tokenHash, memberId, device, admin ? 1 : 0, now, now)
    .run();
  await env.DB.prepare(`UPDATE members SET last_seen_at = ? WHERE id = ?`).bind(now, memberId).run();
  return token;
}

export async function revokeToken(env: Env, token: string): Promise<void> {
  if (!token) return;
  const tokenHash = await sha256Hex(token);
  await env.DB.prepare(`UPDATE sessions SET revoked = 1 WHERE token_hash = ?`).bind(tokenHash).run();
}

function lockMessage(until: string): string {
  const mins = Math.max(1, Math.ceil((Date.parse(until) - Date.now()) / 60000));
  return `암호를 여러 번 틀려서 ${mins}분 동안 잠겼어요.`;
}

export async function codeLock(env: Env, device: string): Promise<string | null> {
  const row = await env.DB.prepare(`SELECT locked_until FROM code_attempts WHERE device_label = ?`)
    .bind(device)
    .first<{ locked_until: string | null }>();
  if (row?.locked_until && row.locked_until > new Date().toISOString()) return lockMessage(row.locked_until);
  return null;
}

export async function codeFailed(env: Env, device: string): Promise<string> {
  const row = await env.DB.prepare(`SELECT failures FROM code_attempts WHERE device_label = ?`)
    .bind(device)
    .first<{ failures: number }>();
  const failures = (row?.failures ?? 0) + 1;
  const locked = failures >= MAX_FAILURES ? new Date(Date.now() + LOCK_MS).toISOString() : null;
  await env.DB.prepare(
    `INSERT INTO code_attempts (device_label, failures, locked_until)
     VALUES (?, ?, ?)
     ON CONFLICT(device_label) DO UPDATE SET failures = ?, locked_until = ?`,
  )
    .bind(device, failures, locked, failures, locked)
    .run();
  return locked ? lockMessage(locked) : "암호가 맞지 않아요.";
}

export async function codeSucceeded(env: Env, device: string): Promise<void> {
  await env.DB.prepare(`DELETE FROM code_attempts WHERE device_label = ?`).bind(device).run();
}
