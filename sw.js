// sw.js - Service worker with versioned cache
const VERSION = 'v2';
const CACHE_NAME = `bolsetu-${VERSION}`;

const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './store.js',
  './input.js',
  './ui.js',
  './engine/dictionary.js',
  './engine/parser.js',
  './engine/ledger.js',
  './ui/icon-192.png',
  './ui/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Only handle GET requests
  if (event.request.method !== 'GET') return;

  // Stale-while-revalidate: serve the cached app shell instantly (so the app
  // still works offline), but always refetch in the background and update the
  // cache so the next launch picks up new code without needing a version bump
  // or a manual cache clear.
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cachedResponse = await cache.match(event.request);

      const networkFetch = fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            cache.put(event.request, networkResponse.clone());
          }
          return networkResponse;
        })
        .catch(() => null);

      if (cachedResponse) {
        networkFetch; // revalidate in the background, ignore the result here
        return cachedResponse;
      }

      const networkResponse = await networkFetch;
      if (networkResponse) return networkResponse;
      if (event.request.mode === 'navigate') {
        return cache.match('./index.html');
      }
      return Response.error();
    })
  );
});
