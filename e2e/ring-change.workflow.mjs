// What decides which posts a board may show — the reader's ring, and the mutes and
// blocks on their account — reaches the board already on screen (plan 2026-12-22,
// Phase 9). A page is filtered as it is fetched, so a board kept from before the change
// goes on showing what the change was meant to remove.
import assert from 'node:assert/strict';
import { scenario } from './harness/scenario.mjs';
import { redrawn } from './harness/redraw.mjs';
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
  const s = await scenario('first-visit', { doors: true,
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
const choose = (p, stop) => p.locator(`.nav [data-ring-pill] [data-scope="${stop}"]`).evaluate((i) => i.click());
const becomes = async (p, want, why) => {
  for (let i = 0; i < 30 && String(await ids(p)) !== String(want); i += 1) await p.waitForTimeout(100);
  assert.deepEqual(await ids(p), want, why);
};

const ALL = ['f1', 'f2', 's1', 's2'];
const FOLLOWED = ['f1', 'f2'];

const named = (p) => p.evaluate(() => document.querySelector('[data-board-toolbar] [data-board-ring]')?.textContent ?? null);

async function theRingMoves() {
  const s = await open('/f/following');
  try {
    assert.deepEqual(await ids(s.page), ALL, 'premise: World shows everyone');
    await choose(s.page, 'fol');
    await becomes(s.page, FOLLOWED, 'Follows: the board on screen is the people I follow');
    assert.equal(await named(s.page), 'Follows', 'the board says which ring it is under');
    await choose(s.page, 'world');
    await becomes(s.page, ALL, 'and World brings the others back');
    assert.equal(await named(s.page), null, 'World narrows nothing, so there is nothing to say');
  } finally { await s.close(); }

  // two taps, the first one slow: the board ends where the pill does
  const SLOW = `{ const f = window.fetch.bind(window); window.fetch = async (u, i) => {
    if (String(u.url || u).includes('getFollows')) await new Promise((r) => setTimeout(r, 700)); return f(u, i); }; }`;
  const q = await open('/f/following', { init: [SLOW] });
  try {
    await choose(q.page, 'fol');
    await choose(q.page, 'world');
    await q.page.waitForTimeout(1500);
    assert.deepEqual(await ids(q.page), ALL, 'World was the last word');
    assert.equal(await named(q.page), null);
  } finally { await q.close(); }

  // a feed opened by name arrives whole at any ring, so there is nothing to ask again
  const e = await open(FEED);
  try {
    const before = await asked(e.page, 'getFeed');
    await choose(e.page, 'fol');
    await e.page.waitForFunction(() => localStorage.getItem('forage.ringscope') === 'fol');
    await e.page.waitForTimeout(600);
    assert.deepEqual(await ids(e.page), ALL);
    assert.equal(await asked(e.page, 'getFeed'), before, 'a board the ring does not touch is not fetched again');
    assert.equal(await named(e.page), null, 'nor does it claim to be narrowed');
  } finally { await e.close(); }
}

const toasts = (p) => p.evaluate(() => (window.__toasts ??= []));
const WATCH_TOASTS = `window.__toasts = []; document.addEventListener('DOMContentLoaded', () => {
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) window.__toasts.push(n.textContent); })
    .observe(document.getElementById('toasts'), { childList: true }); });`;
const stop = (p) => p.evaluate(() => ({ pill: document.querySelector('.nav [data-ring-pill] [data-scope]:checked').dataset.scope, stored: localStorage.getItem('forage.ringscope') }));

// a change of ring says what it did, and when it could not
async function itSaysSo() {
  const s = await open('/f/following', { init: [WATCH_TOASTS] });
  try {
    const { page: p } = s;
    await p.setViewportSize({ width: 390, height: 844 });
    await p.locator('.navburger').click();
    await p.waitForFunction(() => document.querySelector('.navburger').getAttribute('aria-expanded') === 'true');
    await choose(p, 'fol');
    await becomes(p, FOLLOWED, 'premise: the ring moved');
    assert.deepEqual(await toasts(p), ['Showing: Follows']);
    assert.equal(await p.locator('.navburger').getAttribute('aria-expanded'), 'false', 'on a phone the drawer gets out of the way of what changed');
    // the "feeds ignore my ring" switch uses the same listener, and moves no stop
    await redrawn(p, () => p.evaluate(async () => { (await import('/js/ring-scope.js')).setExemptsFeeds(false); }), 'the switch');
    await p.waitForTimeout(400);
    assert.deepEqual(await toasts(p), ['Showing: Follows'], 'a switch that moves no stop announces none');
  } finally { await s.close(); }

  const f = await open('/f/following', { init: [WATCH_TOASTS], responses: { 'getFollows': { __status: 502, body: { error: 'UpstreamFailure', message: 'the graph is down' } } } });
  try {
    const { page: p } = f;
    await choose(p, 'fol');
    await p.waitForFunction(() => window.__toasts.length > 0, null, { timeout: 5000 }).catch(() => assert.fail('a ring that could not be read says so'));
    await p.waitForTimeout(400);
    const said = await toasts(p);
    assert.equal(said.length, 1, JSON.stringify(said));
    assert.match(said[0], /^Could not switch to Follows: .*(502|graph is down)/, 'with the reason');
    assert.deepEqual(await stop(p), { pill: 'world', stored: 'world' }, 'and the pill goes back to what the board is showing');
    assert.deepEqual(await ids(p), ALL);
  } finally { await f.close(); }
}

// the board is asked for before the session's own answers are in
async function theAccountArrives() {
  const r = await open('/f/following', { init: [STORED_FOLLOWS] });
  try {
    await becomes(r.page, FOLLOWED, 'the stored ring reaches a board opened before it was applied');
  } finally { await r.close(); }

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
  for (const part of [theRingMoves, itSaysSo, theAccountArrives]) await part().catch((e) => failures.push(e));
  if (failures.length) throw new Error(failures.map((e) => e.message).join('\n---\n'));
}
