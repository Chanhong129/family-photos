export function bind(strip, dotnet) {
  if (!strip || strip._reorder) return;
  strip._reorder = true;
  let drag = null;

  const end = (moved) => {
    if (!drag) return;
    drag.ghost?.remove();
    drag.item.classList.remove("is-source");
    strip.querySelectorAll(".is-target").forEach((node) => node.classList.remove("is-target"));
    const index = Number(drag.item.dataset.index);
    const current = drag;
    drag = null;
    if (!moved) {
      dotnet.invokeMethodAsync("Select", index);
      return;
    }
    if (current.target !== current.from) {
      const ids = current.ids.slice();
      const [movedId] = ids.splice(current.from, 1);
      ids.splice(current.target, 0, movedId);
      dotnet.invokeMethodAsync("ApplyOrder", ids).catch((err) => console.error(err));
    }
  };

  strip.addEventListener("pointerdown", (e) => {
    const item = e.target.closest?.(".reorder-item");
    if (!item || !strip.contains(item)) return;
    if (e.button != null && e.button !== 0) return;
    try { item.setPointerCapture(e.pointerId); } catch { /* 이미 풀린 포인터 */ }
    drag = {
      id: e.pointerId,
      item,
      x: e.clientX,
      y: e.clientY,
      moved: false,
      ghost: null,
      from: Number(item.dataset.index),
      target: Number(item.dataset.index),
      ids: [...strip.querySelectorAll(".reorder-item")].map((node) => node.dataset.id),
    };
  });

  strip.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 8) return;
      drag.moved = true;
      const rect = drag.item.getBoundingClientRect();
      const ghost = drag.item.cloneNode(true);
      ghost.classList.add("reorder-ghost");
      ghost.style.width = `${rect.width}px`;
      ghost.style.height = `${rect.height}px`;
      document.body.appendChild(ghost);
      drag.ghost = ghost;
      drag.w = rect.width;
      drag.h = rect.height;
      drag.item.classList.add("is-source");
    }
    drag.ghost.style.left = `${e.clientX - drag.w / 2}px`;
    drag.ghost.style.top = `${e.clientY - drag.h / 2}px`;
    const items = [...strip.querySelectorAll(".reorder-item")];
    const hit = items.find((node) => {
      if (node === drag.item) return false;
      const rect = node.getBoundingClientRect();
      return e.clientX >= rect.left && e.clientX <= rect.right;
    });
    if (!hit) return;
    const to = Number(hit.dataset.index);
    if (to === drag.target) return;
    drag.target = to;
    [...strip.querySelectorAll(".reorder-item")].forEach((node) => node.classList.toggle("is-target", node === hit));
  });

  strip.addEventListener("pointerup", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    end(drag.moved);
  });
  strip.addEventListener("pointercancel", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    end(drag.moved);
  });
}
