// Which writes are counted: the ones that went through, by kind, and never an undo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countingLens } from '../js/usage/actions.js';

const rig = (over = {}) => {
  const calls = []; const counted = [];
  const say = (name) => async (...args) => { calls.push([name, args]); return `${name} answered`; };
  const lens = { like: say('like'), unlike: say('unlike'), repost: say('repost'), unrepost: say('unrepost'), bookmark: say('bookmark'),
    publish: say('publish'), follow: say('follow'), unfollow: say('unfollow'), unfollowAll: say('unfollowAll'), feed: say('feed'),
    async followWrites() { return 'chunks'; }, async followAll(...args) { calls.push(['followAll', args]); return this.followWrites(); }, ...over };
  return { lens, counting: countingLens(lens, (n) => counted.push(n)), calls, counted };
};

test('each write that goes through is counted once, with its arguments and its answer unchanged', async () => {
  const r = rig();
  assert.equal(await r.counting.like('u', 'c'), 'like answered');
  await r.counting.repost('u', 'c'); await r.counting.bookmark('u', 'c', true);
  await r.counting.publish({ text: 'x', replyTo: { root: {} } }); await r.counting.follow('did');
  assert.equal(await r.counting.followAll(['a'], { via: 1 }), 'chunks', 'and a method that uses `this` still works');
  assert.deepEqual(r.counted, ['liked', 'reposted', 'saved', 'replied', 'followed', 'followed']);
  assert.deepEqual(r.calls.slice(0, 3), [['like', ['u', 'c']], ['repost', ['u', 'c']], ['bookmark', ['u', 'c', true]]]);
});

test('undoing, unsaving, a new post and a quote count nothing', async () => {
  const r = rig();
  for (const undo of ['unlike', 'unrepost', 'unfollow', 'unfollowAll', 'feed']) await r.counting[undo]('u');
  await r.counting.bookmark('u', 'c', false); await r.counting.publish({ text: 'x' }); await r.counting.publish({ text: 'x', quote: {} }); await r.counting.publish();
  assert.deepEqual(r.counted, []);
});

test('a write that fails counts nothing, and the failure reaches the caller', async () => {
  const no = async () => { throw new Error('refused'); };
  const r = rig({ like: no, followAll: no });
  await assert.rejects(r.counting.like('u', 'c'), /refused/); await assert.rejects(r.counting.followAll(['a'], { wholePack: true }), /refused/);
  assert.deepEqual(r.counted, []);
});

test('following a whole pack is its own count, even when one person was left in it', async () => {
  const r = rig(); await r.counting.followAll(['a'], { wholePack: true });
  assert.deepEqual(r.counted, ['followed_starter_pack']);
});
