import { api, json } from "../_lib/http";
import { ensureSortOrder } from "../_lib/photos";

export const onRequestGet = api(async ({ request, env }) => {
  const month = new URL(request.url).searchParams.get("month") ?? "";
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return json({ error: "월 형식이 이상해요." }, 400);
  const year = Number(match[1]);
  const mo = Number(match[2]);
  if (mo < 1 || mo > 12 || year < 2000 || year > 2100) return json({ error: "월 형식이 이상해요." }, 400);
  const start = `${year}-${String(mo).padStart(2, "0")}-01`;
  const nextYear = mo === 12 ? year + 1 : year;
  const nextMonth = mo === 12 ? 1 : mo + 1;
  const end = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`;
  await ensureSortOrder(env);
  const rows = await env.DB.prepare(
    `SELECT id, member_id, uploader_name, taken_at, taken_date, batch_id, sort_order
     FROM photos
     WHERE status = 'ready' AND taken_date >= ? AND taken_date < ?`,
  )
    .bind(start, end)
    .all<{
      id: string;
      member_id: string | null;
      uploader_name: string;
      taken_at: string | null;
      taken_date: string;
      batch_id: string | null;
      sort_order: number | null;
    }>();
  const byDate = new Map<string, Array<{ id: string; memberId: string | null; uploaderName: string; takenAt: string | null; batchId: string | null; sortOrder: number | null }>>();
  for (const row of rows.results ?? []) {
    const list = byDate.get(row.taken_date) ?? [];
    list.push({
      id: row.id,
      memberId: row.member_id,
      uploaderName: row.uploader_name,
      takenAt: row.taken_at,
      batchId: row.batch_id,
      sortOrder: row.sort_order,
    });
    byDate.set(row.taken_date, list);
  }
  return json({
    month: `${year}-${String(mo).padStart(2, "0")}`,
    days: [...byDate.entries()].map(([date, photos]) => ({
      date,
      count: photos.length,
      photos,
    })),
  });
});
