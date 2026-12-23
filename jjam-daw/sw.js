/* JJ:AM DAW — service worker (offline PWA, network-first)
   - Online: always tries the network first (revalidating with the HTTP cache)
     and stores the fresh response, so a reload after a deploy immediately gets
     the new HTML/JS/CSS — no stale-cache trap on iPhone.
   - Offline: falls back to the cached response (navigation → cached index.html). */
const VERSION = 'v11';
const CACHE = 'jjam-daw-' + VERSION;
const CORE = [
  './',
  './index.html',
  './manifest.json',
  './css/base.css?v=11',
  './css/views.css?v=11',
  './css/landscape.css?v=11',
  './css/studio.css?v=11',
  './js/theme.js?v=11',
  './js/util.js?v=11',
  './js/audio.js?v=11',
  './js/store.js?v=11',
  './js/undo.js?v=11',
  './js/loops.js?v=11',
  './js/transport.js?v=11',
  './js/piano.js?v=11',
  './js/mini-piano.js?v=11',
  './js/mpc.js?v=11',
  './js/arrange.js?v=11',
  './js/roll.js?v=11',
  './js/mixer.js?v=11',
  './js/mic.js?v=11',
  './js/keydetect.js?v=11',
  './js/xyfx.js?v=11',
  './js/project.js?v=11',
  './js/help.js?v=11',
  './js/embed.js?v=11',
  './js/hotkeys.js?v=11',
  './js/app.js?v=11',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(CORE.map(u => new Request(u, { cache: 'no-cache' }))))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.indexOf('jjam-daw-') === 0 && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;
  const scopePath = new URL('./', self.location.href).pathname;
  if (url.pathname.indexOf(scopePath) !== 0) return;

  event.respondWith((async () => {
    let fresh = null;
    try {
      // network-first: revalidate so updates land on the very next reload
      fresh = await fetch(req, { cache: 'no-cache' });
      if (fresh && fresh.ok) {
        try {
          const cache = await caches.open(CACHE);
          await cache.put(req, fresh.clone());
        } catch (_) {}
      }
      if (fresh) return fresh;
    } catch (_) { /* offline → fall through to cache */ }

    let cached = null;
    try { cached = await caches.match(req); } catch (_) {}
    if (cached) return cached;
    try { cached = await caches.match(req, { ignoreSearch: true }); } catch (_) {}
    if (cached) return cached;
    if (req.mode === 'navigate') {
      try { cached = await caches.match('./index.html'); } catch (_) {}
      if (cached) return cached;
    }
    return Response.error();
  })());
});
