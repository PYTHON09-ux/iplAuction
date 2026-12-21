/* Service worker: makes the app installable and keeps it from showing a browser error page when the network drops.
   It deliberately caches very little:
     - the app's own static files (/static/..., hashed by the build, so they never go stale)
     - a small offline page
   It NEVER touches API calls, sockets or page data, so bids, purses and registrations are always live.
   Change VERSION to force every phone to drop the old cache after a release. */
const VERSION = 'v1';
const CACHE = `auction-${VERSION}`;
const SHELL = ['/offline.html', '/icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('auction-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;                          // the API and sockets live on another host: leave them alone
  if (url.pathname.startsWith('/api') || url.pathname.startsWith('/socket.io')) return;

  // opening a page: always try the network first; if there is none, show the offline page
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('/offline.html')));
    return;
  }
  // hashed build files and icons: serve from cache, fill the cache on first use
  if (url.pathname.startsWith('/static/') || url.pathname.startsWith('/icons/')) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      })),
    );
  }
});
