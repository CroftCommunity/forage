// Forum as topics (plan 2026-12-23-plan-formats-and-types, phase 4): what a loaded page of
// posts groups into. The rule under every case: each loaded post comes out exactly once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { topicsOf, orderTopics, copiesAgree, ringTopics } from '../js/topics.js';

const post = (id, over = {}) => ({ id, createdTs: 0, createdSec: 0, likes: 0, itemKind: 'post', ...over });
const quoting = (id, original, over = {}) => post(id, { quoted: { uri: original.id }, original, ...over });
const answering = (id, root, parent = root.id, over = {}) => post(id, { itemKind: 'reply', replyTo: { uri: parent }, original: root, ...over });
// a topic as its shape: [id, [response, depth, what it stands under], …]
const shape = (topics) => topics.map((t) => [t.post.id, ...t.responses.map((r) => [r.post.id, r.depth, r.under])]);

test('the owner\'s case: a quote whose original is not loaded stands under it', () => {
  const [topic] = topicsOf([quoting('zicklag', post('nick'))]);
  assert.deepEqual(shape([topic]), [['nick', ['zicklag', 0, 'nick']]]);
  assert.equal(topic.loaded, false);
});

test('two quotes of one original are one topic, where the first of them stood', () => {
  const nick = post('nick');
  assert.deepEqual(shape(topicsOf([post('a'), quoting('q1', nick), post('b'), quoting('q2', { ...nick })])),
    [['a'], ['nick', ['q1', 0, 'nick'], ['q2', 0, 'nick']], ['b']]);
});

test('an original the board also holds is the topic, before or after its quote', () => {
  const attached = post('nick', { attached: true });
  for (const posts of [[post('nick'), quoting('q', attached)], [quoting('q', attached), post('nick')]]) {
    const topics = topicsOf(posts);
    assert.deepEqual(shape(topics), [['nick', ['q', 0, 'nick']]]);
    assert.equal(topics[0].loaded, true);
    assert.equal(topics[0].post.attached, undefined, 'the board\'s own copy is the one drawn');
  }
});

test('a quote of a quote is nested', () => {
  const a = post('a');
  const b = quoting('b', a);
  assert.deepEqual(shape(topicsOf([quoting('c', b), b])), [['a', ['b', 0, 'a'], ['c', 1, 'b']]]);
});

test('a reply stands under its parent when that is loaded, else under the top of its thread', () => {
  const root = post('root');
  assert.deepEqual(shape(topicsOf([answering('r2', root, 'r1'), answering('r1', root)])),
    [['root', ['r1', 0, 'root'], ['r2', 1, 'r1']]]);
  assert.deepEqual(shape(topicsOf([answering('r2', root, 'r1')])), [['root', ['r2', 0, 'root']]]);
});

test('a reply that brought no thread (a hashtag\'s) stands under a loaded parent, else by itself', () => {
  const bare = post('r', { itemKind: 'reply', replyTo: { uri: 'p' } });
  assert.deepEqual(shape(topicsOf([bare])), [['r']]);
  assert.deepEqual(shape(topicsOf([bare, post('p')])), [['p', ['r', 0, 'p']]]);
});

test('two posts about each other, and one about itself, do not hang the page', () => {
  assert.deepEqual(shape(topicsOf([quoting('x', post('y')), quoting('y', post('x'))])), [['y', ['x', 0, 'y']]]);
  assert.deepEqual(shape(topicsOf([quoting('x', post('x'))])), [['x']]);
});

test('a post seen twice comes out once', () => {
  assert.deepEqual(shape(topicsOf([post('a'), post('b'), post('a', { itemKind: 'repost' })])), [['a'], ['b']]);
});

test('an original the reader hid or deleted is no topic: its quote stands by itself', () => {
  const posts = [quoting('q', post('nick')), post('z')];
  assert.deepEqual(shape(topicsOf(posts, { isGone: (id) => id === 'nick' })), [['q'], ['z']]);
});

test('an attached copy that knows what the reader did is preferred to one that does not', () => {
  const quotes = [quoting('q1', post('n', { stateKnown: false })), quoting('q2', post('n', { stateKnown: true }))];
  for (const posts of [quotes, [...quotes].reverse()]) assert.equal(topicsOf(posts)[0].post.stateKnown, true);
});

// generated boards: quotes, replies, repeats and loops at random
function board(seed) {
  let s = seed;
  const rnd = (n) => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor((s / 2147483648) * n); };
  const id = () => `p${rnd(12)}`;
  return Array.from({ length: 1 + rnd(25) }, () => {
    const at = id();
    const about = post(id());
    return [() => post(at), () => quoting(at, about), () => answering(at, about, id()), () => post(at, { replyTo: { uri: id() } })][rnd(4)]();
  });
}
test('over 2,000 generated boards every loaded post comes out exactly once, and nothing else but a topic\'s own post', () => {
  for (let seed = 1; seed <= 2000; seed += 1) {
    const posts = board(seed);
    const topics = topicsOf(posts);
    const out = topics.flatMap((t) => [...(t.loaded ? [t.post.id] : []), ...t.responses.map((r) => r.post.id)]);
    assert.deepEqual([...out].sort(), [...new Set(posts.map((p) => p.id))].sort(), `seed ${seed}`);
    for (const t of topics) {
      assert.ok(t.loaded || t.responses.length, `seed ${seed}: a topic nobody loaded and nobody answered`);
      const above = new Map([[t.post.id, -1]]);
      for (const r of t.responses) {
        assert.equal(r.depth, above.get(r.under) + 1, `seed ${seed}: ${r.post.id} stands one deeper than, and below, what it is under`);
        above.set(r.post.id, r.depth);
      }
    }
  }
});

const NOW = Date.parse('2026-12-23T12:00:00Z');
const hours = (n) => { const createdTs = NOW - n * 3600e3; return { createdTs, createdSec: createdTs / 1000 }; };
const ids = (topics) => topics.map((t) => t.post.id);
test('New puts a topic where its newest loaded post is; Default leaves the board\'s order', () => {
  const topics = topicsOf([post('middle', hours(5)), quoting('q', post('old', hours(90)), hours(1)), post('late', hours(3))]);
  assert.deepEqual(ids(orderTopics(topics, 'feed', 'all', NOW)), ['middle', 'old', 'late']);
  assert.deepEqual(ids(orderTopics(topics, 'new', 'all', NOW)), ['old', 'late', 'middle']);
  const nick = post('nick', hours(90));
  const two = topicsOf([post('late', hours(3)), quoting('q1', nick, hours(8)), quoting('q2', nick, hours(1))]);
  assert.deepEqual(ids(orderTopics(two, 'new', 'all', NOW)), ['nick', 'late'], 'the newest of what was said, not the first');
});

test('Top and Hot rank the topic\'s own post, by its own date', () => {
  const topics = topicsOf([quoting('q', post('old', { ...hours(90), likes: 900 }), { ...hours(1), likes: 1 }), post('today', { ...hours(3), likes: 50 }), post('quiet', { ...hours(3), likes: 5 })]);
  assert.deepEqual(ids(orderTopics(topics, 'top', 'all', NOW)), ['old', 'today', 'quiet']);
  assert.deepEqual(ids(orderTopics(topics, 'top', 'day', NOW)), ['today', 'quiet'], 'a new quote does not make an old post one of today\'s');
  assert.deepEqual(ids(orderTopics(topics, 'hot', 'day', NOW)), ['today', 'quiet']);
});

test('a mix\'s weight counts for a topic whose own post is not on the board', () => {
  const topics = topicsOf([post('plain', { likes: 10, mixWeight: 1 }), quoting('q', post('n', { likes: 6 }), { mixWeight: 2 }), quoting('q2', post('n', { likes: 6 }), { mixWeight: 1 })]);
  assert.deepEqual(ids(orderTopics(topics, 'top', 'all', NOW)), ['n', 'plain'], 'by the heaviest of its rows');
});

test('what the reader did to one copy of a post is true of every copy', () => {
  const liked = post('n', { likes: 8, myVote: 1, likeUri: 'at://like', saved: true, repostUri: null, actedAt: 5, stateKnown: true, title: 'one' });
  const other = post('n', { likes: 7, myVote: 0, likeUri: null, saved: false, repostUri: null, title: 'two' });
  const quote = quoting('q', other);
  copiesAgree([quote, liked]);
  assert.deepEqual([other.likes, other.myVote, other.likeUri, other.saved, other.title], [8, 1, 'at://like', true, 'two']);
  const fresh = post('n', { likes: 7, myVote: 0, likeUri: null, saved: false });
  copiesAgree([liked, fresh]);
  assert.equal(fresh.myVote, 1, 'a copy that arrives after the like, fetched before it');
  const later = post('n', { likes: 7, myVote: 0, likeUri: null, saved: false, actedAt: 9 });
  copiesAgree([quote, liked, later]);
  assert.deepEqual([liked.myVote, liked.likes, other.myVote], [0, 7, 0], 'the last thing they did stands');
});

// ---- the ring, asked of topics (plan 2026-12-24-plan-ring-on-the-board) ----

const from = (...ids) => (p) => ids.includes(p.id);
const ringed = (posts, isIn) => ringTopics(topicsOf(posts), isIn);

test('a topic stays for its own post, for a quote and for an answer, and goes when nobody in the ring is in it', () => {
  const posts = [post('mine'), quoting('q', post('nick')), answering('r', post('top')), post('stranger')];
  assert.deepEqual(shape(ringed(posts, from('mine', 'q', 'r'))), [['mine'], ['nick', ['q', 0, 'nick']], ['top', ['r', 0, 'top']]]);
  assert.deepEqual(ringed(posts, from()), []);
});

test('strangers\' responses are left out of a topic that stays', () => {
  const nick = post('nick');
  const [topic] = ringed([quoting('friend', nick), quoting('stranger', { ...nick })], from('friend'));
  assert.deepEqual(shape([topic]), [['nick', ['friend', 0, 'nick']]]);
  assert.deepEqual(topic.posts.map((p) => p.id), ['friend'], 'and out of what it is ordered by');
});

test('an answer to a stranger who is left out hangs under what is above them', () => {
  const top = post('top');
  const posts = [top, answering('stranger', top), answering('friend', top, 'stranger')];
  assert.deepEqual(shape(topicsOf(posts)), [['top', ['stranger', 0, 'top'], ['friend', 1, 'stranger']]], 'premise');
  assert.deepEqual(shape(ringed(posts, from('friend'))), [['top', ['friend', 0, 'top']]]);
});

test('answers by people in the ring keep standing under each other', () => {
  const top = post('top');
  const [topic] = ringed([top, answering('a', top), answering('b', top, 'a')], from('a', 'b'));
  assert.deepEqual(shape([topic]), [['top', ['a', 0, 'top'], ['b', 1, 'a']]]);
});

test('two follows answering one stranger are one topic, however their answers arrived', () => {
  const root = post('root');
  const bare = (id) => post(id, { itemKind: 'reply', replyTo: { uri: 'root' } }); // a search result, or a top that is gone
  for (const posts of [[root, answering('a', root), answering('b', root)], [root, bare('a'), bare('b')]]) {
    assert.equal(topicsOf(posts).length, 1);
    assert.deepEqual(shape(ringed(posts, from('a', 'b'))), [['root', ['a', 0, 'root'], ['b', 0, 'root']]]);
  }
});

test('the topics handed over are not edited', () => {
  const all = topicsOf([quoting('friend', post('nick')), quoting('stranger', post('nick'))]);
  const before = shape(all);
  ringTopics(all, from('friend'));
  assert.deepEqual(shape(all), before);
});
