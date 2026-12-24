// View modes (plan 2026-09-14-plan-clips, Phase 3; invariant 6b): a board
// shown as a reel and the dropdown that chooses it. What a frame looks like and does is
// e2e/gram.workflow.mjs's.
//
// What the frames on plans/mocks/clips.html claim, held here:
//   1. the View dropdown stands in the top bar, signed in and out, on every board
//   2. Gram frames every post of the board, in the board's order; with the type on Video
//      exactly its videos, and on Photo exactly its picture posts
//   3. every frame carries the post's own row — the actions a row has — and
//      the media is drawn ONCE (the frame, not the row again)
//   4. exactly one frame is active as the reel scrolls
//   5. choosing Forum on the dropdown returns to the rows and the choice is remembered (the key)
//   6. a board with none of the type is an honest empty reel with the way back
//   7. with autoplay off, nothing leaves the page (and a mounted player LOOPS — an ended
//      clip starts again, owner 2026-09-25) for a frame that a row would
//      not have fetched; with it on (the default), the frame on screen mounts a
//      MUTED player and only that frame does; a labeled frame is veiled and
//      never plays
//   8. at a people-scope (Follows) the reel is the scope's people: one ask per
//      member with the type's filter, a wave at a time, the count line naming
//      the source; reaching the last frame asks for the next wave. All and Text ask nobody:
//      they are the board's own posts
//   9. a picture with alt text says so with its ALT badge
//  11. Phase 6: with the Beta switch on, a people-scope reel reads its members' clips
//      from their DATA SERVERS (listRecords, raw records, URLs derived from blob cids),
//      never the AppView's author feed; counts and labels are hydrated from the AppView
//      when it answers, and the count line says so when it does not
//  10. a Default view setting on the account page, forum unless chosen; a fresh
//      visit opens in the default and the dropdown's choice lasts the visit
import assert from 'node:assert/strict';
import { scenario } from './harness/scenario.mjs';
import { FAKE_SIGNED_IN } from './harness/mock-thread.mjs';
import { RESPONSES, PEOPLE_RESPONSES, PDS_RESPONSES, PDS_RESPONSES_DOWN, PDS_CLIP_URIS, PDS_PLAYLIST, BETA_ON, BOARD_PATH, FEED, CLIP_URIS, GRAM_URIS, FOL_WAVE_ONE, FOL_WAVE_TWO, LABELED, GRAPH, inMode, ofType, defaultMode, inScope, autoplay, HLS_DOUBLE } from './harness/mock-reel.mjs';

const frames = (page) => page.evaluate(() => [...document.querySelectorAll('.reel-item')].map((s) => s.dataset.post));
const active = (page) => page.evaluate(() => [...document.querySelectorAll('.reel-item')].map((s) => s.dataset.active));

export async function run() {
  // ---- 1. the pill under the ring, signed out ------------------------------
  const guest = await scenario('first-visit', { mode: 'bluesky', responses: RESPONSES });
  await guest.page.setViewportSize({ width: 1280, height: 900 });
  await guest.page.goto(`${guest.origin}${BOARD_PATH}`);
  await guest.page.waitForSelector('.postrow', { timeout: 15000 });
  // D7 (owner, 2026-09-21): a dropdown in the top bar — the sort bar's dressing —
  // not a pill in the nav; the ring pill stays alone in the nav
  const sel = guest.page.locator('.masthead select[data-view-select]');
  assert.equal(await sel.count(), 1, 'guest: the View dropdown is in the top bar');
  // and the bar is still ONE ROW at phone widths with it (4j's measurement: 61px
  // one row, 113px two — the v5 capture at 390px showed two). A GUEST at 320px
  // wraps on main already (the Sign in link is the 44px the bar does not have),
  // so the guest claim is 360 and 390; the signed-in bar is measured at all three
  // further down.
  for (const w of [360, 390]) {
    await guest.page.setViewportSize({ width: w, height: 844 });
    await guest.page.waitForTimeout(150);
    const h = await guest.page.evaluate(() => document.querySelector('.masthead').getBoundingClientRect().height);
    assert.ok(h <= 66, `the top bar is one row at ${w}px with the View dropdown in it (${h}px)`);
    const sw = await guest.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    assert.ok(sw, `no horizontal overflow at ${w}px`);
  }
  await guest.page.setViewportSize({ width: 1280, height: 900 });
  assert.equal(await guest.page.locator('nav.nav [data-view-pill], nav.nav [data-view-select]').count(), 0, 'and not in the nav');
  assert.deepEqual(await sel.evaluate((s) => [...s.options].map((o) => o.textContent)), ['Forum', 'Chirp', 'Gram']);
  assert.equal(await sel.evaluate((s) => s.disabled), false, 'guest: live');
  // choosing Gram repaints the board as a reel, no navigation
  await sel.selectOption('gram');
  await guest.page.waitForSelector('.reel', { timeout: 10000 });
  assert.deepEqual(await frames(guest.page), FEED.feed.map((it) => it.post.uri), 'guest reel: every post, in the board’s order');
  await guest.page.locator('.reel [data-type-select]').selectOption('video');
  assert.deepEqual(await frames(guest.page), CLIP_URIS, 'and its videos, chosen over the frames');
  assert.equal(await guest.page.evaluate(() => sessionStorage.getItem('forage.view')), 'gram', 'the choice is written — for this visit');
  assert.equal(await guest.page.evaluate(() => localStorage.getItem('forage.viewdefault')), null, 'and does not become the default');
  await guest.close();

  // ---- 2–5. signed in, arriving in Gram, on Video -------------------------------
  const s = await scenario('first-visit', { mode: 'bluesky', initScripts: [FAKE_SIGNED_IN, inMode('gram'), ofType('video'), autoplay(false), HLS_DOUBLE], responses: RESPONSES });
  await s.page.setViewportSize({ width: 390, height: 844 });
  await s.page.goto(`${s.origin}${BOARD_PATH}`);
  await s.page.waitForSelector('.reel[data-reel="gram"]', { timeout: 15000 });
  assert.deepEqual(await frames(s.page), CLIP_URIS, 'exactly the videos');
  // the signed-in bar is one row at every phone width with the dropdown in it
  for (const w of [320, 360, 390]) {
    await s.page.setViewportSize({ width: w, height: 844 });
    await s.page.waitForTimeout(150);
    const h = await s.page.evaluate(() => document.querySelector('.masthead').getBoundingClientRect().height);
    assert.ok(h <= 66, `signed in, the top bar is one row at ${w}px with the View dropdown in it (${h}px)`);
  }
  await s.page.setViewportSize({ width: 390, height: 844 });
  await s.page.waitForTimeout(150);
  // arriving in a mode lands ON the reel: its top sits under the masthead, and
  // the first frame's row — the actions — is on screen, not below the fold
  await s.page.waitForFunction(() => Math.abs(document.querySelector('.reel').getBoundingClientRect().top - 61) < 2, null, { timeout: 5000 });
  const fold = await s.page.evaluate(() => ({ h: innerHeight, rowBottom: document.querySelector('.reel-item .reel-row').getBoundingClientRect().bottom }));
  assert.ok(fold.rowBottom <= fold.h + 1, `the first frame's row is on screen (${fold.rowBottom} vs ${fold.h})`);
  // 3: each frame = one stage above, one compact row with the actions below, no second picture in the row
  const shape = await s.page.evaluate(() => [...document.querySelectorAll('.reel-item')].map((it) => ({
    stages: it.querySelectorAll('.reel-stage [data-stage="video"]').length,
    rowStages: it.querySelectorAll('.reel-row [data-stage]').length,
    actions: it.querySelectorAll('.reel-row .postrow .actions').length,
    compact: !!it.querySelector('.reel-row .postrow.compact'),
  })));
  for (const f of shape) assert.deepEqual(f, { stages: 1, rowStages: 0, actions: 1, compact: true }, `a frame is one stage under one compact row with its actions: ${JSON.stringify(f)}`);
  // the count line is honest about the loaded window
  // no counter over the picture (owner, 2026-12-22); the numbers are on the reel
  assert.equal(await s.page.locator('.reel').getAttribute('data-reel-frames'), '3');
  assert.equal(await s.page.locator('#main').getByText(/loaded posts/).count(), 0, 'nothing reads "N of M loaded posts"');
  // 4: one active frame, and it follows the scroll
  await s.page.waitForFunction(() => document.querySelectorAll('.reel-item[data-active="1"]').length === 1, null, { timeout: 5000 });
  assert.deepEqual(await active(s.page), ['1', '0', '0'], 'the first frame is active on arrival');
  await s.page.evaluate(() => { const r = document.querySelector('.reel'); r.scrollTop = r.clientHeight * 1; });
  await s.page.waitForFunction(() => document.querySelector('.reel-item:nth-of-type(2)')?.dataset.active === '1', null, { timeout: 5000 });
  assert.deepEqual(await active(s.page), ['0', '1', '0'], 'scrolling one screen moves the active frame');
  // 7 (autoplay off): no player was mounted and the playlist host was never asked
  assert.equal(await s.page.locator('.reel-item video').count(), 0, 'autoplay off: no <video> before a press');
  assert.deepEqual(await s.page.evaluate(() => window.__hlsSources), [], 'autoplay off: no playlist asked for');
  assert.deepEqual(s.blockedExternals().filter((u) => u.includes('video.cdn.test')), [], 'no playlist is fetched for a frame before a press');
  // 5: Forum on the dropdown returns to rows and remembers; the reel carries no exit of its own
  assert.equal(await s.page.locator('.reel-exit').count(), 0, 'no exit on the reel — the dropdown is always on screen');
  assert.equal(await s.page.locator('.masthead select[data-view-select]').evaluate((x) => x.value), 'gram', 'the dropdown shows the mode');
  await s.page.locator('.masthead select[data-view-select]').selectOption('forum');
  await s.page.waitForSelector('.postrow', { timeout: 10000 });
  assert.equal(await s.page.locator('.reel').count(), 0, 'Forum: the rows are back');
  assert.equal(await s.page.evaluate(() => sessionStorage.getItem('forage.view')), 'forum');
  await s.close();

  // ---- 2. on Photo: the picture posts, the carousel intact -----------------
  const g = await scenario('first-visit', { mode: 'bluesky', initScripts: [FAKE_SIGNED_IN, inMode('gram'), ofType('photo')], responses: RESPONSES });
  await g.page.setViewportSize({ width: 390, height: 844 });
  await g.page.goto(`${g.origin}${BOARD_PATH}`);
  await g.page.waitForSelector('.reel[data-reel="gram"]', { timeout: 15000 });
  assert.deepEqual(await frames(g.page), GRAM_URIS, 'exactly the picture posts');
  const gramShape = await g.page.evaluate(() => [...document.querySelectorAll('.reel-item')].map((it) => ({
    stage: it.querySelectorAll('.reel-stage .stage[data-stage="images"]').length,
    carousel: !!it.querySelector('.reel-stage .stage.carousel'),
  })));
  assert.deepEqual(gramShape, [{ stage: 1, carousel: false }, { stage: 1, carousel: true }], 'a single picture is a stage; four fold into the carousel, as on a row');
  assert.equal(await g.page.locator('.reel').getAttribute('data-reel-frames'), '2');
  assert.equal(await g.page.locator('#main').getByText(/loaded posts/).count(), 0);
  // 9: the picture is the whole frame; the words about it are behind its ALT badge
  // (e2e/board-actions.workflow.mjs holds that it fills the frame)
  assert.equal(await g.page.locator('.reel-item .stage-alt').first().textContent(), 'ALT');
  assert.equal(await g.page.locator('.reel-item .alt-caption').count(), 0);
  await g.close();

  // ---- 6. a board with no videos is an honest empty reel ---------------------
  const textOnly = { feed: RESPONSES.getFeed.feed.filter((it) => !it.post.embed) };
  const e = await scenario('first-visit', { mode: 'bluesky', initScripts: [inMode('gram'), ofType('video')], responses: { ...RESPONSES, 'getFeed?': textOnly, 'getFeed': textOnly } });
  await e.page.setViewportSize({ width: 390, height: 844 });
  await e.page.goto(`${e.origin}${BOARD_PATH}`);
  await e.page.waitForSelector('.reel-empty', { timeout: 15000 });
  assert.match(await e.page.locator('.reel-empty').textContent(), /None in the loaded posts/);
  assert.ok(await e.page.locator('.reel').evaluate((r) => r.offsetHeight < 300), 'and is not a black screen over More');
  assert.equal(await e.page.locator('.masthead select[data-view-select]').count(), 1, 'the way back is still on screen');
  await e.close();

  // ---- 7: nothing plays while the account settles. The first board is drawn before the session is known. Here
  // its posts land just AFTER, while the account's settings are still on their way. At World the guest's reel is
  // on the page for that long, and used to play its first clip before the account's mutes and blocks were in
  // (stopped a publish, 2026-12-24). At Follows a board waits for its ring, so there is no reel yet to play.
  const LATE = `(() => {
    const real = window.fetch; let signedIn; const known = new Promise((r) => { signedIn = r; });
    window.__settling = false;
    window.fetch = async (input, init) => {
      const url = String(input?.url ?? input);
      if (/getPreferences|getFollows|getFollowers|getProfile/.test(url)) { window.__settling = true; signedIn(); await new Promise((r) => { (window.__settle ??= []).push(r); }); }
      if (/getFeed\\?/.test(url)) await known;
      return real(input, init);
    };
  })();`;
  for (const [ring, during] of [['world', CLIP_URIS], ['fol', []]]) {
    const late = await scenario('first-visit', { mode: 'bluesky', initScripts: [FAKE_SIGNED_IN, inMode('gram'), ofType('video'), inScope(ring), HLS_DOUBLE, LATE], responses: PEOPLE_RESPONSES });
    await late.page.setViewportSize({ width: 390, height: 844 });
    await late.page.goto(`${late.origin}${BOARD_PATH}`);
    await late.page.waitForFunction(() => window.__settling, null, { timeout: 15000 });
    if (during.length) await late.page.waitForSelector('.reel-item[data-active="1"]', { timeout: 15000 });
    await late.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 300))));
    assert.deepEqual(await frames(late.page), during, `${ring}: what is on the page while the account settles`);
    assert.deepEqual(await late.page.evaluate(() => window.__hlsSources), [], `${ring}: no clip plays before the account has settled`);
    await late.page.evaluate(() => { const go = () => { for (const r of window.__settle.splice(0)) r(); }; go(); setInterval(go, 20); });
    if (ring === 'world') await late.page.waitForSelector('.reel-item[data-active="1"] video[data-muted="1"]', { timeout: 10000 });
    else await late.page.waitForFunction(() => /^Follows · none of/.test(document.querySelector('[data-ring-line]')?.textContent ?? ''), null, { timeout: 10000 });
    assert.deepEqual(await frames(late.page), during, `${ring}: then it is what the reader's ring lets through`);
    assert.equal(await late.page.evaluate(() => window.__hlsSources.length), ring === 'world' ? 1 : 0, `${ring}: and only the first of those plays`);
    await late.close();
  }

  // a ring that lands in the same frame as the posts still leaves the reader on the first of them
  const SAME_FRAME = `new MutationObserver((_, o) => { const stop = document.querySelector('[data-board-ring] [data-scope="fol"]');
    if (!stop || stop.disabled || !document.querySelector('.reel-item')) return; o.disconnect(); stop.click(); }).observe(document, { childList: true, subtree: true });`;
  const both = await scenario('first-visit', { mode: 'bluesky', initScripts: [FAKE_SIGNED_IN, `localStorage.setItem('forage.accounts', JSON.stringify([{ did: 'did:plc:me', handle: 'me.test' }]));`, inMode('gram'), ofType('video'), HLS_DOUBLE, SAME_FRAME], responses: { ...PEOPLE_RESPONSES, 'getFollows': { follows: FEED.feed.map((f) => f.post.author) } } });
  await both.page.setViewportSize({ width: 390, height: 844 });
  await both.page.goto(`${both.origin}${BOARD_PATH}`);
  await both.page.waitForFunction(() => /^Follows ·/.test(document.querySelector('[data-ring-line]')?.textContent ?? ''), null, { timeout: 15000 });
  await both.page.waitForTimeout(300);
  assert.equal(await both.page.locator('.reel-item[data-active="1"]').count(), 1, 'the first frame is the screen, not the bar above it');
  await both.close();

  // ---- 7 (autoplay on, the default): the frame on screen plays, muted; the veil never does
  // Following and a mix are about people, so at Follows their reel is the people
  const a = await scenario('first-visit', { mode: 'bluesky', initScripts: [FAKE_SIGNED_IN, inMode('gram'), ofType('video'), inScope('fol'), HLS_DOUBLE], responses: { ...PEOPLE_RESPONSES, 'getTimeline': { feed: [] } } });
  await a.page.setViewportSize({ width: 390, height: 844 });
  await a.page.goto(`${a.origin}/f/following`);
  await a.page.waitForSelector('.reel[data-reel="gram"]', { timeout: 15000 });
  // 8: the people-scope reel — the first wave, dealt across people
  assert.deepEqual(await frames(a.page), FOL_WAVE_ONE, 'Follows: the scope\u2019s people, one frame per person per round');
  assert.equal(await a.page.locator('.reel-origin').textContent(), 'From 11 people you follow', 'the line names the source (ten follows and me)');
  const asks = () => a.page.evaluate(() => window.__shimHits.filter((h) => h.url.includes('getAuthorFeed')).map((h) => new URL(h.url).searchParams.get('actor')));
  const wave1 = await asks();
  assert.equal(wave1.length, 8, 'one wave: eight asks, not eleven');
  assert.ok(await a.page.evaluate(() => window.__shimHits.filter((h) => h.url.includes('getAuthorFeed')).every((h) => h.url.includes('filter=posts_with_video'))), 'every ask carries the video filter');
  assert.ok([7, 8, 9].every((i) => !wave1.includes(GRAPH.follows[i])), 'the eighth, ninth and tenth follows wait for the next wave');
  // 7: the active frame mounted a muted player; only it
  await a.page.waitForSelector('.reel-item[data-active="1"] video[data-muted="1"]', { timeout: 5000 });
  assert.equal(await a.page.locator('.reel-item video').count(), 1, 'exactly one player on the page');
  assert.equal(await a.page.evaluate(() => document.querySelector('.reel-item[data-active="1"] video').muted), true, 'muted');
  // owner, 2026-09-25 (after the device look found an ended clip sitting at its last frame):
  // in Gram a video that ends starts again — the browser's own loop, no timer of ours
  assert.equal(await a.page.evaluate(() => document.querySelector('.reel-item[data-active="1"] video').loop), true, 'the reel\u2019s player loops');
  const playlists = await a.page.evaluate(() => window.__hlsSources);
  assert.equal(playlists.length, 1, `the active frame’s playlist, and no other: ${playlists.join(' ')}`);
  // the labeled frame is veiled and does not play when it becomes active
  const veilIndex = FOL_WAVE_ONE.indexOf(LABELED.uri);
  assert.ok(veilIndex > 0);
  await a.page.evaluate((i) => { const r = document.querySelector('.reel'); r.scrollTop = r.clientHeight * i; }, veilIndex);
  await a.page.waitForFunction((uri) => document.querySelector(`.reel-item[data-post="${uri}"]`)?.dataset.active === '1', LABELED.uri, { timeout: 5000 });
  const veil = a.page.locator(`.reel-item[data-post="${LABELED.uri}"] .reel-veil`);
  assert.equal(await veil.count(), 1, 'the labeled frame is veiled');
  assert.equal(await veil.evaluate((d) => d.open), false, 'closed until pressed');
  assert.match(await veil.locator('summary').textContent(), /graphic-media/);
  assert.equal(await a.page.locator(`.reel-item[data-post="${LABELED.uri}"] video`).count(), 0, 'and it never mounted a player');
  assert.equal(await a.page.evaluate(() => [...document.querySelectorAll('.reel-item video')].every((v) => v.paused || v.closest('[data-active="1"]'))), true, 'the frame that left is at rest');
  // 8: reaching the last frame is the ask for the next wave — the three unasked follows
  await a.page.evaluate((i) => { const r = document.querySelector('.reel'); r.scrollTop = r.clientHeight * i; }, FOL_WAVE_ONE.length - 1);
  await a.page.waitForFunction((n) => document.querySelectorAll('.reel-item').length === n, FOL_WAVE_ONE.length + FOL_WAVE_TWO.length, { timeout: 10000 });
  assert.deepEqual(await frames(a.page), [...FOL_WAVE_ONE, ...FOL_WAVE_TWO], 'the second wave appended, the first untouched');
  const wave2 = (await asks()).slice(wave1.length);
  assert.deepEqual(wave2.sort(), [GRAPH.follows[7], GRAPH.follows[8], GRAPH.follows[9]].sort(), 'the next wave asked exactly the three unasked follows (nobody had a cursor to continue)');
  assert.ok((await a.page.evaluate(() => localStorage.getItem('forage.media-posters'))).includes(GRAPH.follows[0]), 'who answered with a frame is remembered on this device');
  // another type is other people's posts: its own ask, and never the last type's frames
  const asked = async (words) => (await a.page.evaluate(() => window.__shimHits.map((h) => h.url))).filter((u) => u.includes(words)).length;
  await a.page.evaluate(() => { window.__sawVideo = false; new MutationObserver(() => {
    const p = document.querySelector('.reel')?.dataset; if (p?.type === 'photo' && document.querySelector('.reel [data-stage="video"]')) window.__sawVideo = true; }).observe(document.body, { childList: true, subtree: true }); });
  await a.page.locator('.reel [data-type-select]').selectOption('photo');
  await a.page.waitForFunction(() => window.__shimHits.some((h) => h.url.includes('posts_with_media')), null, { timeout: 5000 });
  await a.page.waitForFunction(() => document.querySelector('.reel')?.dataset.type === 'photo', null, { timeout: 5000 });
  assert.equal(await a.page.evaluate(() => window.__sawVideo), false, 'a video is never shown as a photo on the way');
  // none of the first eight has a photo: that is not the end while there are people left to ask
  assert.match(await a.page.locator('.reel-empty').textContent(), /None from the people asked so far\. More asks the next ones\./);
  const photoAsks = await asked('posts_with_media');
  await a.page.locator('[data-more-state="idle"] button').click();
  await a.page.waitForSelector('[data-more-state="end"]');
  assert.equal(await asked('posts_with_media') - photoAsks, 3, 'More asked the other three');
  assert.match(await a.page.locator('.reel-empty').textContent(), /None from the people asked\./);
  const people = await asked('getAuthorFeed');
  for (const type of ['text', 'all']) {
    await a.page.locator('.sortbar [data-type-select]').selectOption(type);
    // this board's own posts, and it has none
    await a.page.locator('#main').getByText('This source returned no posts.').waitFor({ timeout: 5000 });
    assert.equal(await a.page.locator('.reel-origin').count(), 0, `${type}: no line about people`);
  }
  assert.equal(await asked('getAuthorFeed'), people, 'All and Text ask nobody');
  await a.close();

  // a feed at Follows is still that feed, through the ring: nobody's own posts are asked for
  const own = await scenario('first-visit', { mode: 'bluesky', initScripts: [FAKE_SIGNED_IN, inMode('gram'), ofType('video'), HLS_DOUBLE, autoplay(false)], responses: PEOPLE_RESPONSES });
  await own.page.setViewportSize({ width: 390, height: 844 });
  await own.page.goto(`${own.origin}${BOARD_PATH}`);
  await own.page.waitForSelector('.reel-item', { timeout: 15000 });
  const atWorld = await frames(own.page);
  await own.page.locator('[data-board-ring] [data-scope="fol"]').evaluate((i) => i.click());
  await own.page.waitForFunction(() => /^Follows/.test(document.querySelector('[data-ring-line]').textContent), null, { timeout: 5000 });
  const atFollows = await frames(own.page);
  assert.ok(atFollows.length < atWorld.length && atFollows.every((f) => atWorld.includes(f)), `the feed\u2019s own frames, fewer (${atFollows.length} of ${atWorld.length})`);
  assert.equal(await own.page.locator('.reel-origin').count(), 0, 'and it does not say they came from people');
  assert.ok(!(await own.page.evaluate(() => window.__shimHits.map((h) => h.url))).some((u) => u.includes('getAuthorFeed')));
  await own.close();

  // ---- 10. the default (owner, 2026-09-21): a setting on the account page ----
  const d = await scenario('first-visit', { mode: 'bluesky', initScripts: [FAKE_SIGNED_IN, defaultMode('gram')], responses: RESPONSES });
  await d.page.setViewportSize({ width: 390, height: 844 });
  await d.page.goto(`${d.origin}${BOARD_PATH}`);
  await d.page.waitForSelector('.reel[data-reel="gram"]', { timeout: 15000 });
  assert.equal(await d.page.locator('.masthead select[data-view-select]').evaluate((x) => x.value), 'gram', 'a fresh visit opens in the default, and the dropdown says so');
  await d.page.goto(`${d.origin}/me`);
  const pref = d.page.locator('select[data-view-default]');
  await pref.waitFor({ timeout: 15000 });
  assert.equal(await pref.evaluate((x) => x.value), 'gram', 'the account page shows the default');
  await pref.selectOption('forum');
  assert.equal(await d.page.evaluate(() => localStorage.getItem('forage.viewdefault')), 'forum', 'choosing writes the device preference');
  await d.close();
  // and with nothing chosen anywhere, forum
  const f = await scenario('first-visit', { mode: 'bluesky', initScripts: [FAKE_SIGNED_IN], responses: RESPONSES });
  await f.page.goto(`${f.origin}/me`);
  await f.page.locator('select[data-view-default]').waitFor({ timeout: 15000 });
  assert.equal(await f.page.locator('select[data-view-default]').evaluate((x) => x.value), 'forum', 'forum by default');
  await f.close();

  // ---- 11. Phase 6: the data servers as the source (owner, 2026-09-25) ----
  for (const [label, responses] of [['hydrated', PDS_RESPONSES], ['appview down', PDS_RESPONSES_DOWN]]) {
    const b = await scenario('first-visit', { mode: 'bluesky', initScripts: [FAKE_SIGNED_IN, inMode('gram'), ofType('video'), inScope('fol'), BETA_ON, HLS_DOUBLE, autoplay(false)], responses });
    await b.page.setViewportSize({ width: 390, height: 844 });
    await b.page.goto(`${b.origin}/f/following`);
    await b.page.waitForSelector('.reel[data-reel="gram"]', { timeout: 20000 });
    await b.page.waitForFunction(() => document.querySelectorAll('.reel-item').length >= 2, null, { timeout: 15000 });
    const hits = await b.page.evaluate(() => window.__shimHits.map((h) => h.url));
    assert.ok(hits.some((u) => u.includes('listRecords') && u.includes('collection=app.bsky.feed.post')), `${label}: the members' posts were listed on their data servers`);
    assert.ok(!hits.some((u) => u.includes('getAuthorFeed')), `${label}: the AppView's author feed was never asked`);
    assert.deepEqual((await frames(b.page)).sort(), [...PDS_CLIP_URIS].sort(), `${label}: exactly the members' clips, the text and picture posts dropped by the filter`);
    const pl = await b.page.evaluate((uri) => document.querySelector(`.reel-item[data-post="${uri}"] .stage[data-stage="video"]`)?.closest('.reel-item') ? 'stage' : 'none', PDS_CLIP_URIS[0]);
    assert.equal(pl, 'stage', `${label}: the derived clip has its stage`);
    const line = await b.page.locator('.reel-origin').textContent();
    assert.match(line, /from their data servers/, `${label}: the count line says where the frames were read (${line})`);
    if (label === 'hydrated') {
      assert.ok(hits.some((u) => u.includes('getPosts')), 'counts were asked of the AppView');
      assert.ok(!/no counts/.test(line), `hydrated: no caveat on the line (${line})`);
      const likes = await b.page.locator(`.reel-item[data-post="${PDS_CLIP_URIS[0]}"] .reel-row .actions`).textContent();
      assert.match(likes, /42/, `hydrated: the AppView's like count reached the row (${likes.replace(/\s+/g, ' ')})`);
    } else {
      assert.match(line, /no counts or labels: the network.s view did not answer/, `down: the line says the counts are unknown (${line})`);
      const acts = await b.page.locator(`.reel-item[data-post="${PDS_CLIP_URIS[0]}"] .reel-row .actions`).textContent();
      assert.ok(/\u2013/.test(acts) && !/\b0\b/.test(acts), `down: the row's counts read as unknown, never zero (${acts.replace(/\s+/g, ' ')})`);
    }
    // the press mounts the DERIVED playlist — the record's blob cid on the network's video host
    await b.page.locator(`.reel-item[data-post="${PDS_CLIP_URIS[0]}"] [data-play]`).click();
    await b.page.waitForSelector(`.reel-item[data-post="${PDS_CLIP_URIS[0]}"] video`, { timeout: 5000 });
    assert.deepEqual(await b.page.evaluate(() => window.__hlsSources), [PDS_PLAYLIST], `${label}: the playlist is derived from the blob cid`);
    await b.close();
  }
}
