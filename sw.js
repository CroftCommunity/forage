// Service worker — PWA layer last (spec §11). Offline app shell.
// Navigations: this version's cached page, and the network when there is none.
// Same-origin assets: stale-while-revalidate — serve cache instantly, refresh
// it in the background — so a new deploy is picked up on the next load without
// a manual cache bump. ?nosw on the page bypasses registration (see main.js).
//
// Bump CACHE whenever you want to force a clean re-cache on the very next load
// (asset URLs are hashless, so the name is the version).

const CACHE = 'forage-v113';
const SHELL = [
  // pds-walker (vendored ESM tree; plan 2026-09-08-plan-beta-pds-walker) — the rings-from-the-
  // data-servers beta; every runtime file listed, per test/shell.test.js.
  '/vendor/pds-walker/atproto/read.js',
  '/vendor/pds-walker/pds-walker/core/cadence.js',
  '/vendor/pds-walker/pds-walker/core/revgate.js',
  '/vendor/pds-walker/pds-walker/core/rings.js',
  '/vendor/pds-walker/pds-walker/index.js',
  '/vendor/pds-walker/pds-walker/store/indexeddb.js',
  '/vendor/pds-walker/pds-walker/store/memory.js',
  '/vendor/pds-walker/pds-walker/transport/limiter.js',
  '/vendor/pds-walker/pds-walker/transport/pds.js',
  '/vendor/pds-walker/pds-walker/transport/resolve.js',
  '/vendor/pds-walker/pds-walker/walker.js',
  // The usage-count library, vendored in the same tree (croft-pwa/tally). Nothing loads it yet.
  '/vendor/pds-walker/tally/agent.js',
  '/vendor/pds-walker/tally/browser.js',
  '/vendor/pds-walker/tally/contract.js',
  '/vendor/pds-walker/tally/destination.js',
  '/vendor/pds-walker/tally/endpoint.js',
  '/vendor/pds-walker/tally/index.js',
  '/vendor/pds-walker/tally/judge.js',
  '/vendor/pds-walker/tally/keys.js',
  '/vendor/pds-walker/tally/kinds.js',
  '/vendor/pds-walker/tally/ledger.js',
  '/vendor/pds-walker/tally/panel.js',
  '/vendor/pds-walker/tally/place-table.js',
  '/vendor/pds-walker/tally/place.js',
  '/vendor/pds-walker/tally/sharing.js',
  '/vendor/pds-walker/tally/tally.js',
  '/vendor/pds-walker/tally/transport.js',
  '/vendor/pds-walker/tally/words.js',
  '/', '/404.html',
  // feed-index Phase 2: the CODE of the index ships with the shell. The index
  // FILE (data/feed-index.json, ~900 KB raw) deliberately does not: adding it
  // to install-time precache would cost every visitor the download on every
  // cache bump before discovery is ever opened. It is same-origin, so the
  // stale-while-revalidate handler below caches it on FIRST USE — after one
  // visit to /feeds or /starter-packs it is there offline, and a weekly
  // regenerate is picked up on the next visit. (No apostrophes in this
  // comment: test/shell.test.js reads every quoted string in this block.)
  '/js/feed-index.js', '/js/feed-index-store.js', '/js/index-prefs.js', '/js/feed-index-record.js', '/js/index-pds.js', '/js/follow-all.js', '/skins/bbs.css', '/skins/usenet.css', '/skins/usenet-dark.css', '/skins/forage-dark.css', '/skins/phpbb.css', '/skins/phpbb-dark.css',
  '/skins/rosewater.css', '/skins/rosewater-dark.css', '/skins/lavender.css', '/skins/lavender-dark.css',
  '/skins/apricot.css', '/skins/apricot-dark.css', '/skins/seaglass.css', '/skins/seaglass-dark.css',
  '/skins/cornflower.css', '/skins/cornflower-dark.css',
  '/skins/surf.css', '/skins/surf-dark.css', '/skins/nebula.css', '/skins/nebula-dark.css',
  '/skins/bluesky.css', '/skins/bluesky-dark.css',
  '/vendor/atproto-oauth-client-browser.js', '/js/auth/session.js', '/js/auth/hosts.js', '/js/skins.js',
  '/js/version.js', '/js/mode.js', '/js/board-cache.js', '/js/board-buffer.js', '/js/scroll-memory.js', '/js/hero.js', '/js/card-size.js', '/js/page-size.js', '/js/pictures.js', '/js/gif.js', '/js/gif-autoplay.js', '/js/alt-text.js', '/js/thread-shape.js', '/js/rail.js', '/js/provider-mark.js', '/js/drafts.js', '/js/ui/stage.js', '/js/lang.js', '/js/compose.js', '/js/ui/mode-view.js', '/css/tokens.css', '/css/app.css',
  '/js/usage/registry.js', '/js/usage/screens.js', '/js/usage/arrivals.js', '/js/usage/actions.js', '/js/usage/app.js', '/js/ui/usage-view.js', '/vendor/pds-walker/tally/panel.css',
  '/js/main.js', '/js/router.js', '/js/store.js', '/js/storage.js', '/js/schema.js',
  '/js/reducers.js', '/js/selectors.js', '/js/personas.js', '/js/actions.js', '/js/util.js',
  '/js/board-density.js', '/js/last-board.js', '/js/signin-return.js', '/js/share-target.js', '/js/rings.js', '/js/ring-scope.js', '/js/view-mode.js', '/js/type-filter.js', '/js/topics.js', '/js/ui/reel.js', '/js/reel-plan.js', '/js/media-posters.js', '/js/clip-autoplay.js', '/js/beta.js', '/js/mixes.js', '/js/mixes-pds.js', '/js/mix-deal.js', '/js/tagsubs.js', '/js/tagsubs-pds.js', '/js/lexicon.js', '/js/lexicons.js', '/js/tag-stats.js', '/js/trending-tags.js', '/js/hashtag-prefs.js', '/js/prng.js', '/js/devbar.js', '/js/engines/rank.js',
  '/js/engines/limits.js', '/js/config/routing.js', '/js/substrates/memory.js',
  '/js/substrates/atproto.js', '/js/substrates/lens.js', '/js/substrates/pds-graph.js', '/js/substrates/pds-posts.js', '/js/pds-posts.js', '/js/ui/components.js', '/js/ui/menu.js', '/js/ui/sortbar.js', '/js/ui/refresh-control.js', '/js/haptics.js', '/js/ui/nav.js',
  '/js/ui/views.js', '/js/ui/lens-views.js', '/data/seed.js', '/scenarios/ban-readonly.js',
  '/scenarios/comment-tree-collapse.js', '/scenarios/demo-extras.js',
  '/scenarios/feed-lifecycle.js', '/scenarios/format.js', '/scenarios/index.js',
  '/scenarios/mod-remove-mask.js', '/scenarios/post-vote-rank.js',
  '/scenarios/rate-limit-probation.js', '/scenarios/report-resolve-notify.js',
  '/scenarios/save-and-profile.js', '/scenarios/search-visibility.js', '/ledger/divergence.js',
  '/manifest.webmanifest', '/icons/favicon-32.png', '/icons/icon-192.png',
  '/assets/logo-wordmark-400.jpg', '/assets/logo-wordmark-800.jpg', '/assets/logo-wordmark-1200.jpg',
];

// The page this version starts from. GitHub's cache can hand out another version's page for some minutes
// after a publish; stored beside these files it would ask for a start file that is not here, and stay
// blank for good. So the page must name this one. (docs/HOSTING.md § Updates)
const START = 'src="/js/main.js"';

async function fetchFresh(url) {
  // `reload`: past the browser's own 10-minute cache, which would store the last version's files here
  const res = await fetch(new Request(url, { cache: 'reload' }));
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  const text = await res.clone().text(); // read to the end: `fetch` answers before the contents are here
  if ((url === '/' || url === '/404.html') && !text.includes(START)) throw new Error(`${url} is another version's page`);
  return [url, res];
}

// A few at a time: all 140 at once ran a browser out of resources, and they compete with the page.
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
    // 3n: clean paths on GitHub Pages. A deep link like /h/gardening is not a
    // file, so Pages answers 404.html (right shell, wrong status). Once this
    // worker is installed we answer navigations from the cached shell first —
    // deep links become real 200s, work offline, and never flash the 404 body.
    // Only from THIS version's cache: `caches.match` searches them all, oldest first.
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const shell = await cache.match('/');
      if (shell) return shell;
      try { return await fetch(request); }
      catch { return (await cache.match('/404.html')) || Response.error(); }
    })());
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = (await cache.match(request)) || (await fromVersionBefore(request));
    // This version's own files never change: refreshing them in the background wrote the NEXT version's files into
    // this version's cache one at a time, so after a publish the page of one version ran the start file of the next,
    // or all of the next under this one's name (e2e/update.workflow.mjs, WebKit on CI, 2026-12-24 and twice on
    // 2027-01-01; reproduced every time in WebKit). A version changes whole, by its own install, or not at all; the
    // rest (the feed index, pictures) is refreshed for next time. build/worker.js has had the same rule since it was
    // written.
    if (cached) { if (!SHELL.includes(url.pathname)) refresh(cache, request); return cached; }
    try {
      const res = await fetch(request);
      if (res.ok) cache.put(request, res.clone()).catch(() => {});
      return res;
    } catch { return new Response('', { status: 504, statusText: 'offline' }); }
  })());
});

// One refresh per file at a time. Every open refreshes about 150 files; reloading faster than they arrive
// piled them up until the browser refused every request (`ERR_INSUFFICIENT_RESOURCES`, at some 1,350).
const refreshing = new Set();
async function refresh(cache, request) {
  if (refreshing.has(request.url)) return;
  refreshing.add(request.url);
  try {
    const res = await fetch(request);
    if (res.ok) await cache.put(request, res);
  } catch { /* offline, or the page was closed: the next open tries again */ } finally { refreshing.delete(request.url); }
}
