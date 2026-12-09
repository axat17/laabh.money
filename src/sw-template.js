/* PerkPilot service worker (hand-written; built into dist/sw.js by vite.config.ts → serviceWorker()).
   App shell + hashed assets: cache-first (a new build = new VERSION = fresh cache).
   Card data (data/*.json): network-first, falling back to the last copy when offline. */
const VERSION = '__VERSION__';
const SHELL = __SHELL__;
const SHELL_CACHE = `perkpilot-shell-${VERSION}`;
const DATA_CACHE = 'perkpilot-data-v1';
const scoped = p => new URL(p, self.registration.scope).href;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL_CACHE).then(c => c.addAll(SHELL.map(scoped))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('perkpilot-shell-') && k !== SHELL_CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function networkFirst(req) {
  const cache = await caches.open(DATA_CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req);
    if (hit) return hit;
    throw err;
  }
}
async function cacheFirst(req, key = req) {
  const hit = await caches.match(key);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') (await caches.open(SHELL_CACHE)).put(key, res.clone());
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/data/')) { e.respondWith(networkFirst(req)); return; }
  if (req.mode === 'navigate') { e.respondWith(cacheFirst(req, scoped('./index.html')).catch(() => fetch(req))); return; }
  e.respondWith(cacheFirst(req));
});
