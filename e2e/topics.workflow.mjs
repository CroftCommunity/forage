// Forum shows topics, Chirp shows posts (plan 2026-12-23-plan-formats-and-types, phases 5, 6).
//   1. the owner's case: a quoted post is the topic, one row, with who brought it said above it;
//      the quotes wait behind its opener (plan 2027-01-01, phase 4: top-level threads, as Reddit)
//   2. every loaded post can be reached from its topic, none twice, and Chirp has a row for each, in order
//   3. "replying to" is there only when what it answers is not right above; "reposted by" always
//   4. with Video chosen a video keeps the text that was said about it
//   5. a like lands on the post that was pressed; one already liked shows it and can be taken
//      back; when that could not be read, pressing Like writes no second one
//   6. More does not move the row the reader is on
//   7. "Hide for me" on a topic leaves what was said about it, without quoting it
//   8. no note announces topics
//   9. replies: no request before the tap, one after; still there after More and after Back
//  10. a refusal says so and can be tried again; a deleted post says so and cannot
import assert from 'node:assert/strict';
import { scenario } from './harness/scenario.mjs';
import { FAKE_SIGNED_IN } from './harness/mock-mix.mjs';
import { RESPONSES, BOARD_PATH, FEED, PLAIN, WIDE, PICTURE } from './harness/mock-topics.mjs';
import { inMode, ofType } from './harness/mock-reel.mjs';

const quote = FEED.feed[0].post;
const NICK = quote.embed.record.uri;
const second = FEED.feed.find((it) => it.post.uri.endsWith('/second')).post;
const ofPlain = FEED.feed.find((it) => it.post.uri.endsWith('/ofplain')).post;
const row = (uri) => `.postrow[data-uri="${uri}"]`;
const topic = (uri) => `[data-topic="${uri}"]`;
const opener = (uri) => `${topic(uri)} [data-topic-replies]`;
const tops = (p) => p.locator('.topic > .postrow').evaluateAll((rs) => rs.map((r) => r.dataset.uri));
const saidIn = (p, uri) => p.locator(`${topic(uri)} .said`).evaluateAll((rs) => rs.map((r) => r.dataset.uri));
const hits = (p, verb) => p.evaluate((v) => window.__shimHits.filter((h) => h.url.includes(v)).map((h) => ({ url: h.url, body: h.body })), verb);
// a device that knows its account asks for the board as that account, and only once
const KNOWN_HERE = `localStorage.setItem('forage.accounts', JSON.stringify([{ did: 'did:plc:me', handle: 'me.test' }]));`;
const AT = '2026-08-26T10:00:00Z';
const view = (id, over = {}) => ({ uri: `at://did:plc:x/app.bsky.feed.post/${id}`, cid: `cid-${id}`, author: { did: 'did:plc:x', handle: 'x.test' },
  record: { text: `words of ${id}`, createdAt: AT }, indexedAt: AT, replyCount: 0, repostCount: 0, likeCount: 5, ...over });
const about = (id, v, over = {}) => view(id, { ...over, embed: { $type: 'app.bsky.embed.record#view', record: { ...v, $type: 'app.bsky.embed.record#viewRecord', value: v.record, embeds: v.embed ? [v.embed] : [] } } });
// the shim takes the first key that fits, so what a claim says stands first, and is not overwritten
const answering = (more) => ({ ...more, ...RESPONSES, ...more });
const withFeed = (feed, more = {}) => ({ ...more, ...RESPONSES, 'getFeed?': feed, getFeed: feed, ...more });

async function open(fn, { scripts = [], responses = RESPONSES, signedIn = true, size = { width: 390, height: 844 } } = {}) {
  const s = await scenario('first-visit', { mode: 'bluesky', initScripts: [...(signedIn ? [FAKE_SIGNED_IN, KNOWN_HERE] : []), ...scripts], responses });
  try {
    s.page.setDefaultTimeout(8000);
    await s.page.setViewportSize(size);
    await s.page.goto(s.origin + BOARD_PATH);
    await s.page.waitForSelector('.postrow', { timeout: 15000 });
    await s.page.waitForTimeout(400); // the sign-in repaints have landed
    await fn(s.page, s);
  } finally { await s.close(); }
}

async function insideOut() {
  const a1 = 'at://did:plc:a1/app.bsky.feed.post/a1'; const a2 = 'at://did:plc:a2/app.bsky.feed.post/a2';
  await open(async (p) => {
    const t = p.locator(topic(NICK));
    assert.equal(await p.locator('[data-topic]').first().getAttribute('data-topic'), NICK, 'it leads, where the quote stood');
    assert.deepEqual(await t.locator('.postrow').evaluateAll((rs) => rs.map((r) => r.dataset.uri)), [NICK], 'one row: the topic');
    assert.match(await t.locator('[data-topic-why]').innerText(), new RegExp(`@${quote.author.handle.replace(/\./g, '\\.')} and 1 other responded`));
    assert.equal((await t.innerText()).split(quote.embed.record.value.text.slice(0, 30)).length - 1, 1, 'and is said once');
    assert.equal(await p.locator(row(quote.uri)).count(), 0, 'the quote waits behind the opener');
    assert.match(await p.locator(opener(NICK)).innerText(), /^Show top replies · 96$/);
    await p.locator(opener(NICK)).click();
    await p.locator(`${topic(NICK)} .said[data-uri="${a1}"]`).waitFor();
    assert.deepEqual(await saidIn(p, NICK), [quote.uri, second.uri, a1, a2], 'what the board holds first, then the best replies');
    assert.deepEqual((await hits(p, 'getPostThread')).map((h) => new URL(h.url).searchParams.get('uri')), [NICK], 'one request');
    assert.equal(await t.locator('.quoted').count(), 0, 'a quote under its topic does not quote it again');
    await t.locator(`${row(quote.uri)} .posttext`).click({ position: { x: 4, y: 4 } });
    await p.waitForURL((u) => u.searchParams.get('uri') === quote.uri);
  });
}

async function everyPostOnce() {
  const loaded = FEED.feed.map((it) => it.post.uri);
  await open(async (p) => {
    // open every topic that holds something of the board's; those that hold nothing need no answer
    const holding = await p.locator('[data-topic]:has([data-topic-replies]:not([data-held="0"]))').evaluateAll((ts) => ts.map((t) => t.dataset.topic));
    assert.ok(holding.length >= 2, `topics that hold the board's own responses: ${holding.length}`);
    for (const uri of holding) await p.locator(opener(uri)).click();
    await p.waitForFunction(() => !document.querySelector('[data-topic-replies][aria-disabled]'));
    const ids = await p.locator('.postrow').evaluateAll((rs) => rs.map((r) => r.dataset.uri));
    assert.equal(new Set(ids).size, ids.length, 'none twice');
    assert.deepEqual(loaded.filter((u) => !ids.includes(u)), [], 'every loaded post can be reached');
  }, { responses: answering({ getPostThread: { thread: { post: quote, replies: [] } } }) });
  await open(async (p) => {
    assert.deepEqual(await p.locator('.postrow').evaluateAll((rs) => rs.map((r) => r.dataset.uri)), loaded);
    assert.equal(await p.locator('[data-topic], [data-topics-note], [data-topic-replies]').count(), 0);
    assert.equal(await p.locator(`${row(quote.uri)} .quoted`).count(), 1, 'the quoted post is in the quoter\'s row');
  }, { scripts: [inMode('chirp')] });
}

async function context() {
  const top = view('top'); const mid = view('mid');
  const deep = view('deep', { record: { text: 'answers mid', createdAt: AT, reply: { root: top, parent: mid } } });
  const straight = view('straight', { record: { text: 'answers top', createdAt: AT, reply: { root: top, parent: top } } });
  const both = about('both', view('other'), { record: { text: 'answers and quotes', createdAt: AT } });
  const by = { $type: 'app.bsky.feed.defs#reasonRepost', by: { did: 'did:plc:fan', handle: 'fan.test' }, indexedAt: AT };
  const feed = { feed: [{ post: straight, reply: { root: top, parent: top } }, { post: deep, reply: { root: top, parent: mid }, reason: by }, { post: both, reply: { root: top, parent: top } }] };
  await open(async (p) => {
    assert.equal(await p.locator('[data-topic]').count(), 1);
    assert.deepEqual(await tops(p), [top.uri]);
    assert.equal(await p.locator(`${topic(top.uri)} [data-topic-why]`).innerText(), '\u2934 @x.test replied');
    assert.match(await p.locator(opener(top.uri)).innerText(), /^Show 3 responses$/);
    await p.locator(opener(top.uri)).click();
    await p.locator(row(both.uri)).waitFor();
    assert.equal((await hits(p, 'getPostThread')).length, 0, 'it has no replies of its own to ask for');
    assert.equal(await p.locator(`${row(straight.uri)} [data-reply-context]`).count(), 0, 'what it answers is right above');
    assert.equal(await p.locator(`${row(deep.uri)} [data-reply-context="${mid.uri}"]`).count(), 1);
    assert.match(await p.locator(`${row(deep.uri)} [data-repost-context]`).innerText(), /reposted by @fan\.test/);
    assert.match(await p.locator(`${row(both.uri)} .quoted`).innerText(), /words of other/, 'a quote inside a reply still shows');
  }, { responses: withFeed(feed) });
}

async function videoKeepsItsWords() {
  const wide = FEED.feed.find((it) => it.post.uri === WIDE).post;
  const said = about('said', wide);
  await open(async (p) => {
    assert.deepEqual(await tops(p), [WIDE]);
    await p.locator(opener(WIDE)).click();
    await p.locator(row(said.uri)).waitFor();
    assert.deepEqual(await p.locator('.postrow').evaluateAll((rs) => rs.map((r) => r.dataset.uri)), [WIDE, said.uri]);
  }, { scripts: [ofType('video')], responses: withFeed({ feed: [{ post: said }, { post: view('words') }] }) });
}

async function likes() {
  const like = (p, uri) => p.locator(`${row(uri)} .vote`);
  const LIKED = 'at://did:plc:me/app.bsky.feed.like/before';
  const nick = { ...quote.embed.record, record: quote.embed.record.value };
  const wrote = { createRecord: { uri: 'at://did:plc:me/app.bsky.feed.like/new', cid: 'c' }, deleteRecord: {} };
  await open(async (p) => {
    assert.equal(await like(p, NICK).getAttribute('aria-pressed'), 'true', 'what the reader had liked shows as liked');
    await like(p, NICK).click();
    await p.waitForFunction(() => window.__shimHits.some((h) => h.url.includes('deleteRecord')));
    assert.equal(JSON.parse((await hits(p, 'deleteRecord'))[0].body).rkey, 'before');
    await p.locator(opener(NICK)).click();
    await like(p, quote.uri).click();
    await p.waitForFunction(() => window.__shimHits.some((h) => h.url.includes('createRecord')));
    assert.equal(JSON.parse((await hits(p, 'createRecord'))[0].body).record.subject.uri, quote.uri, 'the response, not the topic');
  }, { responses: answering({ ...wrote, getPosts: { posts: [{ ...nick, viewer: { like: LIKED } }] } }) });
  // the page could not be told, and the press finds out
  const later = { __sequence: [{ __status: 502 }, { posts: [{ ...nick, likeCount: 77, viewer: { like: LIKED } }] }] };
  await open(async (p) => {
    assert.equal(await like(p, NICK).getAttribute('aria-pressed'), 'false');
    await p.evaluate(() => window.__shimAdvance());
    await like(p, NICK).click();
    await p.waitForFunction((s) => document.querySelector(s).textContent.includes('77'), `${row(NICK)} .vote`);
    assert.equal(await like(p, NICK).getAttribute('aria-pressed'), 'true');
    assert.equal((await hits(p, 'createRecord')).length, 0, 'it was liked already: no second like');
    await like(p, NICK).click();
    await p.waitForFunction(() => window.__shimHits.some((h) => h.url.includes('deleteRecord')));
  }, { responses: answering({ ...wrote, getPosts: later }) });
}

const many = (name, n) => Array.from({ length: n }, (_, i) => ({ post: view(`${name}${i}`, { author: { did: `did:plc:${name}${i}`, handle: `${name}${i}.test` } }) }));
async function moreHolds() {
  const first = { feed: many('first', 30), cursor: 'p2z' };
  // the second page answers the first post on the board, far above the reader
  const next = { feed: [...Array.from({ length: 5 }, (_, i) => ({ post: about(`late${i}`, first.feed[0].post) })), ...many('second', 25)] };
  await open(async (p) => {
    await p.locator('[data-more-state] button').scrollIntoViewIfNeeded();
    const top = () => p.locator(row(first.feed[28].post.uri)).evaluate((n) => Math.round(n.getBoundingClientRect().top));
    const was = await top();
    await p.locator('[data-more-state] button').click();
    await p.locator('[data-uri$="/second0"]').waitFor({ state: 'attached' });
    await p.waitForTimeout(200);
    assert.match(await p.locator(opener(first.feed[0].post.uri)).innerText(), /^Show 5 responses$/, 'they landed above, behind the opener');
    assert.equal(await p.locator('[data-uri$="/late0"]').count(), 0);
    assert.equal(await p.locator('.postrow[data-uri*="/app.bsky.feed.post/second"]').count(), 25, 'More counted new topics: all 25 of them are rows');
    assert.ok(Math.abs(await top() - was) <= 1, `the row was at ${was} and is at ${await top()}`);
  }, { responses: withFeed(first, { 'cursor=p2z': next }) });
}

async function hideATopic() {
  await open(async (p) => {
    await p.locator(`${row(NICK)} button.kebab`).click();
    await p.getByRole('menuitem', { name: 'Hide for me', exact: true }).click();
    await p.waitForFunction((s) => !document.querySelector(s), row(NICK));
    assert.equal(await p.locator(`${topic(quote.uri)} > .postrow`).count(), 1, 'its quote is its own topic');
    assert.equal(await p.locator(topic(second.uri)).count(), 1);
    assert.ok(!(await p.locator('#main').innerText()).includes(quote.embed.record.value.text.slice(0, 30)), 'and does not repeat it');
  });
}

async function note() {
  // the note that announced topics is gone (plan 2027-01-01, G1: "we don't need that")
  for (const signedIn of [false, true]) {
    await open(async (p) => {
      await p.waitForSelector('[data-topic]');
      assert.equal(await p.locator('[data-topics-note]').count(), 0, `no note, ${signedIn ? 'signed in' : 'signed out'}`);
      assert.equal(await p.locator('#main').getByText('Forum now groups posts into topics').count(), 0);
    }, { signedIn });
  }
}

async function replies() {
  const first = { feed: [{ post: FEED.feed.find((it) => it.post.uri === PLAIN).post }, { post: ofPlain }, ...many('first', 28)], cursor: 'p2z' };
  await open(async (p) => {
    const said = () => p.locator(`${topic(PLAIN)} .said`).evaluateAll((rs) => rs.map((r) => r.dataset.uri.split('/').pop()));
    assert.match(await p.locator(opener(PLAIN)).innerText(), /Show top replies · 270/);
    assert.equal((await hits(p, 'getPostThread')).length, 0, 'a board asks for none');
    await p.locator(opener(PLAIN)).click();
    await p.locator(`${topic(PLAIN)} a.topic-more`).waitFor();
    assert.deepEqual(await said(), ['ofplain', 'c1', 'c2']);
    assert.match(await p.locator(`${topic(PLAIN)} a.topic-more`).innerText(), /See all 270 replies/);
    assert.equal((await hits(p, 'getPostThread')).length, 1);
    await p.locator('[data-more-state] button').click();
    await p.locator('[data-uri$="/second0"]').waitFor({ state: 'attached' });
    assert.deepEqual(await said(), ['ofplain', 'c1', 'c2'], 'More leaves them open');
    await p.locator(`${topic(PLAIN)} .said[data-uri$="/c1"] a.replies`).click();
    await p.waitForURL((u) => u.pathname === '/p' && u.searchParams.get('uri').endsWith('/c1'));
    await p.goBack();
    await p.waitForSelector(topic(PLAIN));
    assert.deepEqual(await said(), ['ofplain', 'c1', 'c2'], 'and so does coming back');
  }, { responses: withFeed(first, { 'cursor=p2z': { feed: many('second', 5) } }) });
}

async function repliesRefused() {
  const key = `getPostThread?uri=${encodeURIComponent(PLAIN)}`;
  await open(async (p, s) => {
    await p.locator(opener(PLAIN)).click();
    await p.locator(`${topic(PLAIN)} [role="alert"]`).waitFor();
    assert.match(await p.locator(opener(PLAIN)).innerText(), /Try again/);
    await p.evaluate(() => window.__shimAdvance());
    await p.locator(opener(PLAIN)).click();
    await p.locator(`${topic(PLAIN)} .said[data-uri$="/c1"]`).waitFor();
    assert.equal(await p.locator(`${topic(PLAIN)} [role="alert"]`).count(), 0);
    await p.locator(opener(PICTURE)).click();
    await p.locator(`${topic(PICTURE)} [role="status"]`).waitFor();
    assert.match(await p.locator(`${topic(PICTURE)} [role="status"]`).innerText(), /deleted/);
    assert.equal(await p.locator(opener(PICTURE)).count(), 0, 'nothing to try again');
    s.consoleErrors();
  }, { responses: answering({ [key]: { __sequence: [{ __status: 502 }, RESPONSES[key]] },
    [`getPostThread?uri=${encodeURIComponent(PICTURE)}`]: { __status: 400, __body: { error: 'NotFound', message: 'Post not found' } } }) });
}

const CLAIMS = { insideOut, everyPostOnce, context, videoKeepsItsWords, likes, moreHolds, hideATopic, note, replies, repliesRefused };
export async function run() {
  const only = process.env.CLAIM?.split(',');
  const wanted = Object.entries(CLAIMS).filter(([name]) => !only || only.includes(name));
  // four browsers at a time: the claims share nothing
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let next = wanted.shift(); next; next = wanted.shift()) {
      try { await next[1](); } catch (e) { e.message = `${next[0]}: ${e.message}`; throw e; }
    }
  }));
}
