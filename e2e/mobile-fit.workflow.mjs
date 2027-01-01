// W6 — mobile fit (croft-pwa PRACTICES lesson, adopted): NO horizontal
// overflow at 320/360/390 on the surfaces that matter, in BOTH populations.
// Long unbroken tokens and deep comment nesting are the classic culprits —
// the fixtures are built to provoke exactly those.
import assert from 'node:assert/strict';
import { scenario } from './harness/scenario.mjs';
import { RESPONSES as MIX, FAKE_SIGNED_IN } from './harness/mock-mix.mjs';
import { RESPONSES as BOARD } from './harness/mock-board.mjs';
import { RESPONSES as GRAM, BOARD_PATH as GRAM_BOARD } from './harness/mock-topics.mjs';
import { inMode, HLS_DOUBLE } from './harness/mock-reel.mjs';

const WIDTHS = [320, 360, 390];
const LONG_WORD = 'Supercalifragilisticexpialidocious'.repeat(4);
const LONG_URL = 'https://example.com/an/extremely/long/path/segment/that/never/breaks/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';

const post = (rkey, did, ts, text, extra = {}) => ({ post: {
  uri: `at://${did}/app.bsky.feed.post/${rkey}`, cid: 'cid-' + rkey,
  author: { did, handle: 'averyveryverylonghandle.some-subdomain.bsky.social' },
  record: { text, createdAt: ts }, indexedAt: ts,
  replyCount: 0, repostCount: 0, likeCount: 3, ...extra,
} });

// croft-pwa/docs/MOBILE-FIRST.md § The gate requires tap targets ALONGSIDE the
// overflow check; this workflow did the overflow half only, so measured
// failures sat live: /feeds selects at 118x19 and 88x19, the density select at
// 76x19, the skin toggle at 30x30, masthead nav links at 38x21.
//
// 44 CSS px is the floor. The canonical doc exempts links inline in PROSE —
// where enlarging the target would mean enlarging the sentence — and that
// exemption does not reach the masthead, which is a chrome region, not prose.
const TAP_FLOOR = 44;

async function assertTapTargets(page, label) {
  const small = await page.evaluate((floor) => {
    // Interactive things a thumb is meant to hit. Anchors inside a paragraph or
    // a clamp are prose links and carry the documented exemption.
    // `.masthead a` is here because the comment above this function already
    // said it should be: the prose exemption "does not reach the masthead,
    // which is a chrome region, not prose". It said so while the selector
    // matched no plain <a> at all, so the four masthead failures it names as
    // motivation were invisible to it — the gate documented coverage it did
    // not have. Widened to the region it names, and no further: extending the
    // floor to every non-prose anchor app-wide is a policy call, not a bug fix.
    const sel = 'button, select, input[type="checkbox"], input[type="radio"], .tab, a.btn, .themetoggle, .masthead a';
    const inProse = (el) => !!el.closest('p, .clamp, .comment-text, .postmeta');
    // The dev bar is scaffolding, not product chrome — /about says so in as many
    // words, and it would not ship in a production build. Holding it to the
    // product's touch floor would fail the gate on something no user ever taps.
    const isScaffolding = (el) => !!el.closest('.devbar');
    // The collapse gutter's rail exemption is GONE with the gutter (plan
    // 2026-08-29 post-and-thread, Phase 8): the fold is a button on the
    // action row, 44px like everything else, and the rail is a drawing.
    const out = [];
    for (const el of document.querySelectorAll(sel)) {
      if (inProse(el) || isScaffolding(el)) continue;
      // the ring's radios are hidden and their labels are what a thumb hits
      const r = (el.matches('.ringpill-in') ? el.labels[0] : el).getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;      // not rendered
      if (r.width < floor || r.height < floor) {
        out.push(`${el.tagName.toLowerCase()}${el.className ? '.' + String(el.className).trim().split(/\s+/).join('.') : ''} ` +
          `${Math.round(r.width)}x${Math.round(r.height)}`);
      }
    }
    return [...new Set(out)];
  }, TAP_FLOOR);
  assert.deepEqual(small, [],
    `${label}: ${small.length} tap target(s) under ${TAP_FLOOR}px:\n      ${small.join('\n      ')}`);
}

async function assertNoOverflow(page, label) {
  const { scrollW, innerW } = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth,
  }));
  assert.ok(scrollW <= innerW + 1, `${label}: horizontal overflow (${scrollW} > ${innerW})`);
}

// Both halves of the mobile gate, at the same moment and the same width.
async function assertBoth(page, label) {
  await assertNoOverflow(page, label);
  await assertTapTargets(page, label);
}

// Plan 2026-08-29 board-cards, Phase 1 (decision 9): the masthead is PINNED —
// content scrolls under it, as on reddit. `.masthead` carried `position:
// sticky` since V1 and it never held, because its host `#masthost` is a
// wrapper exactly its own height: a sticky element's range is its parent's
// box, so the range was zero and the rule was dead. This suite measured the
// masthead's controls and never its position, which is how that shipped
// unseen. The dev bar is scaffolding and must NOT pin — it scrolls away.
const MASTHEAD_TOP = 0;
async function assertMastheadPinned(page, label) {
  const before = await page.evaluate(() => Math.round(document.querySelector('.masthead').getBoundingClientRect().top));
  await page.evaluate(() => window.scrollBy(0, 600));
  const { top, devTop, scrolled } = await page.evaluate(() => ({
    top: Math.round(document.querySelector('.masthead').getBoundingClientRect().top),
    devTop: document.querySelector('.devbar') ? Math.round(document.querySelector('.devbar').getBoundingClientRect().top) : null,
    scrolled: window.scrollY,
  }));
  assert.ok(scrolled > 0, `${label}: the page did not scroll (${scrolled}) — the fixture is too short to test pinning`);
  assert.equal(top, MASTHEAD_TOP, `${label}: masthead top after a 600px scroll is ${top} (was ${before}); it must stay pinned at ${MASTHEAD_TOP}`);
  if (devTop !== null) assert.ok(devTop < 0, `${label}: the dev bar is scaffolding and must scroll away, but its top is ${devTop}`);
  await page.evaluate(() => window.scrollTo(0, 0));
}

// A board under a ring has its bar and what the ring did, with every stop the ring can offer
// (js/ui/lens-views.js boardRing).
async function ringOnTheBoard() {
  const s = await scenario('first-visit', { mode: 'bluesky', initScripts: [FAKE_SIGNED_IN, `localStorage.setItem('forage.ringscope', 'mut'); localStorage.setItem('forage.ringstops', '["me","mut","fol","hop","world"]');`],
    responses: { ...MIX, 'getFollows': { follows: [{ did: 'did:plc:friend', handle: 'friend.test' }] }, 'getFollowers': { followers: [{ did: 'did:plc:friend', handle: 'friend.test' }] } } });
  try {
    for (const width of WIDTHS) {
      await s.page.setViewportSize({ width, height: 800 });
      await s.page.goto(`${s.origin}/m/home`);
      await s.page.waitForSelector('.postrow');
      await s.page.waitForFunction(() => /^Mutuals/.test(document.querySelector('[data-ring-line]').textContent), null, { timeout: 5000 });
      const seen = await s.page.evaluate(() => [...document.querySelectorAll('[data-board-ring] .ringseg, [data-ring-line] span, [data-ring-line] button')].map((n) => {
        const r = n.getBoundingClientRect(); return { words: n.textContent, left: r.left, right: r.right, height: r.height, cut: n.scrollWidth > n.clientWidth + 1 && n.clientWidth > 0 }; }));
      assert.equal(seen.length, 7, JSON.stringify(seen.map((x) => x.words)));
      for (const x of seen) assert.ok(x.left >= 0 && x.right <= width && !x.cut, `${x.words} is whole and on screen @${width}: ${JSON.stringify(x)}`);
      await assertBoth(s.page, `a board under a ring @${width}`);
    }
  } finally { await s.close(); }
}

// Gram, whatever the post is (plan 2026-12-23-plan-formats-and-types)
async function gramFits() {
  const s = await scenario('first-visit', { mode: 'bluesky', initScripts: [FAKE_SIGNED_IN, inMode('gram'), HLS_DOUBLE], responses: GRAM });
  try {
    for (const width of WIDTHS) {
      await s.page.setViewportSize({ width, height: 640 });
      await s.page.goto(`${s.origin}${GRAM_BOARD}`);
      await s.page.waitForSelector('.reel-item');
      await assertBoth(s.page, `Gram @${width}`); // every frame is on the page
    }
  } finally { await s.close(); }
}

// Forum: a topic with a picture, five levels of quotes under it, and its replies open
async function topicsFit() {
  const say = (rkey, embed) => ({ ...post(rkey, `did:plc:${rkey}`, '2026-08-26T10:00:00Z', `${LONG_WORD} ${LONG_URL}`).post, replyCount: 270, ...(embed ? { embed } : {}) });
  const chain = Array.from({ length: 5 }).reduce((posts, _, i) => { const last = posts.at(-1);
    return [...posts, say(`deep${i}`, { $type: 'app.bsky.embed.record#view', record: { ...last, $type: 'app.bsky.embed.record#viewRecord', value: last.record, embeds: last.embed ? [last.embed] : [] } })]; },
  [say('top', { $type: 'app.bsky.embed.images#view', images: [{ thumb: '', fullsize: '', alt: LONG_WORD, aspectRatio: { width: 4, height: 3 } }] })]);
  const s = await scenario('first-visit', { mode: 'bluesky', initScripts: [FAKE_SIGNED_IN, inMode('forum')], responses: { ...GRAM, 'getFeed?': { feed: chain.map((p) => ({ post: p })) },
    'getPostThread?': { thread: { post: chain[0], replies: [{ post: say('reply1') }, { post: say('reply2') }] } } } });
  try {
    for (const width of WIDTHS) {
      await s.page.setViewportSize({ width, height: 640 });
      await s.page.goto(`${s.origin}${GRAM_BOARD}`);
      await s.page.waitForSelector('.topic');
      await s.page.waitForTimeout(400); // the sign-in repaints have landed
      assert.equal(await s.page.locator('.topic').count(), 1);
      await s.page.locator('[data-topic-replies]').click();
      await s.page.waitForSelector('.topic a.topic-more');
      await assertBoth(s.page, `Forum @${width}`);
    }
  } finally { await s.close(); }
}

// plan 2027-01-01 phase 7: the board's head leaves room for the board. The owner, 2026-12-30: "we're
// taking up three quarters of the screen here with this. We haven't even got to content yet." Measured
// at 360×800 before the change: a feed board signed in put its first post 66 % down, a mix 52 %.
// Now the toolbar is one line when it fits and the feed's description one line until tapped.
const KNOWN_HERE = `localStorage.setItem('forage.accounts', JSON.stringify([{ did: 'did:plc:me', handle: 'me.test' }]));`;
// CI's runners draw in a wider sans than a phone does, and there the toolbar once took a second line (56 %).
const WIDE_FONT = `document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style');
  st.textContent = "*{font-family:'DejaVu Sans','Liberation Sans',sans-serif !important}"; document.head.append(st); });`;
async function headLeavesRoom() {
  for (const [label, path, bound, font] of [['feed board', '/f/whats-hot', 0.5], ['mix', '/m/home', 0.4], ['feed board, a wide font', '/f/whats-hot', 0.5, WIDE_FONT]]) {
    const s = await scenario('first-visit', { mode: 'bluesky', initScripts: [FAKE_SIGNED_IN, KNOWN_HERE, ...(font ? [font] : [])], responses: { ...MIX, ...BOARD } });
    try {
      const { page } = s;
      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto(s.origin + path);
      await page.waitForSelector('.postrow');
      // measured once the account has settled: until then a guest's line ("Sign in to see only the people you
      // follow") stands above the posts, and a slow runner measured that moment (CI, 2027-01-01: 56 %)
      await page.waitForFunction(() => !/Sign in to see only/.test(document.querySelector('#main')?.innerText ?? '')
        && (!location.pathname.startsWith('/f/') || document.querySelector('[data-feed-header] [data-feed-favorite]')), null, { timeout: 15000 });
      await page.waitForTimeout(300);
      const top = await page.locator('.postrow').first().evaluate((r) => Math.round(r.getBoundingClientRect().top));
      assert.ok(top <= 800 * bound, `${label}: the first post starts ${Math.round(top / 8)} % down (at most ${bound * 100} %)`);
      const stops = await page.locator('[data-board-ring] label').evaluateAll((ls) => ls.map((l) => { const r = l.getBoundingClientRect(); return r.height >= 44 && r.bottom <= innerHeight; }));
      assert.ok(stops.length === 3 && stops.every(Boolean), `${label}: the ring's three stops are in view and a thumb's height`);
      if (path.startsWith('/f/')) {
        const blurb = page.locator('[data-feed-blurb]');
        assert.equal(await blurb.getAttribute('aria-expanded'), 'false');
        await blurb.click();
        assert.equal(await blurb.getAttribute('aria-expanded'), 'true', 'a tap opens the description');
      }
      await assertBoth(page, `${label} @360`);
    } finally { await s.close(); }
  }
}

export async function run() {
  await headLeavesRoom();
  await ringOnTheBoard();
  await Promise.all([gramFits(), topicsFit()]);
  // ---- the bluesky population, guest surfaces ----
  // NB: replies must come from a DIFFERENT author than the root — same-author
  // chains hoist into the post body (3i self-threads), leaving no comments.
  const deepReplies = (depth) => depth === 0 ? [] : [{
    post: post(`r${depth}`, `did:plc:r${depth}`, '2026-08-26T10:00:00Z', `deep reply ${LONG_WORD}`).post,
    replies: deepReplies(depth - 1),
  }];
  const b = await scenario('first-visit', {
    responses: {
      'getTrendingTopics': { topics: [{ topic: LONG_WORD, displayName: LONG_WORD, description: LONG_URL, link: '/profile/did:plc:t/feed/x1' }] },
      // Six rows, not two. The 1280 pinning check needs the page to be taller
      // than the viewport, and it used to get that height from the RAIL — which
      // v11 pinned and capped at the viewport, so the rail no longer lengthens
      // the document. A check whose scroll depends on a column it is not about
      // is a check waiting to go quietly untestable; the rows are the content.
      'getFeed': { feed: [
        post('long1', 'did:plc:aa', '2026-08-26T10:00:00Z', `${LONG_WORD} ${LONG_URL}`),
        post('long2', 'did:plc:aa', '2026-08-26T09:00:00Z', LONG_URL),
        post('long3', 'did:plc:aa', '2026-08-26T08:00:00Z', `${LONG_WORD} ${LONG_URL}`),
        post('long4', 'did:plc:aa', '2026-08-26T07:00:00Z', LONG_URL),
        post('long5', 'did:plc:aa', '2026-08-26T06:00:00Z', `${LONG_WORD} ${LONG_URL}`),
        post('long6', 'did:plc:aa', '2026-08-26T05:00:00Z', LONG_URL),
      ] },
      'getAuthorFeed': { feed: [post('long1', 'did:plc:aa', '2026-08-26T10:00:00Z', `${LONG_WORD} ${LONG_URL}`)] },
      'getPostThread': { thread: {
        post: post('long1', 'did:plc:aa', '2026-08-26T10:00:00Z', `${LONG_WORD} ${LONG_URL}`).post,
        replies: deepReplies(8),
      } },
      'getQuotes': { posts: [] },
    },
  });
  for (const width of WIDTHS) {
    await b.page.setViewportSize({ width, height: 800 });
    await b.page.goto(`${b.origin}/`);
    await b.page.waitForSelector('text=The Lens');
    await assertBoth(b.page, `bluesky home @${width}`);
    // the sign-in card (2026-12-22): two buttons and nothing else to press, side
    // by side at the narrowest width we support, each a thumb's size
    const door = await b.page.$$eval('[data-signin-card] button', (bs) => bs.map((x) => {
      const r = x.getBoundingClientRect(); return { text: x.textContent, top: Math.round(r.top), h: Math.round(r.height) };
    }));
    assert.equal(door.length, 2, `the card's two buttons @${width}: ${JSON.stringify(door)}`);
    assert.ok(door.every((x) => x.h >= TAP_FLOOR), `each at least ${TAP_FLOOR}px tall @${width}: ${JSON.stringify(door)}`);
    assert.equal(door[0].top, door[1].top, `on one row @${width}: ${JSON.stringify(door)}`);

    await b.page.goto(`${b.origin}/f/whats-hot`);
    await b.page.waitForSelector('.postrow');
    await assertBoth(b.page, `feed board (long tokens) @${width}`);
    await assertMastheadPinned(b.page, `feed board @${width}`);
    // board-cards Phase 7: the side panel is optional (Settings → Side panel);
    // neither state may overflow on a phone
    await b.page.evaluate(() => localStorage.setItem('forage.rail', 'off'));
    await b.page.reload();
    await b.page.waitForSelector('.postrow');
    await assertBoth(b.page, `feed board, side panel off @${width}`);
    await b.page.evaluate(() => localStorage.removeItem('forage.rail'));

    await b.page.goto(`${b.origin}/p?uri=${encodeURIComponent('at://did:plc:aa/app.bsky.feed.post/long1')}`);
    await b.page.waitForSelector('.comment');
    await assertBoth(b.page, `deep thread @${width}`);

    await b.page.goto(`${b.origin}/mode`);
    await b.page.waitForSelector('[data-mode-card="memory"]');
    await assertBoth(b.page, `/mode @${width}`);

    await b.page.goto(`${b.origin}/settings`);
    await b.page.waitForSelector('text=Skin');
    // assertBoth measures every button on the page; this says the new row is among them
    assert.equal(await b.page.locator('#pref-pagesize button:visible').count(), 3, `three page sizes @${width}`);
    await assertBoth(b.page, `/settings @${width}`);
  }
  // Pinning is not a phone-only property — the laptop width too.
  await b.page.setViewportSize({ width: 1280, height: 700 });
  await b.page.goto(`${b.origin}/f/whats-hot`);
  await b.page.waitForSelector('.postrow');
  await assertMastheadPinned(b.page, 'feed board @1280');
  await b.close();

  // ---- the memory population, seeded ----
  const m = await scenario('seeded', {});
  for (const width of WIDTHS) {
    await m.page.setViewportSize({ width, height: 800 });
    await m.page.goto(`${m.origin}/popular`);
    await m.page.waitForSelector('.postrow');
    await assertBoth(m.page, `memory popular @${width}`);
    await assertMastheadPinned(m.page, `memory popular @${width}`);
    await m.page.evaluate(() => localStorage.setItem('forage.rail', 'off'));
    await m.page.reload();
    await m.page.waitForSelector('.postrow');
    await assertBoth(m.page, `memory popular, side panel off @${width}`);
    await m.page.evaluate(() => localStorage.removeItem('forage.rail'));

    // pick a seeded thread that actually HAS comments (deep nesting is the
    // overflow risk we care about here)
    const threadLink = await m.page.evaluate(() => {
      for (const row of document.querySelectorAll('.postrow')) {
        // the replies control (board-cards Phase 4; feed-row v1) — its accessible name says how many
        const link = [...row.querySelectorAll('a.replies')].find((a) => { const n = a.getAttribute('aria-label') || ''; return /\d+ comments/.test(n) && !/\b0 comments\b/.test(n); });
        if (link) return link.getAttribute('href');
      }
      return null;
    });
    assert.ok(threadLink, 'the seed has a thread with comments');
    await m.page.goto(new URL(threadLink, m.origin).href); // clean paths already start with /
    await m.page.waitForSelector('.comment');
    await assertBoth(m.page, `memory thread @${width}`);
  }
  await m.close();
}
