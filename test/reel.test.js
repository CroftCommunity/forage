// The reel (plan 2026-09-14-plan-clips, Phase 2): a board shown one post per
// screen in Gram. Pure over an injected el() and an injected
// observer, so the STRUCTURE is unit-tested here and the paint, the snap and
// the intersection are the browser tier's job (e2e/view-modes.workflow.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reel } from '../js/ui/reel.js';

const fakeEl = (tag, attrs = {}, ...kids) => ({ tag, attrs, kids: kids.flat().filter((k) => k != null && k !== false) });
const walk = (n, out = []) => { if (n && n.tag) { out.push(n); (n.kids || []).forEach((k) => walk(k, out)); } return out; };
const byClass = (n, c) => walk(n).filter((x) => String(x.attrs.class || '').split(/\s+/).includes(c));

const posts = [
  { id: 'v1', author: 'a.test', media: { kind: 'video' } },
  { id: 'p1', author: 'b.test', media: { kind: 'images', items: [{}, {}] } },
  { id: 't1', author: 'c.test' },
  { id: 'v2', author: 'd.test', media: { kind: 'video' } },
];
const deps = () => ({
  el: fakeEl,
  media: (p) => fakeEl('div', { class: 'media-of', 'data-post': p.id }),
  row: (p) => fakeEl('div', { class: 'row-of', 'data-post': p.id }),
  observe: () => () => {},
});

test('one frame per post, whatever it carries, in the board order, each with its media and its row', () => {
  const node = reel({ ...deps(), posts, mode: 'gram' });
  assert.equal(node.attrs['data-reel'], 'gram');
  const items = byClass(node, 'reel-item');
  assert.deepEqual(items.map((i) => i.attrs['data-post']), ['v1', 'p1', 't1', 'v2']);
  for (const it of items) {
    assert.equal(byClass(it, 'media-of').length, 1, 'the media node is the frame');
    assert.equal(byClass(it, 'row-of').length, 1, 'the row (byline, words, actions) lies over it');
  }
});

test('a removed post is not a frame', () => {
  const node = reel({ ...deps(), posts: [{ ...posts[0], maskedRemoved: true }, posts[1]], mode: 'gram' });
  assert.deepEqual(byClass(node, 'reel-item').map((i) => i.attrs['data-post']), ['p1']);
});

test('the board\'s tools lie over the frames, and are there when there is no frame', () => {
  for (const some of [posts, []]) {
    const node = reel({ ...deps(), posts: some, mode: 'gram', tools: fakeEl('select', { class: 'my-tool' }) });
    assert.equal(byClass(byClass(node, 'reel-bar')[0], 'my-tool').length, 1);
  }
});

// D7 (owner, 2026-09-21): the way back is the View dropdown in the top bar,
// always on screen — so the reel carries no exit of its own. One control, one job.
test('the reel carries no exit: the top bar\'s dropdown is the way back', () => {
  const node = reel({ ...deps(), posts, mode: 'gram' });
  assert.equal(byClass(node, 'reel-exit').length, 0);
});

test('a board with nothing to show says so in words and says what to do', () => {
  const node = reel({ ...deps(), posts: [], mode: 'gram' });
  assert.equal(byClass(node, 'reel-item').length, 0);
  const empty = byClass(node, 'reel-empty');
  assert.equal(empty.length, 1);
  assert.match(String(empty[0].kids.join(' ')), /None in the loaded posts/);
  assert.match(String(empty[0].kids.join(' ')), /All types/, 'the words name the way back');
});

// Owner, 2026-12-22: a counter over the picture is for us, not for a reader. The two
// numbers stay on the reel for whoever is looking into it.
const words = (n) => walk(n).flatMap((x) => x.kids).filter((k) => typeof k === 'string').join(' ');
test('nothing is written over the frames; the numbers are attributes', () => {
  const node = reel({ ...deps(), posts, mode: 'gram' });
  assert.equal(words(node), '');
  assert.equal(byClass(node, 'reel-bar').length, 0, 'nor is an empty bar drawn across the picture');
  assert.deepEqual([node.attrs['data-reel-frames'], node.attrs['data-reel-loaded']], ['4', '4']);
});

test('an empty reel carries its numbers too, and does not point at a button by an old name', () => {
  const node = reel({ ...deps(), posts: [], mode: 'gram' });
  assert.deepEqual([node.attrs['data-reel-frames'], node.attrs['data-reel-loaded']], ['0', '0']);
  assert.doesNotMatch(words(node), /Load More/);
});

test('the observer is handed every frame once, and its callback marks exactly one active', () => {
  let handed = null; let cb = null;
  const observe = (items, onActive) => { handed = items; cb = onActive; return () => {}; };
  const node = reel({ ...deps(), posts, mode: 'gram', observe });
  assert.equal(handed.length, 4);
  cb(handed[1]);
  const items = byClass(node, 'reel-item');
  assert.deepEqual(items.map((i) => i.attrs['data-active'] || '0'), ['0', '1', '0', '0']);
  cb(handed[0]);
  assert.deepEqual(items.map((i) => i.attrs['data-active'] || '0'), ['1', '0', '0', '0']);
});

test('the active frame is handed to activate() with its post, and the one it replaced to rest()', () => {
  let cb = null;
  const observe = (items, onActive) => { cb = onActive; return () => {}; };
  const seen = [];
  const node = reel({ ...deps(), posts, mode: 'gram', observe,
    activate: (p, item) => seen.push(['on', p.id, item.attrs['data-post']]),
    rest: (p, item) => seen.push(['off', p.id, item.attrs['data-post']]) });
  const items = byClass(node, 'reel-item');
  cb(items[0]);
  cb(items[1]);
  assert.deepEqual(seen, [['on', 'v1', 'v1'], ['off', 'v1', 'v1'], ['on', 'p1', 'p1']]);
});

test('a people-scope reel says where its frames came from, and only that', () => {
  assert.equal(words(reel({ ...deps(), posts, mode: 'gram', origin: 'from 12 people you follow' })), 'From 12 people you follow');
  const down = 'from 12 people you follow · from their data servers · no counts or labels: the network\u2019s view did not answer';
  assert.equal(words(reel({ ...deps(), posts, mode: 'gram', origin: down })), `F${down.slice(1)}`, 'a caveat is not dropped');
  assert.match(words(reel({ ...deps(), posts: [], mode: 'gram', origin: 'from you' })), /^From you /, 'an empty one as well');
});

test('an unknown mode refuses by name, and so does one that is rows', () => {
  assert.throws(() => reel({ ...deps(), posts, mode: 'forum' }), /forum/);
  assert.throws(() => reel({ ...deps(), posts, mode: 'shorts' }), /shorts/);
});
