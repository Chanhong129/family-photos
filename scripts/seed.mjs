import { readFileSync } from "node:fs";
import { encodePng } from "./png.mjs";

const base = (process.env.API_BASE || "http://127.0.0.1:8788").replace(/\/$/, "");

function devCode() {
  if (process.env.FAMILY_ACCESS_CODE) return process.env.FAMILY_ACCESS_CODE;
  try {
    const text = readFileSync(".dev.vars", "utf8");
    const line = text.split("\n").find((row) => row.startsWith("FAMILY_ACCESS_CODE="));
    return line?.slice("FAMILY_ACCESS_CODE=".length).trim();
  } catch {
    return "demo-family";
  }
}

const code = devCode();
const device = "11111111-1111-4111-8111-111111111111";
const headers = { "X-Family-Code": code, "X-Device-Id": device };
const tokens = new Map();
async function sessionFor(name, admin = false) {
  const key = `${admin ? "a" : "m"}:${name}`;
  if (tokens.has(key)) return tokens.get(key);
  const logged = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Device-Id": device },
    body: JSON.stringify({
      code: admin ? process.env.ADMIN_ACCESS_CODE || "demo-admin" : code,
      name,
    }),
  });
  tokens.set(key, logged.token);
  return logged.token;
}
function asUser(token) {
  return { "X-Session-Token": token, "X-Device-Id": device };
}

const photos = [
  ["2026-08-14", 9, "아빠", "태어난 날. 안녕, 우리 딸.", 0],
  ["2026-08-14", 11, "엄마", "첫 얼굴", 1],
  ["2026-08-16", 15, "할머니", "손주 첫 만남", 2],
  ["2026-08-20", 13, "엄마", "집에서 낮잠", 3],
  ["2026-09-02", 10, "아빠", "첫 외출", 4],
  ["2026-09-18", 16, "엄마", "배냇짓", 5],
  ["2026-10-03", 11, "할머니", "가을 빛", 1],
  ["2026-10-22", 14, "아빠", "웅크린 손", 2],
  ["2026-11-05", 9, "엄마", "뒤집기 연습", 3],
  ["2026-11-21", 18, "아빠", "백일 전날", 4],
  ["2026-11-22", 12, "엄마", "백일", 0],
  ["2026-11-22", 13, "할머니", "백일상 앞", 5],
  ["2026-11-26", 10, "이솔맘", "오전 산책", 0],
  ["2026-11-26", 11, "이솔맘", "간식 시간", 2],
  ["2026-11-26", 12, "이솔맘", "낮잠 전", 4],
  ["2026-11-26", 16, "아빠", "퇴근하고", 5],
  ["2026-12-01", 15, "엄마", "겨울 옷", 2],
  ["2026-12-03", 10, "아빠", "오늘", 4],
  ["2026-12-03", 11, "아빠", "같이 올린 한 장 더", 1],
];

const palettes = [
  [[244, 196, 170], [168, 72, 58]],
  [[232, 214, 190], [92, 118, 104]],
  [[250, 228, 206], [120, 78, 64]],
  [[236, 220, 196], [70, 92, 120]],
  [[248, 206, 186], [176, 104, 72]],
  [[226, 210, 188], [140, 92, 110]],
];

function paint(w, h, seed) {
  const [c0, c1] = palettes[seed % palettes.length];
  return (x, y) => {
    const t = y / h;
    const n = Math.sin(x * 0.02 + seed) * Math.cos(y * 0.015 + seed) * 14;
    let r = c0[0] * (1 - t) + c1[0] * t + n;
    let g = c0[1] * (1 - t) + c1[1] * t + n * 0.4;
    let b = c0[2] * (1 - t) + c1[2] * t;
    const cx = w * (0.38 + (seed % 3) * 0.08);
    const cy = h * 0.42;
    const dx = (x - cx) / w;
    const dy = (y - cy) / h;
    if (dx * dx + dy * dy < 0.045) {
      r = r * 0.55 + 250 * 0.45;
      g = g * 0.55 + 236 * 0.45;
      b = b * 0.55 + 220 * 0.45;
    }
    const grain = ((x * 13 + y * 7 + seed * 17) % 11) - 5;
    return [clamp(r + grain), clamp(g + grain), clamp(b + grain), 255];
  };
}

function clamp(n) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

async function request(path, options) {
  const res = await fetch(base + path, options);
  const text = await res.text();
  let body = {};
  try { body = text ? JSON.parse(text) : {}; } catch { body = { error: text }; }
  if (!res.ok) throw new Error(`${res.status} ${path} ${body.error || text}`);
  return body;
}

const reset = await fetch(base + "/api/dev/reset", { method: "POST", headers });
if (!reset.ok) {
  const text = await reset.text();
  throw new Error(`시드 초기화 실패 (${reset.status}). .dev.vars 에 ALLOW_DEV_SEED=true 와 암호가 있는지 확인하세요. ${text}`);
}

const batches = new Map();
for (const [date, hour, who, memo, hue] of photos) {
  const batchKey = `${date}:${who}`;
  if (!batches.has(batchKey)) batches.set(batchKey, crypto.randomUUID());
  const display = encodePng(720, 960, paint(720, 960, hue));
  const thumb = encodePng(240, 320, paint(240, 320, hue));
  const token = await sessionFor(who);
  const created = await request("/api/photos", {
    method: "POST",
    headers: { ...asUser(token), "Content-Type": "application/json" },
    body: JSON.stringify({
      uploaderName: who,
      memo,
      takenDate: date,
      takenAt: `${date}T${String(hour).padStart(2, "0")}:30:00+09:00`,
      width: 720,
      height: 960,
      mediaKind: "photo",
      displayContentType: "image/png",
      thumbContentType: "image/png",
      batchId: batches.get(`${date}:${who}`),
    }),
  });
  await request(`/api/photos/${created.id}/content?variant=display`, {
    method: "PUT",
    headers: { ...asUser(token), "Content-Type": "image/png" },
    body: display,
  });
  await request(`/api/photos/${created.id}/content?variant=thumb`, {
    method: "PUT",
    headers: { ...asUser(token), "Content-Type": "image/png" },
    body: thumb,
  });
  await request(`/api/photos/${created.id}/complete`, {
    method: "POST",
    headers: { ...asUser(token), "Content-Type": "application/json" },
    body: "{}",
  });
  console.log(date, who, memo);
}

const list = await request("/api/photos?limit=20", { headers: asUser(await sessionFor("아빠")) });
const birth = list.items.find((item) => item.memo?.includes("태어난"));
if (birth) {
  await request(`/api/photos/${birth.id}/likes`, {
    method: "POST",
    headers: { ...asUser(await sessionFor("엄마")), "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  await request(`/api/photos/${birth.id}/comments`, {
    method: "POST",
    headers: { ...asUser(await sessionFor("할머니")), "Content-Type": "application/json" },
    body: JSON.stringify({ body: "눈이 참 맑다." }),
  });
  await request(`/api/photos/${birth.id}/comments`, {
    method: "POST",
    headers: { ...asUser(await sessionFor("엄마")), "Content-Type": "application/json" },
    body: JSON.stringify({ body: "고생했어. 우리 딸 안녕." }),
  });
}
const admin = asUser(await sessionFor("아빠", true));
await request("/api/growth", {
  method: "POST",
  headers: { ...admin, "Content-Type": "application/json" },
  body: JSON.stringify({ measuredOn: "2026-08-14", heightCm: 49.5, weightKg: 3.2, headCm: 34.0, memo: "태어난 날" }),
});
await request("/api/growth", {
  method: "POST",
  headers: { ...admin, "Content-Type": "application/json" },
  body: JSON.stringify({ measuredOn: "2026-12-01", heightCm: 62.0, weightKg: 6.4, headCm: 40.5, memo: "네 달" }),
});
await request("/api/milestones", {
  method: "POST",
  headers: { ...admin, "Content-Type": "application/json" },
  body: JSON.stringify({ title: "첫 뒤집기", happenedOn: "2026-12-06", memo: "거실에서" }),
});
await request("/api/family", {
  method: "PUT",
  headers: { ...admin, "Content-Type": "application/json" },
  body: JSON.stringify({ birthDate: "2026-08-14", childName: "딸" }),
});
console.log(`샘플 ${photos.length}장을 올렸습니다.`);
