// 머릿돌 서비스 워커 — 한 번 연 뒤에는 인터넷 없이도 실행
const CORE = 'sm-core-v18-1';      // 게임을 고쳐 올릴 때 이 이름의 숫자를 올리면 새 버전으로 바뀜
const IMG = 'sm-img-v3';          // 장소 그림은 따로 보관 (그림을 바꾸면 이 숫자도 올리기)
const CORE_FILES = [
  './', './index.html', './manifest.webmanifest',
  './assets/geo/geolib.js', './assets/geo/world.js',
  './assets/fonts/Pretendard-subset.woff2', './assets/guide/guide_1.webp',
  './assets/icons/icon-180.png', './assets/icons/icon-192.png', './assets/icons/icon-512.png', './assets/icons/icon-maskable-512.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CORE).then(c => c.addAll(CORE_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CORE && k !== IMG).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // 게임 화면: 인터넷이 되면 최신판, 안 되면 저장해 둔 것
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => { const c = res.clone(); caches.open(CORE).then(cc => cc.put('./index.html', c)); return res; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  // 그림·지도·글꼴: 저장해 둔 것 먼저
  const bucket = req.url.includes('/assets/wonders2/') ? IMG : CORE;
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const c = res.clone(); caches.open(bucket).then(cc => cc.put(req, c)); }
    return res;
  })));
});
