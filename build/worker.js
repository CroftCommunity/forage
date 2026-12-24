// Forage's service worker, as published. The build (build/site.mjs) fills in the version, the page and the
// files. Not minified: copies already installed read the next line out of it (js/version.js).
const CACHE = '%VERSION%';
const PAGE = '%PAGE%'; // sha-256 of this version's page
const SHELL = ['%FILES%'];

// GitHub's cache can hand out another version's page for some minutes after a publish. Stored beside these
// files it would ask for a start file that is not here, and stay blank for good. (docs/HOSTING.md § Updates)
async function isThisPage(res) {
  const hash = await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer());
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('') === PAGE;
}

async function fetchFresh(url) {
  // `reload`: past the browser's own 10-minute cache
  const res = await fetch(new Request(url, { cache: 'reload' }));
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  await res.clone().arrayBuffer(); // read to the end: `fetch` answers before the contents are here
  if (url === '/' && !(await isThisPage(res))) throw new Error('another version\'s page');
  return [url, res];
}

async function fetchAll(urls) {
  const waiting = [...urls];
  const files = [];
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (waiting.length) files.push(await fetchFresh(waiting.shift()));
  }));
  return files;
}

// Everything arrives and is checked before anything is stored. If something is wrong the install fails:
// the version already here keeps working, and the browser tries again on the next open.
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const files = await fetchAll(SHELL);
    await caches.delete(CACHE); // so the newest cache is always the one in charge (js/version.js)
    try {
      const cache = await caches.open(CACHE);
      await Promise.all(files.map(([url, res]) => cache.put(url, res)));
    } catch (err) {
      await caches.delete(CACHE);
      throw err;
    }
    await self.skipWaiting();
  })());
});

const isVersion = (key) => key.startsWith('forage-v');
const versionBefore = async () => (await caches.keys()).filter((k) => isVersion(k) && k !== CACHE).at(-1);

// The version before this one stays on the device: a tab still running it asks for its files.
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keep = [CACHE, await versionBefore()];
    await Promise.all((await caches.keys()).filter((k) => !keep.includes(k)).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function fromVersionBefore(request) {
  const key = await versionBefore();
  return key && (await caches.open(key)).match(request);
}

// What is deployed right now: an answer from a cache would be wrong.
const ALWAYS_ASK = ['/sw.js', '/version.json'];

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== location.origin || ALWAYS_ASK.includes(url.pathname)) return;

  if (request.mode === 'navigate') {
    // Every address is the app's own page, so a deep link opens offline and is a real 200 (Pages says 404).
    e.respondWith((async () => (await (await caches.open(CACHE)).match('/')) || fetch(request))());
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = (await cache.match(request)) || (await fromVersionBefore(request));
    // this version's own files never change; the rest (the feed index, pictures) is refreshed for next time
    if (cached) { if (!SHELL.includes(url.pathname)) refresh(cache, request); return cached; }
    try {
      const res = await fetch(request);
      if (res.ok) cache.put(request, res.clone()).catch(() => {});
      return res;
    } catch { return new Response('', { status: 504, statusText: 'offline' }); }
  })());
});

// One refresh per file at a time: a pile of them makes the browser refuse every request.
const refreshing = new Set();
async function refresh(cache, request) {
  if (refreshing.has(request.url)) return;
  refreshing.add(request.url);
  try {
    const res = await fetch(request);
    if (res.ok) await cache.put(request, res);
  } catch { /* offline, or the page was closed: the next open tries again */ } finally { refreshing.delete(request.url); }
}
