// The best-liked replies to a topic, on a tap (plan 2026-12-23-plan-formats-and-types,
// phase 6): one request, judged as the thread page judges them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLens } from '../js/substrates/lens.js';

const uri = (n) => `at://did:plc:${n}/app.bsky.feed.post/${n}`;
const view = (n, likeCount = 0, over = {}) => ({ uri: uri(n), cid: `c-${n}`, author: { did: `did:plc:${n}`, handle: `${n}.test` },
  record: { text: `words of ${n}`, createdAt: '2026-12-20T10:00:00Z' }, indexedAt: '2026-12-20T10:00:00Z', likeCount, replyCount: 0, repostCount: 0, ...over });
const threadOf = (...replies) => ({ thread: { $type: 'app.bsky.feed.defs#threadViewPost', post: view('top'), replies: replies.map((r) => (r.uri && r.author ? { $type: 'app.bsky.feed.defs#threadViewPost', post: r } : r)) } });
const lensOn = (answer, { asks = [], status = 200, hiddenUris } = {}) => createLens({ hiddenUris, transport: async (url) => { asks.push(url); return { ok: status === 200, status, json: async () => answer }; } });
const names = (posts) => posts.map((p) => p.author.split('.')[0]);

test('the three best liked, best first, for one request', async () => {
  const asks = [];
  const got = await lensOn(threadOf(view('a', 1), view('b', 40), view('c', 9), view('d', 12)), { asks }).topReplies(uri('top'));
  assert.deepEqual(names(got), ['b', 'd', 'c']);
  assert.equal(asks.length, 1);
  const q = new URL(asks[0]).searchParams;
  assert.deepEqual([q.get('uri'), q.get('depth'), q.get('parentHeight')], [uri('top'), '1', '0']);
});

test('replies the board already shows are passed over for the next best', async () => {
  const got = await lensOn(threadOf(view('a', 1), view('b', 40), view('c', 9), view('d', 12))).topReplies(uri('top'), { except: [uri('b')] });
  assert.deepEqual(names(got), ['d', 'c', 'a']);
});

test('what the reader does not see on a thread they do not see here', async () => {
  const got = await lensOn(threadOf(view('a', 1), view('gone', 90), view('spam', 80, { labels: [{ val: '!hide' }] }),
    { $type: 'app.bsky.feed.defs#blockedPost', uri: uri('x'), blocked: true }, { $type: 'app.bsky.feed.defs#notFoundPost', uri: uri('y'), notFound: true }),
  { hiddenUris: new Set([uri('gone')]) }).topReplies(uri('top'));
  assert.deepEqual(names(got), ['a']);
});

test('someone the reader blocked is left out', async () => {
  const session = { did: 'did:plc:me', fetchHandler: async (path) => ({ ok: true, status: 200, json: async () => (path.includes('getPostThread') ? threadOf(view('a', 1), view('foe', 90))
    : path.includes('getBlocks') ? { blocks: [{ did: 'did:plc:foe', viewer: { blocking: 'at://b' } }] } : { preferences: [], mutes: [], lists: [] }) }) };
  const lens = createLens({ session });
  await lens.loadPosture();
  assert.deepEqual(names(await lens.topReplies(uri('top'))), ['a']);
});

test('the ring opens as it does on a thread: a topic inside it brings everyone, when the reader set it so', async () => {
  const session = { did: 'did:plc:top', fetchHandler: async (path) => ({ ok: true, status: 200, json: async () => (path.includes('getPostThread') ? threadOf(view('a', 1), view('b', 2)) : { follows: [], followers: [] }) }) };
  const lens = createLens({ session });
  await lens.applyScope('me', { opensThreads: false });
  assert.deepEqual(names(await lens.topReplies(uri('top'))), []);
  await lens.applyScope('me', { opensThreads: true });
  assert.deepEqual(names(await lens.topReplies(uri('top'))), ['b', 'a']);
});

test('a deleted post is told apart from a request that failed', async () => {
  const gone = [[{ error: 'NotFound', message: 'Post not found: x' }, 400], [{ thread: { $type: 'app.bsky.feed.defs#notFoundPost', uri: uri('top'), notFound: true } }, 200]];
  for (const [answer, status] of gone) await assert.rejects(lensOn(answer, { status }).topReplies(uri('top')), (e) => e.gone === true);
  await assert.rejects(lensOn({ message: 'busy' }, { status: 502 }).topReplies(uri('top')), (e) => !e.gone && /502/.test(e.message));
});
