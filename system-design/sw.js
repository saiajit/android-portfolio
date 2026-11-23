/* Service worker: makes the guide work offline after the first visit.
   Strategy: precache the app shell; serve same-origin files from cache and
   refresh them in the background (stale-while-revalidate); cache Google Fonts
   on first use. Bump VERSION on every release so old caches are dropped.
   scripts/validate-content.mjs fails if a file in css/, js/ or icons/ is missing from ASSETS. */
const VERSION = 'sdfg-v1';
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/styles.css',
  'js/sd.js',
  'js/diagram.js',
  'js/store.js',
  'js/app.js',
  'js/content/m1-foundations.js',
  'js/content/m2-scaling.js',
  'js/content/m3-data.js',
  'js/content/m4-speed.js',
  'js/content/m5-communication.js',
  'js/content/m6-reliability.js',
  'js/content/m7-practice.js',
  'js/content/glossary.js',
  'js/labs/load-balancer.js',
  'js/labs/lru-cache.js',
  'js/labs/consistent-hashing.js',
  'js/labs/token-bucket.js',
  'js/labs/estimator.js',
  'js/labs/availability.js',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('sdfg-') && k !== VERSION && k !== 'sdfg-fonts').map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const cached = await cache.match(req, { ignoreSearch: true }) ||
        (req.mode === 'navigate' ? await cache.match('index.html') : undefined);
      const network = fetch(req).then((res) => {
        if (res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => cached);
      return cached || network;
    })());
    return;
  }

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith((async () => {
      const cache = await caches.open('sdfg-fonts');
      const cached = await cache.match(req);
      if (cached) return cached;
      try {
        const res = await fetch(req);
        cache.put(req, res.clone());
        return res;
      } catch (e) {
        return new Response('', { status: 503 });
      }
    })());
  }
});
