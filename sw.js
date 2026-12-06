/* 오프라인 실행용 서비스 워커 — 네트워크 우선, 실패 시 캐시 */
const CACHE = 'bangchi-v91-event';
const FILES = [
  './', 'index.html', 'css/style.css', 'css/expedition.css', 'css/theme.css', 'manifest.webmanifest',
  'js/atlas.js', 'js/sfxdata.js', 'js/util.js', 'js/data.js', 'js/state.js', 'js/battle.js', 'js/render.js', 'js/audio.js', 'js/ui.js', 'js/main.js',
  'assets/atlas.png', 'assets/atlas_white.png', 'assets/icon-192.png', 'assets/icon-512.png',
  'assets/fonts/Pretendard-Medium.subset.woff2', 'assets/fonts/Pretendard-ExtraBold.subset.woff2', 'assets/fonts/Galmuri11-Bold.subset.woff2', 'assets/fonts/Galmuri11.subset.woff2', 'assets/fonts/Galmuri9.subset.woff2', 'assets/fonts/Galmuri14.subset.woff2', 'assets/fonts/NanumPenScript.subset.woff2',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok && new URL(e.request.url).origin === location.origin && !e.request.headers.get('range')) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
