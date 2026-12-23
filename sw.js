// Service worker — PWA layer last (spec §11). Offline app shell.
// Navigations: network-first, falling back to the cached shell.
// Same-origin assets: stale-while-revalidate — serve cache instantly, refresh
// it in the background — so a new deploy is picked up on the next load without
// a manual cache bump. ?nosw on the page bypasses registration (see main.js).
//
// Bump CACHE whenever you want to force a clean re-cache on the very next load
// (asset URLs are hashless, so the name is the version).

const CACHE = 'forage-v100';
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
