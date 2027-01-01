window.babyAlbum = {
  _hints: { ua: "", model: "", platform: "", platformVersion: "" },
  readBoot() {
    let device = localStorage.getItem("ba-device") || "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(device)) {
      device = crypto.randomUUID();
      localStorage.setItem("ba-device", device);
    }
    return {
      theme: localStorage.getItem("ba-theme") || "system",
      name: localStorage.getItem("ba-name") || "",
      code: localStorage.getItem("ba-code") || "",
      introSeen: localStorage.getItem("ba-intro") === "1",
      device,
      session: localStorage.getItem("ba-session") || "",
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
  async deviceHints() {
    const ua = navigator.userAgent || "";
    let model = "";
    let platform = "";
    let platformVersion = "";
    try {
      const data = navigator.userAgentData;
      if (data && typeof data.getHighEntropyValues === "function") {
        const hi = await data.getHighEntropyValues(["model", "platform", "platformVersion"]);
        model = hi && hi.model ? String(hi.model) : "";
        platform = hi && hi.platform ? String(hi.platform) : "";
        platformVersion = hi && hi.platformVersion ? String(hi.platformVersion) : "";
      } else if (data) {
        platform = data.platform ? String(data.platform) : "";
      }
    } catch {
      /* 힌트를 못 읽어도 User-Agent 로 기기를 가립니다. */
    }
    this._hints = { ua, model, platform, platformVersion };
    return this._hints;
  },
  attachDeviceHints(headers) {
    const target = headers || {};
    const hints = this._hints || {};
    if (hints.ua) target["X-Device-UA"] = hints.ua;
    if (hints.model) target["X-Device-Model"] = hints.model;
    if (hints.platform) target["X-Device-Platform"] = hints.platform;
    if (hints.platformVersion) target["X-Device-Platform-Version"] = hints.platformVersion;
    return target;
  },
  saveName(name) { localStorage.setItem("ba-name", name || ""); },
  saveSession(token) { localStorage.setItem("ba-session", token || ""); },
  forgetSession() { localStorage.removeItem("ba-session"); },
  saveCode(code) { localStorage.setItem("ba-code", code || ""); },
  forgetCode() { localStorage.removeItem("ba-code"); },
  setIntroSeen() { localStorage.setItem("ba-intro", "1"); },
  async watchUpdates(dotnet) {
    if (!("serviceWorker" in navigator) || this._updateWatch) return;
    this._updateWatch = true;
    this._updateHost = dotnet;
    const reg = await navigator.serviceWorker.register("service-worker.js");
    const notify = () => {
      if (!reg.waiting || !navigator.serviceWorker.controller || this._updateNotified) return;
      this._updateNotified = true;
      dotnet.invokeMethodAsync("OnUpdateReady").catch(() => {});
    };
    reg.addEventListener("updatefound", () => {
      const worker = reg.installing;
      if (!worker) return;
      worker.addEventListener("statechange", () => {
        if (worker.state === "installed") notify();
      });
    });
    notify();
    let last = 0;
    const check = () => {
      const now = Date.now();
      if (now - last < 30000) return;
      last = now;
      reg.update().catch(() => {});
    };
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") check();
    });
    window.addEventListener("online", check);
    check();
    let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (reloaded || sessionStorage.getItem("ba-updating") !== "1") return;
      reloaded = true;
      sessionStorage.removeItem("ba-updating");
      window.location.reload();
    });
  },
  applyUpdate() {
    sessionStorage.setItem("ba-updating", "1");
    navigator.serviceWorker.getRegistration().then((reg) => {
      if (reg && reg.waiting) reg.waiting.postMessage({ type: "SKIP_WAITING" });
    }).catch(() => {});
  },
  installOffer() {
    const ua = navigator.userAgent || "";
    const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    if (standalone || window.__appInstalled) return { mode: "hidden", intent: "" };
    const android = /Android/i.test(ua);
    const ios = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const kakao = /KAKAOTALK/i.test(ua);
    if (android && kakao) {
      const here = location.host + location.pathname + location.search;
      return { mode: "kakao", intent: "intent://" + here + "#Intent;scheme=https;package=com.android.chrome;end" };
    }
    if (window.__installPrompt) return { mode: "prompt", intent: "" };
    if (ios) {
      const inApp = kakao || /Instagram|FBAN|FBAV|Line\/|NAVER|DaumApps/i.test(ua);
      return { mode: inApp ? "ios-inapp" : "ios", intent: "" };
    }
    if (android) return { mode: "android", intent: "" };
    return { mode: "hidden", intent: "" };
  },
  async promptInstall() {
    const event = window.__installPrompt;
    if (!event) return false;
    event.prompt();
    const choice = await event.userChoice;
    window.__installPrompt = null;
    return choice && choice.outcome === "accepted";
  },
  analyticsSeen() { return localStorage.getItem("ba-analytics-seen") || ""; },
  markAnalyticsSeen() {
    const now = new Date().toISOString();
    localStorage.setItem("ba-analytics-seen", now);
    return now;
  },
  bindOutside(selector, dotnet) {
    this.unbindOutside();
    this._outside = (event) => {
      const target = event.target;
      if (target instanceof Element && target.closest(selector)) return;
      dotnet.invokeMethodAsync("DismissTip");
    };
    document.addEventListener("pointerdown", this._outside, true);
  },
  unbindOutside() {
    if (!this._outside) return;
    document.removeEventListener("pointerdown", this._outside, true);
    this._outside = null;
  },
  objectUrl(bytes, type) {
    const blob = new Blob([bytes], { type: type || "image/jpeg" });
    return URL.createObjectURL(blob);
  },
  revokeUrl(url) {
    if (url) URL.revokeObjectURL(url);
  },
  async sharePhoto(bytes, type, filename, title, url) {
    const href = url || location.href;
    const file = new File([bytes], filename || "photo.jpg", { type: type || "image/jpeg" });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: title || "이솔 이야기" });
        return "shared";
      }
      if (navigator.share) {
        await navigator.share({ title: title || "이솔 이야기", text: title || "", url: href });
        return "shared";
      }
    } catch (err) {
      if (err && err.name === "AbortError") return "cancelled";
    }
    try {
      await navigator.clipboard.writeText(href);
      return "copied";
    } catch {
      return "unsupported";
    }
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
  boxWidth(el) {
    return el ? el.getBoundingClientRect().width : 0;
  },
  fitCalendar(viewport, mode) {
    if (!viewport) return 0;
    const panes = [...viewport.querySelectorAll(".month-track > .days")];
    if (panes.length === 0) return 0;
    const visible = panes.find((el) => el.getAttribute("aria-hidden") !== "true") || panes[1] || panes[0];
    const height = mode === "swipe"
      ? Math.max(...panes.map((el) => el.getBoundingClientRect().height))
      : visible.getBoundingClientRect().height;
    viewport.style.height = `${height}px`;
    return height;
  },
  watchCalendarFit(viewport) {
    this.unwatchCalendarFit();
    if (!viewport) return;
    const fit = () => this.fitCalendar(viewport, "rest");
    this._calendarFit = fit;
    window.addEventListener("resize", fit);
  },
  unwatchCalendarFit() {
    if (!this._calendarFit) return;
    window.removeEventListener("resize", this._calendarFit);
    this._calendarFit = null;
  },
  scrollComments() {
    document.querySelector(".feed-detail .comment-inline")?.scrollIntoView({ block: "nearest" });
  },
  box(el) {
    if (!el) return { left: 0, top: 0, width: 1, height: 1 };
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width || 1, height: r.height || 1 };
  },
  capture(el, id) {
    try { if (el) el.setPointerCapture(id); } catch { /* already released */ }
  },
  pushOverlay() {
    window.__babyOverlay = (window.__babyOverlay || 0) + 1;
    history.pushState({ babyOverlay: window.__babyOverlay }, "");
  },
  requestClose() {
    if (window.__babyOverlay && !window.__babyClosing) {
      window.__babyClosing = 1;
      history.back();
      return true;
    }
    window.__babyOverlay = 0;
    window.__babyClosing = 0;
    return false;
  },
  bindPop() {
    if (window.__babyPop) return;
    window.__babyPop = () => {
      if (!window.__babyOverlay) return;
      window.__babyOverlay -= 1;
      window.__babyClosing = 0;
      DotNet.invokeMethodAsync("BabyAlbum", "OnBrowserBack").catch((err) => console.error(err));
    };
    window.addEventListener("popstate", window.__babyPop, true);
  },
  reducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  },
  readScroll() {
    return window.scrollY || 0;
  },
  trackScroll() {
    if (window.__babyScroll) return;
    window.__babyScroll = { grid: 0, feed: 0 };
    window.addEventListener("scroll", () => {
      const key = location.pathname === "/grid" ? "grid" : location.pathname === "/feed" ? "feed" : "";
      if (key) window.__babyScroll[key] = window.scrollY || 0;
    }, { passive: true });
  },
  storedScroll(key) {
    const box = window.__babyScroll;
    if (box && typeof box[key] === "number") return box[key];
    return window.scrollY || 0;
  },
  feedHeaderOffset() {
    const bar = document.querySelector(".topbar");
    const sw = document.querySelector(".view-switch");
    const headerBottom = bar ? bar.getBoundingClientRect().bottom : 0;
    if (!sw) return headerBottom;
    const stickyTop = parseFloat(getComputedStyle(sw).top);
    const top = Number.isFinite(stickyTop) ? stickyTop : headerBottom;
    return top + sw.getBoundingClientRect().height;
  },
  scrollToGroup(key) {
    const find = () => {
      const nodes = document.querySelectorAll("[data-group]");
      for (const node of nodes) {
        if (node.getAttribute("data-group") === key) return node;
      }
      return null;
    };
    const gen = (this._scrollGroupGen = (this._scrollGroupGen || 0) + 1);
    const go = () => {
      if (gen !== this._scrollGroupGen || this._feedUserMoved) return false;
      const el = find();
      if (!el) return false;
      const top = el.getBoundingClientRect().top + window.scrollY - this.feedHeaderOffset();
      window.scrollTo(0, Math.max(0, top));
      return true;
    };
    const found = go();
    requestAnimationFrame(go);
    setTimeout(go, 60);
    setTimeout(go, 320);
    return found;
  },
  revealEdit() {
    const go = () => {
      const el = document.querySelector("#growth-edit");
      if (!el) return;
      const bar = document.querySelector(".topbar");
      const nav = document.querySelector(".bottomnav");
      const headerBottom = bar ? bar.getBoundingClientRect().bottom : 0;
      const navTop = nav ? nav.getBoundingClientRect().top : window.innerHeight;
      const buttons = el.querySelectorAll("button");
      const last = buttons.length ? buttons[buttons.length - 1] : el;
      const overflow = last.getBoundingClientRect().bottom - (navTop - 10);
      if (overflow > 0) {
        window.scrollTo({ top: Math.max(0, window.scrollY + overflow), behavior: "smooth" });
        return;
      }
      const headingGap = el.getBoundingClientRect().top - (headerBottom + 8);
      if (headingGap < 0) window.scrollTo({ top: Math.max(0, window.scrollY + headingGap), behavior: "smooth" });
    };
    requestAnimationFrame(() => requestAnimationFrame(go));
    setTimeout(go, 120);
  },
  bindGrowthChart(svg, dotnet) {
    this.unbindGrowthChart();
    if (!svg || !dotnet) return;
    const state = { id: null, startX: 0, moved: false, raf: 0, x: 0, type: "", buttons: 0 };
    const send = (phase, x, type, buttons) => dotnet.invokeMethodAsync("OnChartPointer", phase, x, type || "", buttons || 0);
    const flush = () => {
      state.raf = 0;
      send(state.id == null ? "hover" : "move", state.x, state.type, state.buttons);
    };
    const onDown = (event) => {
      state.id = event.pointerId;
      state.startX = event.clientX;
      state.moved = false;
      state.type = event.pointerType;
      state.buttons = event.buttons;
      try { svg.setPointerCapture(event.pointerId); } catch { /* already released */ }
      send("down", event.clientX, event.pointerType, event.buttons);
    };
    const onMove = (event) => {
      const hover = event.pointerType === "mouse" && event.buttons === 0 && state.id == null;
      if (!hover && event.pointerId !== state.id) return;
      if (!hover && Math.abs(event.clientX - state.startX) > 6) state.moved = true;
      state.x = event.clientX;
      state.type = event.pointerType;
      state.buttons = event.buttons;
      if (state.raf) return;
      state.raf = requestAnimationFrame(flush);
    };
    const onUp = (event) => {
      if (event.pointerId !== state.id) return;
      if (state.raf) {
        cancelAnimationFrame(state.raf);
        state.raf = 0;
        send("move", state.x, state.type, state.buttons);
      }
      send(state.moved ? "dragend" : "tapend", event.clientX, event.pointerType, 0);
      state.id = null;
      state.moved = false;
    };
    svg.addEventListener("pointerdown", onDown);
    svg.addEventListener("pointermove", onMove);
    svg.addEventListener("pointerup", onUp);
    svg.addEventListener("pointercancel", onUp);
    this._growthChart = { svg, onDown, onMove, onUp };
  },
  unbindGrowthChart() {
    const bound = this._growthChart;
    if (!bound) return;
    bound.svg.removeEventListener("pointerdown", bound.onDown);
    bound.svg.removeEventListener("pointermove", bound.onMove);
    bound.svg.removeEventListener("pointerup", bound.onUp);
    bound.svg.removeEventListener("pointercancel", bound.onUp);
    this._growthChart = null;
  },
  revealChart() {
    const el = document.querySelector(".chart-wrap");
    if (!el) return;
    const tip = document.querySelector(".chart-tip");
    const bar = document.querySelector(".topbar");
    const nav = document.querySelector(".bottomnav");
    const headerBottom = bar ? bar.getBoundingClientRect().bottom : 0;
    const navTop = nav ? nav.getBoundingClientRect().top : window.innerHeight;
    const pad = 8;
    const topLimit = headerBottom + pad;
    const bottomLimit = navTop - pad;
    const rect = el.getBoundingClientRect();
    const tipRect = tip ? tip.getBoundingClientRect() : rect;
    const needTop = Math.min(rect.top, tipRect.top);
    const needBottom = Math.max(rect.bottom, tipRect.bottom);
    if (needTop >= topLimit && needBottom <= bottomLimit) return;
    const top = rect.top + window.scrollY - topLimit;
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  },
  scrollToY(y) {
    const top = Number(y) || 0;
    requestAnimationFrame(() => {
      window.scrollTo(0, top);
      requestAnimationFrame(() => window.scrollTo(0, top));
    });
  },
  watchFeedCards(dotnet) {
    this.unwatchFeedCards();
    const io = new IntersectionObserver((entries) => {
      const updates = [];
      for (const entry of entries) {
        const key = entry.target.getAttribute("data-group");
        if (key) updates.push({ key, near: entry.isIntersecting });
      }
      if (updates.length) dotnet.invokeMethodAsync("OnCardsNear", updates).catch(() => {});
    }, { rootMargin: "800px 0px" });
    document.querySelectorAll(".feed-card").forEach((el) => io.observe(el));
    this._feedIo = io;
  },
  unwatchFeedCards() {
    if (!this._feedIo) return;
    this._feedIo.disconnect();
    this._feedIo = null;
  },
  pageHeight() {
    return Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
  },
  watchGridCells(dotnet) {
    this.unwatchGridCells();
    // 한 화면 높이만큼 미리 받아, 하단 바 바로 아래 칸도 스크롤 전에 채워지게 합니다.
    const margin = Math.max(window.innerHeight || 0, 720);
    const io = new IntersectionObserver((entries) => {
      const updates = [];
      for (const entry of entries) {
        const key = entry.target.getAttribute("data-grid-key");
        if (key) updates.push({ key, near: entry.isIntersecting });
      }
      if (updates.length) dotnet.invokeMethodAsync("OnCellsNear", updates).catch(() => {});
    }, { rootMargin: margin + "px 0px" });
    document.querySelectorAll("[data-grid-key]").forEach((el) => io.observe(el));
    this._gridIo = io;
  },
  unwatchGridCells() {
    if (!this._gridIo) return;
    this._gridIo.disconnect();
    this._gridIo = null;
  },
  watchGridMore(dotnet) {
    if (this._gridMore) {
      this._gridMore.dotnet = dotnet;
      return;
    }
    const maybeMore = () => {
      if (!this._gridMoreArmed || !this._gridMore) return;
      // 첫 15칸이 화면을 거의 채워도, 스크롤하기 전에는 다음 묶음을 부르지 않습니다.
      if ((window.scrollY || 0) < 24) return;
      const height = this.pageHeight();
      if (window.scrollY + window.innerHeight >= height - 280) {
        this._gridMore.dotnet.invokeMethodAsync("OnVisible").catch(() => {});
      }
    };
    const arm = () => {
      this._gridMoreArmed = true;
      maybeMore();
    };
    window.addEventListener("scroll", arm, { passive: true });
    window.addEventListener("touchmove", arm, { passive: true });
    window.addEventListener("wheel", arm, { passive: true });
    this._gridMore = { arm, maybeMore, dotnet };
    this._gridMoreArmed = false;
  },
  unwatchGridMore() {
    const bound = this._gridMore;
    if (!bound) return;
    window.removeEventListener("scroll", bound.arm);
    window.removeEventListener("touchmove", bound.arm);
    window.removeEventListener("wheel", bound.arm);
    this._gridMore = null;
    this._gridMoreArmed = false;
  },
  watchFeedScroll() {
    if (this._feedScrollWatch) return;
    this._feedScrollWatch = true;
    const stop = () => {
      this._feedPinning = false;
      this._feedUserMoved = true;
    };
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchmove", stop, { passive: true });
  },
  feedUserMoved() {
    return !!this._feedUserMoved;
  },
  resetFeedAnchor() {
    this._scrollGroupGen = (this._scrollGroupGen || 0) + 1;
    this._feedAnchor = null;
    this._feedPinning = false;
    this._feedUserMoved = false;
  },
  holdVisibleGroup(preferredKey) {
    this.watchFeedScroll();
    if (preferredKey && !this._feedUserMoved) {
      this.anchorGroup(preferredKey);
      if (this._feedAnchor) {
        this._feedPinning = true;
        return;
      }
    }
    const cards = [...document.querySelectorAll(".feed-card")];
    const headerLine = this.feedHeaderOffset();
    const tops = cards.map((card) => card.getBoundingClientRect().top);
    const bottoms = cards.map((card) => card.getBoundingClientRect().bottom);
    let chosen = -1;
    for (let i = 0; i < cards.length; i++) {
      if (tops[i] <= headerLine && bottoms[i] > headerLine) {
        chosen = i;
        break;
      }
    }
    if (chosen < 0) {
      for (let i = 0; i < cards.length; i++) {
        if (bottoms[i] > headerLine && tops[i] < window.innerHeight - 40) {
          chosen = i;
          break;
        }
      }
    }
    if (chosen < 0) return;
    this._feedAnchor = { key: cards[chosen].getAttribute("data-group"), top: tops[chosen] };
    this._feedPinning = true;
  },
  releaseAnchor() {
    this._feedPinning = false;
  },
  anchorGroup(key) {
    const nodes = document.querySelectorAll("[data-group]");
    let el = null;
    for (const node of nodes) {
      if (node.getAttribute("data-group") === key) { el = node; break; }
    }
    this._feedAnchor = el ? { key, top: el.getBoundingClientRect().top } : null;
  },
  restoreAnchor() {
    const anchor = this._feedAnchor;
    if (!anchor) return false;
    const nodes = document.querySelectorAll("[data-group]");
    let el = null;
    for (const node of nodes) {
      if (node.getAttribute("data-group") === anchor.key) { el = node; break; }
    }
    if (!el) return false;
    const delta = el.getBoundingClientRect().top - anchor.top;
    if (Math.abs(delta) > 1) window.scrollTo(0, Math.max(0, (window.scrollY || 0) + delta));
    return true;
  },
  pinAnchor(key) {
    if (!this._feedPinning) return;
    if (key && (!this._feedAnchor || this._feedAnchor.key !== key)) this.anchorGroup(key);
    const apply = () => { if (this._feedPinning) this.restoreAnchor(); };
    apply();
    requestAnimationFrame(apply);
    setTimeout(apply, 40);
    setTimeout(apply, 120);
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
