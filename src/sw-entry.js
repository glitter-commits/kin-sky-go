import { cachesToDelete, planFetch, shellCacheName } from './sw-core.js';

const BUILD_VERSION = '__KIN_BUILD_VERSION__';
const CACHE_NAME = shellCacheName(BUILD_VERSION);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const response = await fetch(new Request('/asset-manifest.json', { cache: 'no-store' }));
    if (!response.ok) throw new Error('App shell manifest is unavailable');
    const data = await response.json();
    const cache = await caches.open(CACHE_NAME);
    const files = (data.files || []).filter((file) => file !== '/sw.js' && file !== '/asset-manifest.json');
    await cache.addAll(files);
    const index = await cache.match('/index.html');
    if (index) await cache.put('/', index.clone());
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(cachesToDelete(keys, CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  const plan = planFetch({
    method: event.request.method,
    sameOrigin: url.origin === self.location.origin,
    path: url.pathname,
  });
  if (plan === 'passthrough' || plan === 'network-only') return;
  event.respondWith(cacheFirst(event.request));
});

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const url = new URL(request.url);
  const cached = request.mode === 'navigate' || request.destination === 'document'
    ? await cache.match(url.pathname, { ignoreSearch: true }) || await cache.match('/index.html')
    : await cache.match(request);
  if (cached) return cached;
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok && request.destination !== 'document') {
      await cache.put(request, fresh.clone());
    }
    return fresh;
  } catch (_) {
    if (request.mode === 'navigate' || request.destination === 'document') {
      const index = await cache.match('/index.html') || await cache.match('/');
      if (index) return index;
    }
    return new Response('Kin & Sky is not available offline yet. Open it once while online.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}
