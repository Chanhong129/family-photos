const VIDEO_MAX = 100 * 1024 * 1024;
const VIDEO_SECONDS = 10;

function headers(token, device, type) {
  const result = { "X-Session-Token": token || "", "X-Device-Id": device || "" };
  if (type) result["Content-Type"] = type;
  return result;
}

export function probe(input) {
  const file = input?.files?.[0];
  if (!file) return Promise.resolve(null);
  if (file.size > VIDEO_MAX) {
    return Promise.resolve({
      error: "영상이 100MB보다 커요. 더 짧게 줄이거나 압축한 뒤 올려 주세요.",
    });
  }
  if (!String(file.type || "").startsWith("video/")) {
    return Promise.resolve({ kind: "photo", bytes: file.size, type: file.type || "image/jpeg" });
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      const duration = video.duration;
      URL.revokeObjectURL(url);
      if (!Number.isFinite(duration)) {
        resolve({ error: "영상 길이를 읽지 못했어요." });
        return;
      }
      if (duration > VIDEO_SECONDS + 0.05) {
        resolve({ error: "영상이 10초보다 길어요. 더 짧게 줄인 뒤 올려 주세요." });
        return;
      }
      resolve({ kind: "video", duration, bytes: file.size, type: file.type || "video/mp4" });
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ error: "영상을 읽지 못했어요." });
    };
    video.src = url;
  });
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
