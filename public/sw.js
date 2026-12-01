/*
 * Offline support. Pages: network first (so updates arrive), falling back to
 * the cached app shell. Hashed build assets: cache first (they never change).
 * Images and fonts: cached after first use. Licence calls: never cached.
 * Your journal itself lives in IndexedDB, not here.
 */
const SHELL = 'lucius-shell-v2';
const ASSETS = 'lucius-assets-v2';
const KEEP = [SHELL, ASSETS];

const isCacheable = (path) => path.startsWith('/assets/') || path.startsWith('/figures/') || path.startsWith('/icons/');
// Missing optional figures (e.g. /figures/bust.png) come back as the HTML app shell — don't keep those.
const worthCaching = (res) => res && res.ok && !(res.headers.get('content-type') || '').includes('text/html');

/** Cache same-origin static files the page already loaded before this worker took control. */
async function cacheUrls(urls) {
  const c = await caches.open(ASSETS);
  await Promise.all(
    urls.map(async (u) => {
      try {
        const url = new URL(u, self.location.origin);
        if (url.origin !== self.location.origin || !isCacheable(url.pathname)) return;
        if (await c.match(url.pathname, { ignoreVary: true })) return;
        const res = await fetch(url.pathname);
        if (worthCaching(res)) await c.put(url.pathname, res);
      } catch {
        /* skip */
      }
    }),
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(SHELL);
      await shell.addAll(['/', '/manifest.webmanifest', '/figures/creation-of-adam.jpg', '/icons/icon-192.png']);
      // The entry script and stylesheet referenced by index.html (content-hashed names).
      const html = await (await shell.match('/')).text();
      const refs = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
      await cacheUrls(refs);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'cache-urls' && Array.isArray(event.data.urls)) event.waitUntil(cacheUrls(event.data.urls));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function trim(cacheName, max) {
  const c = await caches.open(cacheName);
  const keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(SHELL).then((c) => c.put('/', copy));
          return res;
        })
        .catch(() => caches.match('/', { cacheName: SHELL, ignoreVary: true }).then((r) => r || Response.error())),
    );
    return;
  }

  if (!isCacheable(url.pathname)) return;
  event.respondWith(
    caches.match(req, { ignoreVary: true }).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (worthCaching(res)) {
            const copy = res.clone();
            caches.open(ASSETS).then((c) => c.put(req, copy).then(() => trim(ASSETS, 80)));
          }
          return res;
        }),
    ),
  );
});
