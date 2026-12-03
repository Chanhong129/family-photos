import { accessRequired, familyCode, isAuthorized, json, withCors } from "./_lib/http";
import type { Env } from "./_lib/types";

export const onRequest: PagesFunction<Env> = async (ctx) => {
  const url = new URL(ctx.request.url);
  if (!url.pathname.startsWith("/api/")) return ctx.next();

  if (ctx.request.method === "OPTIONS") {
    return withCors(ctx.request, new Response(null, { status: 204 }));
  }

  const path = url.pathname.replace(/\/$/, "");
  const isPublic = path === "/api/health" || path === "/api/auth/config" || path === "/api/auth/verify";
  if (!isPublic && !isAuthorized(ctx.request, ctx.env)) {
    const missing = accessRequired(ctx.env) && !familyCode(ctx.env);
    const body = missing
      ? { error: "서버에 가족 암호가 아직 설정되지 않았어요." }
      : { error: "가족 암호가 필요해요." };
    return withCors(ctx.request, json(body, missing ? 503 : 401));
  }

  const response = await ctx.next();
  return withCors(ctx.request, response);
};
