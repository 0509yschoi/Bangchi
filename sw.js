/* 오프라인 실행용 서비스 워커: 네트워크 우선, 실패하면 캐시
   CACHE 이름의 숫자는 js/data.js의 D.VERSION과 같아야 한다 (게임이 이 숫자를 읽어 새 버전이 나왔는지 안다).
   버전을 올릴 때는 python3 tools/bump_version.py <번호> <이름> 으로 한 번에 바꾼다 */
const CACHE = 'bangchi-v145-savetab';
// 주소 뒤에 표시를 붙여 받는 파일. 아래 목록은 tools/bump_version.py가 다시 쓴다 (index.html이 받는 주소와 같아야 두 번 받지 않는다)
const VERSIONED = [
  'css/style.css?v=6e25bef1', 'css/expedition.css?v=6aeed9b5', 'css/theme.css?v=e2384f91',
  'js/guard.js?v=3f259284', 'js/atlas.js?v=d82aa4ef', 'js/sfxdata.js?v=a7cdb9f1', 'js/util.js?v=f61eac53', 'js/data.js?v=e1c6f9bf', 'js/state.js?v=631d73e1', 'js/battle.js?v=ec1bd943', 'js/render.js?v=8336f700', 'js/audio.js?v=cfed7454', 'js/ui.js?v=6b88721d', 'js/main.js?v=7e5a0408',
  'assets/atlas.png?v=f4f7d8a3', 'assets/atlas_white.png?v=03315057',
];
const FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'assets/goddess.png', 'assets/icon-192.png', 'assets/icon-512.png',
  'assets/fonts/Pretendard-Medium.subset.woff2', 'assets/fonts/Pretendard-ExtraBold.subset.woff2', 'assets/fonts/Galmuri11-Bold.subset.woff2', 'assets/fonts/Galmuri11.subset.woff2', 'assets/fonts/Galmuri9.subset.woff2', 'assets/fonts/Galmuri14.subset.woff2',
].concat(VERSIONED);
self.addEventListener('install', (e) => {
  // 설치할 때도 브라우저에 남은 것을 그냥 쓰지 않고 서버에 물어본다 (옛 파일이 새 버전 캐시에 들어가지 않게. 그대로인 파일은 다시 받지 않는다)
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((u) => new Request(u, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const ours = new URL(req.url).origin === location.origin && !req.headers.get('range');
  // 우리 파일은 브라우저에 남은 옛것을 그냥 쓰지 않고 서버에 바뀌었는지 물어본다 (그대로면 받지 않으니 가볍다).
  // 새 버전을 올린 뒤 새로 고치면 바로 새 파일이 오고, 옛 파일과 새 파일이 섞이지 않는다
  e.respondWith(
    (ours ? fetch(req, { cache: 'no-cache' }) : fetch(req)).then((res) => {
      if (res.ok && ours) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }))
  );
});
