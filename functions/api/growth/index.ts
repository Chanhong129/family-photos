import { requireAdmin } from "../../_lib/access";
import { api, clip, json, parseTakenDate } from "../../_lib/http";

export const onRequestGet = api(async ({ env }) => {
  const rows = await env.DB.prepare(
    `SELECT id, measured_on, height_cm, weight_kg, head_cm, memo, created_at, updated_at
     FROM growth_entries ORDER BY measured_on ASC, id ASC`,
  ).all<{
    id: string;
    measured_on: string;
    height_cm: number | null;
    weight_kg: number | null;
    head_cm: number | null;
    memo: string | null;
    created_at: string;
    updated_at: string;
  }>();
  return json({
    items: (rows.results ?? []).map((row) => ({
      id: row.id,
      measuredOn: row.measured_on,
      heightCm: row.height_cm,
      weightKg: row.weight_kg,
      headCm: row.head_cm,
      memo: row.memo,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
  });
});

export const onRequestPost = api(async ({ request, env }) => {
  const denied = await requireAdmin(env, request);
  if (denied instanceof Response) return denied;
  let body: { measuredOn?: string; heightCm?: number | null; weightKg?: number | null; headCm?: number | null; memo?: string } = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: "기록을 읽어내지 못했어요." }, 400);
  }
  const measuredOn = parseTakenDate(body.measuredOn);
  if (!measuredOn) return json({ error: "날짜가 필요해요." }, 400);
  const height = num(body.heightCm, 30, 140);
  const weight = num(body.weightKg, 1, 40);
  const head = num(body.headCm, 25, 60);
  if (height === undefined || weight === undefined || head === undefined) return json({ error: "숫자 범위가 이상해요." }, 400);
  if (height === null && weight === null && head === null) return json({ error: "키, 몸무게, 머리둘레 중 하나는 필요해요." }, 400);
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO growth_entries (id, measured_on, height_cm, weight_kg, head_cm, memo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, measuredOn, height, weight, head, clip(body.memo, 140) || null, now, now)
    .run();
  return json({ id, measuredOn, heightCm: height, weightKg: weight, headCm: head }, 201);
});

function num(value: unknown, min: number, max: number): number | null | undefined {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) return undefined;
  return Math.round(n * 10) / 10;
}
