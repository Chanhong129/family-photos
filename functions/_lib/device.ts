import { clip, isId } from "./http";

/** User-Agent를 관리 화면에 쓸 짧은 기기 이름으로 바꿉니다. */
export function describeDevice(userAgent: string): string {
  const ua = userAgent.trim();
  if (!ua) return "알 수 없는 기기";

  const os = /iPhone/i.test(ua)
    ? "iPhone"
    : /iPad/i.test(ua)
      ? "iPad"
      : /Android/i.test(ua)
        ? "Android"
        : /Windows/i.test(ua)
          ? "Windows"
          : /Mac OS X|Macintosh/i.test(ua)
            ? "Mac"
            : /Linux/i.test(ua)
              ? "Linux"
              : "기기";

  const brand = /Samsung|SM-/i.test(ua)
    ? "Samsung"
    : /Pixel/i.test(ua)
      ? "Pixel"
      : /Huawei|HUAWEI|Honor/i.test(ua)
        ? "Huawei"
        : /Xiaomi|Redmi|POCO|Mi /i.test(ua)
          ? "Xiaomi"
          : /OPPO|CPH/i.test(ua)
            ? "OPPO"
            : /vivo/i.test(ua)
              ? "vivo"
              : null;

  const browser = /Edg\//i.test(ua)
    ? "Edge"
    : /SamsungBrowser/i.test(ua)
      ? "Samsung Internet"
      : /CriOS/i.test(ua)
        ? "Chrome"
        : /FxiOS/i.test(ua)
          ? "Firefox"
          : /Chrome\//i.test(ua)
            ? "Chrome"
            : /Firefox\//i.test(ua)
              ? "Firefox"
              : /Safari\//i.test(ua)
                ? "Safari"
                : "브라우저";

  return [os, brand, browser].filter(Boolean).join(" · ");
}

export function requestUserAgent(request: Request): string {
  return clip(request.headers.get("User-Agent") ?? "", 300);
}

export function requestDeviceId(request: Request): string | null {
  const id = (request.headers.get("X-Device-Id") ?? "").trim().toLowerCase();
  return isId(id) ? id : null;
}
