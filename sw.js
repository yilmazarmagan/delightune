const AD = 'delightune-b5102f93dde1';
const DOSYALAR = ["./","./OFL.txt","./assets/bricolage-grotesque-latin-ext-standard-normal-BtA1aQju.woff2","./assets/bricolage-grotesque-latin-standard-normal-DCu381j4.woff2","./assets/index-CHBT2L5J.css","./assets/index-MjhByb4v.js","./ikon-180.png","./ikon-192.png","./ikon-512.png","./ikon-maske-512.png","./index.html","./logo.png","./manifest.webmanifest"];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(AD).then((c) => c.addAll(DOSYALAR.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((a) => a.startsWith('delightune-') && a !== AD).map((a) => caches.delete(a)))).then(() => self.clients.claim()));
});
// Önce önbellek: anında açılır. Yeni sürüm arkada iner, bir sonraki açılışta görünür.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(AD).then((c) => c.match(e.request, { ignoreSearch: true })
    .then((r) => r || (e.request.mode === 'navigate' ? c.match('./') : undefined)).then((r) => r || fetch(e.request))));
});
