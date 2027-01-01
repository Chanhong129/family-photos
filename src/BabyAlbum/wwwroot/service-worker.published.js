// Caution! Be sure you understand the caveats before publishing an application with
// offline support. See https://aka.ms/blazor-offline-considerations

self.importScripts('./service-worker-assets.js');
self.addEventListener('install', event => event.waitUntil(onInstall(event)));
self.addEventListener('activate', event => event.waitUntil(onActivate(event).then(() => self.clients.claim())));
self.addEventListener('message', event => {
    if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('fetch', event => {
    const requestUrl = new URL(event.request.url);
    // API 요청은 서비스 워커가 다시 보내지 않습니다. User-Agent 와 클라이언트 힌트가 빠지지 않게 합니다.
    if (requestUrl.origin === self.origin && requestUrl.pathname.startsWith('/api/')) return;
    event.respondWith(onFetch(event));
});

const cacheNamePrefix = 'offline-cache-';
// icon v2: 설치된 앱이 새 아이콘을 받도록 캐시 이름을 올립니다.
const cacheName = `${cacheNamePrefix}${self.assetsManifest.version}-v114`;
const offlineAssetsInclude = [ /\.dll$/, /\.pdb$/, /\.wasm/, /\.html/, /\.js$/, /\.json$/, /\.css$/, /\.woff$/, /\.png$/, /\.jpe?g$/, /\.gif$/, /\.ico$/, /\.blat$/, /\.dat$/ ];
const offlineAssetsExclude = [ /^service-worker\.js$/ ];

// Replace with your base path if you are hosting on a subfolder. Ensure there is a trailing '/'.
const base = "/";
const baseUrl = new URL(base, self.origin);
const manifestUrlList = self.assetsManifest.assets.map(asset => new URL(asset.url, baseUrl).href);

async function onInstall(event) {
    console.info('Service worker: Install');

    // Fetch and cache all matching items from the assets manifest
    const assetsRequests = self.assetsManifest.assets
        .filter(asset => offlineAssetsInclude.some(pattern => pattern.test(asset.url)))
        .filter(asset => !offlineAssetsExclude.some(pattern => pattern.test(asset.url)))
        .map(asset => new Request(asset.url, { integrity: asset.hash, cache: 'no-cache' }));
    await caches.open(cacheName).then(cache => cache.addAll(assetsRequests));
}

async function onActivate(event) {
    console.info('Service worker: Activate');

    // Delete unused caches
    const cacheKeys = await caches.keys();
    await Promise.all(cacheKeys
        .filter(key => key.startsWith(cacheNamePrefix) && key !== cacheName)
        .map(key => caches.delete(key)));
}

async function onFetch(event) {
    const requestUrl = new URL(event.request.url);
    // API는 아래에서 가로채지 않습니다. 가족 암호와 최신 사진을 캐시에 남기면 안 됩니다.
    if (requestUrl.origin === self.origin && requestUrl.pathname.startsWith('/api/')) {
        return fetch(event.request);
    }

    // 주소창에서 /feed 처럼 열면 서버의 _redirects 가 index.html 을 줍니다.
    // 캐시된 index.html 을 먼저 주면 갱신이 늦고, 일부 환경에서 탐색이 실패합니다.
    if (event.request.mode === 'navigate') {
        try {
            const fresh = await fetch(event.request);
            if (fresh.ok) return fresh;
        } catch (err) {
            console.warn('Service worker: navigation network failed', err);
        }
        const cache = await caches.open(cacheName);
        const cached = await cache.match('/index.html');
        if (cached) return cached;
    }

    const freshCode = event.request.method === 'GET'
        && (requestUrl.pathname.startsWith('/js/') || requestUrl.pathname.startsWith('/css/'));
    if (freshCode) {
        try {
            const fresh = await fetch(event.request);
            if (fresh.ok) return fresh;
        } catch (err) {
            console.warn('Service worker: code network failed', err);
        }
    }

    let cachedResponse = null;
    if (event.request.method === 'GET') {
        const shouldServeIndexHtml = event.request.mode === 'navigate'
            && !manifestUrlList.some(url => url === event.request.url);
        const request = shouldServeIndexHtml ? '/index.html' : event.request;
        const cache = await caches.open(cacheName);
        cachedResponse = await cache.match(request);
    }

    return cachedResponse || fetch(event.request);
}
