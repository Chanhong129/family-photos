const sessions = new Set();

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
  document.addEventListener("pointercancel", (e) => sessionFor(e)?.finish(e, false));
  document.addEventListener("touchmove", (e) => {
    if (!e.cancelable) return;
    for (const session of sessions) {
      if (session.dragging()) e.preventDefault();
    }
  }, { passive: false });
}

const HOLD_MS = 220;
const TOUCH_SLOP = 8;
const MOUSE_SLOP = 5;
const EDGE = 36;

export function bind(strip, dotnet) {
  if (!strip || strip._reorder) return;
  strip._reorder = true;
  let pending = null;
  let drag = null;
  let scrollRaf = 0;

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
    if (x < rect.left + EDGE) delta = -Math.min(14, Math.max(3, Math.round((rect.left + EDGE - x) * 0.4)));
    else if (x > rect.right - EDGE) delta = Math.min(14, Math.max(3, Math.round((x - (rect.right - EDGE)) * 0.4)));
    if (delta) {
      strip.scrollLeft += delta;
      placeCursor(x);
    }
    scrollRaf = requestAnimationFrame(tickScroll);
  };

  const arm = (source) => {
    if (drag || !source) return;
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
    try { navigator.vibrate?.(15); } catch { /* 진동을 지원하지 않는 기기 */ }
    drag = {
      id: source.id,
      item,
      from: source.from,
      ids: source.ids,
      ghost,
      cursor,
      w: rect.width,
      h: rect.height,
      clientX: source.x,
      clientY: source.y,
      gap: source.from,
    };
    placeCursor(source.x);
    scrollRaf = requestAnimationFrame(tickScroll);
  };

  const finish = (e, commit) => {
    if (pending && e.pointerId === pending.id) {
      const index = pending.from;
      clearPending();
      if (commit) dotnet.invokeMethodAsync("Select", index);
      return;
    }
    if (!drag || e.pointerId !== drag.id) return;
    const current = drag;
    cancelAnimationFrame(scrollRaf);
    current.ghost.remove();
    current.cursor.remove();
    current.item.classList.remove("is-source");
    strip.classList.remove("is-dragging");
    drag = null;
    if (!commit) return;
    const gap = current.gap;
    const from = current.from;
    if (gap === from || gap === from + 1) return;
    const ids = current.ids.slice();
    const [movedId] = ids.splice(from, 1);
    const dest = gap > from ? gap - 1 : gap;
    ids.splice(dest, 0, movedId);
    dotnet.invokeMethodAsync("ApplyOrder", ids).catch((err) => console.error(err));
  };

  strip.addEventListener("pointerdown", (e) => {
    const item = e.target.closest?.(".reorder-item");
    if (!item || !strip.contains(item) || drag || pending) return;
    if (e.button != null && e.button !== 0) return;
    const pointerType = e.pointerType || "mouse";
    if (pointerType === "mouse") e.preventDefault();
    const state = {
      id: e.pointerId,
      type: pointerType,
      item,
      x: e.clientX,
      y: e.clientY,
      from: [...strip.querySelectorAll(".reorder-item")].indexOf(item),
      ids: [...strip.querySelectorAll(".reorder-item")].map((node) => node.dataset.id),
      timer: 0,
    };
    state.timer = setTimeout(() => {
      if (pending !== state) return;
      pending = null;
      arm(state);
    }, HOLD_MS);
    pending = state;
  });

  const onMove = (e) => {
    if (pending && e.pointerId === pending.id) {
      const dist = Math.hypot(e.clientX - pending.x, e.clientY - pending.y);
      const touch = pending.type === "touch" || pending.type === "pen";
      if (touch && dist >= TOUCH_SLOP) {
        clearPending();
        return;
      }
      if (!touch && dist > MOUSE_SLOP) {
        clearTimeout(pending.timer);
        const state = pending;
        pending = null;
        arm(state);
      } else {
        return;
      }
    }
    if (!drag || e.pointerId !== drag.id) return;
    if (e.cancelable) e.preventDefault();
    drag.clientX = e.clientX;
    drag.clientY = e.clientY;
    drag.ghost.style.left = `${e.clientX - drag.w / 2}px`;
    drag.ghost.style.top = `${e.clientY - drag.h / 2}px`;
    placeCursor(e.clientX);
  };

  const blockNative = (e) => {
    e.preventDefault();
  };
  strip.addEventListener("contextmenu", blockNative, true);
  strip.addEventListener("dragstart", blockNative, true);
  ensureDocument();
  sessions.add({
    strip,
    owns: (e) => (pending && pending.id === e.pointerId) || (drag && drag.id === e.pointerId),
    dragging: () => !!drag,
    onMove,
    finish,
  });
}
