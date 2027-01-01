import type { Env } from "./types";

export function truthy(value: string | undefined): boolean {
  return value === "1" || value === "true" || value === "TRUE" || value === "yes";
}

export function accessRequired(env: Env): boolean {
  return !truthy(env.ACCESS_CODE_DISABLED);
}

export function codeIsValidFormat(code: string): boolean {
  return /^[\x21-\x7E]{4,64}$/.test(code);
}

export function timingSafeEqual(a: string, b: string): boolean {
  const ae = new TextEncoder().encode(a);
  const be = new TextEncoder().encode(b);
  const n = Math.max(ae.length, be.length);
  let diff = ae.length ^ be.length;
  for (let i = 0; i < n; i++) diff |= (ae[i] ?? 0) ^ (be[i] ?? 0);
  return diff === 0;
}

/** Pages 시크릿에 줄바꿈이 붙어도 비교는 같은 암호로 봅니다. */
export function familyCode(env: Env): string {
  return (env.FAMILY_ACCESS_CODE ?? "").trim();
}

export function isAuthorized(request: Request, env: Env): boolean {
  if (!accessRequired(env)) return true;
  const expected = familyCode(env);
  if (!expected || !codeIsValidFormat(expected)) return false;
  const got = (request.headers.get("X-Family-Code") ?? "").trim();
  if (!codeIsValidFormat(got)) return false;
  return timingSafeEqual(got, expected);
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

const localOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

export function withCors(request: Request, response: Response): Response {
  const origin = request.headers.get("Origin");
  if (!origin || !localOrigin.test(origin)) return response;
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", origin);
  headers.set("Vary", "Origin");
  headers.set("Access-Control-Allow-Headers", "Content-Type, X-Family-Code, X-Device-Id, X-Session-Token, X-Device-UA, X-Device-Model, X-Device-Platform, X-Device-Platform-Version");
  headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export function storageLimit(env: Env): number {
  const n = Number(env.STORAGE_LIMIT_BYTES ?? 10_200_547_328);
  return Number.isFinite(n) && n > 0 ? n : 10_200_547_328;
}

export function one(value: unknown): string {
  if (Array.isArray(value)) return String(value[0] ?? "");
  return String(value ?? "");
}

export function isId(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

export function clip(input: unknown, max: number): string {
  const s = String(input ?? "").replace(/[\u0000-\u001F]/g, " ").trim();
  const chars = Array.from(s);
  return chars.length > max ? chars.slice(0, max).join("") : chars.join("");
}

export function parseTakenDate(value: unknown): string | null {
  const s = String(value ?? "");
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 2000 || y > 2100) return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return s;
}

export function parseTakenAt(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  const t = Date.parse(value);
  if (!Number.isFinite(t)) return null;
  return new Date(t).toISOString();
}

export function encodeCursor(a: string, b: string): string {
  const raw = btoa(`${a}\n${b}`);
  return raw.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export function decodeCursor(cursor: string | null): { a: string; b: string } | null {
  if (!cursor) return null;
  try {
    const pad = cursor.length % 4 === 0 ? "" : "=".repeat(4 - (cursor.length % 4));
    const raw = atob(cursor.replaceAll("-", "+").replaceAll("_", "/") + pad);
    const nl = raw.indexOf("\n");
    if (nl <= 0) return null;
    return { a: raw.slice(0, nl), b: raw.slice(nl + 1) };
  } catch {
    return null;
  }
}

type Handler = (ctx: EventContext<Env, string, unknown>) => Promise<Response>;

export function api(handler: Handler): PagesFunction<Env> {
  return async (ctx) => {
    try {
      return await handler(ctx as EventContext<Env, string, unknown>);
    } catch (err) {
      console.error(err);
      return json({ error: "서버에서 문제가 생겼어요." }, 500);
    }
  };
}
