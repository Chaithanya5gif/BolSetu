// sw.js - Service Worker for offline capability
const CACHE_NAME = 'bolsetu-v1';
const ASSETS = [
  '/ui/index.html',
  '/ui/manifest.json',
  '/engine/dictionary.js',
  '/engine/parser.js',
  '/engine/ledger.js',
  '/ui/icon-192.png',
  '/ui/icon-512.png'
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
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request).catch(() => {
        if (event.request.mode === 'navigate') {
          return caches.match('/ui/index.html');
        }
      });
    })
  );
});
