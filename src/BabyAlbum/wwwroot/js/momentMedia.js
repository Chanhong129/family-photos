const PHOTO_MAX = 15 * 1024 * 1024;

function headers(token, device, type) {
  const result = { "X-Session-Token": token || "", "X-Device-Id": device || "" };
  if (type) result["Content-Type"] = type;
  window.babyAlbum?.attachDeviceHints?.(result);
  return result;
}

export function probe(input) {
  const file = input?.files?.[0];
  if (!file) return Promise.resolve(null);
  if (String(file.type || "").startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(file.name || "")) {
    return Promise.resolve({ error: "영상은 올릴 수 없어요. 사진만 남겨 주세요." });
  }
  if (!String(file.type || "").startsWith("image/")) {
    return Promise.resolve({ error: "사진은 JPEG, PNG, WebP 만 받을 수 있어요." });
  }
  if (file.size > PHOTO_MAX) {
    return Promise.resolve({ error: "사진이 너무 커요." });
  }
  return Promise.resolve({ kind: "photo", bytes: file.size, type: file.type || "image/jpeg" });
}

export async function poster(input) {
  const file = input?.files?.[0];
  if (!file || !String(file.type || "").startsWith("video/")) return null;
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.src = url;
    await new Promise((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error("poster"));
    });
    video.currentTime = Math.min(0.2, (video.duration || 1) / 2);
    await new Promise((resolve) => {
      video.onseeked = () => resolve();
    });
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 320;
    canvas.height = video.videoHeight || 320;
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    return blob;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function toggle(video) {
  if (!video) return;
  if (video.paused) video.play();
  else video.pause();
}

export async function upload(input, base, token, device, id) {
  const file = input?.files?.[0];
  if (!file) throw new Error("파일을 고르지 않았어요.");
  const root = String(base || "").replace(/\/$/, "");
  const sent = await fetch(`${root}/api/milestones/${id}/content?variant=media`, {
    method: "PUT",
    headers: headers(token, device, file.type || "application/octet-stream"),
    body: file,
  });
  if (!sent.ok) {
    const text = await sent.text();
    let message = "파일을 올리지 못했어요.";
    try { message = JSON.parse(text).error || message; } catch { /* 본문이 글자가 아니면 기본 안내를 씁니다. */ }
    throw new Error(message);
  }
  const frame = await poster(input);
  if (frame) {
    await fetch(`${root}/api/milestones/${id}/content?variant=poster`, {
      method: "PUT",
      headers: headers(token, device, "image/jpeg"),
      body: frame,
    });
  }
  return true;
}
