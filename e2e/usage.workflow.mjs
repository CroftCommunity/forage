// Usage counting, through the real app (plan 2026-12-22-plan-usage-counts, phases 1-3).
//
//   1. a visit — a board, its thread, a like, a save, a reply, a follow — is on the Usage data
//      page exactly once each, however many times the views redrew
//   2. a reload keeps the screen and starts no move; the link after it still counts
//   3. Back counts the screen and no move; a shared link, a view and a skin count once
//   4. nothing kept names a post, a person, a handle or a hashtag
//   5. nothing is sent from here: this is not https://forage.fyi, and the page says "logged"
//   6. sharing turned off stays off after a reload
//   7. the page fits 320px and has no serious accessibility fault in any skin
//   8. the sandbox counts nothing and does not have the page
import assert from 'node:assert/strict';
import axePkg from '@axe-core/playwright';
import { scenario } from './harness/scenario.mjs';
import { RESPONSES, FAKE_SIGNED_IN, THREAD_PATH, ROOT } from './harness/mock-thread.mjs';
import { SKINS } from '../js/skins.js';

const AxeBuilder = axePkg.default ?? axePkg;
const WRITES = { 'com.atproto.repo.createRecord': { uri: 'at://did:plc:me/app.bsky.feed.like/3new', cid: 'new' }, 'createBookmark': {},
  'getAuthorFeed': { feed: [] }, 'getProfile?actor=did%3Aplc%3Aroot': { did: 'did:plc:root', handle: 'quietcartographer.bsky.social', viewer: {} } };

const PERSON = '/u/did%3Aplc%3Aroot';

const stored = (page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('tally:')).map((k) => [k, localStorage.getItem(k)])));
/** Everything counted today, sent or not, without the once-a-day names. */
const counted = (page) => page.evaluate(async () => {
  const { usage } = await import('/js/usage/app.js');
  const out = {};
  for (const p of usage().tally.view().periods) for (const part of [p.waiting, p.inFlight, p.sent])
    for (const [n, v] of Object.entries(part)) if (!n.startsWith('active_')) out[n] = (out[n] ?? 0) + v;
  return out;
});
const only = (all, prefix) => Object.fromEntries(Object.entries(all).filter(([n]) => n.startsWith(prefix)));
const until = async (page, name, value = 1) => {
  for (let i = 0; i < 100; i += 1) { if ((await counted(page))[name] === value) return; await page.waitForTimeout(50); }
  assert.fail(`${name} never reached ${value}: ${JSON.stringify(await counted(page))}`);
};

export async function run() {
  const s = await scenario('first-visit', { doors: true, mode: 'bluesky', initScripts: [FAKE_SIGNED_IN], responses: { ...WRITES, ...RESPONSES } });
  try {
    const { page } = s;
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${s.origin}/f/whats-hot`);
    await page.waitForSelector('.postrow');
    await until(page, 'page_board');
    await page.evaluate(() => { for (let i = 0; i < 3; i += 1) window.dispatchEvent(new HashChangeEvent('hashchange')); });
    await page.locator('.postrow a[href*="/p?uri="]').first().click();
    await page.waitForSelector('.comment');
    await until(page, 'nav_board__to__thread');

    // Back from a board to a thread is a screen and not a move
    await page.locator('.wordmark').first().click();
    await until(page, 'page_board', 2);
    await page.goBack();
    await until(page, 'page_thread', 2);
    assert.equal((await counted(page)).nav_board__to__thread, 1);
    await page.waitForSelector('.head-actions');

    // a like, a save, a reply
    await page.locator('.head-actions button[aria-label="Like"]').click();
    await until(page, 'feature_liked');
    await page.locator('.head-byline .kebab').click();
    await page.getByText('Save', { exact: true }).first().click();
    await until(page, 'feature_saved');
    await page.locator('[data-reply-open]').click();
    await until(page, 'page_reply');
    await page.locator('[data-composer-text]').first().fill('QUICHE-SECRET');
    await page.locator('[data-send]').first().click();
    await until(page, 'feature_replied');

    let all = await counted(page);
    assert.equal(all.page_board, 2, 'a board, once a visit, whatever it redrew');
    assert.deepEqual([all.feature_liked, all.feature_saved, all.feature_replied, all.feature_followed], [1, 1, 1, undefined]);
    assert.equal(Object.values(only(all, 'time_board')).reduce((a, b) => a + b, 0), 2, `one timing a visit: ${JSON.stringify(only(all, 'time_'))}`);
    assert.ok(Object.keys(only(all, 'time_thread')).length >= 1, 'and the thread was timed');

    // a person, a follow; then a reload keeps counting right, and the link after it
    // by did: the harness takes an address ending in .social for a missing file
    await page.goto(`${s.origin}${PERSON}`);
    await page.locator('[data-follow]').click();
    await until(page, 'feature_followed');
    await until(page, 'page_person');
    await page.reload();
    await until(page, 'page_person', 2);
    await page.waitForSelector('[data-follow]');
    await page.locator('.wordmark').first().click();
    await page.waitForFunction(() => !location.pathname.startsWith('/u/'));
    all = await counted(page);
    assert.ok((all.page_trending ?? 0) + (all.page_board ?? 0) >= 2, `the first link after a reload counts: ${JSON.stringify(all)}`);

    // Back is a screen and not a move
    const moves = only(all, 'nav_');
    await page.goBack();
    await until(page, 'page_person', 3);
    assert.deepEqual(only(await counted(page), 'nav_'), moves);

    // a shared link, a view, a skin
    await page.goto(`${s.origin}/share?url=${encodeURIComponent('https://bsky.app/profile/did:plc:root/post/root')}`);
    await page.waitForSelector('.comment');
    await until(page, 'feature_opened_shared_link');
    await page.locator('.masthead select[data-view-select]').selectOption('gram');
    await until(page, 'feature_gram_view');
    await page.locator('.masthead select[data-view-select]').selectOption('chirp');
    await until(page, 'feature_chirp_view');
    await page.locator('.masthead select[data-view-select]').selectOption('forum');
    await page.locator('.themetoggle').click();
    await until(page, 'feature_changed_skin');
    all = await counted(page);
    assert.deepEqual([all.feature_opened_shared_link, all.feature_gram_view, all.feature_chirp_view], [1, 1, 1]);

    // the page: through the drawer, this visit included
    await page.locator('.navburger').click();
    await page.locator('nav.nav a[href="/usage"]').click();
    await page.waitForSelector('[data-usage] .tally-panel');
    await page.waitForFunction(() => /"page_usage": 1|page_usage\s+logged 1/.test(document.querySelector('[data-usage]').innerText)); // counted after it was drawn
    assert.equal(await page.locator('nav.nav [aria-current="page"]').getAttribute('href'), '/usage');
    const words = await page.locator('[data-usage]').innerText();
    for (const name of ['feature_liked', 'feature_saved', 'feature_replied', 'feature_followed']) assert.match(words, new RegExp(name), name);
    assert.match(words, /logged/i);
    // the introduction leaves out neither the once-a-day counts nor a browser that asks for no sharing
    assert.match(words, /and, once a day, roughly where in the world and on what kind of browser and device\./);
    assert.match(words, /Sharing is on unless your browser asks sites not to share your data, or you turn it off here\./);
    assert.doesNotMatch(words, /tally\.croft\.ing/);

    // nothing kept has content in it
    const kept = JSON.stringify([await stored(page), await page.evaluate(() => ({ ...sessionStorage }))]);
    const tallyOnly = JSON.stringify(await stored(page));
    assert.match(kept, /tally:forage/);
    assert.doesNotMatch(tallyOnly, /QUICHE|quietcartographer|did:plc|at:\/\/|whats-hot|\/p\?|3new/);
    assert.deepEqual(s.blockedExternals().filter((u) => u.includes('tally')), [], 'and nothing was sent');

    // it fits, in every skin
    await page.setViewportSize({ width: 320, height: 700 });
    const inset = await page.evaluate(() => Math.min(...[...document.querySelectorAll('[data-usage] h1, [data-usage] p')].map((e) => e.getBoundingClientRect().left)));
    assert.ok(inset >= 8, `the words keep off the screen's edge (${inset}px)`);
    for (const skin of Object.keys(SKINS)) {
      await page.evaluate(async (id) => { const m = await import('/js/skins.js'); m.setSkin(id); }, skin);
      await page.waitForFunction((id) => { const l = document.getElementById('skin-sheet'); return id === 'default' || (l?.sheet && l.href.endsWith(`/${id}.css`)); }, skin);
      const wide = await page.evaluate(() => [...document.querySelectorAll('[data-usage] *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length);
      assert.equal(wide, 0, `${skin}: nothing runs off a 320px screen`);
      const found = await new AxeBuilder({ page }).include('[data-usage]').analyze();
      assert.deepEqual(found.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${v.id}: ${v.nodes[0].target}`), [], skin);
    }

    // off stays off
    await page.locator('[data-tally="sharing-toggle"]').click();
    await page.reload();
    await page.waitForSelector('[data-usage] .tally-panel');
    assert.match(await page.locator('[data-usage]').innerText(), /Sharing is off because you turned it off/);
    assert.deepEqual(await s.shimMisses(), []);
  } finally { await s.close(); }

  // a guest: `/` is Trending once it is known that nobody is signed in, and a board is timed
  // (its feed is slow, so nothing redraws the board after the posts land)
  const SLOW = "{ const f = window.fetch; window.fetch = async (u, i) => { if (String(u?.url ?? u).includes('getFeed?')) await new Promise((r) => setTimeout(r, 1200)); return f(u, i); }; }";
  const guest = await scenario('first-visit', { doors: true, mode: 'bluesky', initScripts: [SLOW], responses: RESPONSES });
  try {
    const { page } = guest;
    await page.goto(`${guest.origin}/`);
    await until(page, 'page_trending');
    await page.goto(`${guest.origin}/f/whats-hot`);
    await page.waitForSelector('.postrow');
    await until(page, 'page_board');
    const all = await counted(page);
    assert.equal(Object.values(only(all, 'time_board')).reduce((a, b) => a + b, 0), 1, JSON.stringify(all));
    assert.ok(!all.time_board__le_250 && !all.time_board__le_500 && !all.time_board__le_1000, `timed to the posts, not to the empty frame: ${JSON.stringify(all)}`);
  } finally { await guest.close(); }

  // a reader coming back to `/` is moved to their own board, and never looks like a Trending visit
  const back = await scenario('first-visit', { doors: true, mode: 'bluesky', responses: { ...WRITES, ...RESPONSES },
    initScripts: [FAKE_SIGNED_IN, "try { localStorage.setItem('forage.lastboard', 'whats-hot'); } catch {}"] });
  try {
    const { page } = back;
    await page.goto(`${back.origin}/`);
    await page.waitForSelector('.postrow');
    await until(page, 'page_board');
    assert.deepEqual(only(await counted(page), 'page_'), { page_board: 1 });
  } finally { await back.close(); }

  const box = await scenario('seeded', { doors: true });
  try {
    const { page } = box;
    await page.goto(`${box.origin}/about`);
    await page.waitForSelector('.devbar');
    await page.locator('.themetoggle').click();
    await page.goto(`${box.origin}/usage`);
    await page.waitForSelector('.main');
    assert.equal(await page.locator('.tally-panel').count(), 0, 'the sandbox has no Usage data page');
    await page.waitForTimeout(500);
    assert.deepEqual(await stored(page), {}, 'and keeps no count');
  } finally { await box.close(); }
}
