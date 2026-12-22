// The feed index on /feeds (plan 2026-09-08-plan-feed-index-and-jumpstarts,
// Phase 2). Three journeys, hermetic:
//
//   1. the index that ships with the app widens browse — rows say whose they
//      are ("in the index", "Bluesky lists it"), an index row's count reads
//      "loading…" and then arrives by hydration, and the count line names
//      the index's age;
//   2. the index MISSING (a 404 for the file) — the page is the live list
//      alone, and says so in words;
//   3. the index MALFORMED — refused with the validator's words, live list
//      shown, never garbage;
//   4. BLUESKY DOES NOT ANSWER (the phone is offline, the AppView is down) —
//      the index answers alone, says so in words, and search still works.
//      Device-found 2026-09-14 (Pixel, emulated offline): the page read
//      "Discovery failed — Failed to fetch" with the whole file sitting in
//      the service worker's cache. /starter-packs answered; /feeds did not.
//
// The AppView is shimmed as always; the index is same-origin, so cases 2 and
// 3 route the file at the PAGE (a page route wins over the harness's context
// fence), which is the one way to make a real file absent or wrong for a test.
import assert from 'node:assert/strict';
import { scenario } from './harness/scenario.mjs';

const POP = 'at://did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.generator/whats-hot';
const responses = {
  'getTrendingTopics': { topics: [] },
  'getPopularFeedGenerators': { feeds: [{ uri: POP, displayName: 'Discover', description: 'trending', likeCount: 39382,
    creator: { handle: 'bsky.app' }, did: 'did:web:discover.bsky.app' }] },
  // hydration answers every index row it is asked about with a count of 777
  'getFeedGenerators': { __echoFeeds: { displayName: 'hydrated', likeCount: 777, creator: { handle: 'h.test' }, labels: [] } },
  // one fresh post, so the popular row reads LIVE — the default "Hide inactive"
  // (feed-row v11 decision 26) hides an empty feed, which would hide the one
  // Bluesky-listed row these journeys count on
  'getFeed?': { feed: [{ post: { uri: 'at://did:plc:a/app.bsky.feed.post/p1', cid: 'bafyp1', indexedAt: new Date().toISOString(),
    record: { $type: 'app.bsky.feed.post', text: 'still alive', createdAt: new Date().toISOString() },
    author: { did: 'did:plc:a', handle: 'alive.test', displayName: 'Alive' }, likeCount: 1, replyCount: 0, repostCount: 0 } }] },
  'getFeedGenerator?': { view: { uri: POP, displayName: 'Discover', creator: { handle: 'bsky.app' } }, isOnline: true, isValid: true },
};

async function open(s, path = '/feeds') {
  await s.page.goto(`${s.origin}${path}`);
  await s.page.waitForSelector('[data-feed-controls]');
}

// Starter packs that declare a language honour the reader's (owner, 2026-12-22). A pack
// that declares none is shown: guessing would be us deciding what someone can read.
async function packsInMyLanguages() {
  const at = async (langs) => {
    const s = await scenario('first-visit', { mode: 'bluesky', responses, initScripts: [`localStorage.setItem('forage.langs', '${langs}');`] });
    try {
      await s.page.goto(`${s.origin}/starter-packs`);
      await s.page.waitForSelector('[data-starter-pack]');
      assert.equal(await s.page.locator('#main h1').innerText(), 'Browse starter packs');
      assert.doesNotMatch(await s.page.locator('body').innerText(), /jumpstart/i, 'one word for one thing');
      const read = () => s.page.evaluate(() => ({
        packs: [...document.querySelectorAll('[data-starter-pack] a')].map((x) => x.textContent),
        line: document.querySelector('[data-lang-hidden]')?.textContent.trim() ?? null }));
      const all = await read();
      await s.page.fill('[data-starter-pack-search]', 'artists');
      await s.page.waitForFunction((n) => document.querySelectorAll('[data-starter-pack]').length < n, all.packs.length);
      return { ...all, searched: await read() };
    } finally { await s.close(); }
  };
  const BRASIL = 'Brasil no Bluesky';
  const english = await at('en');
  assert.ok(!english.packs.includes(BRASIL), `English only: ${JSON.stringify(english.packs)}`);
  assert.ok(english.packs.includes('Artists to follow'), 'a pack that declares no language stays');
  assert.match(english.line, /^1 pack hidden by your content languages \(en\)\. change that/);
  assert.equal(english.searched.line, null, 'a search that would not have found it does not claim to hide it');
  for (const langs of ['en,pt', '']) {
    const r = await at(langs);
    assert.ok(r.packs.includes(BRASIL), `languages "${langs}"`);
    assert.equal(r.line, null, 'nothing hidden, nothing said');
  }
}

export async function run() {
  await packsInMyLanguages();
  // ---- 1. the shipped index widens browse ----------------------------------
  {
    const s = await scenario('first-visit', { responses });
    try {
      await open(s);
      const cards = s.page.locator('[data-discover-feed]');
      await cards.first().waitFor();
      // the harness fixture (e2e/harness/fixtures/feed-index.json): 11 feeds,
      // one of them the popular row itself, one labelled adult — so a guest
      // sees the popular row (marked "both") plus 9 index-only rows
      const n = await cards.count();
      assert.equal(n, 10, `the popular row plus the index, minus the labelled row: ${n} cards`);
      const fromIndex = await s.page.locator('[data-provenance="index"]').count();
      assert.equal(fromIndex, 9, `index-only rows are marked: ${fromIndex}`);
      assert.equal(await s.page.locator('[data-provenance="both"]').count(), 1, 'the row in BOTH the popular list and the index says so');
      const titles = await s.page.locator('[data-discover-feed] a[href*="/f/"]').allTextContents();
      assert.ok(!titles.includes('Late Hours'), 'the file\'s adult label hides the row for a guest (DL-040: a hint applied on first paint)');
      assert.ok(titles.includes('Notícias do Brasil') && titles.includes('日本の写真'), 'the language rescue rows are there');
      const line = await s.page.locator('.xs.muted', { hasText: 'from the index' }).first().innerText();
      assert.match(line, /Plus 9 from the index \(built 2026-09-09\)\./, line);
      assert.match(line, /^All 1 feeds? Bluesky lists as popular\./, 'the Bluesky-listed count keeps its own sentence');
      // hydration lands: an index row now shows a real count
      await s.page.waitForFunction(() => document.body.innerText.includes('777 likes'), null, { timeout: 15000 });
      // search: the index answers first, instantly, offline
      await s.page.fill('[data-feed-search]', 'index');
      await s.page.press('[data-feed-search]', 'Enter');
      await s.page.waitForFunction(() => /from the index first/.test(document.body.innerText), null, { timeout: 10000 });
      const found = await s.page.locator('[data-discover-feed] a[href*="/f/"]').allTextContents();
      assert.ok(found.includes('Index News') && found.indexOf('Index News') < found.indexOf('Index Games'), `band-ranked: news (4) before games (1): ${JSON.stringify(found)}`);
    } finally { await s.close(); }
  }

  // ---- 2. the index missing --------------------------------------------------
  // Through the shim, not a page route (see scenario.mjs: the service worker
  // hides the request from page.route). A shimmed 404 is not a network 404,
  // so the harness's console fence stays quiet — it exists for asset 404s.
  {
    const s = await scenario('first-visit', { responses: { ...responses, '/data/feed-index.json': { __status: 404 } } });
    try {
      await open(s);
      await s.page.locator('[data-discover-feed]').first().waitFor();
      assert.equal(await s.page.locator('[data-discover-feed]').count(), 1, 'the live list alone');
      const line = await s.page.locator('.xs.muted', { hasText: 'did not load' }).first().innerText();
      assert.match(line, /The index did not load — this is the live list alone/);
    } finally { await s.close(); }
  }

  // ---- 3. the index malformed ------------------------------------------------
  {
    const s = await scenario('first-visit', { responses: { ...responses,
      '/data/feed-index.json': { v: 2, feeds: [{ uri: 'nope', name: '', creator: '', band: 7, tags: [] }], starterPacks: [], edges: [], providers: [] } } });
    try {
      await open(s);
      await s.page.locator('[data-discover-feed]').first().waitFor();
      assert.equal(await s.page.locator('[data-discover-feed]').count(), 1, 'the live list alone — never garbage');
      const line = await s.page.locator('.xs.muted', { hasText: 'refused' }).first().innerText();
      assert.match(line, /The index was refused \(feeds\[0\]/, line);
    } finally { await s.close(); }
  }

  // ---- 4. Bluesky does not answer — the index alone ---------------------------
  // The popular call fails (a declared 502 is the shim's "did not answer"; on a
  // phone it is "Failed to fetch"). The file is present, so the page is the
  // index's rows with the reason in words — never a dead "Discovery failed"
  // over a cache that could have answered. Hydration fails silently (rows keep
  // their band, as designed); search answers from the file.
  {
    const s = await scenario('first-visit', { responses: { ...responses,
      'getPopularFeedGenerators': { __status: 502 }, 'getFeedGenerators': { __status: 502 } } });
    try {
      await open(s);
      const cards = s.page.locator('[data-discover-feed]');
      await cards.first().waitFor({ timeout: 15000 });
      // the fixture's 11 feeds minus the labelled one: every row is the index's
      const n = await cards.count();
      assert.equal(n, 10, `the index alone, minus the labelled row: ${n} cards`);
      assert.equal(await s.page.locator('[data-provenance="index"]').count(), 10, 'every row says it is from the index');
      assert.equal(await s.page.locator('[data-provenance="both"]').count(), 0, 'nothing can claim Bluesky listed it — Bluesky did not answer');
      const line = await s.page.locator('.xs.muted', { hasText: 'did not answer' }).first().innerText();
      assert.match(line, /^Bluesky did not answer \(.+\)\. 10 from the index \(built 2026-09-09\)\./, line);
      assert.equal(await s.page.locator('#main .empty').count(), 0, 'no "Discovery failed" empty state over a present index');
      // search still answers from the file
      await s.page.fill('[data-feed-search]', 'index');
      await s.page.press('[data-feed-search]', 'Enter');
      await s.page.waitForFunction(() => /from the index/.test(document.body.innerText) && !/first, then/.test(document.body.innerText), null, { timeout: 10000 });
      const found = await s.page.locator('[data-discover-feed] a[href*="/f/"]').allTextContents();
      assert.ok(found.includes('Index News') && found.indexOf('Index News') < found.indexOf('Index Games'), `band-ranked from the file: ${JSON.stringify(found)}`);
      const sline = await s.page.locator('.xs.muted', { hasText: 'did not answer' }).first().innerText();
      assert.match(sline, /^\d+ results? from the index — Bluesky did not answer \(.+\)\./, sline);
    } finally { await s.close(); }
  }
}
