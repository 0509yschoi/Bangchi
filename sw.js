/* 오프라인 실행용 서비스 워커: 첫 화면은 서버에 먼저 묻고, 나머지 파일은 캐시에 있으면 바로 쓴다 (신호가 약해도 바로 켜지게)
   CACHE 이름의 숫자는 js/data.js의 D.VERSION과 같아야 한다 (게임이 이 숫자를 읽어 새 버전이 나왔는지 안다).
   버전을 올릴 때는 python3 tools/bump_version.py <번호> <이름> 으로 한 번에 바꾼다 */
const CACHE = 'bangchi-v146-awaykeep';
// 주소 뒤에 표시를 붙여 받는 파일. 아래 목록은 tools/bump_version.py가 다시 쓴다 (index.html이 받는 주소와 같아야 두 번 받지 않는다)
const VERSIONED = [
  'css/style.css?v=754019c5', 'css/expedition.css?v=34fe79f8', 'css/theme.css?v=03170a7c', 'css/ads.css?v=3e8c331d', 'css/miracle.css?v=68bfd177', 'css/moment.css?v=14fcd7ed', 'css/road.css?v=d00d29e9',
  'js/guard.js?v=0f1f3ce7', 'js/atlas.js?v=d82aa4ef', 'js/sfxdata.js?v=a7cdb9f1', 'js/util.js?v=186a45b8', 'js/data.js?v=4e0e7a8c', 'js/state.js?v=09619920', 'js/battle.js?v=4a8b585c', 'js/render.js?v=c4469eb2', 'js/audio.js?v=22ddd579', 'js/ui.js?v=48ea5415', 'js/ads.js?v=31861f67', 'js/miracle.js?v=6e7b02f9', 'js/moment.js?v=8f778e93', 'js/road.js?v=93298ada', 'js/main.js?v=93106547',
  'assets/atlas.png?v=f4f7d8a3', 'assets/atlas_white.png?v=03315057',
];
// 첫 화면 말고는 캐시에 든 것을 서버에 묻지 않고 쓴다. 그래서 무엇을 바꿔 올리든 꼭 tools/bump_version.py로 번호를 올린다
// (?v= 표시가 새로 써지고 새 캐시가 깔린다. 표시 없는 goddess.png, 아이콘, 글꼴은 새 캐시를 깔 때만 다시 받는다)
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
  // 이 게임의 옛 캐시만 지운다 (GitHub Pages는 한 계정의 프로젝트가 모두 같은 출처라, 다른 앱의 캐시까지 지우지 않게)
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.startsWith('bangchi-')).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
const WAIT = 3000;   // 첫 화면을 서버에서 다 받기까지 기다리는 시간. 넘으면 캐시에 든 것으로 켠다
// 이 버전 캐시에서 찾는다 (loose면 ?v= 표시가 달라도). 캐시를 못 열면 없는 것으로 본다
const hit = (req, loose) => caches.open(CACHE).then((c) => c.match(req, loose ? { ignoreSearch: true } : undefined)).catch(() => undefined);
// 이 서비스 워커가 서버에서 받는 중인 수와 마지막으로 끝난 때 (다시 채우기를 페이지가 파일을 다 받은 뒤로 미루려고)
let busy = 0, calm = 0;
const track = (p) => { busy++; const end = () => { busy--; calm = Date.now(); }; p.then(end, end); return p; };
const keep = (req, res) => {
  if (res.ok) { const copy = res.clone(); track(caches.open(CACHE).then((c) => c.put(req, copy))).catch(() => {}); }
  return res;
};
// 캐시에 첫 화면이 없으면(같은 출처의 다른 앱이 이 캐시를 지운 경우 등) 설치 때처럼 목록을 다시 받아 채운다
const refill = () => hit(new Request('./')).then((c) => c || caches.open(CACHE).then((x) => x.addAll(FILES.map((u) => new Request(u, { cache: 'no-cache' }))))).catch(() => {});
// 페이지가 파일을 다 받은 뒤(받는 중인 것 없이 3초)에 채운다: 페이지와 같은 파일을 함께 받아 느린 망에서 두 번 받거나 켜지는 것을 늦추지 않게. 1분이 지나면 그냥 채운다
const refillLater = () => new Promise((ok) => {
  const t0 = Date.now(), t = () => ((busy === 0 && Date.now() - calm >= 3000) || Date.now() - t0 > 60000 ? ok() : setTimeout(t, 500));
  setTimeout(t, 3000);
}).then(refill);
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url), p = url.pathname;
  // 다른 곳의 파일과 배경 음악(Range 요청)은 브라우저에 맡긴다
  if (url.origin !== location.origin || req.headers.get('range')) return;
  if (p.endsWith('/sw.js')) {
    // 게임이 새 버전을 확인할 때(main.js의 G.checkVersion): 늘 서버에서 읽고, 서버 것이 이 버전이 아니면 새 서비스 워커를 바로 받는다.
    // 받으면 옛 캐시는 지워지고, 새로 고침이 새 캐시로 켜진다
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) res.clone().text().then((t) => { if (t.indexOf(CACHE) < 0) self.registration.update().catch(() => {}); }).catch(() => {});
      return res;
    }));
    return;
  }
  if (req.mode === 'navigate' || p.endsWith('/') || p.endsWith('/index.html') || p.endsWith('.webmanifest')) {
    // 첫 화면: 새 버전이 바로 보이게 서버에 먼저 묻는다. WAIT 안에 끝까지 받지 못하면(약한 신호) 캐시에 든 것으로 켠다.
    // 서버에서 받은 첫 화면은 캐시에 넣지 않는다 (캐시의 첫 화면은 설치 때 받은 것이라 캐시에 든 파일과 늘 같은 버전)
    // 다만 캐시에서 첫 화면이 사라졌으면 그때 서버의 목록 전체를 다시 받아 채운다 (첫 화면과 파일을 같은 때 받으므로 한 버전)
    e.respondWith(new Promise((resolve) => {
      let done = false;
      const give = (r) => { if (r && !done) { done = true; resolve(r); } };
      const timer = setTimeout(() => hit(req, true).then(give), WAIT);
      const fail = () => { clearTimeout(timer); hit(req, true).then((c) => give(c || Response.error())); };
      fetch(req, { cache: 'no-cache' }).then((res) => {
        if (!res.ok) { clearTimeout(timer); give(res); return; }
        // 본문까지 다 온 뒤에 넘긴다 (머리글만 오고 멈추는 망에서도 WAIT 뒤에 캐시로 켜지게)
        res.clone().arrayBuffer().then(() => { clearTimeout(timer); if (!done && req.mode === 'navigate') e.waitUntil(refillLater()); give(res); }, fail);
      }, fail);
    }));
    return;
  }
  // 나머지(?v= 표시가 붙은 파일, 글꼴, 그림): 캐시에 있으면 서버에 묻지 않고 바로 쓴다. 표시는 내용에서 뽑으므로 내용이 바뀌면 주소도 바뀐다.
  // 캐시에 없으면 받아서 넣는다. 받지도 못하면(오프라인) 그림, 글꼴, 스타일은 표시만 다른 것이라도 준다 (없는 것보다 낫다).
  // 스크립트는 다른 판의 것으로 대신하지 않는다 (판이 섞이면 파일 사이 새 함수가 없어 멈춘다). 실패로 두면 안전망이 '게임을 불러오지 못했어요'를 띄운다
  const loose = p.endsWith('.js') ? () => Response.error() : () => hit(req, true).then((c2) => c2 || Response.error());
  e.respondWith(hit(req).then((c) => c || track(fetch(req)).then((res) => keep(req, res), loose)));
});
