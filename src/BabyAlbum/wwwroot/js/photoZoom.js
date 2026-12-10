const MAX = 4;
const pointers = new Map();
const roots = new Set();
let pinch = null;
let installed = false;

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y) || 1;
}

function mid(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function install() {
  if (installed) return;
  installed = true;
  document.addEventListener("pointerdown", onDown, true);
  document.addEventListener("pointermove", onMove, true);
  document.addEventListener("pointerup", onUp, true);
  document.addEventListener("pointercancel", onUp, true);
  document.addEventListener("touchmove", (e) => {
    if (pinch) e.preventDefault();
  }, { passive: false });
  document.addEventListener("gesturestart", (e) => {
    if (pinch) e.preventDefault();
  }, { passive: false });
}

function ownerOf(photo) {
  for (const root of roots) {
    if (root === photo || root.contains(photo)) return root;
  }
  return null;
}

function pointsOn(photo) {
  return [...pointers.values()].filter((point) => point.photo === photo);
}

function onDown(e) {
  const photo = e.target?.closest?.(".pinch-photo");
  const root = photo ? ownerOf(photo) : null;
  if (!photo || !root) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, photo, dotnet: root._pinchDotnet });
  const pts = pointsOn(photo);
  if (!pinch && pts.length >= 2) begin(photo, pts, root._pinchDotnet);
  if (pinch) e.stopPropagation();
}

function onMove(e) {
  const point = pointers.get(e.pointerId);
  if (!point) return;
  point.x = e.clientX;
  point.y = e.clientY;
  if (!pinch || pinch.photo !== point.photo) return;
  e.stopPropagation();
  const pts = pointsOn(pinch.photo);
  if (pts.length < 2) return;
  const [a, b] = pts;
  const scale = Math.max(1, Math.min(MAX, dist(a, b) / pinch.startDist));
  const now = mid(a, b);
  const dx = now.x - pinch.startMid.x;
  const dy = now.y - pinch.startMid.y;
  pinch.scale = scale;
  pinch.clone.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`;
}

function onUp(e) {
  if (!pointers.has(e.pointerId)) return;
  const point = pointers.get(e.pointerId);
  pointers.delete(e.pointerId);
  if (pinch && point.photo === pinch.photo) e.stopPropagation();
  if (pinch && pointsOn(pinch.photo).length < 2) release();
}

function begin(photo, pts, dotnet) {
  const rect = photo.getBoundingClientRect();
  const clone = photo.cloneNode(true);
  clone.classList.add("pinch-float");
  clone.style.left = `${rect.left}px`;
  clone.style.top = `${rect.top}px`;
  clone.style.width = `${rect.width}px`;
  clone.style.height = `${rect.height}px`;
  const [a, b] = pts;
  const start = mid(a, b);
  clone.style.transformOrigin = `${start.x - rect.left}px ${start.y - rect.top}px`;
  document.body.appendChild(clone);
  pinch = { photo, clone, startDist: dist(a, b), startMid: start, scale: 1 };
  document.documentElement.classList.add("pinch-lock");
  dotnet?.invokeMethodAsync("CancelDrag").catch(() => { /* 캐러셀이 없으면 넘어갑니다. */ });
}

function release() {
  const current = pinch;
  pinch = null;
  document.documentElement.classList.remove("pinch-lock");
  if (!current?.clone) return;
  current.clone.style.transition = "transform .28s cubic-bezier(.2,.8,.2,1)";
  current.clone.style.transform = "translate3d(0,0,0) scale(1)";
  let gone = false;
  const remove = () => {
    if (gone) return;
    gone = true;
    current.clone.remove();
  };
  current.clone.addEventListener("transitionend", remove, { once: true });
  setTimeout(remove, 360);
}

export function watch(root, dotnet) {
  if (!root) return;
  install();
  root._pinchDotnet = dotnet || null;
  if (root._pinchWatch) return;
  root._pinchWatch = true;
  roots.add(root);
}
