window.babyAlbum = {
  readBoot() {
    return {
      theme: localStorage.getItem("ba-theme") || "system",
      name: localStorage.getItem("ba-name") || "",
      code: localStorage.getItem("ba-code") || "",
      introSeen: localStorage.getItem("ba-intro") === "1",
    };
  },
  applyTheme(mode) {
    const choice = mode || "system";
    localStorage.setItem("ba-theme", choice);
    const dark = choice === "dark" || (choice === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#14110f" : "#f3ecdf");
  },
  saveName(name) { localStorage.setItem("ba-name", name || ""); },
  saveCode(code) { localStorage.setItem("ba-code", code || ""); },
  forgetCode() { localStorage.removeItem("ba-code"); },
  setIntroSeen() { localStorage.setItem("ba-intro", "1"); },
  objectUrl(bytes, type) {
    const blob = new Blob([bytes], { type: type || "image/jpeg" });
    return URL.createObjectURL(blob);
  },
  saveBytes(bytes, filename, type) {
    const blob = new Blob([bytes], { type: type || "application/octet-stream" });
    const href = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = href;
    link.download = filename || "photo.jpg";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1500);
  },
  setScrollLock(on) {
    document.body.style.overflow = on ? "hidden" : "";
  },
  back() {
    if (history.length > 1) history.back();
    else location.assign("/");
  },
  pushOverlay() {
    history.pushState({ babyOverlay: 1 }, "");
  },
  bindPop(dotnet) {
    if (window.__babyPop) return;
    window.__babyPop = () => dotnet.invokeMethodAsync("OnBrowserBack");
    window.addEventListener("popstate", window.__babyPop);
  },
  saveScroll(key) {
    sessionStorage.setItem("ba-scroll:" + key, String(window.scrollY || 0));
  },
  restoreScroll(key) {
    const raw = sessionStorage.getItem("ba-scroll:" + key);
    if (!raw) return;
    const y = Number(raw);
    requestAnimationFrame(() => window.scrollTo(0, y));
  },
  observeSentinel(el, dotnet) {
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        dotnet.invokeMethodAsync("OnVisible");
      }
    }, { rootMargin: "600px" });
    io.observe(el);
    el._babyIo = io;
  },
  unobserve(el) {
    if (el && el._babyIo) {
      el._babyIo.disconnect();
      el._babyIo = null;
    }
  },
};

(function initTheme() {
  const mode = localStorage.getItem("ba-theme") || "system";
  window.babyAlbum.applyTheme(mode);
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if ((localStorage.getItem("ba-theme") || "system") === "system") window.babyAlbum.applyTheme("system");
  });
})();
