import { requireAdmin } from "../../_lib/access";
import { api, clip, isId, json, one, parseTakenDate } from "../../_lib/http";

export const onRequestPatch = api(async ({ params, request, env }) => {
  const denied = await requireAdmin(env, request);
  if (denied instanceof Response) return denied;
  const id = one(params.id);
  if (!isId(id)) return json({ error: "기록을 찾지 못했어요." }, 404);
  const existing = await env.DB.prepare(`SELECT id FROM growth_entries WHERE id = ?`).bind(id).first();
  if (!existing) return json({ error: "기록을 찾지 못했어요." }, 404);
  let body: { measuredOn?: string; heightCm?: number | null; weightKg?: number | null; headCm?: number | null; memo?: string } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "기록을 읽어내지 못했어요." }, 400);
  }
  const measuredOn = parseTakenDate(body.measuredOn);
  if (!measuredOn) return json({ error: "날짜가 필요해요." }, 400);
  const now = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE growth_entries
     SET measured_on = ?, height_cm = ?, weight_kg = ?, head_cm = ?, memo = ?, updated_at = ?
     WHERE id = ?`,
  )
    .bind(measuredOn, finite(body.heightCm), finite(body.weightKg), finite(body.headCm), clip(body.memo, 140) || null, now, id)
    .run();
  return json({ ok: true });
});

export const onRequestDelete = api(async ({ params, request, env }) => {
  const denied = await requireAdmin(env, request);
  if (denied instanceof Response) return denied;
  const id = one(params.id);
  if (!isId(id)) return json({ error: "기록을 찾지 못했어요." }, 404);
  await env.DB.prepare(`DELETE FROM growth_entries WHERE id = ?`).bind(id).run();
  return json({ ok: true });
});

function finite(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
