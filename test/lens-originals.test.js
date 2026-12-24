// What a post is about travels with it (plan 2026-12-23-plan-formats-and-types, phase 4):
// a quote's original and a reply's thread top, judged by the reader's own rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shapeLensFeed, feedItemMeta, buildPosture, withRing, createLens, EMPTY_POSTURE } from '../js/substrates/lens.js';

const SRC = { feedId: 'lens:x', feedSlug: 'x', feedTitle: 'X', feedKind: 'mix' };
const who = (n, viewer) => ({ did: `did:plc:${n}`, handle: `${n}.test`, displayName: n, ...(viewer ? { viewer } : {}) });
const uri = (n) => `at://did:plc:${n}/app.bsky.feed.post/${n}`;
const view = (n, over = {}) => ({ uri: uri(n), cid: `cid-${n}`, author: who(n), record: { text: `words of ${n}`, createdAt: '2026-12-20T10:00:00Z' },
  indexedAt: '2026-12-20T10:00:00Z', likeCount: 7, replyCount: 3, repostCount: 2, quoteCount: 1, ...over });
const record = (n, over = {}) => { const { record: value, ...v } = view(n); return { $type: 'app.bsky.embed.record#viewRecord', ...v, value, embeds: [], labels: [], ...over }; };
const quote = (n, rec, over = {}) => ({ post: view(n, { embed: { $type: 'app.bsky.embed.record#view', record: rec }, ...over }) });
const shapeOne = (item, posture = EMPTY_POSTURE) => shapeLensFeed({ feed: [item] }, SRC, {}, posture).posts[0];
const VIDEO = { $type: 'app.bsky.embed.video#view', thumbnail: 'https://t/1.jpg', playlist: 'https://v/1.m3u8' };

test('a quote carries its original as a post: words, person, counts and media', () => {
  const p = shapeOne(quote('q', record('nick', { embeds: [VIDEO] })));
  assert.equal(p.original.id, uri('nick'));
  assert.deepEqual([p.original.body, p.original.author, p.original.likes, p.original.commentCount, p.original.cid], ['words of nick', 'nick.test', 7, 3, 'cid-nick']);
  assert.equal(p.original.media.kind, 'video');
  assert.equal(p.original.stateKnown, false, 'an embedded copy does not say what the reader did to it');
});

test('a quote with a picture of its own carries its original too', () => {
  const embed = { $type: 'app.bsky.embed.recordWithMedia#view', media: { $type: 'app.bsky.embed.images#view', images: [{ thumb: 't', fullsize: 'f', alt: '' }] }, record: { record: record('nick') } };
  const p = shapeOne({ post: view('q', { embed }) });
  assert.equal(p.original.id, uri('nick'));
  assert.equal(p.media.kind, 'images');
});

test('a reply carries the top of its thread, with what the reader did to it', () => {
  const root = view('top', { viewer: { like: 'at://me/like/1' } });
  const p = shapeOne({ post: view('r'), reply: { root, parent: view('mid') } });
  assert.equal(p.original.id, uri('top'));
  assert.equal(p.original.myVote, 1);
  assert.notEqual(p.original.stateKnown, false);
  assert.equal(p.replyTo.uri, uri('mid'));
});

test('a reply that also quotes is about its thread, and keeps its quote', () => {
  const p = shapeOne({ ...quote('r', record('nick')), reply: { root: view('top'), parent: view('top') } });
  assert.equal(p.original.id, uri('top'));
  assert.equal(p.quoted.uri, uri('nick'));
});

const posture = (over) => ({ ...buildPosture(over, 0), hiddenUris: new Set(over.hidden || []) });
const word = [{ $type: 'app.bsky.actor.defs#mutedWordsPref', items: [{ value: 'nick', targets: ['content'] }] }];
const HIDDEN = [
  ['muted account', posture({ mutes: [who('nick')] }), {}, 'hidden'],
  ['muted by the server\'s word', EMPTY_POSTURE, { author: who('nick', { muted: true }) }, 'hidden'],
  ['muted word', posture({ preferences: word }), {}, 'hidden'],
  ['blocked account', posture({ blocks: [who('nick')] }), {}, 'blocked'],
  ['blocked by them', EMPTY_POSTURE, { author: who('nick', { blockedBy: true }) }, 'blocked'],
  ['labeled hide', EMPTY_POSTURE, { labels: [{ val: '!hide' }] }, 'hidden'],
  ['hidden by the reader', posture({ hidden: [uri('nick')] }), {}, 'hidden'],
];
for (const [name, rules, over, says] of HIDDEN) {
  test(`${name}: no original, and the quote card says so instead of quoting them`, () => {
    const p = shapeOne(quote('q', record('nick', over)), rules);
    assert.equal(p.original, undefined);
    assert.deepEqual(p.quoted, { uri: uri('nick'), unavailable: says });
    if (name !== 'muted by the server\'s word' && name !== 'blocked by them') {
      const r = shapeOne({ post: view('r'), reply: { root: view('nick', over), parent: view('mid') } }, rules);
      assert.equal(r.original, undefined, 'nor for a reply under it');
    }
  });
}

test('a stranger quoted by somebody in the ring is still what the quote is about', () => {
  const ring = withRing(EMPTY_POSTURE, { members: ['did:plc:q'] });
  const p = shapeOne(quote('q', record('nick')), ring);
  assert.equal(p.original.id, uri('nick'));
  assert.equal(p.quoted.excerpt, 'words of nick');
});

for (const gone of ['viewNotFound', 'viewBlocked', 'viewDetached']) {
  test(`a quote whose original is ${gone} has none`, () => {
    assert.equal(shapeOne(quote('q', { $type: `app.bsky.embed.record#${gone}`, uri: uri('nick') })).original, undefined);
  });
}
test('a quoted feed is not an original', () => {
  assert.equal(shapeOne(quote('q', { $type: 'app.bsky.feed.defs#generatorView', uri: 'at://x/app.bsky.feed.generator/y' })).original, undefined);
});
test('a thread whose top is deleted or blocked gives none', () => {
  for (const root of [{ $type: 'app.bsky.feed.defs#notFoundPost', uri: uri('top'), notFound: true }, { $type: 'app.bsky.feed.defs#blockedPost', uri: uri('top'), blocked: true }]) {
    assert.equal(shapeOne({ post: view('r'), reply: { root, parent: view('mid') } }).original, undefined);
  }
});

test('a reposted reply keeps who reposted it and what it answers', () => {
  assert.deepEqual(feedItemMeta({ post: view('r'), reply: { root: view('top'), parent: view('mid') }, reason: { $type: 'app.bsky.feed.defs#reasonRepost', by: who('fan') } }),
    { itemKind: 'repost', repostBy: 'fan.test', replyTo: { uri: uri('mid'), author: 'mid.test', excerpt: 'words of mid' } });
});

// ---- what the reader did to a quoted original: one getPosts a page, signed in only ----
const lensWith = (feed, posts, { asks = [], hang = false } = {}) => createLens({ session: { did: 'did:plc:me', fetchHandler: async (path) => {
  asks.push(path);
  if (path.includes('getPosts')) { if (hang) return new Promise(() => {}); return posts; }
  return { ok: true, status: 200, json: async () => ({ feed, cursor: 'c' }) };
} } });
const ok = (posts) => ({ ok: true, status: 200, json: async () => ({ posts }) });
const FEED = { kind: 'feed', uri: 'at://f/app.bsky.feed.generator/f' };
const liked = view('nick', { likeCount: 9, viewer: { like: 'at://me/like/9', bookmarked: true, repost: 'at://me/repost/9', threadMuted: true } });

test('a page asks once what the reader did to the originals it quotes, and only those', async () => {
  const asks = [];
  const { posts } = await lensWith([quote('q1', record('nick')), quote('q2', record('nick')), quote('q3', record('held')), { post: view('held') },
    { post: view('r'), reply: { root: view('top'), parent: view('top') } }], ok([liked]), { asks }).feed(FEED);
  const got = asks.filter((a) => a.includes('getPosts'));
  assert.equal(got.length, 1);
  assert.deepEqual(new URLSearchParams(got[0].split('?')[1]).getAll('uris'), [uri('nick')], 'each once; not one the page holds, not a thread\'s top');
  for (const p of posts.slice(0, 2)) {
    assert.deepEqual([p.original.myVote, p.original.likeUri, p.original.likes, p.original.saved, p.original.repostUri, p.original.threadMute, p.original.stateKnown],
      [1, 'at://me/like/9', 9, true, 'at://me/repost/9', true, true]);
  }
});

test('nothing quoted, or nobody signed in, asks nothing', async () => {
  const asks = [];
  await lensWith([{ post: view('a') }], ok([]), { asks }).feed(FEED);
  const guest = createLens({ transport: async (url) => { asks.push(url); return { ok: true, status: 200, json: async () => ({ feed: [quote('q', record('nick'))] }) }; } });
  const { posts } = await guest.feed(FEED);
  assert.equal(posts[0].original.id, uri('nick'));
  assert.equal(asks.filter((a) => a.includes('getPosts')).length, 0);
});

test('when that read fails or does not come back in time, the page is shown without it', async () => {
  for (const [posts, opts] of [[{ ok: false, status: 502, json: async () => ({}) }, {}], [ok([]), {}], [null, { hang: true }]]) {
    const t0 = Date.now();
    const page = await lensWith([quote('q', record('nick'))], posts, opts).feed(FEED);
    assert.equal(page.posts[0].original.stateKnown, false);
    assert.ok(Date.now() - t0 < 2500);
  }
});

test('a mix asks once for all its sources; a hashtag board asks too', async () => {
  const asks = [];
  const lens = lensWith([quote('q', record('nick'))], ok([liked]), { asks });
  const mix = await lens.mix([{ id: 'a', source: FEED, title: 'A', weight: 1 }, { id: 'b', source: { ...FEED, uri: `${FEED.uri}2` }, title: 'B', weight: 1 }], { slug: 'm' });
  assert.equal(asks.filter((a) => a.includes('getPosts')).length, 1);
  assert.equal(mix.posts[0].original.myVote, 1);
  assert.equal(mix.sources[1].posts[0].original.myVote, 1);
});

test('readerState reads one post before a write, and says when it is gone', async () => {
  assert.equal((await lensWith([], ok([liked])).readerState(uri('nick'))).likeUri, 'at://me/like/9');
  await assert.rejects(lensWith([], ok([])).readerState(uri('nick')), /no longer there/);
});
