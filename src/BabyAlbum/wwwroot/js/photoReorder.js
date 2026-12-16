const sessions = new Set();

export const HOLD_MS = 340;
export const TOUCH_SLOP = 28;

/**
 * 손끝이 완벽하게 멈춰 있지 않아도 길게 누르기입니다.
 * 기준보다 작게 흔들리면 기다리고, 그 전에 칸 방향으로 크게 밀면 스크롤,
 * 칸과 다른 방향으로 크게 밀면 페이지에 맡깁니다.
 */
export function classifyTouch(elapsed, dx, dy, holdMs = HOLD_MS, slop = TOUCH_SLOP, axis = "x") {
  const along = Math.abs(axis === "y" ? dy : dx);
  const across = Math.abs(axis === "y" ? dx : dy);
  if (elapsed < holdMs) {
    if (along >= slop && along > across) return "scroll";
    if (across >= slop && across > along) return "yield";
    return "wait";
  }
  if (along < slop && across >= slop) return "yield";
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

function sessionForTouch(id) {
  for (const session of sessions) {
    if (!session.strip.isConnected && !session.dragging()) sessions.delete(session);
  }
  for (const session of sessions) {
    if (session.ownsId(id)) return session;
  }
  return null;
}

function ensureDocument() {
  if (ensureDocument.ready) return;
  ensureDocument.ready = true;
  document.addEventListener("pointermove", (e) => {
    if ((e.pointerType || "mouse") !== "mouse") return;
    sessionFor(e)?.onMove(e);
  }, { passive: false });
  document.addEventListener("pointerup", (e) => {
    if ((e.pointerType || "mouse") !== "mouse") return;
    sessionFor(e)?.finish(e, true);
  });
  document.addEventListener("pointercancel", (e) => {
    if ((e.pointerType || "mouse") !== "mouse") return;
    sessionFor(e)?.finish(e, false);
  });
  document.addEventListener("touchmove", (e) => {
    const touch = e.touches?.[0];
    if (!touch) return;
    const session = sessionForTouch(touch.identifier);
    if (!session) return;
    session.onPoint(touch.identifier, touch.clientX, touch.clientY, "touch");
    if (session.locking() && e.cancelable) e.preventDefault();
  }, { passive: false });
  document.addEventListener("touchend", (e) => {
    const touch = e.changedTouches?.[0];
    if (!touch) return;
    sessionForTouch(touch.identifier)?.finishId(touch.identifier, true);
  });
  document.addEventListener("touchcancel", (e) => {
    const touch = e.changedTouches?.[0];
    if (!touch) return;
    const session = sessionForTouch(touch.identifier);
    if (!session) return;
    session.finishId(touch.identifier, session.dragging());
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
  if (!strip || !strip.isConnected) return;
  strip._reorderDotnet = dotnet;
  if (strip._reorder) return;
  strip._reorder = true;
  const axis = strip.getAttribute("data-axis") === "y" ? "y" : "x";
  let pending = null;
  let drag = null;
  let scrollRaf = 0;
  let glideRaf = 0;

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
    cancelAnimationFrame(pending.raf);
    pending = null;
  };

  const itemsNow = () => [...strip.querySelectorAll(".reorder-item")];

  const placeCursor = (client) => {
    const items = itemsNow();
    if (!items.length || !drag) return;
    let gap = items.length;
    for (let i = 0; i < items.length; i++) {
      const rect = items[i].getBoundingClientRect();
      const center = axis === "y" ? (rect.top + rect.bottom) / 2 : (rect.left + rect.right) / 2;
      if (client < center) {
        gap = i;
        break;
      }
    }
    drag.gap = gap;
    const stripRect = strip.getBoundingClientRect();
    const first = items[0].getBoundingClientRect();
    const last = items[items.length - 1].getBoundingClientRect();
    if (axis === "y") {
      const point = gap <= 0
        ? first.top
        : gap >= items.length
          ? last.bottom
          : (items[gap - 1].getBoundingClientRect().bottom + items[gap].getBoundingClientRect().top) / 2;
      drag.cursor.classList.add("y");
      drag.cursor.style.left = "8px";
      drag.cursor.style.width = `${Math.max(24, stripRect.width - 16)}px`;
      drag.cursor.style.height = "4px";
      drag.cursor.style.top = `${point - stripRect.top}px`;
      return;
    }
    const point = gap <= 0
      ? first.left
      : gap >= items.length
        ? last.right
        : (items[gap - 1].getBoundingClientRect().right + items[gap].getBoundingClientRect().left) / 2;
    drag.cursor.classList.remove("y");
    drag.cursor.style.width = "4px";
    drag.cursor.style.top = `${first.top - stripRect.top}px`;
    drag.cursor.style.height = `${first.height}px`;
    drag.cursor.style.left = `${point - stripRect.left + strip.scrollLeft}px`;
  };

  const tickScroll = () => {
    if (!drag) return;
    if (axis === "y") {
      const y = drag.clientY;
      const edge = 80;
      let delta = 0;
      if (y < edge) delta = -Math.min(14, Math.max(3, Math.round((edge - y) * 0.35)));
      else if (y > window.innerHeight - edge) delta = Math.min(14, Math.max(3, Math.round((y - (window.innerHeight - edge)) * 0.35)));
      if (delta) window.scrollBy(0, delta);
      placeCursor(y);
    } else {
      const rect = strip.getBoundingClientRect();
      const x = drag.clientX;
      let delta = 0;
      if (x < rect.left + 36) delta = -Math.min(14, Math.max(3, Math.round((rect.left + 36 - x) * 0.4)));
      else if (x > rect.right - 36) delta = Math.min(14, Math.max(3, Math.round((x - (rect.right - 36)) * 0.4)));
      if (delta) {
        strip.scrollLeft += delta;
        placeCursor(x);
      }
    }
    scrollRaf = requestAnimationFrame(tickScroll);
  };

  const arm = (source) => {
    if (drag || !source?.item?.isConnected) return;
    stopGlide();
    const items = itemsNow();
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
    if (source.type === "mouse") {
      try { item.setPointerCapture(source.id); } catch { /* 포인터가 이미 끝난 경우 */ }
    }
    document.documentElement.classList.add("reorder-active");
    try { navigator.vibrate?.(12); } catch { /* 진동을 지원하지 않는 기기 */ }
    drag = {
      id: source.id,
      type: source.type,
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
    placeCursor(axis === "y" ? source.y : source.x);
    scrollRaf = requestAnimationFrame(tickScroll);
  };

  const glide = (pxPerMs, page) => {
    if (page || axis === "y") {
      let delta = -pxPerMs * 16;
      const step = () => {
        if (Math.abs(delta) < 0.35) {
          glideRaf = 0;
          return;
        }
        window.scrollBy(0, delta);
        delta *= 0.9;
        glideRaf = requestAnimationFrame(step);
      };
      stopGlide();
      glideRaf = requestAnimationFrame(step);
      return;
    }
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
    if (pending && pending.id === id) {
      const index = pending.from;
      const scrolled = pending.scrolling;
      const pageScroll = pending.pageScroll;
      const velocity = pending.velocity || 0;
      clearPending();
      if (scrolled) glide(velocity, pageScroll);
      else if (commit) invoke("Select", index);
      return;
    }
    if (!drag || drag.id !== id) return;
    const current = drag;
    drag = null;
    cancelAnimationFrame(scrollRaf);
    document.documentElement.classList.remove("reorder-active");
    current.ghost.remove();
    current.cursor.remove();
    current.item.classList.remove("is-source");
    strip.classList.remove("is-dragging");
    if (current.type === "mouse") {
      try { current.item.releasePointerCapture(id); } catch { /* 이미 놓인 포인터 */ }
    }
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
    if (pending && pending.id === id) {
      const elapsed = performance.now() - pending.t0;
      const dx = x - pending.x;
      const dy = y - pending.y;
      const touch = type === "touch" || type === "pen" || pending.type === "touch" || pending.type === "pen";
      if (touch) {
        if (pending.scrolling) {
          const now = performance.now();
          const alongNow = pending.pageScroll || axis === "y" ? y : x;
          pending.velocity = (alongNow - pending.lastAlong) / Math.max(8, now - pending.lastT);
          pending.lastAlong = alongNow;
          pending.lastT = now;
          if (pending.pageScroll || axis === "y") window.scrollTo(0, pending.pageY - dy);
          else strip.scrollLeft = pending.scrollLeft - dx;
          return;
        }
        const kind = classifyTouch(elapsed, dx, dy, HOLD_MS, TOUCH_SLOP, axis);
        if (kind === "scroll" || kind === "yield") {
          clearTimeout(pending.timer);
          cancelAnimationFrame(pending.raf);
          pending.scrolling = true;
          pending.pageScroll = kind === "yield" || axis === "y";
          pending.lastAlong = pending.pageScroll ? y : x;
          pending.lastT = performance.now();
          pending.velocity = 0;
          if (pending.pageScroll) window.scrollTo(0, pending.pageY - dy);
          else strip.scrollLeft = pending.scrollLeft - dx;
          return;
        }
        if (kind !== "drag") return;
      } else if (Math.hypot(dx, dy) <= 5) {
        return;
      }
      const state = pending;
      clearTimeout(state.timer);
      cancelAnimationFrame(state.raf);
      pending = null;
      state.x = x;
      state.y = y;
      arm(state);
    }
    if (!drag || drag.id !== id) return;
    drag.clientX = x;
    drag.clientY = y;
    drag.ghost.style.left = `${x - drag.w / 2}px`;
    drag.ghost.style.top = `${y - drag.h / 2}px`;
    placeCursor(axis === "y" ? y : x);
  };

  const begin = (id, type, item, x, y) => {
    if (!item || !strip.contains(item) || drag || pending) return;
    stopGlide();
    const state = {
      id,
      type,
      item,
      x,
      y,
      from: itemsNow().indexOf(item),
      t0: performance.now(),
      scrollLeft: strip.scrollLeft,
      pageY: window.scrollY,
      scrolling: false,
      velocity: 0,
      lastAlong: axis === "y" ? y : x,
      lastT: performance.now(),
      timer: 0,
      raf: 0,
    };
    const watch = () => {
      if (pending !== state || state.scrolling) return;
      if (performance.now() - state.t0 >= HOLD_MS) {
        pending = null;
        arm(state);
        return;
      }
      state.raf = requestAnimationFrame(watch);
    };
    state.timer = setTimeout(() => {
      if (pending !== state || state.scrolling) return;
      pending = null;
      arm(state);
    }, HOLD_MS);
    state.raf = requestAnimationFrame(watch);
    pending = state;
  };

  strip.addEventListener("pointerdown", (e) => {
    if ((e.pointerType || "mouse") !== "mouse" || e.button !== 0) return;
    const item = e.target?.closest?.(".reorder-item");
    e.preventDefault();
    begin(e.pointerId, "mouse", item, e.clientX, e.clientY);
  });

  strip.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    const item = e.target?.closest?.(".reorder-item");
    if (!item || !strip.contains(item)) return;
    if (e.cancelable) e.preventDefault();
    begin(t.identifier, "touch", item, t.clientX, t.clientY);
  }, { passive: false });
  strip.addEventListener("touchmove", (e) => {
    const t = e.touches?.[0];
    if (!t) return;
    if ((pending && pending.id === t.identifier) || (drag && drag.id === t.identifier)) {
      onPoint(t.identifier, t.clientX, t.clientY, "touch");
      if ((drag || pending?.scrolling) && e.cancelable) e.preventDefault();
    }
  }, { passive: false });

  const onMove = (e) => {
    onPoint(e.pointerId, e.clientX, e.clientY, "mouse");
    if (drag && drag.id === e.pointerId && e.cancelable) e.preventDefault();
  };

  const finish = (e, commit) => finishId(e.pointerId, commit);

  strip.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const item = e.target?.closest?.(".reorder-item");
    if (!item || !strip.contains(item)) return;
    e.preventDefault();
    const index = itemsNow().indexOf(item);
    if (index >= 0) invoke("Select", index);
  });
  strip.addEventListener("contextmenu", (e) => e.preventDefault(), true);
  strip.addEventListener("dragstart", (e) => e.preventDefault(), true);
  strip.addEventListener("selectstart", (e) => e.preventDefault());
  ensureDocument();
  sessions.add({
    strip,
    owns: (e) => (pending && pending.id === e.pointerId) || (drag && drag.id === e.pointerId),
    ownsId: (id) => (pending && pending.id === id) || (drag && drag.id === id),
    dragging: () => !!drag,
    locking: () => !!drag || !!pending?.scrolling,
    onMove,
    onPoint,
    finish,
    finishId,
  });
}
