// Workflow harness: the scenario composer (1d, udm-patterned). A workflow
// DECLARES a named app state instead of rebuilding server + browser + shim:
//
//   const s = await scenario('first-visit');            // empty storage, auto-seed
//   const s = await scenario('seeded');                 // deterministic pre-seeded storage
//   const s = await scenario('seeded', { responses });  // + fetch-shim fixtures
//
// Collectors are SCENARIO-LIFETIME scoped (udm's lesson: the bug class fires
// on a hashchange AFTER boot, and CSP breakage is a console message, not a
// pageerror). close() asserts zero collected errors unless the workflow
// already consumed them via s.errors()/s.consoleErrors().
// Every option beyond the ones consumed here is forwarded to fetchShim by
// SPREAD — never re-listed (udm hit the allowlist-drop trap four times).
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';
import { fetchShim } from './shim.mjs';

const STATES = ['first-visit', 'seeded'];

// ---- failure diagnostics ------------------------------------------------
// A workflow that dies mid-run throws before its finally block, so by the time
// the runner prints the stack, the scenario is gone and with it every clue.
// Live scenarios register here and the runner asks them what was outstanding.
//
// Written for a specific unsolved failure: twice in a session, a `page.goto`
// against this harness's own localhost server timed out waiting for `load` —
// once in signin, once in bluesky-view. It reproduces at roughly 1 in 8 full
// suite runs, never in 72 isolated navigations, and never under six
// deliberately concurrent suite runs. Two hypotheses (a fixed sleep before a
// no-op assertion; machine contention) were proposed and both were refuted by
// measurement. What was missing was never a theory — it was the state at the
// moment it hung. This captures that, so the next occurrence is evidence.
//
// 2026-12-23, run 51393598932: a third sighting, four modules on /settings, the page alive and
// the worker active. 3,752 loads of the same steps on twelve CI runners did not repeat it, with
// three browsers or four, with this harness's routing or without. So each stuck request now says
// how far it got (whereItStopped); TODO.md says how to read it.
const LIVE = new Set();

// Where a request that never finished got to: the server, the worker's cache, or neither. Asking
// for the file again says whether the way there is blocked or only that one request is.
async function whereItStopped(s, { url, at, by, answer }) {
  const path = url.replace(s.origin, '');
  const waited = `asked by ${by}, waiting ${Date.now() - at} ms, ${answer ? `answered ${answer} but the contents never finished` : 'no answer began'}`;
  if (!url.startsWith(s.origin)) return `${path} — ${waited}`;
  const { asked, answered } = s.seen(path);
  const server = asked ? `asked ${asked}, answered ${answered}` : 'never asked';
  const page = await Promise.race([
    s.page.evaluate(async (u) => {
      const within = (p, late) => Promise.race([p, new Promise((r) => setTimeout(() => r(late), 1500))]);
      const cache = await within(caches.match(u, { ignoreSearch: true }).then((r) => (r ? 'has it' : 'no copy')), 'no answer');
      // a script tag and not fetch(), which the shim answers itself
      const again = await within(new Promise((r) => {
        const tag = Object.assign(document.createElement('script'), { type: 'module', src: `${u}${u.includes('?') ? '&' : '?'}again` });
        tag.onload = () => r('arrived'); tag.onerror = () => r('failed'); document.head.append(tag);
      }), 'no answer');
      return { cache, again };
    }, url),
    new Promise((r) => setTimeout(() => r({ cache: 'page wedged', again: 'page wedged' }), 4000)),
  ]).catch((e) => ({ cache: String(e.message).slice(0, 40), again: 'not tried' }));
  return `${path} — ${waited} · server: ${server} · worker's cache: ${page.cache} · asked again: ${page.again}`;
}

export async function diagnoseLive() {
  if (!LIVE.size) return '';
  const out = [];
  for (const s of LIVE) {
    const pend = [...s.pending.entries()].map(([request, p]) => ({ request, ...p }));
    out.push(`  scenario diagnostics (${s.state}${s.presentation ? `/${s.presentation}` : ''}) @ ${s.origin}`);
    out.push(`    url: ${(() => { try { return s.page.url(); } catch { return '(page gone)'; } })()}`);
    out.push(`    outstanding requests (${pend.length}):`);
    const where = await Promise.all(pend.slice(0, 12).map((p) => whereItStopped(s, p)));
    for (const line of where) out.push(`      ${line}`);
    if (pend.length > 12) out.push(`      … ${pend.length - 12} more`);
    if (pend.length) {
      await new Promise((r) => setTimeout(r, 3000));
      const left = pend.filter((p) => s.pending.has(p.request)).length;
      out.push(`    3 s later: ${left ? `still waiting for ${left}` : 'all of them arrived, so it was slow and not stuck'}`);
    }
    // The service worker is the prime suspect this exists to convict or clear:
    // sw.js calls skipWaiting() + clients.claim(), and install runs
    // cache.addAll over the whole SHELL. A worker taking over mid-navigation is
    // exactly the kind of event a wait cannot see coming.
    try {
      const sw = await Promise.race([
        s.page.evaluate(async () => {
          const reg = await navigator.serviceWorker?.getRegistration?.();
          return {
            controlled: !!navigator.serviceWorker?.controller,
            installing: !!reg?.installing, waiting: !!reg?.waiting, active: !!reg?.active,
            readyState: document.readyState,
          };
        }),
        new Promise((r) => setTimeout(() => r('(evaluate timed out — page is wedged)'), 3000)),
      ]);
      out.push(`    service worker: ${typeof sw === 'string' ? sw : JSON.stringify(sw)}`);
    } catch (e) {
      out.push(`    service worker: (unavailable: ${String(e.message).slice(0, 60)})`);
    }
  }
  return out.join('\n');
}

// feed-index (2026-09-09): the served tree carries data/feed-index.json — a
// file CI regenerates WEEKLY. A hermetic journey must not read it: the day
// the real index happened to contain a feed named "After Dark", the sign-in
// journey's adult-floor assertion failed on a row no fixture had declared.
// So every scenario gets the fixture index below unless it asks for the real
// one (`realIndex: true` — mock-snaps, whose population IS the committed file).
// It rides the fetch SHIM, not a page route: once the service worker controls
// the page a page.route never sees the request, and the signed-in half of a
// journey would read the real file while the guest half read the fixture.
// A workflow's own `responses` entry for the path wins over the default.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const REPO = join(import.meta.dirname, '..', '..');
const FIXTURE_INDEX = JSON.parse(readFileSync(new URL('./fixtures/feed-index.json', import.meta.url), 'utf8'));
const FIXTURE_META = JSON.parse(readFileSync(new URL('./fixtures/feed-index-meta.json', import.meta.url), 'utf8'));

// own-index (2026-09-21): every signed-in session now reads the reader's
// fyi.forage.feedindex record once at sign-in. Every existing signed-in journey
// would report that read as a shim miss, so the default answer is the PDS's
// own "no record" — a workflow that wants a record declares its own fixture
// (or an init-script repo, as own-index-pds.workflow.mjs does), which wins.
const NO_INDEX_RECORD = { 'collection=fyi.forage.feedindex&rkey=self': { __status: 400, __body: { error: 'RecordNotFound', message: 'Could not locate record' } } };

// With BUILT set, journeys run on the bundle, as it is published: `dist/`. A journey that imports one of the
// app's own files (`import('/js/…')`) asks for `doors`: the same build with those modules reachable, because a
// second copy of a module has a state of its own. Without `doors` such an import is a 404 there.
const builtRoot = (doors) => (process.env.BUILT ? join(REPO, doors ? 'dist-doors' : 'dist') : undefined);

export async function scenario(state, { initScripts = [], mode, doors = false, root = builtRoot(doors), realIndex = false, ...shimOpts } = {}) {
  if (!realIndex) {
    shimOpts = { ...shimOpts, responses: { ...NO_INDEX_RECORD, '/data/feed-index-meta.json': FIXTURE_META, '/data/feed-index.json': FIXTURE_INDEX, ...(shimOpts.responses || {}) } };
  } else {
    // the real file: let it through the fence unshimmed by naming it a pass-through
    shimOpts = { ...shimOpts, responses: { ...NO_INDEX_RECORD, ...(shimOpts.responses || {}) }, passThrough: ['/data/feed-index'] };
  }
  if (!STATES.includes(state)) {
    throw new Error(`unknown scenario state: ${state} (known: ${STATES.join(', ')})`);
  }
  // 3h: the presentation mode is a declared part of the scenario. 'seeded'
  // implies the memory population (seeding only happens there); 'first-visit'
  // defaults to the domain default (bluesky) unless the workflow says.
  const presentation = mode ?? (state === 'seeded' ? 'memory' : null);
  if (presentation) initScripts = [`try { localStorage.setItem('forage.mode', '${presentation}'); } catch {}`, ...initScripts];
  const server = await serve({ root }); // root: another checkout to serve (mock-snaps' CURRENT capture)
  const browser = await chromium.launch({ headless: !process.env.HEADED });
  const context = await browser.newContext();
  await context.addInitScript(fetchShim(shimOpts));
  // Extra scripts (fake managers, seams) install at the CONTEXT before any
  // navigation — a page-level addInitScript after the first document does NOT
  // reach later navigations (observed on @playwright/test 1.61).
  for (const script of initScripts) await context.addInitScript(script);
  if (state === 'seeded') {
    // Deterministic: seed BEFORE first paint via the same seed the app uses,
    // written by the app itself on first visit — here we simply let the
    // first-visit auto-seed run, then reload so the workflow starts from a
    // stable, persisted state (no timing race with the async seed import).
  }
  const pageErrors = [];
  const consoleErrors = [];
  // ---- the network fence (2026-09-01) --------------------------------------
  // e2e/harness/shim.mjs fences window.fetch. Nothing fenced the rest: an
  // <img>, a <video>'s playlist, an <iframe>, a stylesheet or a font all load
  // straight past it, so a "hermetic" workflow really did reach the network.
  //
  // Found through a flake — mock-board.workflow.mjs failed ~1 run in 5 on
  // `net::ERR_NAME_NOT_RESOLVED` for https://video.cdn.test/clip/playlist.m3u8,
  // the fixture's own video, whose Play press is a deliberate assertion. The
  // host is RFC 2606 reserved so it never resolves, which was the intent; but
  // the browser still asked, and whether the resolver's refusal arrived before
  // close() decided the run. The flake was the cheap half of the bug. The other
  // half: a resolver that ANSWERS — a captive portal, a wildcard DNS provider,
  // an ISP that hijacks unknown names (this laptop's does) — would have served
  // real bytes into a test that reports itself hermetic.
  //
  // So every request is routed and anything off the harness's own origin is
  // refused HERE, before it becomes a DNS lookup, and recorded so it can be
  // asserted on rather than merely not happening. Aborting would reproduce the
  // same console error; an empty 200 is silent and is what a fenced host should
  // look like from inside the page. No live workflow uses this harness (all
  // four LIVE=1 ones drive the network directly), so nothing legitimate loses
  // its network here.
  const blockedExternals = [];
  await context.route('**/*', async (route, request) => {
    const url = request.url();
    if (url.startsWith(server.origin) || /^(data|blob|about):/.test(url)) return route.continue();
    blockedExternals.push(url);
    await route.fulfill({ status: 204, body: '', headers: { 'content-type': 'text/plain' } });
  });
  const page = await context.newPage();
  // Outstanding requests, for diagnoseLive(). A navigation that never fires
  // `load` is almost always one subresource that never settles; naming it is
  // the difference between a diagnosis and another re-run.
  const pending = new Map();
  // On the CONTEXT, so the service worker's own requests are here too: while the worker holds a
  // page's request, Playwright does not announce the page's half until the worker answers.
  context.on('request', (r) => pending.set(r, { url: r.url(), at: Date.now(), by: r.serviceWorker() ? 'the worker' : 'the page' }));
  context.on('response', (r) => { const p = pending.get(r.request()); if (p) p.answer = `${r.status()} ${r.fromServiceWorker() ? 'from the worker' : 'from the server'}`; });
  context.on('requestfinished', (r) => pending.delete(r));
  context.on('requestfailed', (r) => pending.delete(r));
  page.on('pageerror', (e) => pageErrors.push(String(e?.stack || e)));
  // 3n: a clean-path deep link is served by 404.html with a 404 STATUS — that
  // is GitHub Pages' real behavior (the service worker upgrades it to 200 once
  // installed) and the browser logs it as a resource error. Track those exact
  // responses so their console noise can be ignored; ASSET 404s still fail the
  // scenario, which is the case worth catching.
  let shellFallbacks = 0;
  page.on('response', (r) => {
    if (r.status() !== 404) return;
    const p = new URL(r.url()).pathname;
    if (r.url().startsWith(server.origin) && !/\.[a-z0-9]+$/i.test(p)) shellFallbacks++;
  });
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    if (/Failed to load resource/.test(m.text()) && shellFallbacks > 0) { shellFallbacks--; return; }
    consoleErrors.push(m.text());
  });

  const diag = { page, pending, seen: server.seen, origin: server.origin, state, presentation };
  LIVE.add(diag);

  const handle = {
    page,
    origin: server.origin,
    async open(hash = '#/popular') {
      await page.goto(`${server.origin}/${hash}`);
      await page.waitForSelector('.devbar', { timeout: 10000 });
    },
    // the app's whole persisted world, as raw bytes — THE 1b invariant surface
    key: () => page.evaluate(() => localStorage.getItem('forage.state')),
    async waitForSeed() {
      await page.waitForFunction(() => localStorage.getItem('forage.state') !== null, { timeout: 10000 });
    },
    errors: () => pageErrors.splice(0),
    consoleErrors: () => consoleErrors.splice(0),
    // NO `?? []` — if the shim is absent this returns undefined and the
    // hermeticity assertion FAILS instead of passing vacuously.
    shimMisses: () => page.evaluate(() => window.__shimMisses),
    // Every request the fence refused. A workflow can assert on what the page
    // TRIED to fetch from the network — which is a stronger statement than
    // "no error was logged", and the reason the fence records instead of
    // silently dropping.
    blockedExternals: () => [...blockedExternals],
    async close() {
      LIVE.delete(diag);
      const errs = [...pageErrors, ...consoleErrors];
      await browser.close();
      await server.close();
      if (errs.length) {
        throw new Error(`scenario closed with ${errs.length} collected error(s):\n${errs.join('\n')}`);
      }
    },
  };

  if (state === 'seeded') {
    await handle.open();
    await handle.waitForSeed();
    await page.reload();
    await page.waitForSelector('.devbar', { timeout: 10000 });
  }
  return handle;
}
