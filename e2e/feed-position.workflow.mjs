// Come back to your place in the feed (plan 2026-09-01-plan-feed-position-and-updates,
// phases 0-4). The owner's report: open a post from a scrolled board, press Back,
// and land at the top of a refetched feed.
//
// These are RED on `ddbd947`. The measured failure is not a missing scroll store —
// the browser saves the offset and restores it into a document `render()` has already
// emptied, so it clamps to 0. See the plan's Problem Statement.
import assert from 'node:assert/strict';
import { scenario } from './harness/scenario.mjs';
import { redrawn } from './harness/redraw.mjs';
import { RESPONSES, BOARD_PATH } from './harness/mock-board.mjs';
import { FAKE_SIGNED_IN } from './harness/mock-thread.mjs';

const DESKTOP = { width: 1280, height: 900 };
const PHONE = { width: 390, height: 844 };
const COUNT = `window.__feedCalls = []; const _f = window.fetch;
  window.fetch = function (u) { try { const s = String(u?.url || u);
    if (s.includes('getFeed?')) window.__feedCalls.push(s); } catch {} return _f.apply(this, arguments); };`;

// A second page, for the check about the pages More loaded: the board's own posts again
// under other names.
const FEED = Object.keys(RESPONSES).find((k) => k.startsWith('getFeed') && !k.startsWith('getFeedGenerator'));
const SECOND = { feed: RESPONSES[FEED].feed.map((it) => ({ ...it, post: { ...it.post, uri: `${it.post.uri}second` } })) };
const PAGED = { 'cursor=p2': SECOND, ...RESPONSES, [FEED]: { ...RESPONSES[FEED], cursor: 'p2' } };

const open = async (vp, responses = RESPONSES) => {
  const s = await scenario('first-visit', { doors: true, mode: 'bluesky',
    initScripts: [FAKE_SIGNED_IN, COUNT], responses });
  await s.page.setViewportSize(vp);
  await s.page.goto(`${s.origin}${BOARD_PATH}`);
  await s.page.waitForSelector('.postrow');
  return s;
};
const calls = (s) => s.page.evaluate(() => window.__feedCalls.length);
const rows = (s) => s.page.evaluate(() => document.querySelectorAll('.postrow').length);
const y = (s) => s.page.evaluate(() => window.scrollY);

export async function run() {
  // ---- P0: ONE fetch per board navigation. render() re-mounts on every store
  //      change and each mount re-fetches; measured 3x on arrival.
  {
    const s = await open(DESKTOP);
    try {
      await s.page.waitForTimeout(400);
      // Restated 2026-12-22: the page after this one is now fetched ahead, so a board
      // may ask twice — once for its first page and once, at most, from a cursor. What
      // the pin is about has not moved: no page is asked for twice.
      const asked = await s.page.evaluate(() => window.__shimHits.filter((h) => h.url.includes('getFeed?')).map((h) => new URL(h.url).searchParams.get('cursor')));
      assert.equal(asked.filter((c) => c === null).length, 1, `P0: a board navigation fetches its first page once (${JSON.stringify(asked)})`);
      assert.ok(asked.length <= 2, `P0: and at most one page ahead (${JSON.stringify(asked)})`);
    } finally { await s.close(); }
  }

  // ---- P1/P2: Back returns you to your place, and does not refetch
  for (const [name, vp] of [['desktop', DESKTOP], ['phone', PHONE]]) {
    const s = await open(vp);
    try {
      const last = s.page.locator('.postrow').last();
      await last.scrollIntoViewIfNeeded();
      await s.page.waitForTimeout(150);
      const before = await y(s);
      assert.ok(before > 300, `premise ${name}: the board must really be scrolled (got ${before})`);
      const beforeCalls = await calls(s);
      const beforeRows = await rows(s);
      await last.click({ position: { x: 6, y: 6 } });
      await s.page.waitForSelector('.head-byline');
      assert.equal(await y(s), 0, `${name}: the post still opens at its top (open-at-top holds)`);
      await s.page.goBack();
      // P2a: the board is PAINTED from the record, not fetched. Sampled with no
      // wait at all — if the rows and the offset are already right here, nothing
      // was waited on. (This is also the whole mechanism: the browser restores
      // after the popstate handler returns, so a board still fetching has lost.)
      const atOnce = await s.page.evaluate(() => ({
        y: window.scrollY, rows: document.querySelectorAll('.postrow').length }));
      assert.equal(atOnce.rows, beforeRows, `P2a ${name}: the rows are there immediately, from the record`);
      assert.ok(Math.abs(atOnce.y - before) <= 4,
        `P2a ${name}: and you are already back where you were (was ${before}, got ${atOnce.y})`);

      await s.page.waitForTimeout(400);
      const after = await y(s);
      assert.ok(Math.abs(after - before) <= 4,
        `P1 ${name}: Back returns you to where you were, and you stay there (was ${before}, came back to ${after})`);
      // P2b: ONE extra request, and it is the on-return check the owner asked for
      // (2026-09-02) — never a refetch of the board being shown. Before that
      // decision this asserted equality; the check is an addition to it, not a
      // relaxation of it, which is what P2a now pins.
      const afterCalls = await calls(s);
      assert.equal(afterCalls, beforeCalls + 1,
        `P2b ${name}: Back adds exactly one request, the check (${beforeCalls} -> ${afterCalls})`);
    } finally { await s.close(); }
  }

  // ---- P3: the deep board — More-paged posts survive the round trip
  {
    const s = await open(DESKTOP, PAGED);
    try {
      const first = await rows(s);
      // by its state, not its words: the words carry a number now, and a check that skips
      // when it finds no button had stopped checking
      await s.page.locator('[data-more-state="idle"] button').click();
      await s.page.waitForFunction((n) => document.querySelectorAll('.postrow').length > n, first);
      const deep = await rows(s);
      await s.page.locator('.postrow').last().scrollIntoViewIfNeeded();
      await s.page.waitForTimeout(150);
      const before = await y(s);
      await s.page.locator('.postrow').last().click({ position: { x: 6, y: 6 } });
      await s.page.waitForSelector('.head-byline');
      await s.page.goBack();
      await s.page.waitForSelector('.postrow');
      await s.page.waitForTimeout(250);
      assert.equal(await rows(s), deep, `P3: the pages you loaded survive Back (${deep} rows before)`);
      assert.ok(Math.abs(await y(s) - before) <= 4, `P3: and your place in them survives too`);
    } finally { await s.close(); }
  }

  // ---- P4: board to board and back, by LINK. This arrives on a FRESH history
  //      entry, which the browser holds no offset for at all — so it is the case
  //      that proves we own the restore rather than leaning on the browser.
  {
    const s = await open(DESKTOP);
    try {
      await s.page.locator('.postrow').last().scrollIntoViewIfNeeded();
      await s.page.waitForTimeout(150);
      const before = await y(s);
      assert.ok(before > 300, `premise: the board must really be scrolled (got ${before})`);

      await s.page.click('#navhost a[href="/feeds"]');       // away, by a real link
      await s.page.waitForTimeout(400);
      assert.equal(await y(s), 0, 'premise: a link to a board you have not read opens at its top');

      // back, by a real link — injected because the nav carries no /f/ link, but
      // it goes through interceptLinks exactly as any in-app anchor does
      await s.page.evaluate((p) => {
        const a = document.createElement('a');
        a.href = p; a.id = 'back-by-link'; a.textContent = 'back';
        document.getElementById('main').prepend(a);
      }, BOARD_PATH);
      await s.page.click('#back-by-link');
      await s.page.waitForSelector('.postrow');
      await s.page.waitForTimeout(300);
      const after = await y(s);
      assert.ok(Math.abs(after - before) <= 4,
        `P4: returning to a board you were reading puts you back (was ${before}, got ${after})`);
    } finally { await s.close(); }
  }

  // ---- P5: a store re-render must not move the reader. This is the case that
  //      cannot be inferred from the URL — a background fetch landing looks
  //      exactly like a re-click on the current link.
  {
    const s = await open(DESKTOP);
    try {
      await s.page.locator('.postrow').last().scrollIntoViewIfNeeded();
      await s.page.waitForTimeout(150);
      const before = await y(s);
      await s.page.evaluate(() => window.dispatchEvent(new Event('forage:poke')));
      await redrawn(s.page, () => s.page.evaluate(async () => {
        const store = await import('/js/store.js');
        store.setDev({ ...store.getDev() });
      }), 'a store change');
      await s.page.waitForTimeout(300);
      assert.equal(await y(s), before, 'P5: a store change repaints without moving the reader');
    } finally { await s.close(); }
  }

  // ---- P6: tapping the link for the board you are ALREADY on goes to the top.
  //      Phase 3 makes an ordinary link to a board you were reading restore you,
  //      so without this rule that press would do nothing — on the one control a
  //      reader reaches for when they want out of where they are.
  {
    const s = await open(DESKTOP);
    try {
      await s.page.locator('.postrow').last().scrollIntoViewIfNeeded();
      await s.page.waitForTimeout(150);
      assert.ok(await y(s) > 300, 'premise: the board is scrolled');
      // an anchor to the path we are on — the shape of a nav entry for the
      // current board, and the same road through interceptLinks
      await s.page.evaluate((p) => {
        const a = document.createElement('a');
        a.href = p; a.id = 'same-board'; a.textContent = 'here';
        document.getElementById('main').prepend(a);
      }, BOARD_PATH);
      // Clicked PROGRAMMATICALLY, not through page.click(). Playwright scrolls an
      // element into view before clicking it, and this anchor is at the top of the
      // document — so page.click() scrolled to 0 first and the assertion passed
      // whatever the code did. Caught by mutation: deleting the 'same' rule left
      // this claim green. A real press on a nav entry does not move the page first.
      const wasAt = await y(s);
      await s.page.evaluate(() => document.getElementById('same-board').click());
      await s.page.waitForTimeout(300);
      assert.ok(wasAt > 300, `premise: still scrolled when the press happened (${wasAt})`);
      assert.equal(await y(s), 0, 'P6: the link for the board you are on takes you to the top');
    } finally { await s.close(); }
  }

  // ---- P7: the record is capped by POSTS, and a board still in use survives
  {
    const s = await open(DESKTOP);
    try {
      const st = await s.page.evaluate(async () => (await import('/js/board-cache.js')).stats());
      assert.ok(st.posts > 0 && st.posts <= st.budget, `P7: the record holds this board (${JSON.stringify(st)})`);
      assert.equal(st.boards, 1, 'P7: one board read, one record');
    } finally { await s.close(); }
  }
}
