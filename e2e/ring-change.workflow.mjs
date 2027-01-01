// What decides which posts a board may show — the reader's ring, and the mutes and
// blocks on their account — reaches the board already on screen (plan 2026-12-22,
// Phase 9). A page is filtered as it is fetched, so a board kept from before the change
// goes on showing what the change was meant to remove. The ring is asked as a board is
// drawn (plan 2026-12-24-plan-ring-on-the-board), so moving it asks the network nothing.
import assert from 'node:assert/strict';
import { scenario } from './harness/scenario.mjs';
import { RESPONSES as MIX, FAKE_SIGNED_IN } from './harness/mock-mix.mjs';

const FRIEND = { did: 'did:plc:friend', handle: 'friend.test' };
const STRANGER = { did: 'did:plc:stranger', handle: 'stranger.test' };
const WHEN = '2026-08-26T10:00:00Z';
const item = (author, n) => ({ post: {
  uri: `at://${author.did}/app.bsky.feed.post/${n}`, cid: `cid${n}`, author,
  record: { text: `post ${n}`, createdAt: WHEN }, indexedAt: WHEN, likeCount: 1, replyCount: 0, repostCount: 0 } });
const BOARD = { feed: [item(FRIEND, 'f1'), item(STRANGER, 's1'), item(FRIEND, 'f2'), item(STRANGER, 's2')] };
const FOLLOWS = { follows: [FRIEND] };
const FEED = '/f/whats-hot';
// a returning reader: this device has seen the account before
const KNOWN_HERE = `localStorage.setItem('forage.accounts', JSON.stringify([{ did: 'did:plc:me', handle: 'me.test' }]));`;
const STORED_FOLLOWS = `localStorage.setItem('forage.ringscope', 'fol');`;

const open = async (path, { init = [], responses = {} } = {}) => {
  const s = await scenario('first-visit', {
    mode: 'bluesky', root: process.env.ROOT, initScripts: [FAKE_SIGNED_IN, ...init],
    responses: { ...MIX, 'getTimeline': BOARD, 'getFeed': BOARD, 'getFollows': FOLLOWS, ...responses } });
  await s.page.setViewportSize({ width: 1280, height: 900 });
  await s.page.goto(`${s.origin}${path}`);
  await s.page.waitForSelector('.postrow');
  await s.page.waitForTimeout(500); // the account's settings and the stored ring have landed
  return s;
};
// a row's own post is the one its replies button opens; an earlier link may be its parent
const ids = (p) => p.evaluate(() => [...document.querySelectorAll('.postrow a.replies')]
  .map((a) => new URL(a.href).searchParams.get('uri').split('/').pop()).sort());
const asked = (p, method) => p.evaluate((m) => window.__shimHits
  .filter((h) => new URL(h.url, location.href).pathname.endsWith(m)).length, method);
const choose = (p, stop) => p.locator(`[data-board-ring] [data-scope="${stop}"]`).evaluate((i) => i.click());
const becomes = async (p, want, why) => {
  for (let i = 0; i < 30 && String(await ids(p)) !== String(want); i += 1) await p.waitForTimeout(100);
  assert.deepEqual(await ids(p), want, why);
};

const ALL = ['f1', 'f2', 's1', 's2'];
const FOLLOWED = ['f1', 'f2'];

const line = (p) => p.evaluate(() => document.querySelector('[data-ring-line]')?.textContent ?? null);
const says = async (p, want, why) => {
  for (let i = 0; i < 30 && (await line(p)) !== want; i += 1) await p.waitForTimeout(100);
  assert.equal(await line(p), want, why);
};
const stopOf = (p) => p.evaluate(() => ({ bar: document.querySelector('[data-board-ring] [data-scope]:checked')?.dataset.scope, stored: localStorage.getItem('forage.ringscope') }));
const slowly = (ms) => `{ const f = window.fetch.bind(window); window.fetch = async (u, i) => {
  if (String(u.url || u).includes('getFollows')) await new Promise((r) => setTimeout(r, ${ms})); return f(u, i); }; }`;

const by = (author) => ({ $type: 'app.bsky.feed.defs#reasonRepost', by: author, indexedAt: WHEN });
const quoteOf = (post) => ({ $type: 'app.bsky.embed.record#view', record: { $type: 'app.bsky.embed.record#viewRecord', uri: post.uri, cid: post.cid, author: post.author, value: post.record, indexedAt: WHEN } });
const said = (author, n, more) => ({ post: { ...item(author, n).post, ...more } });

// every kind of board has the bar, asks the ring as it draws, and asks nobody again
async function everyBoard() {
  for (const [path, method, noun] of [['/f/following', 'getTimeline', 'topic'], [FEED, 'getFeed', 'topic'], ['/h/harvest', 'searchPosts', 'topic'], ['/u/friend', 'getAuthorFeed', 'topic']]) {
    const s = await open(path, { responses: { 'searchPosts': { posts: BOARD.feed.map((f) => f.post) }, 'getAuthorFeed': BOARD,
      'getProfile?actor=friend': { ...FRIEND, followersCount: 1, followsCount: 1, postsCount: 4 } } });
    try {
      const { page: p } = s;
      await becomes(p, ALL, `${path}: World shows everyone`);
      assert.equal(await line(p), '', `${path}: and has nothing to say`);
      const before = await asked(p, method);
      await p.evaluate(() => { window.__row = document.querySelector('[data-board-ring]'); });
      await choose(p, 'fol');
      await becomes(p, FOLLOWED, `${path}: Follows is the people I follow`);
      await says(p, `Follows · 2 of the 4 ${noun}s hereShow World`, path);
      await p.locator('[data-ring-line] button').click();
      await becomes(p, ALL, `${path}: Show World brings the others back`);
      assert.deepEqual(await stopOf(p), { bar: 'world', stored: 'world' });
      assert.equal(await p.evaluate(() => document.activeElement?.dataset.scope), 'world', 'the button went, and the keyboard is on the bar');
      assert.equal(await asked(p, method), before, `${path}: and nothing was asked for again`);
      assert.equal(await p.evaluate(() => window.__row.isConnected), true, 'the page was not built again');
    } finally { await s.close(); }
  }
}

// a stranger's post somebody in the ring passed on, or talked about
async function sharingCounts() {
  const [bob, carl, dee] = ['bob', 'carl', 'dee'].map((n) => ({ did: `did:plc:${n}`, handle: `${n}.test` }));
  const quoted = item(carl, 'c1').post;
  const root = item(dee, 'd1').post;
  const feed = [
    { ...item(bob, 'b1'), reason: by(FRIEND) }, item(STRANGER, 's1'),
    said(FRIEND, 'q1', { embed: quoteOf(quoted) }),
    { ...said(FRIEND, 'r1', { record: { text: 'post r1', createdAt: WHEN, reply: { root, parent: root } } }), reply: { root, parent: root } },
    { ...item(STRANGER, 's2'), reason: by(STRANGER) },
  ];
  const s = await open('/f/following', { init: [STORED_FOLLOWS], responses: { 'getTimeline': { feed },
    'getPostThread': { thread: { post: item(bob, 'b1').post, replies: [{ post: item(STRANGER, 'x1').post, replies: [] }] } }, 'getQuotes': { posts: [] } } });
  try {
    const { page: p } = s;
    await becomes(p, ['b1', 'c1', 'd1'], 'shared, quoted and answered posts are here as topics; the strangers\' own are not');
    await says(p, 'Follows · 3 of the 5 topics hereShow World');
    // plan 2027-01-01 phase 4: the friend's words wait behind the topic's opener, and the line above
    // the topic is why a stranger's post is on a Follows board
    const why = (id) => p.locator('[data-topic]', { hasText: `post ${id}` }).locator('[data-topic-why]').innerText();
    assert.equal(await why('c1'), '\u2934 @friend.test quoted this');
    assert.equal(await why('d1'), '\u2934 @friend.test replied');
    await p.locator('[data-topic]', { hasText: 'post c1' }).locator('[data-topic-replies]').click();
    await becomes(p, ['b1', 'c1', 'd1', 'q1'], 'the quote is a tap away');
    assert.match(await p.locator('.postrow', { hasText: 'post b1' }).innerText(), /reposted by @friend\.test/);
    await p.selectOption('.masthead select[data-view-select]', 'chirp');
    await says(p, 'Follows · 3 of the 5 posts hereShow World', 'in Chirp each post is its own');
    await p.locator('.postrow', { hasText: 'post b1' }).locator('a.replies').first().click();
    await p.locator('.comment', { hasText: 'post x1' }).waitFor({ timeout: 5000 }).catch(async () => assert.fail(`a post shared by a friend opens, with its replies: ${(await p.locator('#main').innerText()).slice(0, 200)}`));
  } finally { await s.close(); }
}

// the bar follows the last tap, however slow the answer to an earlier one
async function whileItReads() {
  const q = await open('/f/following', { init: [slowly(700)] });
  try {
    const { page: p } = q;
    await choose(p, 'fol');
    await says(p, 'Finding the people you follow\u2026');
    assert.deepEqual(await ids(p), ALL, 'the board stands until there is an answer');
    await choose(p, 'world');
    await says(p, '', 'World does not wait its turn');
    await p.waitForTimeout(1200);
    assert.deepEqual(await ids(p), ALL, 'and is the last word');
    assert.deepEqual(await stopOf(p), { bar: 'world', stored: 'world' });
  } finally { await q.close(); }

  const down = { 'getFollows': { __status: 502, body: { error: 'UpstreamFailure', message: 'the graph is down' } } };
  const f = await open('/f/following', { init: [WATCH_TOASTS], responses: down });
  try {
    const { page: p } = f;
    await choose(p, 'fol');
    await p.waitForFunction(() => window.__toasts.length > 0, null, { timeout: 5000 }).catch(() => assert.fail('a ring that could not be read says so'));
    await p.waitForTimeout(400);
    const toasts = await p.evaluate(() => window.__toasts);
    assert.equal(toasts.length, 1, JSON.stringify(toasts));
    assert.match(toasts[0], /^Could not switch to Follows: .*(502|graph is down)/, 'with the reason');
    assert.deepEqual(await stopOf(p), { bar: 'world', stored: 'world' }, 'and the bar goes back to what the board is showing');
    assert.deepEqual([await ids(p), await line(p)], [ALL, '']);
  } finally { await f.close(); }

  // a returning reader's ring that cannot be read: everyone is here, it says so, and asking again can work
  const broken = `{ window.__down = true; const f = window.fetch.bind(window); window.fetch = async (u, i) => (window.__down && String(u.url || u).includes('getFollows')
    ? new Response(JSON.stringify({ error: 'UpstreamFailure', message: 'down' }), { status: 502, headers: { 'content-type': 'application/json' } }) : f(u, i)); }`;
  const r = await open('/f/following', { init: [STORED_FOLLOWS, broken] });
  try {
    const { page: p } = r;
    await says(p, 'Could not read who you follow, so this shows everyone.Try again');
    assert.deepEqual(await ids(p), ALL);
    await p.locator('[data-ring-line] button').click();
    await p.waitForTimeout(500);
    assert.equal(await line(p), 'Could not read who you follow, so this shows everyone.Try again', 'still down');
    assert.deepEqual(await stopOf(p), { bar: 'fol', stored: 'fol' }, 'and the choice is kept');
    await p.evaluate(() => { window.__down = false; });
    await p.locator('[data-ring-line] button').click();
    await becomes(p, FOLLOWED, 'it came back');
  } finally { await r.close(); }
}
const WATCH_TOASTS = `window.__toasts = []; document.addEventListener('DOMContentLoaded', () => {
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) window.__toasts.push(n.textContent); })
    .observe(document.getElementById('toasts'), { childList: true }); });`;

// the bar is a radio group, and it keeps the keyboard while the board under it changes
async function byKeyboard() {
  const s = await open(FEED, { init: [WATCH_TOASTS] });
  try {
    const { page: p } = s;
    await p.locator('[data-board-ring] [data-scope="world"]').focus();
    await p.keyboard.press('ArrowLeft');
    await becomes(p, FOLLOWED, 'an arrow key chooses');
    assert.equal(await p.evaluate(() => document.activeElement?.dataset.scope), 'fol', 'and the focus is where it was put');
    assert.deepEqual(await p.evaluate(() => window.__toasts), [], 'the line says it, so nothing pops up');
    assert.equal(await p.locator('[data-ring-line]').getAttribute('role'), 'status');
    // the count moves with the board
    await p.evaluate(() => { document.querySelector('.postrow [data-more-menu], .postrow .more-menu, .postrow [aria-haspopup]')?.click(); });
    await p.getByText('Hide for me').first().click();
    await says(p, 'Follows · 1 of the 3 topics hereShow World', 'a post I hid is in neither number');
  } finally { await s.close(); }
}

// the bar is one of the board's controls: centred over the board, and dressed as they are
async function oneOfTheControls() {
  const s = await open(FEED, { init: [STORED_FOLLOWS, KNOWN_HERE] });
  try {
    for (const width of [1280, 390]) {
      await s.page.setViewportSize({ width, height: 900 });
      const m = await s.page.evaluate(() => {
        const box = (n) => n.getBoundingClientRect(); const look = (n) => { const c = getComputedStyle(n); return [c.color, c.fontSize, c.fontWeight].join(' '); };
        const pill = document.querySelector('[data-board-ring] .ringpill'); const sort = document.querySelector('.sortbar .pillsel'); const board = document.querySelector('.main');
        const on = getComputedStyle(pill.querySelector(':checked + .ringseg')); const ink = getComputedStyle(document.querySelector('.accountbtn'));
        return { off: Math.abs((box(pill).left + box(pill).right) - (box(board).left + box(board).right)) / 2, wide: box(pill).width, tall: [box(pill).height, box(sort).height],
          rest: [look(pill.querySelector('.ringpill-in:not(:checked) + .ringseg')), look(sort)], on: [on.backgroundColor, ink.backgroundColor], gap: box(document.querySelector('.main h1')).top - box(pill).bottom };
      });
      assert.ok(m.off <= 1, `centred over the board @${width}: ${JSON.stringify(m)}`);
      assert.ok(m.wide >= (width === 390 ? 360 : 540), `wide @${width}: ${m.wide}`);
      assert.ok(Math.abs(m.tall[0] - m.tall[1]) <= 2, `as tall as the sort control @${width}: ${m.tall}`);
      assert.equal(m.rest[0], m.rest[1], `lettered as the sort control is @${width}`);
      assert.equal(m.on[0], m.on[1], `the chosen stop has the app's own fill @${width}`);
    }
  } finally { await s.close(); }
}

// what is counted and fetched for a reader follows their ring too
async function onlyWhatTheyWouldSee() {
  const newer = { feed: [item(FRIEND, 'f9'), item(STRANGER, 's9'), item(STRANGER, 's8'), ...BOARD.feed], cursor: 'c1' };
  const strangers = (n, cursor) => ({ feed: Array.from({ length: 5 }, (_, i) => item(STRANGER, `${n}${i}`)), cursor });
  const later = `{ const f = window.fetch.bind(window); window.fetch = async (u, i) => (window.__newer && String(u.url || u).includes('getFeed?')
    ? new Response(JSON.stringify(window.__newer), { status: 200, headers: { 'content-type': 'application/json' } }) : f(u, i)); }`;
  const s = await open(FEED, { init: [STORED_FOLLOWS, KNOWN_HERE, later], responses: { 'cursor=c1': strangers('p', 'c2'), 'cursor=c2': strangers('q', 'c3'), 'cursor=c3': strangers('r', 'c4'), 'getFeed': { ...BOARD, cursor: 'c1' } } });
  try {
    const { page: p } = s;
    await says(p, 'Follows · 2 of the 4 topics hereShow World');
    assert.equal(await asked(p, 'getFeed'), 2, 'one page ahead, though it held nobody I follow');
    const news = () => p.evaluate(async (n) => { window.__newer = n; await window.__forageCheckForNew(); const r = document.querySelector('[data-refresh]'); return [r.dataset.state, r.textContent.match(/\d+/)?.[0] ?? null]; }, newer);
    assert.deepEqual(await news(), ['news', '1'], 'one new post I would see, not three');
    await p.locator('[data-refresh]').click();
    await becomes(p, ['f1', 'f2', 'f9']);
    await choose(p, 'world');
    await becomes(p, ['f1', 'f2', 'f9', 's1', 's2', 's8', 's9'], 'the others came with it');
  } finally { await s.close(); }
}

// the board is asked for before the session's own answers are in
async function theAccountArrives() {
  const r = await open('/f/following', { init: [STORED_FOLLOWS] });
  try {
    await becomes(r.page, FOLLOWED, 'the stored ring reaches a board opened before it was applied');
  } finally { await r.close(); }

  const seen = `new MutationObserver(() => { if (document.body?.innerText.includes('post s1')) window.__sawStranger = true;
    if (document.body?.innerText.includes('Finding the people you follow')) { window.__sawFinding = true; if (/That.s everything/.test(document.body.innerText)) window.__sawEnd = true; } }).observe(document, { childList: true, subtree: true, characterData: true });`;
  const w = await open('/f/following', { init: [STORED_FOLLOWS, KNOWN_HERE, slowly(900), seen] });
  try {
    await becomes(w.page, FOLLOWED, 'however slow the list');
    assert.deepEqual(await w.page.evaluate(() => [window.__sawFinding, window.__sawStranger, window.__sawEnd]), [true, undefined, undefined], 'it waited and said so, no stranger came and went, and it did not say that was everything');
  } finally { await w.close(); }

  const watch = `new MutationObserver(() => { if (document.body?.innerText.includes('post s1')) window.__sawMuted = true; })
    .observe(document, { childList: true, subtree: true });`;
  const m = await open(FEED, { init: [watch, KNOWN_HERE], responses: { 'getMutes': { mutes: [STRANGER] } } });
  try {
    await becomes(m.page, FOLLOWED, 'an account I muted is not on a board opened cold');
    assert.equal(await m.page.evaluate(() => window.__sawMuted ?? false), false, 'and was not there for a moment either');
    assert.equal(await asked(m.page, 'getFeed'), 1, 'the board waited for the account, so it was asked for once');
  } finally { await m.close(); }

  // a device meeting the account for the first time started as a guest's
  const fresh = await open(FEED, { responses: { 'getMutes': { mutes: [STRANGER] } } });
  try {
    await becomes(fresh.page, FOLLOWED, 'nor on one opened before this device knew the account');
  } finally { await fresh.close(); }

  const down = await open(FEED, { responses: { 'getMutes': { __status: 502, body: { error: 'UpstreamFailure' } } } });
  try {
    assert.deepEqual(await ids(down.page), ALL, 'settings that will not load do not hold the board');
  } finally { await down.close(); }

  const plain = await open(FEED);
  try {
    assert.equal(await asked(plain.page, 'getFeed'), 1, 'an account with nothing to hide costs no second request');
  } finally { await plain.close(); }

  const mix = await open('/m/home');
  try {
    assert.equal(await asked(mix.page, 'getTimeline'), 1, 'nor does it on a mix');
  } finally { await mix.close(); }
}

export async function run() {
  const failures = [];
  for (const part of [everyBoard, sharingCounts, whileItReads, byKeyboard, onlyWhatTheyWouldSee, oneOfTheControls, theAccountArrives]) await part().catch((e) => failures.push(e));
  if (failures.length) throw new Error(failures.map((e) => e.message).join('\n---\n'));
}
