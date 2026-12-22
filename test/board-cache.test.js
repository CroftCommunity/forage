// What a board's record is allowed to answer (plan 2026-12-22, Phase 8). The rest of
// js/board-cache.js is held by e2e/feed-position.workflow.mjs; this is the part a
// journey can only see by racing it.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as cache from '../js/board-cache.js';

const board = (n, extra = {}) => ({ posts: Array.from({ length: n }, (_, i) => ({ id: `p${i}` })), cursor: null, at: 0, ...extra });
// the ring in force is whatever object the lens is shaping posts with; only its identity matters
const WORLD = { ring: 'world' };
const FOLLOWS = { ring: 'follows' };

beforeEach(() => cache.clear());

test('a record answers only under the ring it was fetched under', () => {
  assert.equal(cache.write('mix:home', board(3, { ring: WORLD }), { ring: WORLD }), true);
  assert.equal(cache.read('mix:home', { ring: WORLD }).posts.length, 3);
  assert.equal(cache.read('mix:home', { ring: FOLLOWS }), null, 'another ring would have let other posts through');
});

test('a fetch that started under another ring is not kept, and does not replace what is there', () => {
  cache.write('mix:home', board(2, { ring: FOLLOWS }), { ring: FOLLOWS });
  assert.equal(cache.write('mix:home', board(9, { ring: WORLD }), { ring: FOLLOWS }), false, 'it landed after the ring moved');
  assert.equal(cache.read('mix:home', { ring: FOLLOWS }).posts.length, 2);
});

test('a caller that names no ring reads and writes as before', () => {
  assert.equal(cache.write('feed:x', board(4)), true);
  assert.equal(cache.read('feed:x').posts.length, 4);
});

test('a flight is joined only under the ring it left under', () => {
  const flight = cache.track('mix:home', new Promise(() => {}), { ring: WORLD });
  assert.equal(cache.inflight('mix:home', { ring: WORLD }), flight);
  assert.equal(cache.inflight('mix:home', { ring: FOLLOWS }), null);
});

test('dropWhere forgets the records it matches, and leaves the others', () => {
  cache.write('mix:home', board(1));
  cache.write('feed:a', board(1, { info: { exempt: true } }));
  cache.write('feed:b', board(1));
  cache.dropWhere((key, rec) => key.startsWith('mix:') || rec.info?.exempt);
  assert.deepEqual(['mix:home', 'feed:a', 'feed:b'].map((k) => cache.read(k) !== null), [false, false, true]);
});

test('posts fetched and not yet shown are held in memory too, so they count', () => {
  cache.write('old', board(1000));
  cache.write('new', board(1000, { ahead: board(1500).posts }));
  assert.equal(cache.stats().posts, 2500);
  assert.equal(cache.read('old'), null, 'the older board made room');
});

test('the board read longest ago makes room first, and the one just written always stays', () => {
  cache.write('a', board(1000));
  cache.write('b', board(1000));
  cache.write('c', board(1000));
  assert.equal(cache.stats().boards, 3, 'exactly the budget still fits');
  cache.read('a');
  cache.write('d', board(1000));
  assert.deepEqual(['a', 'b', 'c', 'd'].map((k) => cache.read(k) !== null), [true, false, true, true]);
  cache.write('b', board(5000));
  assert.deepEqual([cache.stats().boards, cache.read('b').posts.length], [1, 5000], 'however big it is');
});

test('writing a board again makes it the newest', () => {
  cache.write('a', board(1000));
  cache.write('b', board(1000));
  cache.write('a', board(1000));
  cache.write('c', board(1500));
  assert.deepEqual(['a', 'b', 'c'].map((k) => cache.read(k) !== null), [true, false, true]);
});

test('a flight that has landed, or failed, is no longer in the air', async () => {
  await cache.track('ok', Promise.resolve(1));
  await cache.track('bad', Promise.reject(new Error('HTTP 502'))).catch(() => {});
  await new Promise((done) => { setTimeout(done, 0); });
  assert.deepEqual([cache.inflight('ok'), cache.inflight('bad')], [null, null], 'or no page would ever be asked for again');
});

test('an old flight landing does not clear the newer one that replaced it, nor one that was forgotten', async () => {
  let land;
  const old = cache.track('mix:home', new Promise((r) => { land = r; }), { ring: WORLD });
  const newer = cache.track('mix:home', new Promise(() => {}), { ring: FOLLOWS });
  land();
  await old;
  await new Promise((done) => { setTimeout(done, 0); });
  assert.equal(cache.inflight('mix:home', { ring: FOLLOWS }), newer);
  const forgotten = cache.track('feed:x', Promise.resolve());
  cache.clear();
  await forgotten;
  await new Promise((done) => { setTimeout(done, 0); });
  assert.equal(cache.inflight('feed:x'), null);
});

test('drop forgets one board and its flight; clear forgets all of them', () => {
  for (const key of ['a', 'b']) { cache.write(key, board(1)); cache.track(key, new Promise(() => {})); }
  cache.drop('a');
  assert.deepEqual([cache.read('a'), cache.inflight('a'), cache.stats().boards], [null, null, 1]);
  assert.notEqual(cache.inflight('b'), null);
  cache.clear();
  assert.deepEqual([cache.read('b'), cache.inflight('b')], [null, null]);
});

test('a board is its feed, not the route that reached it', () => {
  assert.equal(cache.keyOf({ slug: 'one', source: { kind: 'feed', uri: 'at://x' } }), cache.keyOf({ slug: 'two', source: { kind: 'feed', uri: 'at://x' } }));
  const keys = [{ slug: 'one', source: { kind: 'feed', uri: 'at://x' } }, { slug: 'one', source: { kind: 'feed', uri: 'at://y' } }, { slug: 'cats', source: { kind: 'hashtag' } },
    { slug: 'dogs', source: { kind: 'hashtag' } }, { slug: 'cats', source: { kind: 'author' } }].map(cache.keyOf);
  assert.equal(new Set(keys).size, 5, 'and different boards never share a record');
});
