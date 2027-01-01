// What a reader does to a row holds, and a reel stops when there is nothing more to find
// (plan 2026-12-23-plan-formats-and-types, phase 0). Each of these was wrong on the live site.
//
//   1. a reel that finds nothing new asks once and then waits for a press
//   2. "Hide for me" takes the post off the board, a repaint does not bring it back, and the
//      account page can, as the message says
//   3. deleting your own post does the same
//   4. a like stands after a repaint, so the next press takes it back and never writes a second
//   5. the replies control in a reel opens the thread
//   6. a view that was left behind does not stop the reel that replaced it
//   7. a photo in Gram fills its frame, whatever the alt-text setting
import assert from 'node:assert/strict';
import { scenario } from './harness/scenario.mjs';
import { redrawn } from './harness/redraw.mjs';
import { RESPONSES as MIX, FAKE_SIGNED_IN } from './harness/mock-mix.mjs';
import { RESPONSES as REEL, PEOPLE_RESPONSES, FEED, CLIP_URIS, BOARD_PATH, inMode, ofType, inScope, autoplay, HLS_DOUBLE } from './harness/mock-reel.mjs';

const AT = '2026-08-26T10:00:00Z';
const post = (page, n, did = 'did:plc:friend', handle = 'friend.test') => ({ post: {
  uri: `at://${did}/app.bsky.feed.post/${page}${n}`, cid: `cid-${page}${n}`, author: { did, handle },
  record: { text: `${page} post ${n}`, createdAt: AT }, indexedAt: AT, replyCount: 3, repostCount: 0, likeCount: 5 } });
const page = (name, count, cursor, extra = []) => ({ feed: [...extra, ...Array.from({ length: count }, (_, i) => post(name, i))], ...(cursor ? { cursor } : {}) });
const mixOf = (first, rest = {}) => ({ ...rest, ...MIX, getTimeline: first, getFeed: { feed: [] },
  ...Object.fromEntries(Object.keys(MIX).filter((k) => k.startsWith('getFeed?')).map((k) => [k, { feed: [] }])) });
const row = (p, id) => p.locator(`.postrow[data-uri$="/${id}"]`);
const writes = (p, verb) => p.evaluate((v) => window.__shimHits.filter((h) => h.url.includes(v)).length, verb);
const more = async (p, id) => { await p.locator('[data-more-state] button').click(); await row(p, id).waitFor(); };
const clip = FEED.feed.find((it) => it.post.uri === CLIP_URIS[0]);

async function onMix(responses, scripts, fn) {
  const s = await scenario('first-visit', { doors: true, mode: 'bluesky', initScripts: [FAKE_SIGNED_IN, ...scripts], responses });
  try {
    await s.page.setViewportSize({ width: 390, height: 844 });
    await s.page.goto(`${s.origin}/m/home`);
    await s.page.waitForSelector('.postrow', { timeout: 15000 });
    await s.page.waitForTimeout(400); // the sign-in repaints have landed
    await fn(s.page, s);
  } finally { await s.close(); }
}

async function reelStops() {
  // one clip, then text without end
  const pages = Object.fromEntries(Array.from({ length: 40 }, (_, i) => 40 - i).map((n) => [`cursor=k${n}z`, page(`t${n}x`, 3, `k${n + 1}z`)]));
  const first = { feed: [clip], cursor: 'k1z' };
  const s = await scenario('first-visit', { mode: 'bluesky', initScripts: [FAKE_SIGNED_IN, inMode('gram'), ofType('video'), autoplay(false), HLS_DOUBLE],
    responses: { ...pages, ...REEL, 'getFeed?': first, getFeed: first } });
  try {
    const { page: p } = s;
    const asked = () => p.evaluate(() => window.__shimHits.filter((h) => /cursor=k\d+z/.test(h.url)).length);
    await p.goto(`${s.origin}${BOARD_PATH}`);
    await p.waitForSelector('.reel-item');
    await p.waitForTimeout(1500);
    const settled = await asked();
    assert.ok(settled <= 12, `an untouched reel looks a little way ahead and stops, not ${settled} pages`);
    await p.waitForTimeout(700);
    assert.equal(await asked(), settled, 'and is still stopped');
    await p.locator('[data-more-state] button').click();
    await p.waitForFunction((n) => window.__shimHits.filter((h) => /cursor=k\d+z/.test(h.url)).length > n, settled);
  } finally { await s.close(); }
}

async function hidden() {
  await onMix(mixOf(page('first', 5, 'p2'), { 'cursor=p2': page('second', 4) }), [], async (p, s) => {
    await row(p, 'first0').locator('button.kebab').click();
    await p.getByRole('menuitem', { name: 'Hide for me', exact: true }).click();
    await p.waitForTimeout(200);
    assert.equal(await row(p, 'first0').count(), 0, 'the hidden post leaves the board');
    assert.equal(await row(p, 'first1').count(), 1, 'and only that one');
    await more(p, 'second0');
    assert.equal(await row(p, 'first0').count(), 0, 'a repaint does not bring it back');
    await p.goto(`${s.origin}/me`);
    const show = p.locator('[data-unhide]');
    await show.waitFor();
    assert.match(await p.locator('[data-hidden-posts]').textContent(), /1 post hidden on this device/);
    await show.click();
    assert.equal(await p.locator('[data-hidden-posts]').count(), 0);
    await p.goto(`${s.origin}/m/home`);
    await row(p, 'first0').waitFor();
  });
}

async function deleted() {
  const mine = post('mine', 0, 'did:plc:me', 'me.test');
  await onMix(mixOf(page('first', 3, 'p2', [mine]), { 'cursor=p2': page('second', 4), deleteRecord: {} }), [], async (p) => {
    await row(p, 'mine0').locator('button.kebab').click();
    await p.getByRole('menuitem', { name: 'Delete post' }).click();
    await p.locator('[data-delete-confirm]').click();
    await row(p, 'mine0').waitFor({ state: 'detached' });
    await more(p, 'second0');
    assert.equal(await row(p, 'mine0').count(), 0, 'a repaint does not bring a deleted post back');
  });
}

async function liked() {
  await onMix(mixOf(page('first', 5, 'p2'), { 'cursor=p2': page('second', 4),
    createRecord: { uri: 'at://did:plc:me/app.bsky.feed.like/L1', cid: 'c' }, deleteRecord: {} }), [], async (p) => {
    const like = row(p, 'first0').locator('button[data-vote]');
    const reads = async () => [await like.getAttribute('aria-pressed'), await like.locator('.n').textContent()];
    await like.click();
    await p.waitForFunction(() => window.__shimHits.some((h) => h.url.includes('createRecord')));
    await more(p, 'second0');
    assert.deepEqual(await reads(), ['true', '6'], 'the like stands after a repaint');
    await like.click();
    await p.waitForFunction(() => window.__shimHits.some((h) => h.url.includes('deleteRecord')));
    assert.deepEqual([await writes(p, 'createRecord'), await writes(p, 'deleteRecord')], [1, 1], 'the second press takes it back');
    await redrawn(p, () => p.evaluate(async () => (await import('/js/router.js')).rerenderNow()));
    await row(p, 'second0').waitFor();
    assert.deepEqual(await reads(), ['false', '5'], 'and so does taking it back');
  });
}

async function threadLink() {
  const uri = clip.post.uri;
  await onMix(mixOf(page('first', 2, null, [clip]), { getPostThread: { thread: { $type: 'app.bsky.feed.defs#threadViewPost', post: clip.post, replies: [] } }, getQuotes: { posts: [] } }),
    [inMode('gram'), ofType('video'), autoplay(false), HLS_DOUBLE], async (p) => {
      const replies = p.locator('.reel-item .actions a.replies').first();
      assert.equal(await replies.getAttribute('href'), `/p?uri=${encodeURIComponent(uri)}`);
      // a press opens the thread in a sheet over the frame (plan 2027-01-01, phase 9); the href stays for a new tab
      await replies.click();
      await p.locator('dialog[data-thread-sheet][open]').getByText(clip.post.record.text.slice(0, 12)).first().waitFor();
      assert.equal(new URL(p.url()).pathname.startsWith('/p'), false, 'the address stays on the board');
    });
}

async function leftBehind() {
  const HOLD = `(() => { const answer = window.fetch.bind(window); let gate = Promise.resolve(), open;
    window.__hold = () => { gate = new Promise((r) => { open = r; }); }; window.__release = () => open();
    window.fetch = async (i, n) => { if (String(typeof i === 'string' ? i : i.url).includes('getAuthorFeed')) await gate; return answer(i, n); }; })()`;
  const s = await scenario('first-visit', { mode: 'bluesky', responses: PEOPLE_RESPONSES,
    initScripts: [FAKE_SIGNED_IN, inMode('gram'), ofType('video'), inScope('fol'), autoplay(false), HLS_DOUBLE, HOLD] });
  try {
    const { page: p } = s;
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(`${s.origin}/m/home`);
    await p.waitForSelector('.reel-item:nth-of-type(2)', { timeout: 15000 });
    await p.waitForTimeout(400);
    const pick = (v) => p.locator('.reel [data-type-select]').selectOption(v);
    await p.evaluate(() => window.__hold());
    await pick('photo'); // these people have not been asked for photos, so this one waits
    await p.waitForTimeout(200);
    await p.locator('[data-type-select]').first().selectOption('video');
    await p.waitForSelector('.reel[data-type="video"] .reel-item');
    const lands = async (i) => {
      await p.evaluate((n) => document.querySelectorAll('.reel-item')[n].scrollIntoView(), i);
      await p.waitForFunction((n) => document.querySelectorAll('.reel-item')[n].dataset.active === '1', i, { timeout: 3000 })
        .catch(() => assert.fail(`frame ${i + 1} is on screen and is not the active one`));
    };
    await lands(1);
    await p.evaluate(() => window.__release());
    await p.waitForTimeout(500);
    await lands(0);
    await lands(1);
  } finally { await s.close(); }
}

async function photoFills() {
  for (const setting of [null, 'on']) {
    const s = await scenario('first-visit', { mode: 'bluesky', responses: REEL,
      initScripts: [FAKE_SIGNED_IN, inMode('gram'), ofType('photo'), ...(setting ? [`localStorage.setItem('forage.alttext', '${setting}')`] : [])] });
    try {
      await s.page.setViewportSize({ width: 390, height: 844 });
      await s.page.goto(`${s.origin}${BOARD_PATH}`);
      await s.page.waitForSelector('.reel-item');
      await s.page.waitForTimeout(400);
      const f = await s.page.evaluate(() => { const i = document.querySelector('.reel-item'); return {
        frame: i.querySelector('.reel-stage').offsetHeight, picture: i.querySelector('.stage').offsetHeight, captions: i.querySelectorAll('.alt-caption').length }; });
      assert.ok(f.frame > 300 && f.picture >= f.frame - 2, `alt text ${setting ?? 'at its default'}: the picture is ${f.picture}px in a frame of ${f.frame}px`);
      assert.equal(f.captions, 0, 'the words about a picture are not written over it');
    } finally { await s.close(); }
  }
}

const CLAIMS = { reelStops, hidden, deleted, liked, threadLink, leftBehind, photoFills };
export async function run() {
  const only = process.env.CLAIM ? { [process.env.CLAIM]: CLAIMS[process.env.CLAIM] } : CLAIMS;
  for (const claim of Object.values(only)) await claim();
}
