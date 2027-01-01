import { clip, isId } from "./http";

export const UNKNOWN_DEVICE = "알 수 없는 기기";

export interface DeviceSignals {
  userAgent: string;
  model: string;
  platform: string;
  platformVersion: string;
}

export interface DeviceLocation {
  city: string;
  region: string;
  country: string;
  org: string;
  label: string;
  at: string;
}

const SAMSUNG_MODELS: Record<string, string> = {
  "SM-S938": "Galaxy S25 Ultra",
  "SM-S936": "Galaxy S25+",
  "SM-S931": "Galaxy S25",
  "SM-S937": "Galaxy S25 Edge",
  "SM-S928": "Galaxy S24 Ultra",
  "SM-S926": "Galaxy S24+",
  "SM-S921": "Galaxy S24",
  "SM-S721": "Galaxy S24 FE",
  "SM-S918": "Galaxy S23 Ultra",
  "SM-S916": "Galaxy S23+",
  "SM-S911": "Galaxy S23",
  "SM-S711": "Galaxy S23 FE",
  "SM-S908": "Galaxy S22 Ultra",
  "SM-S906": "Galaxy S22+",
  "SM-S901": "Galaxy S22",
  "SM-G998": "Galaxy S21 Ultra",
  "SM-G996": "Galaxy S21+",
  "SM-G991": "Galaxy S21",
  "SM-G990": "Galaxy S21 FE",
  "SM-F966": "Galaxy Z Fold7",
  "SM-F956": "Galaxy Z Fold6",
  "SM-F946": "Galaxy Z Fold5",
  "SM-F936": "Galaxy Z Fold4",
  "SM-F741": "Galaxy Z Flip6",
  "SM-F731": "Galaxy Z Flip5",
  "SM-F721": "Galaxy Z Flip4",
  "SM-F766": "Galaxy Z Flip7",
  "SM-A566": "Galaxy A56",
  "SM-A556": "Galaxy A55",
  "SM-A546": "Galaxy A54",
  "SM-A536": "Galaxy A53",
  "SM-A356": "Galaxy A35",
  "SM-A346": "Galaxy A34",
  "SM-A256": "Galaxy A25",
  "SM-A156": "Galaxy A15",
  "SM-A165": "Galaxy A16",
  "SM-A366": "Galaxy A36",
};

const CITY_KO: Record<string, string> = {
  seoul: "서울",
  busan: "부산",
  incheon: "인천",
  daegu: "대구",
  daejeon: "대전",
  gwangju: "광주",
  ulsan: "울산",
  sejong: "세종",
  suwon: "수원",
  "suwon-si": "수원",
  seongnam: "성남",
  goyang: "고양",
  yongin: "용인",
  bucheon: "부천",
  ansan: "안산",
  anyang: "안양",
  changwon: "창원",
  cheongju: "청주",
  jeonju: "전주",
  cheonan: "천안",
  pohang: "포항",
  jeju: "제주",
  "jeju-si": "제주",
  gimhae: "김해",
  pyeongtaek: "평택",
  hwaseong: "화성",
  siheung: "시흥",
  paju: "파주",
  gimpo: "김포",
  uijeongbu: "의정부",
  gumi: "구미",
  yeosu: "여수",
  suncheon: "순천",
  mokpo: "목포",
  gangneung: "강릉",
  wonju: "원주",
  chuncheon: "춘천",
  jeonju_si: "전주",
  "seoul-si": "서울",
};

const REGION_KO: Record<string, string> = {
  seoul: "서울",
  busan: "부산",
  incheon: "인천",
  daegu: "대구",
  daejeon: "대전",
  gwangju: "광주",
  ulsan: "울산",
  sejong: "세종",
  gyeonggi: "경기",
  "gyeonggi-do": "경기",
  gangwon: "강원",
  "gangwon-do": "강원",
  chungbuk: "충북",
  "chungcheongbuk-do": "충북",
  chungnam: "충남",
  "chungcheongnam-do": "충남",
  jeonbuk: "전북",
  "jeollabuk-do": "전북",
  jeonnam: "전남",
  "jeollanam-do": "전남",
  gyeongbuk: "경북",
  "gyeongsangbuk-do": "경북",
  gyeongnam: "경남",
  "gyeongsangnam-do": "경남",
  jeju: "제주",
  "jeju-do": "제주",
};

const COUNTRY_KO: Record<string, string> = {
  KR: "한국",
  US: "미국",
  JP: "일본",
  CN: "중국",
};

/** User-Agent와 클라이언트 힌트를 관리 화면에 쓸 짧은 기기 이름으로 바꿉니다. */
export function describeDevice(signals: DeviceSignals | string): string {
  const info = typeof signals === "string"
    ? { userAgent: signals, model: "", platform: "", platformVersion: "" }
    : signals;
  const ua = (info.userAgent ?? "").trim();
  const hintModel = usableModel(info.model);
  const uaModel = usableModel(modelFromUa(ua));
  const model = hintModel || uaModel;
  const friendly = friendlyModel(model);
  const browser = browserName(ua);
  const kakao = /KAKAOTALK/i.test(ua);
  const os = osName(ua, info.platform);

  if (!ua && !friendly && !os) return UNKNOWN_DEVICE;

  const parts: string[] = [];
  if (friendly) parts.push(friendly);
  else if (os) parts.push(os);
  else parts.push("기기");

  if (!friendly) {
    const brand = brandName(ua, model);
    if (brand) parts.push(brand);
  }
  if (browser) parts.push(browser);
  if (kakao && browser !== "카카오톡") parts.push("카카오톡");
  return parts.filter(Boolean).join(" · ") || UNKNOWN_DEVICE;
}

export function requestUserAgent(request: Request): string {
  return clip(request.headers.get("User-Agent") ?? "", 300);
}

export function requestDeviceId(request: Request): string | null {
  const id = (request.headers.get("X-Device-Id") ?? "").trim().toLowerCase();
  return isId(id) ? id : null;
}

export function requestDeviceSignals(request: Request): DeviceSignals {
  const headerUa = requestUserAgent(request);
  const clientUa = clip(request.headers.get("X-Device-UA") ?? "", 300);
  return {
    userAgent: clientUa || headerUa,
    model: clip(request.headers.get("X-Device-Model") ?? "", 80) || clientHint(request, "Sec-CH-UA-Model", 80),
    platform: clip(request.headers.get("X-Device-Platform") ?? "", 40) || clientHint(request, "Sec-CH-UA-Platform", 40),
    platformVersion: clip(request.headers.get("X-Device-Platform-Version") ?? "", 40)
      || clientHint(request, "Sec-CH-UA-Platform-Version", 40),
  };
}

export function signalsAreUseful(signals: DeviceSignals): boolean {
  return describeDevice(signals) !== UNKNOWN_DEVICE;
}

/** 스크립트 UA처럼 정보가 적은 설명이 이미 있는 기기 이름을 덮지 않게 합니다. */
export function preferDescription(next: string, previous: string | null | undefined): string {
  const prev = (previous ?? "").trim();
  if (!next || next === UNKNOWN_DEVICE) return prev || UNKNOWN_DEVICE;
  if (!prev || prev === UNKNOWN_DEVICE) return next;
  if (descriptionScore(next) < descriptionScore(prev)) return prev;
  return next;
}

function descriptionScore(text: string): number {
  if (!text || text === UNKNOWN_DEVICE) return 0;
  let score = 1;
  if (!/브라우저/.test(text)) score += 2;
  if (/Galaxy|iPhone|iPad|Pixel|Windows|Mac|Android/.test(text)) score += 1;
  if (/Chrome|Safari|Samsung Internet|Edge|Firefox|카카오톡/.test(text)) score += 1;
  return score;
}

export function requestLocation(request: Request, at: string): DeviceLocation | null {
  const cf = (request as Request & { cf?: Record<string, unknown> }).cf;
  if (!cf) return null;
  const city = clip(cf.city, 80);
  const region = clip(cf.region, 80);
  const country = clip(cf.country, 8).toUpperCase();
  const org = clip(cf.asOrganization, 80);
  const label = formatLocation(city, region, country, org);
  if (!label) return null;
  return { city, region, country, org, label, at };
}

export function formatLocation(city: string, region: string, country: string, org: string): string {
  const place = koreanCity(city) || koreanRegion(region) || city || region || koreanCountry(country) || country;
  const carrier = koreanOrg(org) || org;
  return [place, carrier].filter(Boolean).join(" · ");
}

export function mergeLocations(existingJson: string | null | undefined, next: DeviceLocation, keep = 5): DeviceLocation[] {
  const prev = parseLocations(existingJson);
  const rest = prev.filter((item) => item.label !== next.label);
  return [next, ...rest].slice(0, keep);
}

export function parseLocations(raw: string | null | undefined): DeviceLocation[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as DeviceLocation[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item.label === "string" && item.label);
  } catch {
    return [];
  }
}

function clientHint(request: Request, name: string, max: number): string {
  return clip(unquote(request.headers.get(name) ?? ""), max);
}

function unquote(value: string): string {
  const s = value.trim();
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) return s.slice(1, -1);
  return s;
}

function usableModel(value: string): string {
  const model = value.trim();
  if (!model) return "";
  if (/^K$/i.test(model)) return "";
  if (/^(unknown|generic|android|mobile|phone)$/i.test(model)) return "";
  return model;
}

function modelFromUa(ua: string): string {
  const android = /Android [^;]*; ([^;)]+?)(?:;|\))/i.exec(ua);
  if (android?.[1]) {
    const raw = android[1].replace(/\s+Build\/.*$/i, "").trim();
    if (usableModel(raw) && !/^[a-z]{2}[-_][a-z]{2}$/i.test(raw)) return raw;
  }
  const pixel = /(Pixel \d[\w+ ]*)/i.exec(ua);
  if (pixel?.[1]) return pixel[1].trim();
  const iphone = /(iPhone\d+,\d+|iPhone)/i.exec(ua);
  if (iphone?.[1] && iphone[1] !== "iPhone") return iphone[1];
  return "";
}

function friendlyModel(model: string): string {
  if (!model) return "";
  const compact = model.toUpperCase().replace(/\s+/g, "");
  const samsung = compact.match(/SM-[A-Z]\d{3}/);
  if (samsung && SAMSUNG_MODELS[samsung[0]]) return SAMSUNG_MODELS[samsung[0]];
  if (/^SM-/i.test(model)) return model.toUpperCase();
  return model;
}

function osName(ua: string, platform: string): string {
  if (/iPhone/i.test(ua) || /^iOS$/i.test(platform)) return "iPhone";
  if (/iPad/i.test(ua)) return "iPad";
  if (/Android/i.test(ua) || /^Android$/i.test(platform)) return "Android";
  if (/Windows/i.test(ua) || /^Windows$/i.test(platform)) return "Windows";
  if (/Mac OS X|Macintosh/i.test(ua) || /^macOS$/i.test(platform)) return "Mac";
  if (/Linux/i.test(ua) || /^Linux$/i.test(platform)) return "Linux";
  if (platform) return platform;
  return "";
}

function brandName(ua: string, model: string): string | null {
  if (/Samsung|SM-/i.test(ua) || /^SM-/i.test(model) || /^Galaxy/i.test(model)) return "Samsung";
  if (/Pixel/i.test(ua) || /^Pixel/i.test(model)) return "Pixel";
  if (/Huawei|HUAWEI|Honor/i.test(ua)) return "Huawei";
  if (/Xiaomi|Redmi|POCO|Mi /i.test(ua)) return "Xiaomi";
  if (/OPPO|CPH/i.test(ua)) return "OPPO";
  if (/vivo/i.test(ua)) return "vivo";
  return null;
}

function browserName(ua: string): string {
  if (!ua) return "";
  if (/Edg\//i.test(ua)) return "Edge";
  if (/SamsungBrowser/i.test(ua)) return "Samsung Internet";
  if (/KAKAOTALK/i.test(ua) && !/Chrome\/|CriOS|SamsungBrowser/i.test(ua)) return "카카오톡";
  if (/CriOS/i.test(ua)) return "Chrome";
  if (/FxiOS/i.test(ua)) return "Firefox";
  if (/Chrome\//i.test(ua)) return "Chrome";
  if (/Firefox\//i.test(ua)) return "Firefox";
  if (/Safari\//i.test(ua)) return "Safari";
  if (/KAKAOTALK/i.test(ua)) return "카카오톡";
  return "브라우저";
}

function koreanCity(city: string): string {
  if (!city) return "";
  return CITY_KO[city.trim().toLowerCase()] ?? "";
}

function koreanRegion(region: string): string {
  if (!region) return "";
  return REGION_KO[region.trim().toLowerCase()] ?? "";
}

function koreanCountry(country: string): string {
  if (!country) return "";
  return COUNTRY_KO[country.trim().toUpperCase()] ?? "";
}

function koreanOrg(org: string): string {
  const value = org.trim();
  if (!value) return "";
  if (/korea\s*telecom|\bKT\b|주식회사 케이티/i.test(value)) return "KT";
  if (/SK\s*Telecom|SKT|에스케이텔레콤/i.test(value)) return "SKT";
  if (/LG\s*U\+|LG\s*Uplus|LGTELECOM|LG Uplus|엘지유플러스/i.test(value)) return "LG U+";
  if (/SK\s*Broadband|SK브로드밴드|SK Broadband/i.test(value)) return "SK브로드밴드";
  if (/LG\s*Hello|HelloVision|LG헬로/i.test(value)) return "LG헬로비전";
  if (/SK Broadband/i.test(value)) return "SK브로드밴드";
  return value;
}
