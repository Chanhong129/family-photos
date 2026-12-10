const MAX = 4;

function layerOf(stage) {
  return stage?.querySelector(".zoom-layer") ?? null;
}

function apply(stage, animate) {
  const st = stage._zoom;
  const el = layerOf(stage);
  if (!st || !el) return;
  el.style.transition = animate ? "transform .22s ease" : "none";
  el.style.transform = `translate3d(${st.x}px, ${st.y}px, 0) scale(${st.scale})`;
}

function clamp(stage) {
  const st = stage._zoom;
  if (st.scale <= 1) {
    st.scale = 1;
    st.x = 0;
    st.y = 0;
    return;
  }
  const rect = stage.getBoundingClientRect();
  const maxX = ((st.scale - 1) * rect.width) / 2;
  const maxY = ((st.scale - 1) * rect.height) / 2;
  st.x = Math.max(-maxX, Math.min(maxX, st.x));
  st.y = Math.max(-maxY, Math.min(maxY, st.y));
}

function zoomAt(stage, clientX, clientY, next) {
  const st = stage._zoom;
  const rect = stage.getBoundingClientRect();
  const ox = clientX - (rect.left + rect.width / 2);
  const oy = clientY - (rect.top + rect.height / 2);
  st.scale = next;
  st.x = -ox * (next - 1);
  st.y = -oy * (next - 1);
  clamp(stage);
  apply(stage, true);
}

export function bind(stage, dotnet) {
  if (!stage || stage._zoom) return;
  const st = {
    scale: 1,
    x: 0,
    y: 0,
    pointers: new Map(),
    mode: "idle",
    startScale: 1,
    startDist: 1,
    startX: 0,
    startY: 0,
    startTx: 0,
    startTy: 0,
    lastTap: 0,
    moved: false,
  };
  stage._zoom = st;

  const onDown = (e) => {
    if (e.button != null && e.button !== 0) return;
    try { stage.setPointerCapture(e.pointerId); } catch { /* already gone */ }
    st.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    st.moved = false;
    if (st.pointers.size >= 2) {
      const [a, b] = [...st.pointers.values()];
      st.mode = "pinch";
      st.startDist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      st.startScale = st.scale;
      return;
    }
    st.mode = "drag";
    st.startX = e.clientX;
    st.startY = e.clientY;
    st.startTx = st.x;
    st.startTy = st.y;
  };

  const onMove = (e) => {
    if (!st.pointers.has(e.pointerId)) return;
    st.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (st.mode === "pinch" && st.pointers.size >= 2) {
      const [a, b] = [...st.pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      st.scale = Math.max(1, Math.min(MAX, st.startScale * (dist / st.startDist)));
      clamp(stage);
      apply(stage, false);
      return;
    }
    if (st.mode !== "drag") return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (Math.hypot(dx, dy) > 8) st.moved = true;
    if (st.scale > 1) {
      st.x = st.startTx + dx;
      st.y = st.startTy + dy;
      clamp(stage);
      apply(stage, false);
      return;
    }
    if (Math.abs(dx) >= Math.abs(dy)) {
      st.x = dx;
      st.y = 0;
    } else if (dy > 0) {
      st.x = 0;
      st.y = dy;
    }
    apply(stage, false);
  };

  const onUp = (e) => {
    st.pointers.delete(e.pointerId);
    if (st.mode === "pinch") {
      if (st.pointers.size >= 2) return;
      st.mode = st.pointers.size === 1 ? "drag" : "idle";
      if (st.pointers.size === 1) {
        const p = [...st.pointers.values()][0];
        st.startX = p.x;
        st.startY = p.y;
        st.startTx = st.x;
        st.startTy = st.y;
      } else if (st.scale < 1.02) {
        st.scale = 1;
        st.x = 0;
        st.y = 0;
        apply(stage, true);
      }
      return;
    }
    if (st.mode !== "drag") return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    st.mode = "idle";
    if (!st.moved && Math.hypot(dx, dy) < 12) {
      const now = Date.now();
      if (now - st.lastTap < 320) {
        st.lastTap = 0;
        if (st.scale > 1) {
          st.scale = 1;
          st.x = 0;
          st.y = 0;
          apply(stage, true);
        } else {
          zoomAt(stage, e.clientX, e.clientY, 2.5);
        }
      } else {
        st.lastTap = now;
      }
      return;
    }
    if (st.scale <= 1) {
      if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy)) {
        st.x = 0;
        st.y = 0;
        apply(stage, false);
        dotnet.invokeMethodAsync("OnStep", dx < 0 ? 1 : -1);
        return;
      }
      if (dy > 90 && dy > Math.abs(dx)) {
        st.x = 0;
        st.y = 0;
        apply(stage, false);
        dotnet.invokeMethodAsync("OnDismiss");
        return;
      }
    }
    clamp(stage);
    if (st.scale < 1.02) {
      st.scale = 1;
      st.x = 0;
      st.y = 0;
    }
    apply(stage, true);
  };

  stage.addEventListener("pointerdown", onDown);
  stage.addEventListener("pointermove", onMove);
  stage.addEventListener("pointerup", onUp);
  stage.addEventListener("pointercancel", onUp);
  stage._zoomOff = () => {
    stage.removeEventListener("pointerdown", onDown);
    stage.removeEventListener("pointermove", onMove);
    stage.removeEventListener("pointerup", onUp);
    stage.removeEventListener("pointercancel", onUp);
    stage._zoom = null;
    stage._zoomOff = null;
  };
}

export function reset(stage) {
  if (!stage?._zoom) return;
  stage._zoom.scale = 1;
  stage._zoom.x = 0;
  stage._zoom.y = 0;
  stage._zoom.mode = "idle";
  const el = layerOf(stage);
  if (!el) return;
  el.style.transition = "none";
  el.style.transform = "none";
}

export function unbind(stage) {
  stage?._zoomOff?.();
}
