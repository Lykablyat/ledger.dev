const CACHE_VERSION = 'ledger-v1';
const STATIC_CACHE = `ledger-static-${CACHE_VERSION}`;
const RUNTIME_CACHE = `ledger-runtime-${CACHE_VERSION}`;

const PRECACHE_PATHS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './og-card.png',
];

function resolvePrecacheUrls() {
  const scope = self.registration.scope;
  return PRECACHE_PATHS.map((path) => new URL(path, scope).toString());
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        Promise.allSettled(
          resolvePrecacheUrls().map((url) =>
            cache.add(new Request(url, { cache: 'reload' }))
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const allowed = new Set([STATIC_CACHE, RUNTIME_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (!allowed.has(key)) {
              return caches.delete(key);
            }
            return Promise.resolve(false);
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response && response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  } catch (err) {
    if (cached) return cached;
    throw err;
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then((response) => {
      if (response && (response.ok || response.type === 'opaque')) {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }

  const networkResponse = await networkPromise;
  if (networkResponse) return networkResponse;
  return Response.error();
}

async function networkFirstNavigate(request) {
  const cache = await caches.open(STATIC_CACHE);
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cachedPage = await cache.match(request);
    if (cachedPage) return cachedPage;
    const shell = await cache.match(new URL('./index.html', self.registration.scope).toString());
    if (shell) return shell;
    const root = await cache.match(self.registration.scope);
    if (root) return root;
    return Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  const isSameOrigin = url.origin === self.location.origin;

  if (isSameOrigin && request.mode === 'navigate') {
    event.respondWith(networkFirstNavigate(request));
    return;
  }

  // Hashed Vite/Astro chunks (including lazy-loaded Workshop tools & PDF worker)
  // and static project screenshots: strictly cache-first for full offline use.
  if (isSameOrigin && (url.pathname.includes('/_astro/') || url.pathname.includes('/projects/'))) {
    event.respondWith(cacheFirst(request, RUNTIME_CACHE));
    return;
  }

  // Other same-origin static assets (manifest, icons, svgs, fonts, css, js)
  if (isSameOrigin) {
    event.respondWith(staleWhileRevalidate(request, STATIC_CACHE));
    return;
  }

  // Google Fonts
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      url.hostname === 'fonts.gstatic.com'
        ? cacheFirst(request, RUNTIME_CACHE).catch(() => Response.error())
        : staleWhileRevalidate(request, RUNTIME_CACHE)
    );
  }
});
