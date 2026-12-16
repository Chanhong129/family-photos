const sessions = new Set();

export const HOLD_MS = 280;
export const TOUCH_SLOP = 14;

/** 손끝을 오래 누르기 전에 가로로 밀면 스크롤, 세로로 밀면 페이지에 맡기고, 오래 누르면 순서 끌기입니다. */
export function classifyTouch(elapsed, dx, dy, holdMs = HOLD_MS, slop = TOUCH_SLOP) {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (elapsed < holdMs) {
    if (ax >= slop && ax > ay) return "scroll";
    if (ay >= slop && ay >= ax) return "yield";
    return "wait";
  }
  if (ax < slop && ay >= slop) return "yield";
  return "drag";
}

function sessionFor(e) {
  for (const session of sessions) {
    if (!session.strip.isConnected && !session.dragging()) sessions.delete(session);
  }
  for (const session of sessions) {
    if (session.owns(e)) return session;
  }
  return null;
}

function ensureDocument() {
  if (ensureDocument.ready) return;
  ensureDocument.ready = true;
  document.addEventListener("pointermove", (e) => sessionFor(e)?.onMove(e), { passive: false });
  document.addEventListener("pointerup", (e) => sessionFor(e)?.finish(e, true));
  document.addEventListener("pointercancel", (e) => sessionFor(e)?.onCancel(e));
  document.addEventListener("touchmove", (e) => {
    const touch = e.touches?.[0];
    if (!touch) return;
    for (const session of sessions) {
      if (!session.ownsId(touch.identifier)) continue;
      session.onPoint(touch.identifier, touch.clientX, touch.clientY, "touch");
      if (session.locking() && e.cancelable) e.preventDefault();
      return;
    }
  }, { passive: false });
  document.addEventListener("touchend", (e) => {
    const touch = e.changedTouches?.[0];
    if (!touch) return;
    for (const session of sessions) {
      if (session.ownsId(touch.identifier)) session.finishId(touch.identifier, true);
    }
  });
  document.addEventListener("touchcancel", (e) => {
    const touch = e.changedTouches?.[0];
    if (!touch) return;
    for (const session of sessions) {
      if (session.ownsId(touch.identifier)) session.finishId(touch.identifier, session.dragging());
    }
  });
  const blockCallout = (e) => {
    const el = e.target?.closest?.(".reorder, .upload .queue");
    if (!el) return;
    e.preventDefault();
  };
  document.addEventListener("contextmenu", blockCallout, true);
  document.addEventListener("dragstart", blockCallout, true);
}

export function bind(strip, dotnet) {
  if (!strip) return;
  strip._reorderDotnet = dotnet;
  if (strip._reorder) return;
  strip._reorder = true;
  let pending = null;
  let drag = null;
  let scrollRaf = 0;
  let glideRaf = 0;
  let lastTouch = null;

  const same = (state, id) => !!state && (state.id === id || state.touchId === id);

  const invoke = (method, arg) => {
    const target = strip._reorderDotnet;
    if (!target) return;
    target.invokeMethodAsync(method, arg).catch((err) => console.error(err));
  };

  const stopGlide = () => {
    if (!glideRaf) return;
    cancelAnimationFrame(glideRaf);
    glideRaf = 0;
  };

  const clearPending = () => {
    if (!pending) return;
    clearTimeout(pending.timer);
    pending = null;
  };

  const placeCursor = (clientX) => {
    const items = [...strip.querySelectorAll(".reorder-item")];
    if (!items.length || !drag) return;
    let gap = items.length;
    for (let i = 0; i < items.length; i++) {
      const rect = items[i].getBoundingClientRect();
      const center = (rect.left + rect.right) / 2;
      if (clientX < center) {
        gap = i;
        break;
      }
    }
    drag.gap = gap;
    const stripRect = strip.getBoundingClientRect();
    const first = items[0].getBoundingClientRect();
    let x;
    if (gap <= 0) x = first.left;
    else if (gap >= items.length) x = items[items.length - 1].getBoundingClientRect().right;
    else {
      const before = items[gap - 1].getBoundingClientRect();
      const after = items[gap].getBoundingClientRect();
      x = (before.right + after.left) / 2;
    }
    drag.cursor.style.top = `${first.top - stripRect.top}px`;
    drag.cursor.style.height = `${first.height}px`;
    drag.cursor.style.left = `${x - stripRect.left + strip.scrollLeft}px`;
  };

  const tickScroll = () => {
    if (!drag) return;
    const rect = strip.getBoundingClientRect();
    const x = drag.clientX;
    let delta = 0;
    if (x < rect.left + 36) delta = -Math.min(14, Math.max(3, Math.round((rect.left + 36 - x) * 0.4)));
    else if (x > rect.right - 36) delta = Math.min(14, Math.max(3, Math.round((x - (rect.right - 36)) * 0.4)));
    if (delta) {
      strip.scrollLeft += delta;
      placeCursor(x);
    }
    scrollRaf = requestAnimationFrame(tickScroll);
  };

  const arm = (source) => {
    if (drag || !source?.item?.isConnected) return;
    stopGlide();
    const items = [...strip.querySelectorAll(".reorder-item")];
    const from = items.indexOf(source.item);
    if (from < 0) return;
    const item = source.item;
    const rect = item.getBoundingClientRect();
    const ghost = item.cloneNode(true);
    ghost.classList.add("reorder-ghost");
    ghost.style.width = `${rect.width}px`;
    ghost.style.height = `${rect.height}px`;
    ghost.style.left = `${source.x - rect.width / 2}px`;
    ghost.style.top = `${source.y - rect.height / 2}px`;
    document.body.appendChild(ghost);
    const cursor = document.createElement("div");
    cursor.className = "reorder-cursor";
    cursor.setAttribute("aria-hidden", "true");
    strip.appendChild(cursor);
    item.classList.add("is-source");
    strip.classList.add("is-dragging");
    try { item.setPointerCapture(source.id); } catch { /* 포인터가 이미 끝난 경우 */ }
    document.documentElement.classList.add("reorder-active");
    try { navigator.vibrate?.(12); } catch { /* 진동을 지원하지 않는 기기 */ }
    drag = {
      id: source.id,
      touchId: source.touchId,
      item,
      from,
      ids: items.map((node) => node.dataset.id),
      ghost,
      cursor,
      w: rect.width,
      h: rect.height,
      clientX: source.x,
      clientY: source.y,
      gap: from,
    };
    placeCursor(source.x);
    scrollRaf = requestAnimationFrame(tickScroll);
  };

  const glide = (pxPerMs) => {
    let delta = -pxPerMs * 16;
    const step = () => {
      if (!strip.isConnected || Math.abs(delta) < 0.35) {
        glideRaf = 0;
        return;
      }
      strip.scrollLeft += delta;
      delta *= 0.9;
      glideRaf = requestAnimationFrame(step);
    };
    stopGlide();
    glideRaf = requestAnimationFrame(step);
  };

  const finishId = (id, commit) => {
    if (same(pending, id)) {
      const index = pending.from;
      const scrolled = pending.scrolling;
      const velocity = pending.velocity || 0;
      clearPending();
      if (scrolled) glide(velocity);
      else if (commit) invoke("Select", index);
      return;
    }
    if (!same(drag, id)) return;
    const current = drag;
    drag = null;
    cancelAnimationFrame(scrollRaf);
    document.documentElement.classList.remove("reorder-active");
    current.ghost.remove();
    current.cursor.remove();
    current.item.classList.remove("is-source");
    strip.classList.remove("is-dragging");
    try { current.item.releasePointerCapture(id); } catch { /* 이미 놓인 포인터 */ }
    if (!commit) return;
    const gap = current.gap;
    const from = current.from;
    if (gap === from || gap === from + 1) return;
    const ids = current.ids.slice();
    const [movedId] = ids.splice(from, 1);
    if (!movedId) return;
    const dest = gap > from ? gap - 1 : gap;
    ids.splice(dest, 0, movedId);
    invoke("ApplyOrder", ids);
  };

  const onPoint = (id, x, y, type) => {
    if (same(pending, id)) {
      const elapsed = performance.now() - pending.t0;
      const dx = x - pending.x;
      const dy = y - pending.y;
      const touch = type === "touch" || type === "pen" || pending.type === "touch" || pending.type === "pen";
      if (touch) {
        if (pending.scrolling) {
          const now = performance.now();
          pending.velocity = (x - pending.lastX) / Math.max(8, now - pending.lastT);
          pending.lastX = x;
          pending.lastT = now;
          strip.scrollLeft = pending.scrollLeft - dx;
          return;
        }
        const kind = classifyTouch(elapsed, dx, dy);
        if (kind === "scroll") {
          clearTimeout(pending.timer);
          pending.scrolling = true;
          pending.lastX = x;
          pending.lastT = performance.now();
          pending.velocity = 0;
          strip.scrollLeft = pending.scrollLeft - dx;
          return;
        }
        if (kind === "yield") {
          clearPending();
          return;
        }
        if (kind !== "drag") return;
      } else if (Math.hypot(dx, dy) <= 5) {
        return;
      }
      const state = pending;
      clearTimeout(state.timer);
      pending = null;
      state.x = x;
      state.y = y;
      arm(state);
    }
    if (!same(drag, id)) return;
    drag.clientX = x;
    drag.clientY = y;
    drag.ghost.style.left = `${x - drag.w / 2}px`;
    drag.ghost.style.top = `${y - drag.h / 2}px`;
    placeCursor(x);
  };

  strip.addEventListener("pointerdown", (e) => {
    const item = e.target?.closest?.(".reorder-item");
    if (!item || !strip.contains(item) || drag || pending) return;
    if ((e.pointerType || "mouse") === "mouse" && e.button !== 0) return;
    stopGlide();
    const pointerType = e.pointerType || "mouse";
    if (pointerType === "mouse") e.preventDefault();
    const state = {
      id: e.pointerId,
      type: pointerType,
      item,
      x: e.clientX,
      y: e.clientY,
      from: [...strip.querySelectorAll(".reorder-item")].indexOf(item),
      t0: performance.now(),
      scrollLeft: strip.scrollLeft,
      scrolling: false,
      velocity: 0,
      lastX: e.clientX,
      lastT: performance.now(),
      timer: 0,
    };
    if (lastTouch && performance.now() - lastTouch.t < 80) state.touchId = lastTouch.id;
    state.timer = setTimeout(() => {
      if (pending !== state || state.scrolling) return;
      pending = null;
      arm(state);
    }, HOLD_MS);
    pending = state;
  });

  strip.addEventListener("touchstart", (e) => {
    const t = e.changedTouches?.[0];
    if (!t) return;
    lastTouch = { id: t.identifier, t: performance.now() };
    if (pending && performance.now() - pending.t0 < 80) pending.touchId = t.identifier;
    if (drag && performance.now() - (drag.started || 0) < 80 && drag.touchId == null) drag.touchId = t.identifier;
  }, { passive: true });

  const onMove = (e) => {
    onPoint(e.pointerId, e.clientX, e.clientY, e.pointerType || "mouse");
    if ((same(drag, e.pointerId) || (pending?.scrolling && same(pending, e.pointerId))) && e.cancelable) e.preventDefault();
  };

  const finish = (e, commit) => finishId(e.pointerId, commit);

  const onCancel = (e) => {
    if (same(drag, e.pointerId)) return;
    if (!same(pending, e.pointerId)) return;
    if (pending.scrolling || pending.type === "touch" || pending.type === "pen") return;
    clearPending();
  };

  strip.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const item = e.target?.closest?.(".reorder-item");
    if (!item || !strip.contains(item)) return;
    e.preventDefault();
    const index = [...strip.querySelectorAll(".reorder-item")].indexOf(item);
    if (index >= 0) invoke("Select", index);
  });
  strip.addEventListener("contextmenu", (e) => e.preventDefault(), true);
  strip.addEventListener("dragstart", (e) => e.preventDefault(), true);
  strip.addEventListener("selectstart", (e) => e.preventDefault());
  ensureDocument();
  sessions.add({
    strip,
    owns: (e) => same(pending, e.pointerId) || same(drag, e.pointerId),
    ownsId: (id) => same(pending, id) || same(drag, id),
    dragging: () => !!drag,
    locking: () => !!drag || !!pending?.scrolling,
    onMove,
    onPoint,
    finish,
    finishId,
    onCancel,
  });
}
