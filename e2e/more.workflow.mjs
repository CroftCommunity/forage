// More — the control under a board (plan 2026-12-22-plan-video-fixes-and-tidying).
//
// Owner, from a screen recording: a tap on More showed nothing until the posts
// came, so he tapped again; a board that had run out simply lost its button; and a
// failure was a three-second toast. Each promise is made on both kinds of board,
// because they page by different code: a feed has one cursor, a mix one per source.
import assert from 'node:assert/strict';
import { scenario } from './harness/scenario.mjs';
import { redrawn } from './harness/redraw.mjs';
import { RESPONSES as MIX, FAKE_SIGNED_IN, FUNNY } from './harness/mock-mix.mjs';

const post = (n, page) => ({ post: {
  uri: `at://did:plc:more/app.bsky.feed.post/${page}${n}`, cid: `cid-${page}${n}`,
  author: { did: 'did:plc:more', handle: 'more.test' },
  record: { text: `${page} post ${n}`, createdAt: '2026-08-26T10:00:00Z' }, indexedAt: '2026-08-26T10:00:00Z',
  replyCount: 0, repostCount: 0, likeCount: 1,
} });
const page = (name, count, cursor) => ({ feed: Array.from({ length: count }, (_, i) => post(i, name)), ...(cursor ? { cursor } : {}) });

// A gate on every request that carries a cursor: the shim answers at once, and a
// busy state nobody can observe is a busy state nobody can test.
const HOLD = `(() => {
  const answer = window.fetch.bind(window); let open = null; let gate = Promise.resolve();
  window.__hold = () => { gate = new Promise((r) => { open = r; }); };
  window.__release = () => open && open();
  window.__pass = () => { gate = Promise.resolve(); }; // what is held stays held; what comes next is not
  window.fetch = async (input, init) => {
    if (String(typeof input === 'string' ? input : input.url).includes('cursor=')) await gate;
    return answer(input, init);
  };
})();`;

// The next page is fetched before it is asked for (Phase 8), which makes a tap instant and
// everything between a tap and its answer invisible. A reader saving data gets no such
// page, so the cases about waiting, failing and counting requests are read as that reader.
const connection = (value) => `Object.defineProperty(navigator, 'connection', { value: ${JSON.stringify(value) ?? 'undefined'}, configurable: true });`;
const SAVING = connection({ saveData: true });

const REFUSED = { __status: 502, __body: { error: 'UpstreamFailure', message: 'feed provider returned invalid response' } };

// The one source of the mix with a second page is the timeline, so "the page failed"
// and "the source failed" are the same event here; `oneOfTwo` has two.
const FUNNY_ROUTE = `getFeed?feed=${encodeURIComponent(FUNNY)}`;

const BOARDS = {
  feed: {
    path: '/f/whats-hot', initScripts: [HOLD],
    responses: (second) => ({
      'cursor=p2': second,
      'getFeed?': page('first', 5, 'p2'),
      'getFeedGenerator?': { view: { uri: 'at://did:plc:more/app.bsky.feed.generator/whats-hot', displayName: 'Discover', creator: { did: 'did:plc:more', handle: 'bsky.app' } }, isOnline: true, isValid: true },
      'getTrendingTopics': { topics: [] }, 'getQuotes': { posts: [] },
    }),
  },
  mix: {
    path: '/m/home', initScripts: [FAKE_SIGNED_IN, HOLD],
    responses: (second) => ({ 'cursor=p2': second, ...MIX, 'getTimeline': page('first', 5, 'p2'), [FUNNY_ROUTE]: page('funny', 3) }),
  },
};

const open = async (name, second = page('second', 4), { reader = SAVING, more = {} } = {}) => {
  const b = BOARDS[name];
  const s = await scenario('first-visit', { doors: true, mode: 'bluesky', initScripts: [...b.initScripts, reader], responses: { ...more, ...b.responses(second) } });
  await s.page.goto(`${s.origin}${b.path}`);
  await s.page.waitForSelector('[data-more-state="idle"]', { timeout: 5000 })
    .catch(() => assert.fail(`${name}: a board with more to give shows the control at rest`));
  return s;
};

const rows = (p) => p.locator('.postrow').count();
const asks = (p) => p.evaluate(() => window.__shimHits.filter((h) => h.url.includes('cursor=')).length);
const inState = (p, state) => p.waitForSelector(`[data-more-state="${state}"]`, { timeout: 5000 });

async function control(name) {
  // ---- busy at once, one request however often it is tapped, then the end ----
  const s = await open(name);
  try {
    const { page: p } = s;
    const before = await rows(p);
    await p.evaluate(() => window.__hold());
    const button = p.locator('[data-more-state] button');
    assert.equal(await button.textContent(), 'More · 25', `${name}: it says how many`);
    await button.focus();
    // two taps in one turn, before anything can redraw
    await button.evaluate((b) => { b.click(); b.click(); });
    assert.deepEqual(await p.evaluate(() => {
      const c = document.querySelector('[data-more-state]'); const b = c.querySelector('button');
      return { state: c.dataset.moreState, text: b.textContent, off: b.getAttribute('aria-disabled'), focused: document.activeElement === b };
    }), { state: 'busy', text: 'Loading…', off: 'true', focused: true }, `${name}: the tap is answered before the network is, and the focus stays`);
    await button.evaluate((b) => b.click());
    assert.equal(await rows(p), before, `${name}: nothing has arrived yet`);
    await p.evaluate(() => window.__release());
    await inState(p, 'end');
    assert.equal(await rows(p), before + 4, `${name}: the second page is on the board`);
    assert.equal(await asks(p), 1, `${name}: three taps, one request`);
    assert.equal(await p.locator('[data-more-state]').innerText(), 'That’s everything');
    assert.equal(await p.locator('[data-more-state] button').count(), 0, `${name}: the end is words, not a button`);
  } finally { await s.close(); }

  // ---- a page that fails says so where the reader is looking, and can be asked again ----
  const f = await open(name, { __sequence: [REFUSED, page('second', 4)] });
  try {
    const { page: p } = f;
    const before = await rows(p);
    await p.locator('[data-more-state] button').click();
    await inState(p, 'failed');
    assert.match(await p.locator('[data-more-state] [role="alert"]').innerText(), /feed provider returned invalid response/, `${name}: with the server's reason`);
    assert.equal(await rows(p), before, `${name}: what was loaded is still there`);
    assert.equal(await p.locator('.toast').count(), 0, `${name}: not a toast that leaves`);
    await p.evaluate(() => window.__shimAdvance());
    await p.getByRole('button', { name: 'Retry' }).click();
    await inState(p, 'end');
    assert.equal(await rows(p), before + 4, `${name}: Retry brought the page`);
  } finally { await f.close(); }
}

// A mix's source that did not answer is not a source that has run out: the board
// must not say "everything" about posts it failed to fetch.
async function oneOfTwo() {
  const s = await scenario('first-visit', { mode: 'bluesky', initScripts: [...BOARDS.mix.initScripts, SAVING], responses: {
    'cursor=p2': { __sequence: [REFUSED, page('second', 4)] }, 'cursor=f2': page('funnier', 2),
    ...MIX, 'getTimeline': page('first', 5, 'p2'), [FUNNY_ROUTE]: page('funny', 3, 'f2') } });
  try {
    const { page: p } = s;
    await p.goto(`${s.origin}/m/home`);
    await inState(p, 'idle');
    const before = await rows(p);
    await p.locator('[data-more-state] button').click();
    await p.waitForFunction((n) => document.querySelectorAll('.postrow').length === n, before + 2);
    await inState(p, 'idle');
    assert.match(await p.locator('[data-mix-info]').innerText(), /1 of 4 did not answer/, 'the source that failed is named');
    await p.evaluate(() => window.__shimAdvance());
    await p.locator('[data-more-state] button').click();
    await inState(p, 'end');
    assert.equal(await rows(p), before + 2 + 4, 'and the next tap asks it again, from where it was');
  } finally { await s.close(); }
}

// How many More adds is the reader's to choose, on the account page.
async function choice() {
  // every page has another after it: Hot and Top walk a feed back, and one that ran out has no More
  const both = { ...BOARDS.mix.responses(page('second', 4, 'p2')), 'getFeed': page('first', 5, 'p2') };
  const s = await scenario('first-visit', { mode: 'bluesky', initScripts: BOARDS.mix.initScripts, responses: both });
  try {
    const { page: p } = s;
    await p.goto(`${s.origin}/me`);
    const group = p.locator('#pref-pagesize');
    await group.waitFor({ timeout: 5000 }).catch(() => assert.fail('the account page has a row for how many posts More adds'));
    assert.deepEqual(await group.locator('button').allTextContents(), ['10', '25', '50']);
    assert.equal(await group.locator('[aria-checked="true"]').textContent(), '25', '25 unless chosen');
    await group.locator('button', { hasText: '10' }).click();
    assert.equal(await group.locator('[aria-checked="true"]').textContent(), '10');
    assert.equal(await p.evaluate(() => localStorage.getItem('forage.pagesize')), '10');
    // and every board says so; a board ranked by Hot or Top shows a window of all it
    // holds, where a tap cannot promise a number, so it makes none
    for (const path of [BOARDS.mix.path, BOARDS.feed.path]) {
      await p.goto(`${s.origin}${path}`);
      await inState(p, 'idle');
      const label = () => p.locator('[data-more-state] button').textContent();
      assert.equal(await label(), 'More · 10', path);
      for (const sort of ['hot', 'top']) {
        await p.selectOption('[data-sort]', sort);
        await p.waitForFunction(() => document.querySelector('[data-more-state] button')?.textContent === 'More', null, { timeout: 5000 })
          .catch(() => assert.fail(`${path} under ${sort}: More, with no number`));
      }
      await p.selectOption('[data-sort]', 'new');
      assert.equal(await label(), 'More · 10', `${path}: the number is back under New`);
      await p.selectOption('[data-sort]', 'feed');
    }
  } finally { await s.close(); }
}

// More adds the number it names, counted in posts the reader can see. Ten of every
// thirty here are English, and English is all this reader wants.
async function exactly() {
  const mixed = (name, cursor) => { const p = page(name, 30, cursor); p.feed.forEach((it, i) => { it.post.record.langs = [i % 3 ? 'ja' : 'en']; }); return p; };
  const s = await scenario('first-visit', { mode: 'bluesky', initScripts: [`localStorage.setItem('forage.langs', 'en')`], responses: {
    'cursor=p3': mixed('c', 'p4'), 'cursor=p4': mixed('d', 'p5'), 'cursor=p5': mixed('e', 'p6'), 'cursor=p6': mixed('f', 'p7'), 'cursor=p7': mixed('g'),
    ...BOARDS.feed.responses(mixed('b', 'p3')), 'getFeed?': mixed('a', 'p2') } });
  try {
    const { page: p } = s;
    await p.goto(`${s.origin}/f/whats-hot`);
    await inState(p, 'idle');
    const start = await rows(p);
    assert.equal(start, 10, 'the first page shows its ten');
    for (const [tap, want] of [[1, start + 25], [2, start + 50]]) {
      await p.locator('[data-more-state] button').click();
      await p.waitForFunction((n) => document.querySelectorAll('.postrow').length > n, want - 25);
      assert.equal(await rows(p), want, `tap ${tap} adds exactly 25`);
      await inState(p, 'idle');
    }
    assert.match(await p.locator('[data-lang-hidden]').innerText(), /posts hidden by your content languages/, 'and the hidden ones are still counted');
    await p.locator('[data-more-state] button').click();
    await inState(p, 'end');
    assert.equal(await rows(p), 70, 'fewer only where the board ends: seven pages of ten');
  } finally { await s.close(); }
}

// A board with next to nothing to show stops looking and asks, rather than spinning.
async function scarce() {
  const foreign = page('x', 30, 'p2');
  foreign.feed.forEach((it, i) => { it.post.record.langs = [i ? 'ja' : 'en']; });
  const s = await scenario('first-visit', { mode: 'bluesky', initScripts: [`localStorage.setItem('forage.langs', 'en')`, SAVING], responses: { ...BOARDS.feed.responses(foreign) } });
  try {
    const { page: p } = s;
    await p.goto(`${s.origin}/f/whats-hot`);
    await inState(p, 'idle');
    await p.locator('[data-more-state] button').click();
    await p.waitForFunction(() => /look further/.test(document.querySelector('[data-more-state]').textContent), null, { timeout: 5000 });
    // every page here is the same page: its one English post came four times and is one topic, one row
    // (plan 2027-01-01, phase 4: Forum's More counts topics new to the board; it said Found 4 for one row)
    assert.equal(await p.locator('[data-more-state] button').textContent(), 'Found 1 \u2014 look further?');
    assert.equal(await asks(p), 4, 'four requests, then it asks');
  } finally { await s.close(); }
}

// The same promise on a mix, whose sources run out one at a time — and nothing the
// reader is looking at moves when it is kept.
async function exactlyMixed() {
  const s = await scenario('first-visit', { mode: 'bluesky', initScripts: BOARDS.mix.initScripts, responses: {
    'cursor=t2': page('t2', 12, 't3'), 'cursor=t3': page('t3', 12, 't4'), 'cursor=t4': page('t4', 12, 't5'), 'cursor=t5': page('t5', 12, 't6'), 'cursor=t6': page('t6', 12, 't7'), 'cursor=t7': page('t7', 12),
    'cursor=f2': page('f2', 3),
    ...MIX, 'getTimeline': page('t1', 12, 't2'), [FUNNY_ROUTE]: page('f1', 1, 'f2') } });
  try {
    const { page: p } = s;
    const titles = () => p.$$eval('.postrow .posttitle', (ns) => ns.map((n) => n.textContent.trim()));
    await p.goto(`${s.origin}/m/home`);
    await inState(p, 'idle');
    let shown = await titles();
    for (const tap of [1, 2]) {
      await p.locator('[data-more-state] button').click();
      await p.waitForFunction((n) => document.querySelectorAll('.postrow').length > n, shown.length);
      const now = await titles();
      assert.equal(now.length, shown.length + 25, `mix, tap ${tap}: exactly 25, though a source ran out`);
      assert.deepEqual(now.slice(0, shown.length), shown, `mix, tap ${tap}: every row already there keeps its place`);
      shown = now;
      await inState(p, 'idle');
    }
    await p.locator('[data-more-state] button').click();
    await inState(p, 'end');
    const all = await titles();
    assert.equal(new Set(all).size, all.length, 'no post twice');
  } finally { await s.close(); }
}

// What More loaded on a mix outlives a redraw and a change of ring.
async function kept() {
  const s = await scenario('first-visit', { mode: 'bluesky', initScripts: [...BOARDS.mix.initScripts, SAVING], responses: {
    'cursor=p2': page('second', 12, 'p3'), 'cursor=p3': page('third', 12, 'p4'), 'cursor=p4': page('fourth', 12, 'p5'), 'cursor=p5': page('fifth', 12, 'p6'), 'cursor=p6': page('sixth', 12, 'p7'),
    ...MIX, 'getTimeline': page('first', 5, 'p2'), [FUNNY_ROUTE]: MIX[FUNNY_ROUTE] && { ...MIX[FUNNY_ROUTE], cursor: undefined },
    'getFollows': { follows: [{ did: 'did:plc:more', handle: 'more.test' }] } } });
  try {
    const { page: p } = s;
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.goto(`${s.origin}/m/home`);
    await inState(p, 'idle');
    await p.waitForTimeout(400); // the sign-in repaints have landed
    const firstPages = () => p.evaluate(() => window.__shimHits.filter((h) => h.url.includes('getTimeline') && !h.url.includes('cursor=')).length);
    const before = await rows(p);
    await p.locator('[data-more-state] button').click();
    await p.waitForFunction((n) => document.querySelectorAll('.postrow').length === n, before + 25);
    const asked = await firstPages();
    await p.selectOption('.masthead select[data-view-select]', 'gram');
    await p.waitForFunction(() => !document.querySelector('.postrow .posttitle') || document.querySelector('.reel'));
    await p.selectOption('.masthead select[data-view-select]', 'forum');
    await p.waitForSelector('.postrow');
    assert.equal(await rows(p), before + 25, 'a change of view keeps what More loaded');
    assert.equal(await firstPages(), asked, 'and asks the network for nothing');

    // the ring asks nobody: the page on its way lands, and is asked the ring as it is drawn
    await p.evaluate(() => window.__hold());
    await p.locator('[data-more-state] button').click();
    await inState(p, 'busy');
    await p.locator('[data-board-ring] [data-scope="fol"]').evaluate((i) => i.click());
    await p.waitForFunction(() => /^Follows/.test(document.querySelector('[data-ring-line]').textContent), null, { timeout: 5000 });
    const mine = await rows(p);
    assert.equal(mine, 30, 'the first five by the account I follow, and the twenty-five More brought');
    await p.evaluate(() => window.__release());
    await p.waitForFunction((n) => document.querySelectorAll('.postrow').length > n, mine);
    assert.equal(await firstPages(), asked, 'the mix is not asked for again');
    const kept = await rows(p);
    await p.selectOption('.masthead select[data-view-select]', 'gram');
    await p.selectOption('.masthead select[data-view-select]', 'forum');
    await p.waitForSelector('.postrow');
    assert.equal(await rows(p), kept, 'and a redraw shows the same');
    await p.locator('[data-board-ring] [data-scope="world"]').evaluate((i) => i.click());
    await p.waitForFunction((n) => document.querySelectorAll('.postrow').length >= n, before + 25);
  } finally { await s.close(); }
}

// The next page is already there. `redraw` is what a session restoring, a picture
// arriving or a skin change does to a board: it is built again from its record.
const redraw = (p, times = 1) => redrawn(p, () => p.evaluate(async (n) => {
  const { rerenderNow } = await import('/js/router.js');
  for (let i = 0; i < n; i += 1) rerenderNow();
}, times));
const tap = (p) => p.locator('[data-more-state] button').evaluate((b) => b.click());
const settled = (p) => p.waitForTimeout(400);

async function ahead(name) {
  const pages = { reader: connection(undefined), more: { 'cursor=p3': page('third', 30, 'p4'), 'cursor=p4': page('fourth', 4) } };
  const s = await open(name, page('second', 30, 'p3'), pages);
  try {
    const { page: p } = s;
    await settled(p);
    const before = await rows(p);
    assert.equal(await asks(p), 1, `${name}: the first page is up, and exactly one more was asked for`);
    await redraw(p, 3);
    await settled(p);
    assert.equal(await asks(p), 1, `${name}: a redraw asks for nothing`);

    // the network is shut: whatever a tap adds was already here
    await p.evaluate(() => window.__hold());
    await tap(p);
    await p.waitForFunction((n) => document.querySelectorAll('.postrow').length === n, before + 25, { timeout: 5000 })
      .catch(async () => assert.fail(`${name}: a tap is answered with the network shut (${await rows(p)} rows, not ${before + 25})`));
    await inState(p, 'idle');

    // and the page after that is now on its way: a tap joins it
    await tap(p);
    await inState(p, 'busy');
    await redraw(p);
    await inState(p, 'busy');
    assert.equal(await rows(p), before + 25, `${name}: the redraw kept the rows and the wait`);
    await p.evaluate(() => window.__release());
    await p.waitForFunction((n) => document.querySelectorAll('.postrow').length === n, before + 50, { timeout: 5000 })
      .catch(async () => assert.fail(`${name}: the page landed on the board that is on screen (${await rows(p)} rows, not ${before + 50})`));
    await settled(p);
    const cursors = await p.evaluate(() => window.__shimHits.map((h) => new URL(h.url, location.href).searchParams.get('cursor')).filter(Boolean));
    assert.deepEqual(cursors, ['p2', 'p3', 'p4'], `${name}: each page asked for once`);
    await tap(p);
    await inState(p, 'end');
    assert.equal(await rows(p), before + 64, `${name}: every post, none twice`);
  } finally { await s.close(); }

  // ---- a reader saving data: nothing before the tap ----
  const d = await open(name, page('second', 4));
  try {
    await settled(d.page);
    assert.equal(await asks(d.page), 0, `${name}: with data saving on, nothing is fetched ahead`);
    await tap(d.page);
    await inState(d.page, 'end');
    assert.equal(await asks(d.page), 1);
  } finally { await d.close(); }

  // ---- a page ahead that fails is nobody's problem until it is wanted ----
  const f = await open(name, { __sequence: [REFUSED, page('second', 4)] }, { reader: connection(undefined) });
  try {
    const { page: p } = f;
    await settled(p);
    assert.equal(await asks(p), 1);
    assert.equal(await p.locator('[data-more-state]').getAttribute('data-more-state'), 'idle', `${name}: a page nobody asked for does not report its failure`);
    await tap(p);
    await inState(p, 'failed');
    await p.evaluate(() => window.__shimAdvance());
    await tap(p);
    await inState(p, 'end');
  } finally { await f.close(); }
}

// The walk back in time starts again from the top and replaces the board. A page fetched
// ahead to follow the OLD board must not be added to the new one when it lands late.
async function walkedPast() {
  const b = BOARDS.feed;
  const s = await scenario('first-visit', { mode: 'bluesky', initScripts: [...b.initScripts, 'window.__hold();', connection(undefined)], responses: b.responses(page('second', 30)) });
  try {
    const { page: p } = s;
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.goto(`${s.origin}${b.path}`);
    await inState(p, 'idle');
    assert.equal(await asks(p), 0, 'premise: the page ahead has left and is held');
    await p.evaluate(() => window.__pass());
    const walked = () => p.waitForFunction(() => { const t = document.querySelector('[data-deepen]')?.textContent; return t && !t.includes('Widening'); });
    const bar = p.locator('[data-board-toolbar] select');
    await bar.first().selectOption('top');
    await walked();
    await bar.nth(1).selectOption('all'); // the one window only the end of the feed satisfies
    await walked();
    await inState(p, 'end');
    const all = await rows(p);
    await p.evaluate(() => window.__release());
    await settled(p);
    assert.ok(await asks(p) >= 2, 'premise: the held page has now landed too');
    assert.equal(await p.locator('[data-more-state]').getAttribute('data-more-state'), 'end', 'the walk has every post: the late page is not kept behind More');
    assert.equal(await rows(p), all);
  } finally { await s.close(); }
}

async function shape() {
  const s = await open('feed');
  try {
    for (const width of [390, 1280]) {
      await s.page.setViewportSize({ width, height: 844 });
      const m = await s.page.evaluate(() => {
        const b = document.querySelector('[data-more-state] button').getBoundingClientRect();
        const c = document.querySelector('.postrow').closest('.card').getBoundingClientRect();
        return { h: b.height, left: Math.round(b.left - c.left), right: Math.round(c.right - b.right), share: b.width / c.width };
      });
      assert.ok(m.h >= 44, `More is ${m.h}px tall at ${width}`);
      assert.ok(m.share > 0.9, `More spans the column at ${width}: ${JSON.stringify(m)}`);
      assert.ok(Math.abs(m.left - m.right) <= 1, `More is centred at ${width}: ${JSON.stringify(m)}`);
    }
  } finally { await s.close(); }
}

export async function run() {
  for (const name of Object.keys(BOARDS)) await control(name);
  for (const name of Object.keys(BOARDS)) await ahead(name);
  await walkedPast();
  await oneOfTwo();
  await choice();
  await exactly();
  await scarce();
  await exactlyMixed();
  await kept();
  await shape();
}
