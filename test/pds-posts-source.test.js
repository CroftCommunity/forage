// Reading one person's posts from their own data server (js/substrates/pds-posts.js), a page at
// a time: every post of the type, once. A page is a hundred records and an ask is 25 posts, so
// a page with more than 25 used to lose the rest of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPdsPostsSource } from '../js/substrates/pds-posts.js';

const DID = 'did:plc:dense';
const record = (rkey) => ({ uri: `at://${DID}/app.bsky.feed.post/${rkey}`, cid: `c-${rkey}`, value: { text: rkey, createdAt: '2026-12-01T00:00:00Z',
  embed: { $type: 'app.bsky.embed.video', video: { $type: 'blob', ref: { $link: `v${rkey}` }, mimeType: 'video/mp4', size: 1 } } } });
// a server whose cursor is the last key it sent (Bluesky's, probed 2026-12-23), or one that keeps its own marks
function server(count, { opaque = false } = {}) {
  const keys = Array.from({ length: count }, (_, i) => `k${String(999 - i)}`); // newest first
  return async (url) => {
    const u = new URL(url);
    const ok = (body) => ({ ok: true, status: 200, json: async () => body });
    if (u.host === 'plc.directory') return ok({ id: DID, alsoKnownAs: ['at://dense.test'], service: [{ id: '#atproto_pds', type: 'AtprotoPersonalDataServer', serviceEndpoint: 'https://pds.test' }] });
    if (!u.pathname.endsWith('listRecords')) return { ok: false, status: 404, json: async () => ({}) };
    const c = u.searchParams.get('cursor');
    const from = !c ? 0 : opaque ? Number(c.slice(1)) : keys.indexOf(c) + 1;
    const sent = keys.slice(from, from + Number(u.searchParams.get('limit')));
    const end = from + sent.length;
    return ok({ records: sent.map(record), ...(end < keys.length ? { cursor: opaque ? `#${end}` : sent.at(-1) } : {}) });
  };
}
const readAll = async (fetchImpl) => {
  const source = createPdsPostsSource({ fetchImpl });
  const pages = [];
  let cursor = null;
  do { const r = await source({ did: DID, filter: 'posts_with_video', cursor, limit: 25 }); pages.push(r.feed.map((it) => it.post.uri)); cursor = r.cursor; } while (cursor && pages.length < 40);
  return pages;
};

test('page after page covers every post once', async () => {
  for (const [name, options] of [['the last key as the cursor', {}], ['a cursor of the server\'s own', { opaque: true }]]) {
    for (const count of [30, 260]) {
      const got = (await readAll(server(count, options))).flat();
      assert.equal(got.length, count, `${name}, ${count} posts`);
      assert.equal(new Set(got).size, count);
    }
  }
});

test('where the server\'s cursor allows it, one ask is 25 posts and no more', async () => {
  assert.deepEqual((await readAll(server(260))).map((p) => p.length).slice(0, 3), [25, 25, 25]);
});
