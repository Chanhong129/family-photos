import assert from "node:assert/strict";
import { describeDevice, formatLocation, preferDescription, requestDeviceSignals } from "../functions/_lib/device.ts";

const cases = [
  {
    name: "Android Chrome reduced UA without model",
    signals: {
      userAgent: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
      model: "",
      platform: "Android",
      platformVersion: "14.0.0",
    },
    expected: "Android · Chrome",
  },
  {
    name: "Android Chrome high-entropy model",
    signals: {
      userAgent: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
      model: "SM-S918N",
      platform: "Android",
      platformVersion: "14.0.0",
    },
    expected: "Galaxy S23 Ultra · Chrome",
  },
  {
    name: "Samsung Internet",
    signals: {
      userAgent: "Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36",
      model: "",
      platform: "",
      platformVersion: "",
    },
    expected: "Galaxy S23 Ultra · Samsung Internet",
  },
  {
    name: "iPhone Safari",
    signals: {
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
      model: "",
      platform: "",
      platformVersion: "",
    },
    expected: "iPhone · Safari",
  },
  {
    name: "KakaoTalk in-app",
    signals: {
      userAgent: "Mozilla/5.0 (Linux; Android 14; SM-S911N) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.186 Mobile Safari/537.36 KAKAOTALK 10.8.2",
      model: "",
      platform: "",
      platformVersion: "",
    },
    expected: "Galaxy S23 · Chrome · 카카오톡",
  },
  {
    name: "Desktop Chrome Windows",
    signals: {
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      model: "",
      platform: "Windows",
      platformVersion: "15.0.0",
    },
    expected: "Windows · Chrome",
  },
  {
    name: "Desktop Edge",
    signals: {
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
      model: "",
      platform: "",
      platformVersion: "",
    },
    expected: "Windows · Edge",
  },
  {
    name: "Desktop Mac Safari",
    signals: {
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
      model: "",
      platform: "macOS",
      platformVersion: "14.5.0",
    },
    expected: "Mac · Safari",
  },
  {
    name: "empty",
    signals: { userAgent: "", model: "", platform: "", platformVersion: "" },
    expected: "알 수 없는 기기",
  },
];

for (const item of cases) {
  assert.equal(describeDevice(item.signals), item.expected, item.name);
}

assert.equal(formatLocation("Seoul", "Seoul", "KR", "Korea Telecom"), "서울 · KT");
assert.equal(formatLocation("Busan", "Busan", "KR", "SK Broadband"), "부산 · SK브로드밴드");

const headers = new Headers({
  "User-Agent": "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  "X-Device-UA": "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  "X-Device-Model": "SM-S918N",
  "X-Device-Platform": "Android",
  "Sec-CH-UA-Model": '"SM-S911N"',
});
const request = new Request("https://example.test/api/auth/session", { headers });
const signals = requestDeviceSignals(request);
assert.equal(signals.model, "SM-S918N");
assert.equal(describeDevice(signals), "Galaxy S23 Ultra · Chrome");

const hintsOnly = requestDeviceSignals(new Request("https://example.test/api/auth/session", {
  headers: {
    "Sec-CH-UA-Model": '"SM-S921N"',
    "Sec-CH-UA-Platform": '"Android"',
    "User-Agent": "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  },
}));
assert.equal(describeDevice(hintsOnly), "Galaxy S24 · Chrome");
assert.equal(preferDescription("Galaxy S23 Ultra · 브라우저", "Galaxy S23 Ultra · Chrome"), "Galaxy S23 Ultra · Chrome");
assert.equal(preferDescription("Galaxy S23 Ultra · Chrome", "알 수 없는 기기"), "Galaxy S23 Ultra · Chrome");

console.log(`device descriptions ok (${cases.length} cases)`);
