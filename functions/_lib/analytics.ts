export type AnalyticsRange = "7d" | "28d" | "90d" | "all";

export function parseRange(value: string | null): AnalyticsRange {
  if (value === "7d" || value === "28d" || value === "90d" || value === "all") return value;
  return "28d";
}

export function rangeDays(range: AnalyticsRange): number | null {
  if (range === "7d") return 7;
  if (range === "28d") return 28;
  if (range === "90d") return 90;
  return null;
}

export function windowFor(range: AnalyticsRange, now = new Date()) {
  const days = rangeDays(range);
  if (!days) return { start: null as string | null, end: now.toISOString(), prevStart: null as string | null, prevEnd: null as string | null, days };
  const end = now;
  const start = new Date(end.getTime() - days * 86_400_000);
  const prevEnd = start;
  const prevStart = new Date(start.getTime() - days * 86_400_000);
  return {
    start: start.toISOString(),
    end: end.toISOString(),
    prevStart: prevStart.toISOString(),
    prevEnd: prevEnd.toISOString(),
    days,
  };
}

/** UTC 시각을 한국 날짜(YYYY-MM-DD)로 바꿉니다. */
export function kstDate(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  return new Date(ms + 9 * 3_600_000).toISOString().slice(0, 10);
}

export function eachKstDate(startIso: string | null, endIso: string): string[] {
  const end = kstDate(endIso);
  const start = startIso ? kstDate(startIso) : end;
  if (!start || !end) return [];
  const dates: string[] = [];
  let cursor = Date.parse(`${start}T00:00:00+09:00`);
  const last = Date.parse(`${end}T00:00:00+09:00`);
  while (cursor <= last && dates.length < 400) {
    dates.push(new Date(cursor + 9 * 3_600_000).toISOString().slice(0, 10));
    cursor += 86_400_000;
  }
  return dates;
}
