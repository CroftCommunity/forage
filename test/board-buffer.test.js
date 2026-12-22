// The buffer under a board: More adds exactly the number it names (plan 2026-12-22,
// Phase 7). A server page is thirty posts of which the reader may be shown ten, so
// "one page" is not "twenty-five posts"; this counts what can be shown and keeps the rest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY, fill } from '../js/board-buffer.js';

// Pages of thirty with every third post showable, unless told otherwise. A page's
// cursor is the next page's number; the last page has none.
const network = ({ pages, size = 30, shows = (i) => i % 3 === 0, failAt = null }) => {
  const asked = [];
  return { asked, fetchNext: async (cursor) => {
    const at = Number(cursor ?? 0);
    asked.push(at);
    if (at === failAt) throw new Error('HTTP 502');
    return { posts: Array.from({ length: size }, (_, i) => ({ id: `${at}/${i}`, ok: shows(i) })), cursor: at + 1 < pages ? String(at + 1) : null };
  } };
};
const isShowable = (p) => p.ok;
const shown = (r) => r.posts.filter(isShowable).length;

test('asked for 25 where a page shows 10: three fetches, 25 added, the rest kept', async () => {
  const net = network({ pages: 9 });
  const first = await fill(EMPTY, { fetchNext: net.fetchNext, isShowable, n: 25 });
  assert.deepEqual(net.asked, [0, 1, 2]);
  assert.equal(shown(first), 25);
  assert.equal(first.found, 25);
  assert.equal(first.ahead.filter(isShowable).length, 5, 'five showable posts wait for the next tap');
  assert.deepEqual([first.ended, first.stoppedShort], [false, false]);

  const second = await fill(first, { fetchNext: net.fetchNext, isShowable, n: 25 });
  assert.deepEqual(net.asked, [0, 1, 2, 3, 4], 'the five kept are used before the network is');
  assert.equal(shown(second), 25);
  const ids = [...first.posts, ...second.posts].map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length, 'no post twice');
});

test('what is kept can answer a tap with no fetch at all', async () => {
  const net = network({ pages: 9, shows: () => true });
  const first = await fill(EMPTY, { fetchNext: net.fetchNext, isShowable, n: 10 });
  const second = await fill(first, { fetchNext: net.fetchNext, isShowable, n: 10 });
  assert.deepEqual(net.asked, [0]);
  assert.deepEqual(second.posts.map((p) => p.id), Array.from({ length: 10 }, (_, i) => `0/${i + 10}`), 'in the order they came');
});

test('a hidden post travels with the ones around it, so the board can still count it', async () => {
  const net = network({ pages: 9 });
  const r = await fill(EMPTY, { fetchNext: net.fetchNext, isShowable, n: 2 });
  assert.deepEqual(r.posts.map((p) => p.id), ['0/0', '0/1', '0/2', '0/3']);
});

test('the board runs out: fewer than asked, and it says it ended', async () => {
  const net = network({ pages: 2, size: 27 });
  const r = await fill(EMPTY, { fetchNext: net.fetchNext, isShowable, n: 25 });
  assert.equal(r.found, 18);
  assert.deepEqual([r.ended, r.stoppedShort, r.ahead.length, r.cursor], [true, false, 0, null]);
});

test('when all that is left is hidden, this tap is the last one: the next would add nothing', async () => {
  const net = network({ pages: 1, size: 12, shows: (i) => i < 10 });
  const r = await fill(EMPTY, { fetchNext: net.fetchNext, isShowable, n: 10 });
  assert.equal(r.found, 10);
  assert.equal(r.posts.length, 12, 'the hidden tail comes too, for the board to count');
  assert.equal(r.ended, true);
});

test('a board with almost nothing to show stops after four fetches, and does not claim to have ended', async () => {
  const net = network({ pages: 50, shows: (i) => i < 2 });
  const r = await fill(EMPTY, { fetchNext: net.fetchNext, isShowable, n: 25 });
  assert.equal(net.asked.length, 4);
  assert.equal(r.found, 8);
  assert.deepEqual([r.ended, r.stoppedShort], [false, true]);
  assert.equal(r.cursor, '4', 'and the next tap goes on from there');
});

test('a fetch that throws leaves what it was given as it was', async () => {
  const net = network({ pages: 9, failAt: 2 });
  const before = Object.freeze({ ahead: Object.freeze([{ id: 'kept', ok: true }]), cursor: '1' });
  await assert.rejects(fill(before, { fetchNext: net.fetchNext, isShowable, n: 25 }), /HTTP 502/);
  assert.deepEqual(before, { ahead: [{ id: 'kept', ok: true }], cursor: '1' });
});

test('each post is judged once while there is more to come', async () => {
  const net = network({ pages: 9 });
  const judged = [];
  const judge = (p) => { judged.push(p.id); return p.ok; };
  const a = await fill(EMPTY, { fetchNext: net.fetchNext, isShowable: judge, n: 25 });
  await fill(a, { fetchNext: net.fetchNext, isShowable: judge, n: 25 });
  assert.equal(new Set(judged).size, judged.length);
});

test('the last kept posts are all there is: the board ends, and does not start again from page one', async () => {
  const net = network({ pages: 9 });
  const kept = [{ id: 'a', ok: true }, { id: 'b', ok: true }];
  const r = await fill({ ahead: kept, cursor: null }, { fetchNext: net.fetchNext, isShowable, n: 25 });
  assert.deepEqual(net.asked, [], 'no cursor with posts in hand means the end, not the beginning');
  assert.deepEqual([r.found, r.ended], [2, true]);
});

test('a last page with something left to show waits for the next tap', async () => {
  const net = network({ pages: 1, size: 12, shows: (i) => i !== 11 });
  const r = await fill(EMPTY, { fetchNext: net.fetchNext, isShowable, n: 10 });
  assert.deepEqual([r.found, r.ahead.map((p) => p.id), r.ended], [10, ['0/10', '0/11'], false]);
});
