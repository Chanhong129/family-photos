const WIDTH = 720;
const HEIGHT = 1280;
const SLIDE_MS = 2000;

function mimeType() {
  const types = ["video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  return types.find((type) => window.MediaRecorder && MediaRecorder.isTypeSupported(type)) || "";
}

function loadImage(url) {
  return new Promise((resolve) => {
    if (!url) {
      resolve(null);
      return;
    }
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function gradient(ctx, index) {
  const pairs = [
    ["#3a1d18", "#e7a48a"],
    ["#1c2438", "#d7b48a"],
    ["#2a1830", "#e0a888"],
    ["#14241c", "#d7c48a"],
    ["#2b211c", "#e7c2a4"],
    ["#24160f", "#efd3b0"],
  ];
  const pair = pairs[index % pairs.length];
  const paint = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  paint.addColorStop(0, pair[0]);
  paint.addColorStop(1, pair[1]);
  ctx.fillStyle = paint;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function contain(ctx, image, x, y, w, h) {
  const scale = Math.min(w / image.width, h / image.height);
  const dw = image.width * scale;
  const dh = image.height * scale;
  ctx.drawImage(image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function cover(ctx, image) {
  const scale = Math.max(WIDTH / image.width, HEIGHT / image.height);
  const dw = image.width * scale;
  const dh = image.height * scale;
  ctx.drawImage(image, (WIDTH - dw) / 2, (HEIGHT - dh) / 2, dw, dh);
}

function wrap(ctx, text, max, size) {
  ctx.font = `700 ${size}px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
  const lines = [];
  let line = "";
  for (const ch of String(text || "")) {
    const next = line + ch;
    if (ctx.measureText(next).width > max && line) {
      lines.push(line);
      line = ch;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

async function paint(ctx, slide, index) {
  gradient(ctx, index);
  const images = await Promise.all((slide.urls || []).map(loadImage));
  const photo = images.find(Boolean);
  if ((slide.kind === "photo" || slide.kind === "best") && photo) {
    ctx.save();
    ctx.filter = "blur(28px) brightness(0.45)";
    cover(ctx, photo);
    ctx.restore();
    contain(ctx, photo, 40, 160, WIDTH - 80, HEIGHT - 420);
  }
  if (slide.kind === "collage") {
    const cells = images.filter(Boolean).slice(0, 4);
    const cols = 2;
    const gap = 24;
    const size = (WIDTH - 80 - gap) / cols;
    cells.forEach((image, i) => {
      const x = 40 + (i % cols) * (size + gap);
      const y = 220 + Math.floor(i / cols) * (size + gap);
      ctx.save();
      roundRect(ctx, x, y, size, size, 28);
      ctx.clip();
      ctx.filter = "blur(16px) brightness(0.5)";
      ctx.drawImage(image, x, y, size, size);
      ctx.filter = "none";
      contain(ctx, image, x, y, size, size);
      ctx.restore();
    });
  }
  ctx.fillStyle = "white";
  ctx.textAlign = "center";
  ctx.font = `600 28px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
  if (slide.eyebrow) ctx.fillText(slide.eyebrow, WIDTH / 2, slide.kind === "stat" || slide.kind === "title" || slide.kind === "close" ? 520 : 1080);
  const titleSize = slide.kind === "stat" ? 84 : 64;
  const lines = wrap(ctx, slide.title, WIDTH - 120, titleSize);
  lines.forEach((line, i) => ctx.fillText(line, WIDTH / 2, (slide.kind === "stat" ? 640 : 1160) + i * (titleSize + 8)));
  if (slide.number != null && slide.kind === "stat") {
    ctx.font = `760 180px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
    ctx.fillText(String(slide.number), WIDTH / 2, 820);
  }
  if (slide.body) {
    ctx.font = `500 32px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
    ctx.fillText(slide.body, WIDTH / 2, slide.kind === "stat" ? 940 : 1260);
  }
}

function download(blob) {
  const ext = blob.type.includes("mp4") ? "mp4" : "webm";
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = `이솔-이야기.${ext}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 15000);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function save(slides, dotnet, options) {
  if (!window.MediaRecorder) throw new Error("이 브라우저는 영상 저장을 지원하지 않아요.");
  const mime = mimeType();
  if (!mime) throw new Error("이 브라우저는 영상 저장을 지원하지 않아요.");
  const list = slides || [];
  if (!list.length) throw new Error("담을 내용이 없어요.");
  const slideMs = Math.max(200, Number(options?.slideMs) || SLIDE_MS);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d", { alpha: false });
  const stream = canvas.captureStream(0);
  const track = stream.getVideoTracks()[0];
  const frame = () => {
    if (typeof track.requestFrame === "function") track.requestFrame();
  };
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_500_000 });
  const chunks = [];
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size) chunks.push(event.data);
  };
  const stopped = new Promise((resolve) => {
    recorder.onstop = () => resolve();
  });
  await paint(ctx, list[0], 0);
  frame();
  recorder.start(200);
  let raf = 0;
  const pump = () => {
    frame();
    raf = requestAnimationFrame(pump);
  };
  raf = requestAnimationFrame(pump);
  try {
    for (let i = 0; i < list.length; i++) {
      await paint(ctx, list[i], i);
      frame();
      if (dotnet) {
        try { await dotnet.invokeMethodAsync("OnVideoProgress", i + 1, list.length); } catch { /* 진행 표시가 끊겨도 녹화는 이어 갑니다. */ }
      }
      const until = performance.now() + slideMs;
      while (performance.now() < until) {
        frame();
        await wait(40);
      }
    }
    const tail = performance.now() + 240;
    while (performance.now() < tail) {
      frame();
      await wait(40);
    }
  } finally {
    cancelAnimationFrame(raf);
  }
  if (typeof recorder.requestData === "function" && recorder.state === "recording") recorder.requestData();
  if (recorder.state !== "inactive") recorder.stop();
  await stopped;
  track.stop();
  const blob = new Blob(chunks, { type: mime });
  download(blob);
  return { mime, bytes: blob.size, shared: false };
}
