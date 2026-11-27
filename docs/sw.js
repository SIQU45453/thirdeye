// ThirdEye service worker: app + AI model work offline; Wikipedia answers are kept for offline use.
const APP = 'te-app-v1', WIKI = 'te-wiki';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'manifest.json', 'icons/icon.svg', 'data/danger.json', 'data/morocco.json',
  'vendor/transformers.min.js', 'vendor/ort-wasm-simd-threaded.jsep.mjs', 'vendor/anthropic-sdk.mjs',
  'models/convnext-tiny-224/config.json', 'models/convnext-tiny-224/preprocessor_config.json'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(APP).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('te-app-') && k !== APP).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
const WIKI_HOSTS = /(^|\.)(wikipedia\.org|wikidata\.org|wikimedia\.org)$/;
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // app files: network first (so updates arrive), cache as fallback; big model/wasm: cache first
    const big = /\.(onnx|wasm)$/.test(url.pathname);
    e.respondWith((async () => {
      const cache = await caches.open(APP);
      if (big) { const hit = await cache.match(req); if (hit) return hit; }
      try { const res = await fetch(req); if (res.ok) cache.put(req, res.clone()); return res; }
      catch { const hit = await cache.match(req, { ignoreSearch: true }); if (hit) return hit; throw new Error('offline'); }
    })());
  } else if (WIKI_HOSTS.test(url.hostname)) {
    e.respondWith((async () => {
      const cache = await caches.open(WIKI);
      try { const res = await fetch(req); if (res.ok || res.type === 'opaque') cache.put(req, res.clone()); return res; }
      catch { const hit = await cache.match(req); if (hit) return hit; throw new Error('offline'); }
    })());
  }
});
