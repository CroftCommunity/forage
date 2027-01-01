// W7 — board density is one preference, and it holds in BOTH populations.
//
// The app already shipped a card/compact dial, but only the Bluesky board read
// it: js/ui/views.js never passed `compact` to postRow, so a sandbox board was
// always roomy no matter what the reader had chosen. Same localStorage key,
// half the app honouring it.
//
// The single-key claim (both populations reading one preference through one
// module) is a code fact, so it is asserted in test/board-density.test.js
// rather than here — the lens home does not render the board toolbar at all,
// which is what an earlier version of this file got wrong.
//
// This also unblocks DL-028 without granting skins any structural power. A skin
// that wants a dense board can prefer an EXISTING density rather than being
// handed layout properties — it picks from a menu the app controls, so it still
// cannot hide anything the reader cannot already toggle back.
import assert from 'node:assert/strict';
import { scenario } from './harness/scenario.mjs';
import { RESPONSES as TOPICS, BOARD_PATH as TOPICS_BOARD, PICTURE, WIDE } from './harness/mock-topics.mjs';
import { inMode } from './harness/mock-reel.mjs';

const rowsAreCompact = (page) => page.evaluate(() =>
  [...document.querySelectorAll('.postrow')].length > 0 &&
  [...document.querySelectorAll('.postrow')].every((r) => r.classList.contains('compact')));

// The class is not the point — the DENSITY is. An earlier version of this file
// asserted only the class name and passed while compact rows were 78px tall
// and still rendering body previews, i.e. barely denser than card. Measure the
// thing the reader actually gets.
const medianRowHeight = (page) => page.evaluate(() => {
  const hs = [...document.querySelectorAll('.postrow')]
    .map((r) => r.getBoundingClientRect().height).sort((a, b) => a - b);
  return hs[Math.floor(hs.length / 2)] ?? 0;
});

// board-cards Phase 2 (decision 3): the sort pills and the Card/Compact dial
// are ONE control family — the owner read the two dressings (a pill beside a
// bare native select) as a mismatch. The dial is a `.pillsel` inside the
// `.sortbar` row in BOTH populations, and its options are exactly the two
// densities: an exact array, because `contains` would miss a third option
// creeping in.
async function assertOneDressing(page, label) {
  const dial = page.locator('#main .sortbar select[data-density]');
  assert.equal(await dial.count(), 1, `${label}: the density dial sits in the sort bar's row`);
  assert.ok(await dial.evaluate((s) => s.classList.contains('pillsel')),
    `${label}: the dial wears the same pill dressing as the sort selects`);
  assert.deepEqual(await dial.evaluate((s) => [...s.options].map((o) => o.textContent)), ['Card', 'Compact'],
    `${label}: the dial offers exactly the two densities`);
  // plan 2027-01-01 phase 3: card size is a setting (Settings › Card size), not a board control.
  // The owner, 2026-12-30: "I don't think this size needs to be here".
  assert.equal(await page.locator('#main select[data-size]').count(), 0, `${label}: no card size dial on a board`);
}

// plan 2027-01-01 phase 6: Compact is old Reddit made for a phone (the owner, 2026-12-30: "I expect
// a compact to look more like this old Reddit but mobile optimized"). A picture, a video's poster or a
// link card's image is a thumbnail at the row's right, the words are clamped, a quote is one line, and
// the row is short. Card is unchanged. It reverses feed-row v1 (2026-08-30) by the owner's decision.
async function oldReddit() {
  const quoteUri = TOPICS.getFeed.feed[0].post.uri;
  for (const mode of ['chirp', 'forum']) {
    const s = await scenario('first-visit', { mode: 'bluesky', responses: TOPICS,
      initScripts: [inMode(mode), `localStorage.setItem('forage.boardview', 'compact')`] });
    try {
      const { page } = s;
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(s.origin + TOPICS_BOARD);
      await page.waitForSelector('.postrow.compact');
      const shape = (uri) => page.evaluate((u) => {
        const row = document.querySelector(`.postrow[data-uri="${u}"]`);
        const thumb = row.querySelector('.row-thumb'); const words = row.querySelector('.posttext');
        const r = row.getBoundingClientRect(); const t = thumb?.getBoundingClientRect(); const w = words?.getBoundingClientRect();
        return { height: Math.round(r.height), stage: !!row.querySelector('.stage, .rowbody .extcard, video'), kind: thumb?.dataset.thumbKind ?? null,
          thumbW: t ? Math.round(t.width) : null, right: t ? Math.round(r.right - t.right) : null, beside: t && w ? t.left > w.left + 100 : null };
      }, uri);
      const pic = await shape(PICTURE);
      assert.equal(pic.stage, false, `${mode}: no full picture in a compact row`);
      assert.equal(pic.kind, 'images', `${mode}: a thumbnail of the picture`);
      assert.ok(pic.thumbW <= 80 && pic.thumbW >= 56, `${mode}: a thumbnail, not a stage (${pic.thumbW}px)`);
      assert.ok(pic.beside && pic.right <= 24, `${mode}: at the row's right, beside the words: ${JSON.stringify(pic)}`);
      assert.ok(pic.height <= 180, `${mode}: a short row (${pic.height}px; the action row's 44px tap floor is in it)`);
      assert.equal((await shape(WIDE)).kind, 'video', `${mode}: a video shows its poster, marked as a video`);
      if (mode === 'chirp') {
        const q = await page.evaluate((u) => { const row = document.querySelector(`.postrow[data-uri="${u}"]`);
          const line = row.querySelector('[data-quoted-line]'); return { line: line ? Math.round(line.getBoundingClientRect().height) : null, card: !!row.querySelector('.card.quoted') }; }, quoteUri);
        assert.ok(q.line && q.line <= 26 && !q.card, `a quote in a compact row is one line: ${JSON.stringify(q)}`);
      }
      await page.locator('#main .sortbar select[data-density]').selectOption('card');
      await page.waitForFunction((u) => !document.querySelector(`.postrow[data-uri="${u}"]`).classList.contains('compact'), PICTURE);
      assert.equal(await page.locator(`.postrow[data-uri="${PICTURE}"] .row-thumb`).count(), 0, `${mode}: Card keeps the full picture`);
      const card = await shape(PICTURE);
      assert.equal(card.stage, true, `${mode}: …on its stage`);
      assert.ok(pic.height * 2 <= card.height, `${mode}: compact is under half the card row (${pic.height}px vs ${card.height}px)`);
    } finally { await s.close(); }
  }
}

export async function run() {
  await oldReddit();
  // ---- the lens board wears the same dressing ---------------------------
  const lens = await scenario('first-visit', { responses: { 'getFeed': { feed: [{ post: {
    uri: 'at://did:plc:aa/app.bsky.feed.post/one', cid: 'cid-one',
    author: { did: 'did:plc:aa', handle: 'aa.test' },
    record: { text: 'one post', createdAt: '2026-08-26T10:00:00Z' }, indexedAt: '2026-08-26T10:00:00Z',
    replyCount: 0, repostCount: 0, likeCount: 1,
  } }] } } });
  try {
    await lens.page.goto(`${lens.origin}/f/whats-hot`);
    await lens.page.waitForSelector('.postrow');
    await assertOneDressing(lens.page, 'lens board');
    // and the dial still changes the rows — the class is dressing, the density is the point
    await lens.page.locator('#main .sortbar select[data-density]').selectOption('compact');
    await lens.page.waitForFunction(() => document.querySelector('.postrow.compact'));
  } finally {
    await lens.close();
  }

  // ---- the sandbox board honours the preference ------------------------
  // Set the preference the way a reader does — once — rather than via an
  // initScript, which re-applies on EVERY navigation and would silently
  // reinstate compact under the persistence check below.
  const mem = await scenario('seeded');
  try {
    await mem.page.goto(`${mem.origin}/popular`);
    await mem.page.waitForSelector('.postrow');
    await mem.page.evaluate(() => localStorage.setItem('forage.boardview', 'compact'));
    await mem.page.reload();
    await mem.page.waitForSelector('.postrow');
    assert.ok(await rowsAreCompact(mem.page),
      'the sandbox board renders compact rows when the reader has chosen compact');
    // board-cards Phase 4: compact rows KEEP the action row (like · replies ·
    // share) — density trims the preview, never the actions
    assert.equal(await mem.page.locator('.postrow.compact .actions > button.share').count(),
      await mem.page.locator('.postrow.compact').count(), 'every compact row keeps its action row');
    const compactH = await medianRowHeight(mem.page);

    // and the control is reachable from the board itself, not only from the
    // other population's toolbar
    const dial = mem.page.locator('#main select[data-density]');
    assert.equal(await dial.count(), 1, 'the sandbox board offers the density dial');
    // Phase 11: the dial sits beside the sort bar, in the same row
    assert.equal(await mem.page.locator('#main .sortbar select[data-sort]').count(), 1, 'the sort bar is there beside it');
    await assertOneDressing(mem.page, 'memory board');
    await dial.selectOption('card');
    await mem.page.waitForFunction(() =>
      [...document.querySelectorAll('.postrow')].some((r) => !r.classList.contains('compact')));
    assert.equal(await rowsAreCompact(mem.page), false, 'switching back to card widens the rows');
    const cardH = await medianRowHeight(mem.page);
    assert.ok(cardH > compactH * 1.25,
      `compact must be materially denser, not just differently classed: ` +
      `compact ${Math.round(compactH)}px vs card ${Math.round(cardH)}px`);

    // the choice is device-local and survives a reload, like skin and mode
    await mem.page.reload();
    await mem.page.waitForSelector('.postrow');
    assert.equal(await rowsAreCompact(mem.page), false, 'the card choice persisted');
  } finally {
    await mem.close();
  }

  // ---- DL-028: a skin may PREFER a density, and never more than prefer -----
  // The classic board should READ as a board on first sight, without the reader
  // having to find the dial. But the moment they do use it, their choice has to
  // win — otherwise a skin is not suggesting a density, it is taking one.
  const pref = await scenario('seeded');
  try {
    const { page } = pref;
    await page.goto(`${pref.origin}/settings`);
    await page.waitForSelector('text=Skin');
    // No density has ever been chosen in this scenario — that is the point.
    assert.equal(await page.evaluate(() => localStorage.getItem('forage.boardview')), null,
      'starting from a reader who has never touched the dial');

    await page.locator('.field-row:has-text("Skin") select').selectOption('phpbb');
    await page.waitForFunction(() =>
      document.getElementById('skin-sheet')?.getAttribute('href')?.includes('phpbb'));

    await page.goto(`${pref.origin}/popular`);
    await page.waitForSelector('.postrow');
    assert.ok(await rowsAreCompact(page),
      'the classic board arrives dense, because the skin prefers compact');
    assert.equal(await page.evaluate(() => localStorage.getItem('forage.boardview')), null,
      'and it did so WITHOUT writing a choice on the reader\'s behalf');

    // The reader disagrees. That has to stick.
    await page.locator('#main select[data-density]').selectOption('card');
    await page.waitForFunction(() =>
      [...document.querySelectorAll('.postrow')].some((r) => !r.classList.contains('compact')));
    assert.equal(await rowsAreCompact(page), false, 'the reader overrode the skin');

    await page.reload();
    await page.waitForSelector('.postrow');
    assert.equal(await rowsAreCompact(page), false,
      'and the override survives a reload on a compact-preferring skin');

    // …including across a PALETTE change within the same family. Reached
    // through the toggle, because `phpbb-dark` is a skin id and the picker
    // carries family ids now (plan 2026-08-26-2 Phase 1).
    //
    // This assertion changed meaning with that phase and is worth stating: the
    // preference used to sit on each SKIN, so the two phpBB entries carried
    // `compact` independently and could have disagreed — which would have meant
    // this toggle silently re-laying-out the board. It lives on the FAMILY now,
    // so both sides are necessarily the same value and the only thing that can
    // move density is the reader.
    await page.locator('.themetoggle').first().click();
    await page.waitForFunction(() =>
      document.getElementById('skin-sheet')?.getAttribute('href')?.includes('phpbb-dark'));
    await page.goto(`${pref.origin}/popular`);
    await page.waitForSelector('.postrow');
    assert.equal(await rowsAreCompact(page), false,
      'the other side of the family prefers compact too, and still loses to the reader');
  } finally {
    await pref.close();
  }
}
