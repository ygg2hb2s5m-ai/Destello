// Offline cache. The build stamps the cache name with the build's hash, so each build gets a fresh cache, and lists every language file;
// files are fetched past the browser's HTTP cache so a new version never caches stale copies.
const C = 'sr-__HASH__';
const FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', '__PACKS__'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(C).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // Cache first; when offline, any page request falls back to the cached app.
  const page = e.request.mode === 'navigate';
  // Anything else fetched from the app's own address is kept too.
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request).then((res) => {
    if (res.ok && new URL(e.request.url).origin === location.origin) { const copy = res.clone(); caches.open(C).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => (page ? caches.match('./') : Response.error()))));
});
