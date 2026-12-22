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
