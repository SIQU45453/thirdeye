// Factures service worker: the app opens without internet (reading handwriting still needs internet).
const APP = 'fx-app-v1';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'parse.js', 'manifest.json', 'icons/icon.svg'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(APP).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('fx-app-') && k !== APP).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(APP);
    try { const res = await fetch(req); if (res.ok) cache.put(req, res.clone()); return res; }
    catch { const hit = await cache.match(req, { ignoreSearch: true }); if (hit) return hit; throw new Error('offline'); }
  })());
});
