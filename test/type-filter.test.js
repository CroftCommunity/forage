// What kind of post a board shows (plan 2026-12-23-plan-formats-and-types, phase 1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, KEY, active, set, typeOf, matches, fewWords } from '../js/type-filter.js';
import { shapeLensFeed } from '../js/substrates/lens.js';

function withSession(sess, fn) {
  const saved = globalThis.sessionStorage;
  globalThis.sessionStorage = typeof sess === 'function' ? { getItem: sess, setItem: sess }
    : { getItem: (k) => sess[k] ?? null, setItem: (k, v) => { sess[k] = String(v); } };
  try { return fn(sess); } finally { if (saved === undefined) delete globalThis.sessionStorage; else globalThis.sessionStorage = saved; }
}

// typed through the real shaper, from the views the network sends
const typeFrom = (embed) => typeOf(shapeLensFeed({ feed: [{ post: { uri: 'at://did:plc:a/app.bsky.feed.post/1', cid: 'c',
  author: { did: 'did:plc:a', handle: 'a.test' }, record: { text: 'words', createdAt: '2026-12-01T00:00:00Z' }, ...(embed ? { embed } : {}) } }] },
{ feedId: 'f', feedSlug: 'f', feedTitle: 'F' }).posts[0]);
const picture = { thumb: 'https://img.test/t', fullsize: 'https://img.test/f', alt: '' };
const pictures = { $type: 'app.bsky.embed.images#view', images: [picture] };
const video = { $type: 'app.bsky.embed.video#view', playlist: 'https://v.test/p.m3u8', thumbnail: 'https://img.test/v' };
const link = (over) => ({ $type: 'app.bsky.embed.external#view', external: { uri: 'https://news.test/a', title: 'A', description: '', ...over } });
const quoted = { $type: 'app.bsky.embed.record#view', record: { $type: 'app.bsky.embed.record#viewRecord', uri: 'at://did:plc:b/app.bsky.feed.post/2',
  author: { did: 'did:plc:b', handle: 'b.test' }, value: { text: 'original' }, embeds: [video] } };

test('a post is typed by what it carries itself', () => {
  assert.equal(typeFrom(null), 'text');
  assert.equal(typeFrom(pictures), 'photo');
  assert.equal(typeFrom({ $type: 'app.bsky.embed.gallery#view', items: [{ $type: 'app.bsky.embed.gallery#viewImage', thumbnail: 'https://img.test/t', fullsize: 'https://img.test/f', alt: '', aspectRatio: { width: 1, height: 1 } }] }), 'photo');
  assert.equal(typeFrom(video), 'video');
  assert.equal(typeFrom(link({ uri: 'https://media.tenor.com/abcdefghAAAAC/cat.gif?hh=200&ww=200' })), 'video', 'a GIF moves');
  assert.equal(typeFrom(link({ thumb: 'https://img.test/og' })), 'text', 'a link is words, picture or not');
  assert.equal(typeFrom(link({})), 'text');
  assert.equal(typeFrom(quoted), 'text', 'quoting a video is not posting one');
  assert.equal(typeFrom({ $type: 'app.bsky.embed.recordWithMedia#view', media: pictures, record: quoted }), 'photo');
});

test('All matches everything; each other type matches its own and nothing else', () => {
  const posts = { text: {}, photo: { media: { kind: 'images' } }, video: { media: { kind: 'video' } } };
  assert.deepEqual(TYPES.map((t) => t.id), ['all', 'text', 'photo', 'video']);
  for (const [type, p] of Object.entries(posts)) {
    assert.deepEqual(TYPES.map((t) => t.id).filter((id) => matches(p, id)), ['all', type]);
  }
});

test('the choice is this visit\'s; anything unknown or unreadable is All', () => {
  withSession({}, (s) => { assert.equal(active(), 'all'); set('video'); assert.equal(s[KEY], 'video'); assert.equal(active(), 'video'); });
  withSession({ [KEY]: 'gif' }, () => assert.equal(active(), 'all'));
  withSession(() => { throw new Error('denied'); }, () => { assert.equal(active(), 'all'); assert.doesNotThrow(() => set('photo')); });
  withSession({}, () => assert.throws(() => set('gif'), /gif/));
});

test('a short board says how many it found, and promises More only where there is More', () => {
  assert.equal(fewWords({ type: 'video', found: 3, loaded: 30, more: true }), '3 video posts in the 30 loaded so far. More looks further.');
  assert.equal(fewWords({ type: 'text', found: 1, loaded: 30, more: true }), '1 text post in the 30 loaded so far. More looks further.');
  assert.equal(fewWords({ type: 'photo', found: 0, loaded: 30, more: false }), 'No photo posts in the 30 here.');
  assert.equal(fewWords({ type: 'photo', found: 7, loaded: 9, more: true }).startsWith('7 '), true);
  assert.equal(fewWords({ type: 'photo', found: 8, loaded: 9, more: true }), null, 'a screenful needs no explaining');
  assert.equal(fewWords({ type: 'all', found: 0, loaded: 9, more: true }), null, 'with no type on there is nothing to say');
});
