/* ShiftPay Offline-First service worker */
'use strict';
const CACHE = 'shiftpay-offline-v70';
const CORE = [
  './',
  './index.html',
  './tools.html',
  './digital-store.html',
  './html2pdf.bundle.min.js',
  './offline-career.html',
  './offline-status.js',
  './about.html',
  './privacy-policy.html',
  './terms.html',
  './contact.html',
  './guides.html',
  './app.js?v=20261212-timesheet-download-v22',
  './attendance.js?v=20261211-prelaunchfix2',
  './backup.js?v=20261212-backup-v1',
  './smart-clock.js',
  './support.js?v=20261212-ai-support-v1',
  './profile.js?v=20261211-prelaunchfix1',
  './salary-lock.js?v=20261211-pin-design2',
  './premium.js?v=20261211-prelaunchfix1',
  './premium-dates.js',
  './approval.js',
  './manifest.webmanifest',
  './icon.svg',
  './shiftpay-icon.svg',
  './icon192.png',
  './icon%20512.png'
];
const CAREER_PATHS = ['/jobs.html', '/career-hub'];
const isCareerRequest = url => CAREER_PATHS.some(path => url.pathname.endsWith(path));
const isSupabase = url => url.hostname.endsWith('.supabase.co') || url.hostname.endsWith('.supabase.in');
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(CORE.map(async path => {
      try { await cache.add(new Request(path, {cache:'reload'})); }
      catch (error) { console.warn('ShiftPay cache skipped:', path, error); }
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('shiftpay-') && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const isAllowedCDN = ['cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'].includes(url.hostname);
  if (url.origin !== self.location.origin && !isAllowedCDN) return;
  if (isAllowedCDN) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (response.ok || response.type === 'opaque') cache.put(request, response.clone());
        return response;
      } catch (_) {
        return (await cache.match(request)) || Response.error();
      }
    })());
    return;
  }
  if (isCareerRequest(url)) {
    event.respondWith(fetch(request).catch(() => caches.match('./offline-career.html')));
    return;
  }
  if (isSupabase(url)) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok && !isCareerRequest(url)) {
          const cache = await caches.open(CACHE);
          cache.put(request, response.clone());
        }
        return response;
      } catch (_) {
        return (await caches.match(request)) || (await caches.match('./index.html')) || Response.error();
      }
    })());
    return;
  }
  // Network-first: online users receive the newest app files; cache is the offline fallback.
  event.respondWith((async () => {
    try {
      const response = await fetch(request, { cache: 'no-cache' });
      if (response.ok && response.type === 'basic') {
        const cache = await caches.open(CACHE);
        await cache.put(request, response.clone());
      }
      return response;
    } catch (_) {
      return (await caches.match(request)) || Response.error();
    }
  })());
});
