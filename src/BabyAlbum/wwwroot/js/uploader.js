import { readExifDateFromBuffer } from "./exif.js";

const queue = new Map();
let pending = null;
let webp;

function seoulDate(date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function preferType() {
  if (webp !== undefined) return webp ? "image/webp" : "image/jpeg";
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  webp = canvas.toDataURL("image/webp").startsWith("data:image/webp");
  return webp ? "image/webp" : "image/jpeg";
}

function fileType(file) {
  if (file.type) return file.type;
  const name = file.name.toLowerCase();
  if (name.endsWith(".heic")) return "image/heic";
  if (name.endsWith(".heif")) return "image/heif";
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

export async function addFiles(fileList) {
  const added = [];
  for (const file of fileList) {
    const type = fileType(file);
    if (type.startsWith("video/")) {
      added.push({ id: "", name: file.name, error: "동영상은 아직 올릴 수 없어요." });
      continue;
    }
    if (!type.startsWith("image/")) {
      added.push({ id: "", name: file.name, error: "사진 파일만 올릴 수 있어요." });
      continue;
    }
    if (file.size > 30 * 1024 * 1024) {
      added.push({ id: "", name: file.name, error: "30MB보다 큰 원본은 올리지 않아요." });
      continue;
    }
    const id = crypto.randomUUID();
    let takenAt = null;
    let takenDate = null;
    let exifDate = null;
    try {
      const buf = await file.slice(0, Math.min(file.size, 512 * 1024)).arrayBuffer();
      const exif = readExifDateFromBuffer(buf);
      if (exif) {
        takenAt = exif.iso;
        takenDate = exif.date;
        exifDate = exif.date;
      }
    } catch {
      /* EXIF가 없어도 오늘 날짜로 올립니다. */
    }
    if (!takenDate) {
      const now = new Date();
      takenDate = seoulDate(now);
      takenAt = now.toISOString();
    }
    const record = { id, file, takenAt, takenDate, memo: "" };
    queue.set(id, record);
    await persistItem(record);
    added.push({
      id,
      name: file.name,
      previewUrl: URL.createObjectURL(file),
      takenAt,
      takenDate,
      exifDate,
      size: file.size,
      error: null,
    });
  }
  return added;
}

export function setMeta(id, memo, takenDate) {
  const item = queue.get(id);
  if (!item) return;
  item.memo = memo ?? "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(takenDate || "")) {
    item.takenDate = takenDate;
    item.takenAt = new Date(`${takenDate}T12:00:00`).toISOString();
  }
}

export async function removeFile(id) {
  queue.delete(id);
  await forgetItem(id);
}

export function bindDrop(el, dotnet) {
  const over = (event) => {
    event.preventDefault();
    el.classList.add("is-drag");
  };
  const leave = (event) => {
    event.preventDefault();
    el.classList.remove("is-drag");
  };
  const drop = async (event) => {
    event.preventDefault();
    el.classList.remove("is-drag");
    const files = Array.from(event.dataTransfer?.files || []);
    if (!files.length) return;
    const added = await addFiles(files);
    await dotnet.invokeMethodAsync("OnFilesAdded", added);
  };
  el.addEventListener("dragenter", over);
  el.addEventListener("dragover", over);
  el.addEventListener("dragleave", leave);
  el.addEventListener("drop", drop);
  el._babyDrop = { over, leave, drop };
}

export function unbindDrop(el) {
  if (!el?._babyDrop) return;
  el.removeEventListener("dragenter", el._babyDrop.over);
  el.removeEventListener("dragover", el._babyDrop.over);
  el.removeEventListener("dragleave", el._babyDrop.leave);
  el.removeEventListener("drop", el._babyDrop.drop);
  el._babyDrop = null;
}

export function takePending() {
  const items = pending || [];
  pending = null;
  return items;
}

export function bindFab(input, dotnet) {
  const onChange = async () => {
    const files = Array.from(input.files || []);
    input.value = "";
    if (!files.length) return;
    pending = await addFiles(files);
    await dotnet.invokeMethodAsync("OnFabPicked");
  };
  input.addEventListener("change", onChange);
  input._babyFab = onChange;
}

export function bindInput(input, dotnet) {
  const onChange = async () => {
    const files = Array.from(input.files || []);
    input.value = "";
    if (!files.length) return;
    const added = await addFiles(files);
    await dotnet.invokeMethodAsync("OnFilesAdded", added);
  };
  input.addEventListener("change", onChange);
  input._babyChange = onChange;
}

export function unbindInput(input) {
  if (!input?._babyChange) return;
  input.removeEventListener("change", input._babyChange);
  input._babyChange = null;
}

export function clickInput(input) {
  input?.click();
}

export async function uploadOne(id, apiBase, accessCode, uploaderName, batchId, sessionToken, deviceId, dotnet) {
  const item = queue.get(id);
  if (!item) return { ok: false, error: "파일을 찾지 못했어요." };
  const report = (pct) => dotnet?.invokeMethodAsync("OnProgress", id, pct);
  try {
    await report(8);
    const prepared = await prepare(item.file);
    await report(22);
    const headers = {};
    if (accessCode) headers["X-Family-Code"] = accessCode;
    if (sessionToken) headers["X-Session-Token"] = sessionToken;
    if (deviceId) headers["X-Device-Id"] = deviceId;
    window.babyAlbum?.attachDeviceHints?.(headers);
    const meta = {
      uploaderName,
      memo: item.memo || "",
      takenAt: item.takenAt,
      takenDate: item.takenDate,
      width: prepared.width,
      height: prepared.height,
      mediaKind: "photo",
      displayContentType: prepared.display.type || "image/jpeg",
      thumbContentType: prepared.thumb.type || "image/jpeg",
      originalContentType: null,
      batchId: batchId || null,
    };
    const created = await postJson(apiBase, "api/photos", meta, headers);
    if (!created.ok) return created;
    const photoId = created.body.id;
    await putBlob(apiBase, `api/photos/${photoId}/content?variant=display`, prepared.display, headers, (p) => report(22 + Math.round(p * 48)));
    await putBlob(apiBase, `api/photos/${photoId}/content?variant=thumb`, prepared.thumb, headers, (p) => report(70 + Math.round(p * 20)));
    const done = await postJson(apiBase, `api/photos/${photoId}/complete`, {}, headers);
    if (!done.ok) return done;
    queue.delete(id);
    await forgetItem(id);
    await report(100);
    return { ok: true, id: photoId };
  } catch (err) {
    const message = err && err.message ? err.message : "사진을 준비하지 못했어요.";
    if (/decode|bitmap|supported/i.test(message)) {
      return { ok: false, error: "이 브라우저는 이 사진을 열지 못해요. JPG로 저장해서 다시 올려 주세요." };
    }
    return { ok: false, error: message };
  }
}

async function postJson(apiBase, path, body, headers) {
  const res = await fetch(new URL(path, apiBase), {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return readResult(res);
}

function putBlob(apiBase, path, blob, headers, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", new URL(path, apiBase).toString());
    for (const [key, value] of Object.entries(headers)) xhr.setRequestHeader(key, value);
    xhr.setRequestHeader("Content-Type", blob.type || "application/octet-stream");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      let body = {};
      try { body = JSON.parse(xhr.responseText || "{}"); } catch { body = {}; }
      if (xhr.status >= 200 && xhr.status < 300) resolve(body);
      else reject(new Error(body.error || "파일을 올리지 못했어요."));
    };
    xhr.onerror = () => reject(new Error("네트워크 오류로 올리지 못했어요."));
    xhr.send(blob);
  });
}

async function readResult(res) {
  let body = {};
  try { body = await res.json(); } catch { body = {}; }
  if (!res.ok) return { ok: false, error: body.error || "올리지 못했어요.", status: res.status };
  return { ok: true, body };
}

async function prepare(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    bitmap = await createImageBitmap(file);
  }
  try {
    const display = await encode(bitmap, 2000, 300 * 1024);
    const thumb = await encode(bitmap, 480, 40 * 1024);
    return { width: display.width, height: display.height, display: display.blob, thumb: thumb.blob };
  } finally {
    bitmap.close?.();
  }
}

async function encode(bitmap, maxEdge, targetBytes) {
  const longest = Math.max(bitmap.width, bitmap.height);
  const scale = Math.min(1, maxEdge / longest);
  let w = Math.max(1, Math.round(bitmap.width * scale));
  let h = Math.max(1, Math.round(bitmap.height * scale));
  let quality = 0.86;
  let blob = await render(bitmap, w, h, quality);
  while (blob && blob.size > targetBytes && quality > 0.5) {
    quality = Math.round((quality - 0.08) * 100) / 100;
    blob = await render(bitmap, w, h, quality);
  }
  if (blob && blob.size > targetBytes) {
    const shrink = Math.min(0.85, Math.sqrt(targetBytes / blob.size));
    w = Math.max(1, Math.round(w * shrink));
    h = Math.max(1, Math.round(h * shrink));
    blob = await render(bitmap, w, h, 0.72);
  }
  if (!blob) throw new Error("사진을 줄이지 못했어요.");
  return { blob, width: w, height: h };
}

function db() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("baby-album", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("queue", { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function persistItem(item) {
  try {
    const database = await db();
    await new Promise((resolve, reject) => {
      const tx = database.transaction("queue", "readwrite");
      tx.objectStore("queue").put({
        id: item.id,
        name: item.file.name,
        type: item.file.type,
        blob: item.file,
        takenAt: item.takenAt,
        takenDate: item.takenDate,
        memo: item.memo || "",
      });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* 저장이 실패해도 이번 세션의 올리기는 계속됩니다. */
  }
}

async function forgetItem(id) {
  try {
    const database = await db();
    await new Promise((resolve, reject) => {
      const tx = database.transaction("queue", "readwrite");
      tx.objectStore("queue").delete(id);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch { /* ignore */ }
}

export async function clearQueue() {
  queue.clear();
  pending = null;
  try {
    const database = await db();
    await new Promise((resolve, reject) => {
      const tx = database.transaction("queue", "readwrite");
      tx.objectStore("queue").clear();
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* 지우지 못해도 이번 화면은 비웁니다. */
  }
}

export async function restoreQueue() {
  const database = await db();
  const rows = await new Promise((resolve, reject) => {
    const tx = database.transaction("queue", "readonly");
    const req = tx.objectStore("queue").getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
  const restored = [];
  for (const row of rows) {
    if (queue.has(row.id)) continue;
    const file = new File([row.blob], row.name || "photo.jpg", { type: row.type || "image/jpeg" });
    queue.set(row.id, { id: row.id, file, takenAt: row.takenAt, takenDate: row.takenDate, memo: row.memo || "" });
    restored.push({
      id: row.id,
      name: file.name,
      previewUrl: URL.createObjectURL(file),
      takenDate: row.takenDate,
      memo: row.memo || "",
    });
  }
  return restored;
}

export async function replacePhotoFromInput(input, apiBase, photoId, accessCode, sessionToken, deviceId) {
  const file = input?.files?.[0];
  if (!file) return { ok: false, skipped: true };
  return replacePhoto(file, apiBase, photoId, accessCode, sessionToken, deviceId);
}

export async function replacePhoto(file, apiBase, photoId, accessCode, sessionToken, deviceId) {
  if (String(file?.type || "").startsWith("video/")) {
    return { ok: false, error: "영상은 올릴 수 없어요. 사진만 바꿔 주세요." };
  }
  try {
    const prepared = await prepare(file);
    const headers = {};
    if (accessCode) headers["X-Family-Code"] = accessCode;
    if (sessionToken) headers["X-Session-Token"] = sessionToken;
    if (deviceId) headers["X-Device-Id"] = deviceId;
    window.babyAlbum?.attachDeviceHints?.(headers);
    await putBlob(apiBase, `api/photos/${photoId}/content?variant=display`, prepared.display, headers);
    await putBlob(apiBase, `api/photos/${photoId}/content?variant=thumb`, prepared.thumb, headers);
    return { ok: true, width: prepared.width, height: prepared.height };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : "사진을 바꾸지 못했어요." };
  }
}

export function pendingIds() {
  return [...queue.keys()];
}

function render(bitmap, w, h, quality) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  const type = preferType();
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), type, quality));
}
