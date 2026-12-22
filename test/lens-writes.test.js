// 3c: boost = like — the lens' FIRST write (DL-013), OAuth-bound. The write
// pair is exactly app.bsky.feed.like create + delete (D1-pinned shapes);
// test/invariants.test.js narrows the no-write-path proof to precisely this
// pair in the same commit. Hermetic over a recording session fake.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLens, shapeLensPost } from '../js/substrates/lens.js';

const SRC = { feedId: 'lens:x', feedSlug: 'x', feedTitle: 'X' };

function writerSession({ failWith } = {}) {
  const calls = [];
  const fetchHandler = async (path, init = {}) => {
    calls.push({ path, method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null });
    if (failWith) return { ok: false, status: failWith, json: async () => ({ error: 'Boom' }) };
    return { ok: true, status: 200, json: async () => ({ uri: 'at://did:plc:me/app.bsky.feed.like/3xyz', cid: 'likecid' }) };
  };
  return { session: { did: 'did:plc:me', handle: 'me.test', fetchHandler }, calls };
}

test('shapes carry cid and likeUri (authed viewer.like → the exact at-uri; absent → null)', () => {
  const liked = shapeLensPost({ uri: 'at://d/p/1', cid: 'c1', author: { did: 'd', handle: 'h' },
    record: { text: 't', createdAt: '2026-08-25T00:00:00Z' }, likeCount: 2,
    viewer: { like: 'at://did:plc:me/app.bsky.feed.like/3aaa' } }, SRC);
  assert.equal(liked.cid, 'c1');
  assert.equal(liked.likeUri, 'at://did:plc:me/app.bsky.feed.like/3aaa');
  assert.equal(liked.myVote, 1);
  const unliked = shapeLensPost({ uri: 'at://d/p/1', cid: 'c1', author: { did: 'd', handle: 'h' },
    record: { text: 't', createdAt: '2026-08-25T00:00:00Z' }, likeCount: 2 }, SRC);
  assert.equal(unliked.likeUri, null);
});

test('like() sends the D1-pinned record shape to createRecord in MY repo and returns the like uri', async () => {
  const { session, calls } = writerSession();
  const res = await createLens({ session }).like('at://did:plc:author/app.bsky.feed.post/3post', 'postcid');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, 'POST');
  assert.ok(calls[0].path.startsWith('/xrpc/com.atproto.repo.createRecord'));
  const b = calls[0].body;
  assert.equal(b.repo, 'did:plc:me');
  assert.equal(b.collection, 'app.bsky.feed.like');
  assert.equal(b.record.$type, 'app.bsky.feed.like');
  assert.deepEqual(b.record.subject, { uri: 'at://did:plc:author/app.bsky.feed.post/3post', cid: 'postcid' });
  assert.ok(b.record.createdAt, 'createdAt present');
  assert.equal(res.likeUri, 'at://did:plc:me/app.bsky.feed.like/3xyz');
});

test('unlike() deletes the EXACT rkey from my like collection', async () => {
  const { session, calls } = writerSession();
  await createLens({ session }).unlike('at://did:plc:me/app.bsky.feed.like/3xyz');
  assert.equal(calls.length, 1);
  assert.ok(calls[0].path.startsWith('/xrpc/com.atproto.repo.deleteRecord'));
  assert.deepEqual(calls[0].body, { repo: 'did:plc:me', collection: 'app.bsky.feed.like', rkey: '3xyz' });
});

test('failures throw with words (the UI restores the pre-flip state on this signal)', async () => {
  const { session } = writerSession({ failWith: 500 });
  await assert.rejects(() => createLens({ session }).like('at://x/y/z', 'c'), /like.*500|500.*like/i);
  await assert.rejects(() => createLens({ session }).unlike('at://did:plc:me/app.bsky.feed.like/3xyz'), /unlike.*500|500.*unlike/i);
});

test('writes refuse without a session, with words', async () => {
  await assert.rejects(() => createLens({}).like('at://x/y/z', 'c'), /session|sign/i);
  await assert.rejects(() => createLens({}).unlike('at://x/y/z'), /session|sign/i);
});

// ---- 3w: publish — the lens starts writing posts ----
// Until now the lens wrote exactly one kind of record (its own likes). This is
// the second kind, and it is the one that turns Forage from a reader into a
// forum. It stays narrow on purpose: our own repo, one collection, a record
// built by the pure composer, and nothing implicit.

test('3w: publish writes MY post to MY repo, with the composer\'s record verbatim', async () => {
  const calls = [];
  const fetchHandler = async (path, init = {}) => {
    calls.push({ path, body: init.body ? JSON.parse(init.body) : null });
    return { ok: true, status: 200, json: async () => ({ uri: 'at://did:plc:me/app.bsky.feed.post/3new', cid: 'cid-new' }) };
  };
  const lens = createLens({ session: { did: 'did:plc:me', handle: 'me.test', fetchHandler } });
  const res = await lens.publish({ text: 'planting #garlic', langs: ['en'] });

  assert.equal(res.uri, 'at://did:plc:me/app.bsky.feed.post/3new');
  assert.equal(res.cid, 'cid-new');
  const put = calls.find((c) => c.path.includes('createRecord'));
  assert.ok(put, 'createRecord called');
  assert.equal(put.body.repo, 'did:plc:me', 'our own repo — the lens never writes to anyone else\'s');
  assert.equal(put.body.collection, 'app.bsky.feed.post');
  assert.equal(put.body.record.$type, 'app.bsky.feed.post');
  assert.equal(put.body.record.text, 'planting #garlic');
  assert.equal(put.body.record.facets.length, 1, 'the hashtag is faceted, so the network can index it');
  assert.equal(put.body.record.facets[0].features[0].tag, 'garlic');
  assert.ok(put.body.record.createdAt, 'a timestamp the lexicon requires');
});

test('3w: publish refuses without a session, and refuses a post the composer rejects', async () => {
  await assert.rejects(() => createLens({}).publish({ text: 'hello' }), /session|sign/i);

  const fetchHandler = async () => ({ ok: true, status: 200, json: async () => ({}) });
  const lens = createLens({ session: { did: 'did:plc:me', handle: 'me.test', fetchHandler } });
  await assert.rejects(() => lens.publish({ text: '   ' }), /empty|nothing/i);
  await assert.rejects(() => lens.publish({ text: 'x'.repeat(301) }), /too long/i);
});

test('3w: a board tag is added to the text — as a facet, not as a promise we cannot keep', async () => {
  const calls = [];
  const fetchHandler = async (path, init = {}) => {
    calls.push(init.body ? JSON.parse(init.body) : null);
    return { ok: true, status: 200, json: async () => ({ uri: 'at://x/y/z', cid: 'c' }) };
  };
  const lens = createLens({ session: { did: 'did:plc:me', handle: 'me.test', fetchHandler } });
  await lens.publish({ text: 'first tomato', tag: 'gardening' });
  const rec = calls[0].record;
  assert.equal(rec.text, 'first tomato #gardening', 'the board\'s tag joins the text');
  assert.equal(rec.facets[0].features[0].tag, 'gardening');
  // and it is not doubled when the writer already tagged it
  calls.length = 0;
  await lens.publish({ text: 'second #gardening tomato', tag: 'gardening' });
  assert.equal(calls[0].record.text, 'second #gardening tomato');
});

test('3w: a reply names its root and parent, so it threads where it was written', async () => {
  const calls = [];
  const fetchHandler = async (path, init = {}) => {
    calls.push(init.body ? JSON.parse(init.body) : null);
    return { ok: true, status: 200, json: async () => ({ uri: 'at://x/y/z', cid: 'c' }) };
  };
  const lens = createLens({ session: { did: 'did:plc:me', handle: 'me.test', fetchHandler } });
  const parent = { uri: 'at://did:plc:a/app.bsky.feed.post/p1', cid: 'cid-p1' };
  const root = { uri: 'at://did:plc:a/app.bsky.feed.post/r0', cid: 'cid-r0' };
  await lens.publish({ text: 'agreed', replyTo: { root, parent } });
  assert.deepEqual(calls[0].record.reply, { root, parent });
});

test('phase-1 finding: publish passes the browser language through to the record', async () => {
  const calls = [];
  const fetchHandler = async (path, init = {}) => {
    calls.push(init.body ? JSON.parse(init.body) : null);
    return { ok: true, status: 200, json: async () => ({ uri: 'at://x/y/z', cid: 'c' }) };
  };
  const lens = createLens({ session: { did: 'did:plc:me', handle: 'me.test', fetchHandler } });
  await lens.publish({ text: 'hello', navLang: 'pt-BR' });
  assert.deepEqual(calls[0].record.langs, ['pt'], 'the post says what language it is in');
});

// ---- Phase 2: delete your own post ----
// 3w made Forage able to write and not to unwrite. That is a bad property for
// a forum and a worse one for trust: a client that can post but not remove is
// asking for more faith than it earns. The guard matters more than the button —
// a delete that can reach another repo is a different capability wearing this
// one's name.

test('phase 2: canDelete is true only for YOUR OWN post, and only with a session', async () => {
  const { canDelete } = await import('../js/substrates/lens.js');
  const mine = { id: 'at://did:plc:me/app.bsky.feed.post/p1', authorId: 'did:plc:me' };
  const theirs = { id: 'at://did:plc:you/app.bsky.feed.post/p2', authorId: 'did:plc:you' };
  const session = { did: 'did:plc:me' };

  assert.equal(canDelete(mine, session), true);
  assert.equal(canDelete(theirs, session), false, 'never offer to delete someone else’s post');
  assert.equal(canDelete(mine, null), false, 'no session, no delete');
  // a masked or muted shape has authorId null — it must not match a null did
  assert.equal(canDelete({ id: 'at://x/y/z', authorId: null }, { did: null }), false,
    'null must never equal null into a delete');
  assert.equal(canDelete({ id: 'at://x/y/z', authorId: null }, session), false);
  // the at-uri has to agree with the author: a shape claiming to be ours while
  // its uri points at another repo is not ours
  assert.equal(canDelete({ id: 'at://did:plc:you/app.bsky.feed.post/p3', authorId: 'did:plc:me' }, session), false,
    'the uri is the authority, not the label');
});

test('phase 2: deletePost removes MY post, and refuses a uri outside my repo', async () => {
  const calls = [];
  const fetchHandler = async (path, init = {}) => {
    calls.push({ path, body: init.body ? JSON.parse(init.body) : null });
    return { ok: true, status: 200, json: async () => ({}) };
  };
  const lens = createLens({ session: { did: 'did:plc:me', handle: 'me.test', fetchHandler } });

  await lens.deletePost('at://did:plc:me/app.bsky.feed.post/3abc');
  const del = calls.find((c) => c.path.includes('deleteRecord'));
  assert.ok(del, 'deleteRecord called');
  assert.deepEqual(del.body, { repo: 'did:plc:me', collection: 'app.bsky.feed.post', rkey: '3abc' });

  // the guard: even called directly, it will not touch another repo
  await assert.rejects(() => lens.deletePost('at://did:plc:someoneelse/app.bsky.feed.post/3xyz'),
    /your own|own repo|not yours/i);
  // and it will not delete a non-post record through the post path
  await assert.rejects(() => lens.deletePost('at://did:plc:me/app.bsky.feed.like/3like'),
    /post/i);
  assert.equal(calls.filter((c) => c.path.includes('deleteRecord')).length, 1,
    'exactly one delete reached the network — the refusals never called out');
});

test('phase 2: deletePost refuses without a session, and refuses a malformed uri', async () => {
  await assert.rejects(() => createLens({}).deletePost('at://did:plc:me/app.bsky.feed.post/x'), /session|sign/i);
  const fetchHandler = async () => ({ ok: true, status: 200, json: async () => ({}) });
  const lens = createLens({ session: { did: 'did:plc:me', handle: 'me.test', fetchHandler } });
  for (const bad of ['', 'not-a-uri', 'at://did:plc:me', 'https://bsky.app/profile/x/post/y']) {
    await assert.rejects(() => lens.deletePost(bad), /uri|post/i, `${JSON.stringify(bad)} is not a post uri`);
  }
});

// ---- Phase 3.2: the upload path ----

test('3.2: uploadImage sends the bytes and returns the blob ref', async () => {
  const calls = [];
  const fetchHandler = async (path, init = {}) => {
    calls.push({ path, ctype: init.headers?.['content-type'], body: init.body });
    return { ok: true, status: 200, json: async () => ({ blob: {
      $type: 'blob', ref: { $link: 'bafkreiabc' }, mimeType: 'image/png', size: 268 } }) };
  };
  const lens = createLens({ session: { did: 'did:plc:me', handle: 'me.test', fetchHandler } });
  const file = new File([new Uint8Array(268)], 'x.png', { type: 'image/png' });
  const b = await lens.uploadImage(file);

  assert.deepEqual(b, { $type: 'blob', ref: { $link: 'bafkreiabc' }, mimeType: 'image/png', size: 268 });
  const up = calls.find((c) => c.path.includes('uploadBlob'));
  assert.ok(up, 'uploadBlob called');
  assert.equal(up.ctype, 'image/png', 'the file’s own type is sent — the PDS sniffs anyway, but lying is pointless');
  assert.ok(up.body instanceof Blob || up.body instanceof ArrayBuffer || ArrayBuffer.isView(up.body),
    'the raw bytes go up, not JSON');
});

test('3.2: uploadImage refuses an oversized file BEFORE spending the upload', async () => {
  const calls = [];
  const fetchHandler = async (path) => { calls.push(path); return { ok: true, status: 200, json: async () => ({}) }; };
  const lens = createLens({ session: { did: 'did:plc:me', handle: 'me.test', fetchHandler } });
  // finding C: the PDS accepts this upload with a 200 and only fails at
  // createRecord, so the check has to be here or the user waits for nothing
  const big = new File([new Uint8Array(2100928)], 'big.png', { type: 'image/png' });
  await assert.rejects(() => lens.uploadImage(big), /2100928|too (big|large)/i);
  assert.equal(calls.length, 0, 'nothing was uploaded — that is the point');

  const notAnImage = new File([new Uint8Array(10)], 'x.pdf', { type: 'application/pdf' });
  await assert.rejects(() => lens.uploadImage(notAnImage), /image/i);
  assert.equal(calls.length, 0);
});

test('3.2: uploadImage refuses without a session', async () => {
  const file = new File([new Uint8Array(4)], 'x.png', { type: 'image/png' });
  await assert.rejects(() => createLens({}).uploadImage(file), /session|sign/i);
});

test('3.2: publish carries images through to the record', async () => {
  const calls = [];
  const fetchHandler = async (path, init = {}) => {
    calls.push({ path, body: init.body && typeof init.body === 'string' ? JSON.parse(init.body) : null });
    return { ok: true, status: 200, json: async () => ({ uri: 'at://x/y/z', cid: 'c' }) };
  };
  const lens = createLens({ session: { did: 'did:plc:me', handle: 'me.test', fetchHandler } });
  const b = { $type: 'blob', ref: { $link: 'bafkreiabc' }, mimeType: 'image/png', size: 268 };
  await lens.publish({ text: 'look', images: [{ blob: b, alt: 'a description' }], navLang: 'en' });
  const rec = calls.find((c) => c.path.includes('createRecord')).body.record;
  assert.equal(rec.embed.$type, 'app.bsky.embed.images');
  assert.deepEqual(rec.embed.images[0].image, b);
  assert.equal(rec.embed.images[0].alt, 'a description');
});

// ── P5: the EIGHTH lens write — fyi.forage.tagsub ────────────────────────────
// The first record Forage defines for itself that the lens actually writes.
// AGENTS.md lists every write and test/invariants.test.js counts them precisely
// so an eighth has to be argued for; the argument is in
// docs/LEXICON-REGISTER.md § fyi.forage.tagsub, and it is that across the
// official lexicons a subscription always points at a thing that EXISTS — a
// record or an identity — and a hashtag is neither.
//
// Everything the like pair proved has to hold here too: our repo and no other,
// a shape read off the lexicon rather than restated, and a delete bound to one
// exact rkey.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const TAGSUB_LEX = JSON.parse(readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'lexicons', 'fyi.forage.tagsub.json'), 'utf8'));

function repoSession({ records = [], failWith = null } = {}) {
  const calls = [];
  const fetchHandler = async (path, init = {}) => {
    calls.push({ path, method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null });
    if (failWith) return { ok: false, status: failWith, json: async () => ({ error: 'Boom' }) };
    if (path.includes('listRecords')) {
      return { ok: true, status: 200, json: async () => ({ records }) };
    }
    return { ok: true, status: 200,
      json: async () => ({ uri: 'at://did:plc:me/fyi.forage.tagsub/3tag1', cid: 'tagcid' }) };
  };
  return { session: { did: 'did:plc:me', handle: 'me.test', fetchHandler }, calls };
}

test('saveTagSub writes a record that satisfies the lexicon, into MY repo', async () => {
  const { session, calls } = repoSession();
  const res = await createLens({ session }).saveTagSub('harvest');
  assert.equal(calls.length, 1);
  assert.ok(calls[0].path.startsWith('/xrpc/com.atproto.repo.createRecord'));
  const b = calls[0].body;
  assert.equal(b.repo, 'did:plc:me');
  assert.equal(b.collection, 'fyi.forage.tagsub');
  assert.equal(b.record.$type, 'fyi.forage.tagsub');
  // read the schema, do not restate it — a copy of a schema is a second schema
  for (const req of TAGSUB_LEX.defs.main.record.required) {
    assert.ok(b.record[req] !== undefined, `record carries the required ${req}`);
  }
  assert.equal(b.record.tag, 'harvest');
  assert.match(b.record.createdAt, /^\d{4}-\d\d-\d\dT/);
  assert.equal(res.rkey, '3tag1', 'the rkey comes back, because Remove needs it');
});

test('tagSubs lists MY repo and returns tag+rkey pairs', async () => {
  const { session, calls } = repoSession({ records: [
    { uri: 'at://did:plc:me/fyi.forage.tagsub/3aa', value: { tag: 'harvest', createdAt: '2026-08-01T00:00:00.000Z' } },
    { uri: 'at://did:plc:me/fyi.forage.tagsub/3bb', value: { tag: 'mycology', createdAt: '2026-08-02T00:00:00.000Z' } },
  ] });
  const out = await createLens({ session }).tagSubs();
  assert.ok(calls[0].path.startsWith('/xrpc/com.atproto.repo.listRecords'));
  assert.match(calls[0].path, /repo=did%3Aplc%3Ame/, 'the list addresses my repo, not a handle or a guess');
  assert.match(calls[0].path, /collection=fyi\.forage\.tagsub/);
  assert.deepEqual(out, [
    { tag: 'harvest', rkey: '3aa', createdAt: '2026-08-01T00:00:00.000Z' },
    { tag: 'mycology', rkey: '3bb', createdAt: '2026-08-02T00:00:00.000Z' },
  ]);
});

test('removeTagSub deletes the EXACT rkey from my tagsub collection', async () => {
  const { session, calls } = repoSession();
  await createLens({ session }).removeTagSub('3aa');
  assert.ok(calls[0].path.startsWith('/xrpc/com.atproto.repo.deleteRecord'));
  assert.deepEqual(calls[0].body, { repo: 'did:plc:me', collection: 'fyi.forage.tagsub', rkey: '3aa' });
});

test('every tagsub write needs a session, and says so rather than failing at the network', async () => {
  const lens = createLens({ session: null });
  await assert.rejects(() => lens.saveTagSub('harvest'), /sign in/i);
  await assert.rejects(() => lens.removeTagSub('3aa'), /sign in/i);
  await assert.rejects(() => lens.tagSubs(), /sign in/i);
});

// ---- plan 2026-08-29 post-and-thread, Phase 4a: the ⋯ menu's writes ----------
// Phase 0 (D1/D2) probed every one of these live on the test account; the raw
// responses are test/fixtures/atproto/{bookmarks,graph-writes}.json. Bookmarks
// and mutes are PROCEDURES (200 with an empty body, no record); block is a
// RECORD (app.bsky.graph.block); repost is a record (app.bsky.feed.repost).

function procSession() {
  const calls = [];
  const fetchHandler = async (path, init = {}) => {
    calls.push({ path, method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null });
    // procedures answer 200 with NO body — exactly what the PDS did in D1/D2
    if (/bookmark|muteActor|unmuteActor|muteThread|unmuteThread/.test(path)) {
      return { ok: true, status: 200, json: async () => { throw new Error('no body'); }, text: async () => '' };
    }
    return { ok: true, status: 200, json: async () => ({ uri: 'at://did:plc:me/app.bsky.graph.block/3blk', cid: 'c' }) };
  };
  return { session: { did: 'did:plc:me', handle: 'me.test', fetchHandler }, calls };
}

test('4a-i: bookmark(uri, cid, true|false) is the create/delete PROCEDURE pair — no record, and an empty 200 is success', async () => {
  const { session, calls } = procSession();
  const lens = createLens({ session });
  await lens.bookmark('at://did:plc:a/app.bsky.feed.post/p', 'cid1', true);
  await lens.bookmark('at://did:plc:a/app.bsky.feed.post/p', 'cid1', false);
  assert.deepEqual(calls.map((c) => [c.path, c.method, c.body]), [
    ['/xrpc/app.bsky.bookmark.createBookmark', 'POST', { uri: 'at://did:plc:a/app.bsky.feed.post/p', cid: 'cid1' }],
    ['/xrpc/app.bsky.bookmark.deleteBookmark', 'POST', { uri: 'at://did:plc:a/app.bsky.feed.post/p' }],
  ]);
});

test('4a-i: a post shapes `saved` from viewer.bookmarked — the bookmark IS the save', () => {
  const on = shapeLensPost({ uri: 'at://d/p/1', cid: 'c1', author: { did: 'd', handle: 'h' },
    record: { text: 't', createdAt: '2026-08-25T00:00:00Z' }, viewer: { bookmarked: true } }, SRC);
  const off = shapeLensPost({ uri: 'at://d/p/1', cid: 'c1', author: { did: 'd', handle: 'h' },
    record: { text: 't', createdAt: '2026-08-25T00:00:00Z' }, viewer: {} }, SRC);
  assert.equal(on.saved, true);
  assert.equal(off.saved, false);
});

test('4a-ii: muteActor / muteThread are procedure pairs, keyed on the same subject both ways', async () => {
  const { session, calls } = procSession();
  const lens = createLens({ session });
  await lens.muteActor('did:plc:x', true);
  await lens.muteActor('did:plc:x', false);
  await lens.muteThread('at://did:plc:a/app.bsky.feed.post/root', true);
  await lens.muteThread('at://did:plc:a/app.bsky.feed.post/root', false);
  assert.deepEqual(calls.map((c) => [c.path, c.body]), [
    ['/xrpc/app.bsky.graph.muteActor', { actor: 'did:plc:x' }],
    ['/xrpc/app.bsky.graph.unmuteActor', { actor: 'did:plc:x' }],
    ['/xrpc/app.bsky.graph.muteThread', { root: 'at://did:plc:a/app.bsky.feed.post/root' }],
    ['/xrpc/app.bsky.graph.unmuteThread', { root: 'at://did:plc:a/app.bsky.feed.post/root' }],
  ]);
  assert.ok(calls.every((c) => c.method === 'POST'));
});

test('4a-ii: block() is a RECORD in my repo; unblock() deletes that exact rkey; blocking yourself is refused before any request', async () => {
  const { session, calls } = procSession();
  const lens = createLens({ session });
  const res = await lens.block('did:plc:x');
  assert.equal(res.blockUri, 'at://did:plc:me/app.bsky.graph.block/3blk');
  assert.equal(calls[0].path, '/xrpc/com.atproto.repo.createRecord');
  assert.equal(calls[0].body.repo, 'did:plc:me');
  assert.equal(calls[0].body.collection, 'app.bsky.graph.block');
  assert.equal(calls[0].body.record.$type, 'app.bsky.graph.block');
  assert.equal(calls[0].body.record.subject, 'did:plc:x');
  assert.ok(calls[0].body.record.createdAt);
  await lens.unblock('at://did:plc:me/app.bsky.graph.block/3blk');
  assert.equal(calls[1].path, '/xrpc/com.atproto.repo.deleteRecord');
  assert.deepEqual(calls[1].body, { repo: 'did:plc:me', collection: 'app.bsky.graph.block', rkey: '3blk' });
  await assert.rejects(() => lens.block('did:plc:me'), /yourself/);
  await assert.rejects(() => lens.unblock('at://did:plc:other/app.bsky.graph.block/3blk'), /outside|not yours|other/i);
  assert.equal(calls.length, 2, 'the refusals sent nothing');
});

test('4a-iii (O6): repost() / unrepost() are the like pair\'s shape on app.bsky.feed.repost; a post shapes repostUri from viewer.repost', async () => {
  const { session, calls } = procSession();
  const lens = createLens({ session });
  const r = await lens.repost('at://did:plc:a/app.bsky.feed.post/p', 'cid1');
  assert.equal(r.repostUri, 'at://did:plc:me/app.bsky.graph.block/3blk'); // whatever the fake returns as uri
  assert.equal(calls[0].body.collection, 'app.bsky.feed.repost');
  assert.deepEqual(calls[0].body.record.subject, { uri: 'at://did:plc:a/app.bsky.feed.post/p', cid: 'cid1' });
  await lens.unrepost('at://did:plc:me/app.bsky.feed.repost/3rp');
  assert.deepEqual(calls[1].body, { repo: 'did:plc:me', collection: 'app.bsky.feed.repost', rkey: '3rp' });
  const shaped = shapeLensPost({ uri: 'at://d/p/1', cid: 'c1', author: { did: 'd', handle: 'h' },
    record: { text: 't', createdAt: '2026-08-25T00:00:00Z' }, repostCount: 4,
    viewer: { repost: 'at://did:plc:me/app.bsky.feed.repost/3rp' } }, SRC);
  assert.equal(shaped.repostUri, 'at://did:plc:me/app.bsky.feed.repost/3rp');
  assert.equal(shaped.repostCount, 4);
});

test('4a: every one of these rejects with words on a non-2xx, so the menu can say so', async () => {
  const { session } = writerSession({ failWith: 403 });
  const lens = createLens({ session });
  for (const [name, fn] of [
    ['bookmark', () => lens.bookmark('at://a/b/c', 'c', true)],
    ['muteActor', () => lens.muteActor('did:plc:x', true)],
    ['muteThread', () => lens.muteThread('at://a/b/c', true)],
    ['block', () => lens.block('did:plc:x')],
    ['repost', () => lens.repost('at://a/b/c', 'c')],
  ]) await assert.rejects(fn, /403/, `${name} names the status`);
});

// ---- Phase 4b: the lens menu's remaining writes and the local hide ----------
test('4b (O5): muteWord() appends a mutedWord to mutedWordsPref by read-modify-write — the THIRD putPreferences', async () => {
  const calls = [];
  const fetchHandler = async (path, init = {}) => {
    calls.push({ path, method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null });
    if (path.includes('getPreferences')) return { ok: true, status: 200, json: async () => ({ preferences: [
      { $type: 'app.bsky.actor.defs#adultContentPref', enabled: false },
      { $type: 'app.bsky.actor.defs#mutedWordsPref', items: [{ value: 'old', targets: ['content'] }] },
    ] }) };
    return { ok: true, status: 200, json: async () => ({}) };
  };
  const lens = createLens({ session: { did: 'did:plc:me', handle: 'me.test', fetchHandler } });
  await lens.muteWord('#spoilers');
  const put = calls.find((c) => c.path.includes('putPreferences'));
  assert.ok(put, 'putPreferences was sent');
  const pref = put.body.preferences.find((p) => p.$type === 'app.bsky.actor.defs#mutedWordsPref');
  assert.deepEqual(pref.items.map((i) => i.value), ['old', 'spoilers'], 'a leading # is a tag mute, stored bare');
  assert.deepEqual(pref.items[1].targets, ['tag']);
  assert.equal(pref.items[1].actorTarget, 'all');
  assert.ok(put.body.preferences.some((p) => p.$type === 'app.bsky.actor.defs#adultContentPref'), 'nothing else in the blob is disturbed');
  await lens.muteWord('rain');
  const put2 = calls.filter((c) => c.path.includes('putPreferences')).at(-1);
  const pref2 = put2.body.preferences.find((p) => p.$type === 'app.bsky.actor.defs#mutedWordsPref');
  assert.deepEqual(pref2.items.at(-1), { value: 'rain', targets: ['content', 'tag'], actorTarget: 'all' }, 'a plain word mutes text and tags');
});

test('4b: muteWord() with no mutedWordsPref yet creates one; a duplicate is not appended twice', async () => {
  const calls = [];
  const fetchHandler = async (path, init = {}) => {
    calls.push({ path, body: init.body ? JSON.parse(init.body) : null });
    if (path.includes('getPreferences')) return { ok: true, status: 200, json: async () => ({ preferences: [
      { $type: 'app.bsky.actor.defs#mutedWordsPref', items: [{ value: 'rain', targets: ['content', 'tag'] }] },
    ] }) };
    return { ok: true, status: 200, json: async () => ({}) };
  };
  const lens = createLens({ session: { did: 'did:plc:me', handle: 'me.test', fetchHandler } });
  await lens.muteWord('rain');
  assert.equal(calls.filter((c) => c.path.includes('putPreferences')).length, 0, 'already muted: nothing written');
  const fresh = createLens({ session: { did: 'did:plc:me', handle: 'me.test', fetchHandler: async (path, init = {}) => {
    calls.push({ path, body: init.body ? JSON.parse(init.body) : null });
    if (path.includes('getPreferences')) return { ok: true, status: 200, json: async () => ({ preferences: [] }) };
    return { ok: true, status: 200, json: async () => ({}) };
  } } });
  await fresh.muteWord('snow');
  const put = calls.filter((c) => c.path.includes('putPreferences')).at(-1);
  assert.deepEqual(put.body.preferences, [{ $type: 'app.bsky.actor.defs#mutedWordsPref', items: [{ value: 'snow', targets: ['content', 'tag'], actorTarget: 'all' }] }]);
});

test('4b: report() files com.atproto.moderation.createReport with a strongRef subject and a known reasonType', async () => {
  const { session, calls } = procSession();
  const lens = createLens({ session });
  await lens.report({ uri: 'at://did:plc:a/app.bsky.feed.post/p', cid: 'c1' }, 'spam', 'sells watches');
  assert.equal(calls[0].path, '/xrpc/com.atproto.moderation.createReport');
  assert.deepEqual(calls[0].body, {
    reasonType: 'com.atproto.moderation.defs#reasonSpam', reason: 'sells watches',
    subject: { $type: 'com.atproto.repo.strongRef', uri: 'at://did:plc:a/app.bsky.feed.post/p', cid: 'c1' },
  });
  await assert.rejects(() => lens.report({ uri: 'at://a/b/c', cid: 'c' }, 'not-a-reason', ''), /reason/);
  assert.equal(calls.length, 1, 'an unknown reason sends nothing');
  for (const [key, type] of [['rude', 'reasonRude'], ['violation', 'reasonViolation'], ['misleading', 'reasonMisleading'], ['sexual', 'reasonSexual'], ['other', 'reasonOther']]) {
    await lens.report({ uri: 'at://a/b/c', cid: 'c' }, key, '');
    assert.equal(calls.at(-1).body.reasonType, `com.atproto.moderation.defs#${type}`);
  }
});

test('4b: hide(uri, on) is LOCAL — no request — and the shape layer hides the post from then on', async () => {
  const { session, calls } = procSession();
  const lens = createLens({ session, hiddenUris: new Set(['at://d/p/already']) });
  const post = (id) => ({ uri: `at://d/p/${id}`, cid: 'c', author: { did: 'd', handle: 'h' }, record: { text: 't', createdAt: '2026-08-25T00:00:00Z' } });
  assert.equal(shapeLensPost(post('already'), SRC, lens.posture()).hidden, true, 'a uri handed in at creation is hidden');
  assert.equal(shapeLensPost(post('x'), SRC, lens.posture()).hidden, undefined);
  const set = lens.hide('at://d/p/x', true);
  assert.equal(shapeLensPost(post('x'), SRC, lens.posture()).hidden, true);
  assert.ok(set.has('at://d/p/x'), 'the caller gets the set back to persist');
  lens.hide('at://d/p/x', false);
  assert.equal(shapeLensPost(post('x'), SRC, lens.posture()).hidden, undefined);
  assert.equal(calls.length, 0, 'hiding never reaches the network');
});

// ---- fyi.forage.mix (plan 2026-09-08 mixes-on-the-pds, Phase 2) ----
//
// The mix is the one record the lens EDITS IN PLACE: its key is the slug (D1),
// so a second publish of Weekend is the same record, and that is putRecord
// (create or replace at a known rkey), which test/invariants.test.js now
// admits exactly once, bound to MIX_COLLECTION.
const MIX_RECORD_SAMPLE = {
  $type: 'fyi.forage.mix', name: 'Weekend', home: false,
  rows: [{ kind: 'feed', uri: 'at://did:plc:a/app.bsky.feed.generator/funny', on: true, weight: 'more' }],
  createdAt: '2026-09-08T00:00:00.000Z', updatedAt: '2026-09-08T00:00:00.000Z',
};

test('saveMix puts the record at the slug, into MY repo', async () => {
  const { session, calls } = repoSession();
  await createLens({ session }).saveMix('weekend', MIX_RECORD_SAMPLE);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].path.startsWith('/xrpc/com.atproto.repo.putRecord'), 'create-or-replace, because the key is the slug');
  const b = calls[0].body;
  assert.deepEqual([b.repo, b.collection, b.rkey], ['did:plc:me', 'fyi.forage.mix', 'weekend']);
  assert.equal(b.record.$type, 'fyi.forage.mix');
  assert.deepEqual(b.record.rows, MIX_RECORD_SAMPLE.rows);
});

test('saveMix refuses a record that fails the lexicon BEFORE any request — a PDS would accept it', async () => {
  const { session, calls } = repoSession();
  await assert.rejects(() => createLens({ session }).saveMix('weekend', { ...MIX_RECORD_SAMPLE, rows: [{ kind: 'author', on: true, weight: 'normal' }] }), /kind/);
  await assert.rejects(() => createLens({ session }).saveMix('Bad Slug!', MIX_RECORD_SAMPLE), /slug/);
  assert.equal(calls.length, 0);
});

test('mixRecords lists MY repo and returns the record with its rkey', async () => {
  const { session, calls } = repoSession({ records: [
    { uri: 'at://did:plc:me/fyi.forage.mix/weekend', value: MIX_RECORD_SAMPLE },
    { uri: 'at://did:plc:me/fyi.forage.mix/home', value: { ...MIX_RECORD_SAMPLE, name: 'Home', home: true, rows: [] } },
  ] });
  const out = await createLens({ session }).mixRecords();
  assert.ok(calls[0].path.includes('collection=fyi.forage.mix'));
  assert.deepEqual(out.map((r) => [r.rkey, r.value.name]), [['weekend', 'Weekend'], ['home', 'Home']]);
});

test('removeMix deletes the EXACT rkey from my mix collection', async () => {
  const { session, calls } = repoSession();
  await createLens({ session }).removeMix('weekend');
  assert.ok(calls[0].path.startsWith('/xrpc/com.atproto.repo.deleteRecord'));
  assert.deepEqual([calls[0].body.collection, calls[0].body.rkey], ['fyi.forage.mix', 'weekend']);
});

test('mix writes and reads need a session, in words', async () => {
  const lens = createLens({ session: null });
  await assert.rejects(() => lens.saveMix('weekend', MIX_RECORD_SAMPLE), /sign in/i);
  await assert.rejects(() => lens.removeMix('weekend'), /sign in/i);
  await assert.rejects(() => lens.mixRecords(), /sign in/i);
});

// ---- Follow all / Unfollow all (plan 2026-09-14 jumpstart-follow-all, Phase 1) ----
// The lens' first BULK write: com.atproto.repo.applyWrites, ≤ 50 ops per call
// (the official client's chunk), creates for Follow all and deletes for
// Unfollow all, both in MY repo, both bound to the follow collection. A failed
// chunk stops the run and says how far it got; the page re-reads the list to
// try the rest (D7 — idempotence by re-reading, never by remembering).

const VIA = { uri: 'at://did:plc:curator/app.bsky.graph.starterpack/3sp', cid: 'bafysp' };
const dids = (n, from = 0) => Array.from({ length: n }, (_, i) => `did:plc:m${from + i}`);

function bulkSession({ failChunk = null, failWith = 500 } = {}) {
  const calls = [];
  let applyCalls = 0;
  const fetchHandler = async (path, init = {}) => {
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ path, method: init.method || 'GET', body });
    if (path.startsWith('/xrpc/com.atproto.repo.applyWrites')) {
      applyCalls += 1;
      if (applyCalls === failChunk) return { ok: false, status: failWith, json: async () => ({ error: 'RateLimitExceeded' }) };
      const results = body.writes.map((w, i) => (w.$type.endsWith('#create')
        ? { $type: 'com.atproto.repo.applyWrites#createResult', uri: `at://did:plc:me/app.bsky.graph.follow/${w.value.subject.split(':').pop()}`, cid: `cid${i}` }
        : { $type: 'com.atproto.repo.applyWrites#deleteResult' }));
      return { ok: true, status: 200, json: async () => ({ results }) };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  return { session: { did: 'did:plc:me', handle: 'me.test', fetchHandler }, calls };
}

// getList answers in the AppView's shape: items of { uri, subject: profileView },
// viewer state on the subject, two pages when the list is over 100.
function listSession(pages) {
  const calls = [];
  const fetchHandler = async (path) => {
    calls.push({ path });
    const url = new URL(path, 'https://pds.test');
    const cursor = url.searchParams.get('cursor');
    const page = pages[cursor ? Number(cursor) : 0];
    return { ok: true, status: 200, json: async () => page };
  };
  return { session: { did: 'did:plc:me', handle: 'me.test', fetchHandler }, calls };
}

const item = (did, subject = {}) => ({ uri: `at://did:plc:curator/app.bsky.graph.listitem/${did.split(':').pop()}`,
  subject: { did, handle: `${did.split(':').pop()}.test`, ...subject } });

test('listMembers pages getList at 100 until no cursor and shapes the viewer state into flags', async () => {
  const pages = [
    { items: [
      item('did:plc:plain', { displayName: 'Plain', avatar: 'https://cdn/p.jpg' }),
      item('did:plc:followed', { viewer: { following: 'at://did:plc:me/app.bsky.graph.follow/3f' } }),
      item('did:plc:iblock', { viewer: { blocking: 'at://did:plc:me/app.bsky.graph.block/3b' } }),
      item('did:plc:blocksme', { viewer: { blockedBy: true } }),
      item('did:plc:muted', { viewer: { muted: true } }),
      item('did:plc:gore', { labels: [{ val: 'gore', src: 'did:plc:labeler' }] }),
      item('did:plc:retracted', { labels: [{ val: 'gore', src: 'did:plc:labeler', neg: true }] }),
    ], cursor: '1' },
    { items: [item('did:plc:page2')] },
  ];
  const { session, calls } = listSession(pages);
  const members = await createLens({ session }).listMembers('at://did:plc:curator/app.bsky.graph.list/3l');
  assert.equal(calls.length, 2, 'two pages, one call each');
  const first = new URL(calls[0].path, 'https://pds.test');
  assert.equal(first.pathname, '/xrpc/app.bsky.graph.getList');
  assert.equal(first.searchParams.get('list'), 'at://did:plc:curator/app.bsky.graph.list/3l');
  assert.equal(first.searchParams.get('limit'), '100');
  assert.equal(new URL(calls[1].path, 'https://pds.test').searchParams.get('cursor'), '1');
  assert.deepEqual(members.map((m) => m.did), ['did:plc:plain', 'did:plc:followed', 'did:plc:iblock', 'did:plc:blocksme', 'did:plc:muted', 'did:plc:gore', 'did:plc:retracted', 'did:plc:page2']);
  assert.deepEqual(members[0], { did: 'did:plc:plain', handle: 'plain.test', displayName: 'Plain', avatar: 'https://cdn/p.jpg',
    followingUri: null, blocked: false, muted: false, hidden: false });
  assert.equal(members[1].followingUri, 'at://did:plc:me/app.bsky.graph.follow/3f');
  assert.equal(members[2].blocked, true, 'I block them');
  assert.equal(members[3].blocked, true, 'they block me — the same flag; neither direction is followable');
  assert.equal(members[4].muted, true);
  assert.equal(members[5].hidden, true, 'a label the posture hides marks the member hidden');
  assert.equal(members[6].hidden, false, 'a retracted label hides nothing');
  assert.equal(members[7].displayName, null);
});

test('followAll sends applyWrites #create ops in chunks of 50 to MY repo, each value a followRecord with via, and returns did → uri', async () => {
  const { session, calls } = bulkSession();
  const lens = createLens({ session });
  const seen = [];
  const followed = await lens.followAll(dids(51), { via: VIA, now: '2026-09-14T12:00:00.000Z', onProgress: (done, total) => seen.push([done, total]) });
  assert.equal(calls.length, 2, 'two chunks for 51');
  assert.deepEqual(seen, [[50, 51], [51, 51]], 'progress is announced after each chunk lands, so the page can say "50 of 131"');
  assert.ok(calls.every((c) => c.path === '/xrpc/com.atproto.repo.applyWrites' && c.method === 'POST'));
  assert.deepEqual(calls.map((c) => c.body.writes.length), [50, 1]);
  assert.equal(calls[0].body.repo, 'did:plc:me');
  assert.equal(calls[0].body.validate, undefined, 'validate is left to the PDS default');
  const op = calls[0].body.writes[0];
  assert.deepEqual(op, {
    $type: 'com.atproto.repo.applyWrites#create', collection: 'app.bsky.graph.follow',
    value: { $type: 'app.bsky.graph.follow', subject: 'did:plc:m0', createdAt: '2026-09-14T12:00:00.000Z', via: VIA },
  });
  assert.equal(op.rkey, undefined, 'the rkey is the PDS\'s to mint');
  assert.equal(calls[1].body.writes[0].value.subject, 'did:plc:m50');
  assert.ok(followed instanceof Map);
  assert.equal(followed.size, 51);
  assert.equal(followed.get('did:plc:m0'), 'at://did:plc:me/app.bsky.graph.follow/m0');
  assert.equal(followed.get('did:plc:m50'), 'at://did:plc:me/app.bsky.graph.follow/m50');
});

test('followAll: a failed chunk STOPS the run and the error says how far it got; a 429 reads as the write budget', async () => {
  const { session, calls } = bulkSession({ failChunk: 2, failWith: 429 });
  const lens = createLens({ session });
  const err = await lens.followAll(dids(131), { via: VIA }).then(() => null, (e) => e);
  assert.ok(err, 'rejected');
  assert.match(err.message, /50 of 131/, 'the count so far is in the words');
  assert.match(err.message, /budget|rate/i, 'a 429 is explained, not numbered');
  assert.equal(calls.length, 2, 'the third chunk was never sent');
  assert.ok(err.followed instanceof Map);
  assert.equal(err.followed.size, 50, 'what DID land rides on the error so the rows can flip');
  assert.equal(err.done, 50); assert.equal(err.total, 131);
  assert.match(err.reason, /HTTP 429/, 'the reason alone, for the page\'s sentence');
  assert.match(err.reason, /budget/i);
  const { session: s2 } = bulkSession({ failChunk: 1, failWith: 500 });
  await assert.rejects(() => createLens({ session: s2 }).followAll(dids(3), { via: VIA }), /0 of 3.*500|500.*0 of 3/);
});

test('followAll refuses a guest before any request, refuses a via that is not a strongRef, and sends nothing for an empty list', async () => {
  await assert.rejects(() => createLens({}).followAll(dids(2), { via: VIA }), /session|sign/i);
  const { session, calls } = bulkSession();
  const lens = createLens({ session });
  await assert.rejects(() => lens.followAll(dids(2), { via: { uri: VIA.uri } }), /via/);
  assert.deepEqual(await lens.followAll([], { via: VIA }), new Map());
  assert.equal(calls.length, 0);
});

test('unfollowAll sends applyWrites #delete ops for EXACTLY those rkeys, in the same chunks, and refuses a uri outside my repo before any request', async () => {
  const { session, calls } = bulkSession();
  const lens = createLens({ session });
  const uris = dids(51).map((d) => `at://did:plc:me/app.bsky.graph.follow/${d.split(':').pop()}`);
  const seen = [];
  const n = await lens.unfollowAll(uris, { onProgress: (done, total) => seen.push([done, total]) });
  assert.equal(n, 51);
  assert.deepEqual(seen, [[50, 51], [51, 51]]);
  assert.deepEqual(calls.map((c) => c.body.writes.length), [50, 1]);
  assert.deepEqual(calls[0].body.writes[0], { $type: 'com.atproto.repo.applyWrites#delete', collection: 'app.bsky.graph.follow', rkey: 'm0' });
  assert.equal(calls[0].body.repo, 'did:plc:me');
  assert.equal(calls[1].body.writes[0].rkey, 'm50');
  calls.length = 0;
  await assert.rejects(() => lens.unfollowAll([uris[0], 'at://did:plc:other/app.bsky.graph.follow/3x']), /outside|not yours/i);
  await assert.rejects(() => lens.unfollowAll([uris[0], 'at://did:plc:me/app.bsky.feed.like/3x']), /follow/i);
  assert.equal(calls.length, 0, 'the refusals sent nothing');
  await assert.rejects(() => createLens({}).unfollowAll(uris), /session|sign/i);
});

test('unfollowAll: a failed chunk stops and counts, like followAll', async () => {
  const { session, calls } = bulkSession({ failChunk: 2, failWith: 502 });
  const uris = dids(120).map((d) => `at://did:plc:me/app.bsky.graph.follow/${d.split(':').pop()}`);
  await assert.rejects(() => createLens({ session }).unfollowAll(uris), /50 of 120/);
  assert.equal(calls.length, 2);
});

// ---- Your discovery index on the atmo provider account (plan 2026-09-21 own-index-on-the-pds, Phase 2) ----
// Three writes and three reads, all in MY repo. The SECOND uploadBlob caller (the
// index file, JSON, bounded by the one ceiling BEFORE the upload — the PDS accepts
// an oversized blob with a 200 and refuses only at the record, the image lesson),
// the SECOND putRecord (fyi.forage.feedindex at `self`), the eighth deleteRecord;
// getRecord at `self`, getBlob from MY PDS, and a plain cross-origin fetch of a
// link — every read bounded by the same ceiling, every refusal in words.
import { INDEX_BYTES_MAX } from '../js/feed-index-record.js';
const INDEX_BLOB = { $type: 'blob', ref: { $link: 'bafkreickuvtsju23dhiawuufk2e5pk3kqsyhvxfzqasdjxagnuwbj4ua6i' }, mimeType: 'application/json', size: 60 };
const INDEX_RECORD = { $type: 'fyi.forage.feedindex', kind: 'file', file: INDEX_BLOB, mode: 'add', name: 'mine',
  createdAt: '2026-09-21T00:00:00.000Z', updatedAt: '2026-09-21T00:00:00.000Z' };
const SMALL_INDEX = '{"v":2,"feeds":[],"starterPacks":[],"edges":[],"providers":[]}';
const textResponse = (text, { status = 200, headers = {} } = {}) => ({
  ok: status >= 200 && status < 300, status, headers: { get: (h) => headers[h.toLowerCase()] ?? null },
  text: async () => text, json: async () => JSON.parse(text),
});
function indexSession({ record = INDEX_RECORD, blobText = SMALL_INDEX, failWith = null } = {}) {
  const calls = [];
  const fetchHandler = async (path, init = {}) => {
    calls.push({ path, method: init.method || 'GET', ctype: init.headers?.['content-type'],
      body: init.body && typeof init.body === 'string' ? JSON.parse(init.body) : init.body || null });
    if (failWith) return { ok: false, status: failWith, json: async () => ({ error: 'Boom' }), text: async () => '{"error":"Boom"}' };
    if (path.includes('getRecord')) {
      return record ? textResponse(JSON.stringify({ uri: 'at://did:plc:me/fyi.forage.feedindex/self', cid: 'reccid', value: record }))
        : textResponse('{"error":"RecordNotFound","message":"Could not locate record"}', { status: 400 });
    }
    if (path.includes('getBlob')) return textResponse(blobText, { headers: { 'content-type': 'application/json' } });
    if (path.includes('uploadBlob')) return textResponse(JSON.stringify({ blob: INDEX_BLOB }));
    return textResponse(JSON.stringify({ uri: 'at://did:plc:me/fyi.forage.feedindex/self', cid: 'reccid' }));
  };
  return { session: { did: 'did:plc:me', handle: 'me.test', fetchHandler }, calls };
}

test('indexRecord reads MY record at self; a missing one is null, a broken read throws', async () => {
  const a = indexSession();
  const got = await createLens({ session: a.session }).indexRecord();
  assert.equal(a.calls.length, 1);
  assert.ok(a.calls[0].path.startsWith('/xrpc/com.atproto.repo.getRecord?'));
  const qs = new URLSearchParams(a.calls[0].path.split('?')[1]);
  assert.deepEqual([qs.get('repo'), qs.get('collection'), qs.get('rkey')], ['did:plc:me', 'fyi.forage.feedindex', 'self']);
  assert.deepEqual(got, { value: INDEX_RECORD, cid: 'reccid' });
  const none = indexSession({ record: null });
  assert.equal(await createLens({ session: none.session }).indexRecord(), null, 'RecordNotFound is "no choice on the account", not an error');
  const broken = indexSession({ failWith: 500 });
  await assert.rejects(() => createLens({ session: broken.session }).indexRecord(), /500/);
});

test('saveIndexRecord puts at self in MY repo, bound to the collection, and refuses a malformed record before any request', async () => {
  const { session, calls } = indexSession();
  const lens = createLens({ session });
  await lens.saveIndexRecord(INDEX_RECORD);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].path.startsWith('/xrpc/com.atproto.repo.putRecord'));
  assert.deepEqual([calls[0].body.repo, calls[0].body.collection, calls[0].body.rkey], ['did:plc:me', 'fyi.forage.feedindex', 'self']);
  assert.deepEqual(calls[0].body.record, INDEX_RECORD);
  await assert.rejects(() => lens.saveIndexRecord({ ...INDEX_RECORD, mode: 'off' }), /mode/);
  await assert.rejects(() => lens.saveIndexRecord({ ...INDEX_RECORD, kind: 'url', url: 'http://x.example/i.json' }), /https/);
  assert.equal(calls.length, 1, 'the refusals cost no request');
});

test('removeIndexRecord deletes exactly self from my feedindex collection', async () => {
  const { session, calls } = indexSession();
  await createLens({ session }).removeIndexRecord();
  assert.ok(calls[0].path.startsWith('/xrpc/com.atproto.repo.deleteRecord'));
  assert.deepEqual(calls[0].body, { repo: 'did:plc:me', collection: 'fyi.forage.feedindex', rkey: 'self' });
});

test('uploadIndex sends the JSON bytes as application/json and returns the PDS\'s blob object untouched', async () => {
  const { session, calls } = indexSession();
  const blob = await createLens({ session }).uploadIndex(SMALL_INDEX);
  assert.deepEqual(blob, INDEX_BLOB, 'verbatim — a ref whose size or type disagrees with the store is refused at the record (probe: InvalidSize)');
  const up = calls.find((c) => c.path.includes('uploadBlob'));
  assert.ok(up);
  assert.equal(up.ctype, 'application/json');
  assert.ok(up.body instanceof Blob || ArrayBuffer.isView(up.body), 'the raw bytes go up, not a JSON envelope');
  assert.equal(new TextDecoder().decode(ArrayBuffer.isView(up.body) ? up.body : new Uint8Array(await up.body.arrayBuffer())), SMALL_INDEX);
});

test('uploadIndex refuses a file over the ceiling BEFORE spending the upload, naming both numbers', async () => {
  const { session, calls } = indexSession();
  const big = '{"v":2,"feeds":[],"starterPacks":[],"edges":[],"providers":[],"pad":"' + 'x'.repeat(INDEX_BYTES_MAX) + '"}';
  await assert.rejects(() => createLens({ session }).uploadIndex(big), (e) => new RegExp(`${INDEX_BYTES_MAX}`).test(e.message) && /bytes/.test(e.message));
  assert.equal(calls.length, 0);
  await assert.rejects(() => createLens({}).uploadIndex(SMALL_INDEX), /sign in/i);
});

test('fetchIndexBlob reads the blob from MY PDS by cid and parses it; the ceiling and non-JSON are refused in words', async () => {
  const { session, calls } = indexSession({ blobText: SMALL_INDEX });
  const obj = await createLens({ session }).fetchIndexBlob('bafkreiabc');
  assert.deepEqual(obj, JSON.parse(SMALL_INDEX));
  const qs = new URLSearchParams(calls[0].path.split('?')[1]);
  assert.ok(calls[0].path.startsWith('/xrpc/com.atproto.sync.getBlob?'));
  assert.deepEqual([qs.get('did'), qs.get('cid')], ['did:plc:me', 'bafkreiabc']);
  const big = indexSession({ blobText: 'x'.repeat(INDEX_BYTES_MAX + 1) });
  await assert.rejects(() => createLens({ session: big.session }).fetchIndexBlob('bafkreiabc'), new RegExp(`${INDEX_BYTES_MAX}`));
  const junk = indexSession({ blobText: 'not json' });
  await assert.rejects(() => createLens({ session: junk.session }).fetchIndexBlob('bafkreiabc'), /not JSON|JSON/);
  await assert.rejects(() => createLens({}).fetchIndexBlob('bafkreiabc'), /sign in/i);
});

test('fetchIndexUrl goes through the plain transport (never the DPoP session fetch), https only, CORS failure named', async () => {
  const seen = [];
  const transport = async (url, init) => { seen.push({ url, init }); return textResponse(SMALL_INDEX, { headers: { 'content-type': 'application/json' } }); };
  const { session, calls } = indexSession();
  const obj = await createLens({ session, transport }).fetchIndexUrl('https://gardeners.example/index.json');
  assert.deepEqual(obj, JSON.parse(SMALL_INDEX));
  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, 'https://gardeners.example/index.json');
  assert.equal(calls.length, 0, 'the session fetch is not used for a third-party host');
  await assert.rejects(() => createLens({ transport }).fetchIndexUrl('http://gardeners.example/index.json'), /https/);
  assert.equal(seen.length, 1, 'an http link is refused before any fetch');
  const cors = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(() => createLens({ transport: cors }).fetchIndexUrl('https://closed.example/i.json'),
    (e) => /closed\.example/.test(e.message) && /cross-origin|CORS/.test(e.message));
  const gone = async () => textResponse('', { status: 404 });
  await assert.rejects(() => createLens({ transport: gone }).fetchIndexUrl('https://gardeners.example/i.json'), /404/);
});

test('fetchIndexUrl is bounded by the ceiling — by content-length before reading, and by a byte counter mid-stream', async () => {
  const declared = async () => textResponse('{}', { headers: { 'content-length': String(INDEX_BYTES_MAX + 1) } });
  await assert.rejects(() => createLens({ transport: declared }).fetchIndexUrl('https://x.example/i.json'), new RegExp(`${INDEX_BYTES_MAX}`));
  // a stream that never says its length and never ends: the counter must stop it
  let pulled = 0;
  let cancelled = false;
  const endless = async () => ({ ok: true, status: 200, headers: { get: () => null },
    body: new ReadableStream({
      pull(controller) { pulled += 1; controller.enqueue(new Uint8Array(100_000)); },
      cancel() { cancelled = true; },
    }) });
  await assert.rejects(() => createLens({ transport: endless }).fetchIndexUrl('https://x.example/i.json'), new RegExp(`${INDEX_BYTES_MAX}`));
  assert.ok(pulled <= Math.ceil(INDEX_BYTES_MAX / 100_000) + 2, `stopped reading soon after the ceiling (${pulled} chunks)`);
  assert.equal(cancelled, true, 'the stream was cancelled, not merely abandoned');
});

// The rest of the index doors, from the post-rebase mutation round (2026-09-28): a
// stream that ENDS under the ceiling, the ceiling itself allowed, every failure
// answered in its own words, and the RecordNotFound test kept narrow.
const exactly = (n) => {
  const head = '{"v":2,"feeds":[],"starterPacks":[],"edges":[],"providers":[],"pad":"';
  return head + 'x'.repeat(n - head.length - 2) + '"}';
};
const streamOf = (chunks) => async () => ({ ok: true, status: 200, headers: { get: () => null },
  body: new ReadableStream({ start(c) { for (const k of chunks) c.enqueue(new TextEncoder().encode(k)); c.close(); } }) });

test('fetchIndexUrl reads a stream that ends under the ceiling, in however many chunks it comes', async () => {
  const obj = await createLens({ transport: streamOf([SMALL_INDEX.slice(0, 20), SMALL_INDEX.slice(20)]) }).fetchIndexUrl('https://x.example/i.json');
  assert.deepEqual(obj, JSON.parse(SMALL_INDEX));
});

test('the ceiling is a ceiling, not a floor: exactly INDEX_BYTES_MAX bytes is allowed on every door', async () => {
  const text = exactly(INDEX_BYTES_MAX);
  assert.equal(new TextEncoder().encode(text).length, INDEX_BYTES_MAX);
  const declared = async () => textResponse(text, { headers: { 'content-length': String(INDEX_BYTES_MAX) } });
  assert.equal((await createLens({ transport: declared }).fetchIndexUrl('https://x.example/i.json')).v, 2, 'declared length at the ceiling');
  assert.equal((await createLens({ transport: streamOf([text.slice(0, 1000), text.slice(1000)]) }).fetchIndexUrl('https://x.example/i.json')).v, 2, 'streamed to the ceiling');
  const bare = indexSession({ blobText: text });
  assert.equal((await createLens({ session: bare.session }).fetchIndexBlob('bafkreiabc')).v, 2, 'a text body at the ceiling');
  const up = indexSession();
  await createLens({ session: up.session }).uploadIndex(text);
  assert.equal(up.calls.filter((c) => c.path.includes('uploadBlob')).length, 1, 'an upload at the ceiling is spent');
});

test('indexRecord: only a 400 that SAYS RecordNotFound is "no record" — any other answer is an error with its status', async () => {
  const answering = (status, text) => ({ did: 'did:plc:me', fetchHandler: async () => textResponse(text, { status }) });
  await assert.rejects(() => createLens({ session: answering(500, '{"error":"RecordNotFound"}') }).indexRecord(), /HTTP 500/);
  await assert.rejects(() => createLens({ session: answering(400, '{"error":"InvalidRequest"}') }).indexRecord(), /HTTP 400/);
  await assert.rejects(() => createLens({ session: answering(400, '<html>') }).indexRecord(), /reading your saved index failed HTTP 400/);
});

test('saveIndexRecord puts a well-formed LINK record', async () => {
  const { session, calls } = indexSession();
  const link = { $type: 'fyi.forage.feedindex', kind: 'url', url: 'https://gardeners.example/index.json', mode: 'replace',
    createdAt: '2026-09-21T00:00:00.000Z', updatedAt: '2026-09-21T00:00:00.000Z' };
  await createLens({ session }).saveIndexRecord(link);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.record.url, 'https://gardeners.example/index.json');
});

test('the index doors refuse a guest in words, and every failed request is named for what it was doing', async () => {
  const guest = createLens({});
  await assert.rejects(() => guest.indexRecord(), /reading your saved index needs a session — sign in/);
  await assert.rejects(() => guest.saveIndexRecord(INDEX_RECORD), /saving your index needs a session — sign in/);
  await assert.rejects(() => guest.removeIndexRecord(), /removing your saved index needs a session — sign in/);
  const failing = indexSession({ failWith: 500 }).session;
  await assert.rejects(() => createLens({ session: failing }).saveIndexRecord(INDEX_RECORD), /save index failed HTTP 500/);
  await assert.rejects(() => createLens({ session: failing }).removeIndexRecord(), /remove index failed HTTP 500/);
  await assert.rejects(() => createLens({ session: failing }).uploadIndex(SMALL_INDEX), /index upload failed HTTP 500/);
  await assert.rejects(() => createLens({ session: indexSession({ failWith: 404 }).session }).fetchIndexBlob('bafkreiabc'),
    /your index file could not be read HTTP 404/, 'a failed read is never parsed as the index');
  const noBlob = { did: 'did:plc:me', fetchHandler: async () => textResponse('{}') };
  await assert.rejects(() => createLens({ session: noBlob }).uploadIndex(SMALL_INDEX), /returned no blob/);
  await assert.rejects(() => createLens({ session: indexSession().session }).saveIndexRecord({ ...INDEX_RECORD, mode: 'off', name: 7 }), /; /,
    'several problems are listed, separated');
});

test('uploadIndex is a POST; the ceiling and JSON refusals name which file they mean', async () => {
  const { session, calls } = indexSession();
  await createLens({ session }).uploadIndex(SMALL_INDEX);
  assert.equal(calls.find((c) => c.path.includes('uploadBlob')).method, 'POST');
  const big = indexSession({ blobText: 'x'.repeat(INDEX_BYTES_MAX + 1) }).session;
  await assert.rejects(() => createLens({ session: big }).fetchIndexBlob('bafkreiabc'), /^Error: your index file is \d+ bytes; the ceiling/);
  await assert.rejects(() => createLens({ session: indexSession({ blobText: 'nope' }).session }).fetchIndexBlob('bafkreiabc'), /your index file is not JSON/);
  const declared = async () => textResponse('{}', { headers: { 'content-length': String(INDEX_BYTES_MAX + 1) } });
  await assert.rejects(() => createLens({ transport: declared }).fetchIndexUrl('https://x.example/i.json'), /the file at x\.example is \d+ bytes/);
  await assert.rejects(() => createLens({ transport: async () => textResponse('nope') }).fetchIndexUrl('https://x.example/i.json'), /the file at x\.example is not JSON/);
});
