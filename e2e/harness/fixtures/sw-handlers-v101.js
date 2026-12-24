// The worker's handlers as Forage shipped them up to v101 (2026-12-24), word for word. Copies already on
// people's devices run this code until their next update, so e2e/update.workflow.mjs updates from it too.
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;

  if (request.mode === 'navigate') {
    // 3n: clean paths on GitHub Pages. A deep link like /h/gardening is not a
    // file, so Pages answers 404.html (right shell, wrong status). Once this
    // worker is installed we answer navigations from the cached shell first —
    // deep links become real 200s, work offline, and never flash the 404 body.
    e.respondWith((async () => {
      const shell = await caches.match('/');
      if (shell) return shell;
      try { return await fetch(request); }
      catch { return (await caches.match('/404.html')) || Response.error(); }
    })());
    return;
  }
  // stale-while-revalidate for same-origin assets
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    const network = fetch(request).then((res) => {
      if (res && res.ok) cache.put(request, res.clone()).catch(() => {});
      return res;
    }).catch(() => null);
    return cached || (await network) || new Response('', { status: 504, statusText: 'offline' });
  })());
});
