
const CACHE = 'shiftpay-v21';

const ASSETS = [
  './',
  './index.html',
  './about.html',
  './privacy-policy.html',
  './terms.html',
  './contact.html',
  './guides.html',
  './premium.js',
  './tools.html',
  './app.js',
  './profile.js',
  './manifest.webmanifest',
  './icon.svg',
  './shiftpay-icon.svg',
  './icon192.png',
  './icon%20512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key.startsWith('shiftpay-') && key !== CACHE)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    fetch(event.request, { cache: 'no-store' })
      .then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache =>
            cache.put(event.request, copy)
          );
        }
        return response;
      })
      .catch(() =>
        caches.match(event.request).then(cached =>
          cached || caches.match('./index.html')
        )
      )
  );
});
