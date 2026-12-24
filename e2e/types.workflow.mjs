// The type filter (plan 2026-12-23-plan-formats-and-types, phase 1): Text, Photo or Video on
// any board, beside the sort.
//   1. picking one leaves exactly the posts of that type, and All brings the rest back
//   2. More counts posts of the type, and a search that stopped short keeps saying so
//   3. a short board says what it found, and mentions More only where there is one
//   4. a change of type draws again and asks the network for nothing
//   5. the choice outlives opening a post and coming Back
//   6. a mix and a person's page have it too
import assert from 'node:assert/strict';
import { scenario } from './harness/scenario.mjs';
import { RESPONSES as MIX, FAKE_SIGNED_IN } from './harness/mock-mix.mjs';
import { inMode, RESPONSES, FEED, BOARD_PATH, CLIP_URIS, GRAM_URIS } from './harness/mock-reel.mjs';

const AT = '2026-08-26T10:00:00Z';
const post = (id, video) => ({ post: { uri: `at://did:plc:t/app.bsky.feed.post/${id}`, cid: `c-${id}`, author: { did: 'did:plc:t', handle: 't.test' },
  record: { text: id, createdAt: AT }, indexedAt: AT, likeCount: 1, replyCount: 0, repostCount: 0,
  ...(video ? { embed: { $type: 'app.bsky.embed.video#view', cid: `v-${id}`, playlist: `https://video.cdn.test/${id}/playlist.m3u8`, thumbnail: '' } } : {}) } });
const page = (name, { videos = 0, texts = 0 }, cursor) => ({ feed: [...Array.from({ length: videos }, (_, i) => post(`${name}v${i}`, true)),
  ...Array.from({ length: texts }, (_, i) => post(`${name}t${i}`, false))], ...(cursor ? { cursor } : {}) });
const uris = (p) => p.evaluate(() => [...document.querySelectorAll('.postrow')].map((r) => r.dataset.uri));
const same = (a, b, why) => assert.deepEqual([...a].sort(), [...b].sort(), why);
const pick = (p, type) => p.locator('[data-type-select]').selectOption(type);
const said = async (p) => (await p.locator('[data-type-few]').count() ? p.locator('[data-type-few]').textContent() : null);
const asks = (p, what) => p.evaluate((w) => window.__shimHits.filter((h) => h.url.includes(w)).length, what);
const open = async (responses, path, fn, scripts = []) => {
  const s = await scenario('first-visit', { doors: true, mode: 'bluesky', initScripts: [FAKE_SIGNED_IN, ...scripts], responses });
  try { await s.page.setViewportSize({ width: 390, height: 844 }); await s.page.goto(s.origin + path);
    await s.page.waitForSelector('.postrow', { timeout: 15000 }); await s.page.waitForTimeout(400); await fn(s.page, s); } finally { await s.close(); }
};

export async function run() {
  const all = FEED.feed.map((it) => it.post.uri);
  await open(RESPONSES, BOARD_PATH, async (p) => {
    const before = await asks(p, 'getFeed?');
    await pick(p, 'video');
    same(await uris(p), CLIP_URIS, 'Video: the videos and nothing else');
    assert.equal(await said(p), `${CLIP_URIS.length} video posts in the ${all.length} here.`, 'one page and no More: it does not promise any');
    await pick(p, 'photo');
    same(await uris(p), GRAM_URIS, 'Photo');
    await pick(p, 'text');
    same(await uris(p), all.filter((u) => !CLIP_URIS.includes(u) && !GRAM_URIS.includes(u)), 'Text: the words, and the link cards');
    assert.equal(await asks(p, 'getFeed?'), before, 'a change of type asks for nothing');
    await p.locator('.postrow .actions a.replies').first().click();
    await p.waitForURL(/\/p\?uri=/);
    await p.goBack();
    await p.waitForSelector('[data-type-select]');
    assert.equal(await p.locator('[data-type-select]').inputValue(), 'text', 'the choice is there on the way back');
    await pick(p, 'all');
    same(await uris(p), all, 'All');
    assert.equal(await said(p), null);
    const line = await p.evaluate(() => ['[data-sort]', '[data-type-select]', '.refresh'].map((q) => Math.round(document.querySelector(`.sortbar ${q}`).getBoundingClientRect().top)));
    assert.equal(new Set(line).size, 1, `sort, type and refresh share the first line at phone width: ${line}`);
  }, [inMode('chirp')]); // a row for every post; Forum types a topic (topics.workflow.mjs)

  // 30 videos a page: one tap is 25 videos, whatever text stands between them
  const deep = { 'cursor=p2z': page('b', { videos: 10, texts: 20 }, 'p3z'), 'cursor=p3z': page('c', { videos: 30, texts: 5 }, 'p4z'), 'cursor=p4z': page('d', { videos: 30 }), ...RESPONSES };
  const top = page('a', { videos: 2, texts: 10 }, 'p2z');
  await open({ ...deep, 'getFeed?': top, getFeed: top }, BOARD_PATH, async (p) => {
    await pick(p, 'video');
    assert.equal(await said(p), '2 video posts in the 12 loaded so far. More looks further.');
    await p.locator('[data-more-state] button').click();
    await p.waitForFunction(() => document.querySelectorAll('.postrow').length > 2);
    assert.equal((await uris(p)).length, 27, 'More · 25 adds 25 videos');
    assert.equal(await said(p), null, 'a full board says nothing');
  });

  // almost nothing matches: the search stops, says so, and the page fetched ahead does not unsay it
  const thin = { ...Object.fromEntries(Array.from({ length: 30 }, (_, i) => 30 - i).map((n) => [`cursor=q${n}z`, page(`q${n}`, { texts: 3 }, `q${n + 1}z`)])), ...RESPONSES };
  const one = page('a', { videos: 1, texts: 2 }, 'q1z');
  await open({ ...thin, 'getFeed?': one, getFeed: one }, BOARD_PATH, async (p) => {
    await pick(p, 'video');
    await p.locator('[data-more-state] button').click();
    const button = p.locator('[data-more-state="idle"] button');
    await button.getByText('look further?').waitFor({ timeout: 5000 });
    await p.waitForTimeout(700);
    assert.equal(await button.textContent(), 'Found none — look further?', 'the page fetched ahead does not take it back');
    await pick(p, 'text');
    assert.match(await button.textContent(), /^More/, 'another type is another search');
  });

  await open(MIX, '/m/home', async (p) => {
    await pick(p, 'video');
    assert.match(await said(p), /^No video posts in the \d+ loaded so far\. More looks further\.$/);
    assert.equal(await p.locator('.postrow').count(), 0);
  });

  // a hashtag board queries again for a sort, and not for a type
  await open(MIX, '/h/harvest', async (p) => {
    const before = await asks(p, 'searchPosts');
    await pick(p, 'video');
    assert.equal(await said(p), 'No video posts in the 4 here.');
    assert.equal(await asks(p, 'searchPosts'), before);
  });

  await open({ ...RESPONSES, getAuthorFeed: FEED, 'getProfile?actor=someone.test': { did: 'did:plc:some', handle: 'someone.test' } }, BOARD_PATH, async (p) => {
    await p.evaluate(async () => (await import('/js/router.js')).go('/u/someone.test'));
    await p.waitForFunction(() => window.__shimHits.some((h) => h.url.includes('getAuthorFeed')));
    await p.waitForTimeout(300);
    await pick(p, 'photo');
    same(await uris(p), GRAM_URIS, 'a person\'s page');
  });
}
