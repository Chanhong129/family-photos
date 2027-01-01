import { actorFromRequest } from "./_lib/access";
import { accessRequired, familyCode, isAuthorized, json, withCors } from "./_lib/http";
import type { Env } from "./_lib/types";

export const onRequest: PagesFunction<Env> = async (ctx) => {
  const url = new URL(ctx.request.url);
  if (!url.pathname.startsWith("/api/")) return ctx.next();

  if (ctx.request.method === "OPTIONS") {
    return withCors(ctx.request, new Response(null, { status: 204 }));
  }

  const path = url.pathname.replace(/\/$/, "");
  const isPublic = path === "/api/health" || path === "/api/auth/config";
  const codeInBody = path === "/api/auth/preview" || path === "/api/auth/login";
  if (!isPublic && !codeInBody) {
    const who = await actorFromRequest(ctx.env, ctx.request);
    if (!who) {
      if (path === "/api/dev/reset" && isAuthorized(ctx.request, ctx.env)) {
        const response = await ctx.next();
        return withCors(ctx.request, response);
      }
      if (!isAuthorized(ctx.request, ctx.env)) {
        const missing = accessRequired(ctx.env) && !familyCode(ctx.env);
        const body = missing
          ? { error: "서버에 가족 암호가 아직 설정되지 않았어요." }
          : { error: "가족 암호가 필요해요." };
        return withCors(ctx.request, json(body, missing ? 503 : 401));
      }
      return withCors(ctx.request, json({ error: "로그인이 필요해요." }, 401));
    }
  }

  const response = await ctx.next();
  const headers = new Headers(response.headers);
  headers.set("Accept-CH", "Sec-CH-UA-Model, Sec-CH-UA-Platform, Sec-CH-UA-Platform-Version, Sec-CH-UA-Mobile");
  headers.set("Permissions-Policy", "ch-ua-model=(self), ch-ua-platform=(self), ch-ua-platform-version=(self)");
  return withCors(ctx.request, new Response(response.body, { status: response.status, statusText: response.statusText, headers }));
};
