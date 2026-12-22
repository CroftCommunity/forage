// W11 — what a signed-out visitor is SHOWN (polish plan phase 3).
//
// The rule, owner 2026-08-27: a guest is never shown a control they cannot
// use. Not disabled-with-words — ABSENT. The gated version was specified for
// weeks and rejected once described out loud: a control whose behaviour is
// "summon a login you did not ask for" is a landmine even when the login is
// ours, and six of them across every surface is a minefield.
//
// Three things this asserts that "remove the button" does not cover:
//   - the ring card signed out is PROSE, not a one-option dial. Hiding three of
//     four settings leaves a control with nothing to choose, which reads as
//     broken rather than clean.
//   - the SCORE survives. The arrow is an action you cannot take; the number is
//     a fact, and it is how you tell a busy thread from a quiet one. Read
//     literally, "hide the vote control" takes the score with it and makes
//     every post look identical.
//   - signed IN, all of it comes back. A suite that only checks the absent
//     direction passes against an app that hides them from everyone.
import assert from 'node:assert/strict';
import { scenario } from './harness/scenario.mjs';

const WH = 'at://did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.generator/whats-hot';
const post = (r, d, t) => ({ post: {
  uri: `at://${d}/app.bsky.feed.post/${r}`, cid: 'c' + r,
  author: { did: d, handle: d.slice(8) + '.test' },
  record: { text: 'hello ' + r, createdAt: t }, indexedAt: t,
  replyCount: 1, repostCount: 0, likeCount: 7,
} });

const RESPONSES = {
  'getTrendingTopics': { topics: [] },
  'getFeedGenerator?': { view: { uri: WH, displayName: 'Discover', description: 'trending',
    likeCount: 39382, creator: { handle: 'bsky.app' } }, isOnline: true, isValid: true },
  'getFeed?': { feed: [post('a', 'did:plc:aa', '2026-08-26T10:00:00Z')] },
  'getQuotes': { posts: [] },
  'describeRepo': { handle: 'me.test' },
  'getPreferences': { preferences: [] },
};

const FAKE_SIGNED_IN = `(() => {
  const listeners = new Set(); let session = null; let state = 'unknown';
  window.__forageFakeSessionManager = {
    state: () => state, currentSession: () => session,
    onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    async restore() {
      session = { did: 'did:plc:me', signOut: async () => {},
        fetchHandler: (p, i) => window.fetch('https://bsky.social' + p, i) };
      state = 'signed-in'; for (const f of listeners) f(state); return session;
    },
    async signIn() {}, async signOut() {},
    fetch(p, i) { return session.fetchHandler(p, i); },
  };
})();`;

const seen = (page) => page.evaluate(() => ({
  // V4: the dial is gone and the ladder lives in the left nav, so "is a rung
  // offered to a guest?" is now a question about nav rows. The PROPERTY this
  // workflow asserts is unchanged — a guest is shown no rung at all, and is
  // told once why — only the surface it lives on moved.
  ringButtons: [...document.querySelectorAll('.nav [data-nav-item]')]
    .map((b) => b.getAttribute('data-nav-item'))
    .filter((id) => ['me', 'mut', 'fol', 'hop', 'world'].includes(id)),
  // plan 2026-09-03: the ring left the nav and became a scope pill. The
  // guest-surface rule is unchanged and so is this test's question — is the
  // control ABSENT for a guest, rather than present and greyed — but the thing
  // to count moved, so both are counted rather than one replacing the other.
  ringPillStops: [...document.querySelectorAll('.nav [data-ring-pill] [data-scope]')]
    .map((i) => i.getAttribute('data-scope')),
  ringPillLive: [...document.querySelectorAll('.nav [data-ring-pill] [data-scope]')]
    .filter((i) => !i.disabled).map((i) => i.getAttribute('data-scope')),
  ringPillChecked: [...document.querySelectorAll('.nav [data-ring-pill] [data-scope]')]
    .filter((i) => i.checked).map((i) => i.getAttribute('data-scope')),
  ringCardAnywhere: document.querySelector('.navnote')?.innerText?.replace(/\n+/g, ' ')
    ?? [...document.querySelectorAll('.card')].map((c) => c.innerText.replace(/\n+/g, ' ')).find((t) => /ring/i.test(t)) ?? null,
  favorite: document.querySelectorAll('[data-feed-favorite]').length,
  joinLeave: [...document.querySelectorAll('button')].filter((b) => /^(Join|Leave)$/.test(b.textContent.trim())).length,
  // board-cards Phase 3 (decision 1): one vote control — a LIVE button when you
  // can vote, and for a guest the same pill as a DOOR: `button[data-vote]
  // [data-guest]`, a person glyph and no arrow, named with the count and
  // "sign in to like", whose tap opens the sign-in sheet. The read-only span
  // it replaces looked exactly like the live pill and ignored the touch —
  // the owner's first finding on the live site.
  voteArrows: document.querySelectorAll('button[data-vote]:not([data-guest])').length,
  guestDoors: [...document.querySelectorAll('button[data-vote][data-guest]')].map((b) => ({
    name: b.getAttribute('aria-label'), title: b.getAttribute('title'),
    arrow: b.textContent.includes('\u25B2'), glyph: !!b.querySelector('svg'),
    pressed: b.getAttribute('aria-pressed'),
  })),
  scores: [...document.querySelectorAll('button[data-vote][data-guest] .n')].map((v) => v.textContent.trim()).filter(Boolean),
  // board-cards decision 2: share is for everyone — a guest can copy a link
  shares: document.querySelectorAll('.postrow .actions > button.share').length,
  rows: document.querySelectorAll('.postrow').length,
}));

// board-cards Phase 7 (decision 6): 200 / 680 / 300 — a slim nav, a content
// column, and a right rail that is optional (on by default) and quieter. Off,
// the column stays 680 and centres. Measured at the laptop width: the number
// of grid tracks the shell resolves, and the centring as equal margins.
const layout = (page) => page.evaluate(() => {
  const shell = document.querySelector('.shell');
  const tracks = getComputedStyle(shell).gridTemplateColumns.trim().split(/\s+/);
  const first = [...shell.children].find((c) => !c.hidden && c.getBoundingClientRect().width > 0);
  const main = document.getElementById('main');
  const s = shell.getBoundingClientRect(), f = first.getBoundingClientRect(), m = main.getBoundingClientRect();
  return { tracks, rail: shell.getAttribute('data-rail'), mainW: m.width,
    leftMargin: f.left - s.left, rightMargin: s.right - m.right,
    signin: document.querySelectorAll('#side [data-signin-card]').length };
});

export async function run() {
  // ---------- signed OUT ----------
  const out = await scenario('first-visit', { mode: 'bluesky', responses: RESPONSES });
  try {
    await out.page.goto(`${out.origin}/`);
    await out.page.waitForSelector('.masthead');
    await out.page.waitForTimeout(400);
    const home = await seen(out.page);

    assert.deepEqual(home.ringButtons, [],
      `a guest is shown no ring buttons at all — a one-option dial is not "clean", it is broken. Saw: ${JSON.stringify(home.ringButtons)}`);
    // The pill is the ONE guest-surface exception (owner, 2026-09-03: "on
    // logged out I still want the pill but only world is selectable and
    // selected"). It is drawn, so a signed-out reader can see that scoping
    // exists and where they stand; only World is reachable, because the rest
    // are computed from a follow graph they do not have. Checked three ways
    // because "greyed" is precisely what this rule forbids everywhere else, and
    // a half-applied exception is how it rots back into the thing the rule was
    // written against.
    assert.deepEqual(home.ringPillStops, ['mut', 'fol', 'world'],
      `the pill IS drawn for a guest: ${JSON.stringify(home.ringPillStops)}`);
    assert.deepEqual(home.ringPillLive, ['world'],
      `and only World is selectable: ${JSON.stringify(home.ringPillLive)}`);
    assert.deepEqual(home.ringPillChecked, ['world'],
      `and World is what is selected: ${JSON.stringify(home.ringPillChecked)}`);
    assert.ok(home.ringCardAnywhere && /account|sign in|follow graph/i.test(home.ringCardAnywhere),
      `the absence must still be EXPLAINED once, in words: ${JSON.stringify(home.ringCardAnywhere)}`);

    await out.page.goto(`${out.origin}/f/whats-hot`);
    await out.page.waitForSelector('.postrow');
    await out.page.waitForTimeout(300);
    const board = await seen(out.page);

    assert.equal(board.favorite, 0, 'no favorite star for a guest');
    assert.equal(board.joinLeave, 0, 'no Join/Leave for a guest');
    assert.equal(board.voteArrows, 0, 'no live vote arrows for a guest');
    assert.ok(board.scores.length && board.scores.some((s) => s.length),
      `the SCORE survives — the arrow is an action, the number is a fact: ${JSON.stringify(board.scores)}`);
    const rows = await out.page.locator('.postrow').count();
    assert.equal(board.guestDoors.length, rows, `every row carries the guest's door (${board.guestDoors.length} of ${rows})`);
    // Phase 7: the rail, on by default, carries the sign-in card for a guest
    await out.page.setViewportSize({ width: 1280, height: 800 });
    const on = await layout(out.page);
    assert.equal(on.rail, 'on', 'the side panel is on by default');
    assert.equal(on.tracks.length, 3, `nav · column · rail: three tracks (${on.tracks.join(' ')})`);
    assert.equal(on.signin, 1, 'signed out, the rail carries the sign-in card');
    // the card's words are the owner's, verbatim (2026-12-22, Q4)
    assert.deepEqual(await out.page.$eval('#side [data-signin-card]', (c) => ({
      heading: c.querySelector('h2').textContent, words: c.querySelector('.xs').textContent,
      buttons: [...c.querySelectorAll('button')].map((b) => b.textContent) })), {
      heading: 'Sign in',
      words: "You sign in on your atmo provider's own page \u2014 your password never touches Forage. Unlocks your saved feeds, Following, and search.",
      buttons: ['Sign in with Bluesky', 'Another provider'],
    });
    // v11 (owner, 2026-09-01: "remove this duplicate box on the right"): the
    // rail's Feeds card is gone — it listed what the left nav's Feeds section
    // lists, beside it, and pointed its "browse ›" where the nav's "Browse all
    // feeds" points. The rail is now the door and trending, and the curated
    // boards are named ONCE, in the nav.
    // feed-index Phase 4 (plan 2026-09-08): the rail is the reader's ordered
    // panels — the door still first for a guest, then Popular jumpstarts
    // (the owner's default, 2026-09-04), then Trending.
    assert.deepEqual(await out.page.$$eval('#side .card', (cs) => cs.map((c) => c.hasAttribute('data-signin-card') ? 'sign-in' : c.querySelector('h2')?.textContent.trim())),
      ['sign-in', 'Popular jumpstarts', 'Trending'], 'the rail\'s order: the door, then jumpstarts, then trending');
    assert.equal(await out.page.locator('#side .card a[href^="/f/"]').count(), 0,
      'no feed list in the rail — the nav is where a guest\'s boards are named');
    const navHrefs = await out.page.$$eval('.nav a[href^="/f/"], .nav a[href="/trending"]', (as) => as.map((a) => a.getAttribute('href')));
    assert.deepEqual(navHrefs, ['/f/whats-hot', '/trending'],
      `a guest's Feeds section is Discover then Trending — bsky.app is out and Trending moved up (${JSON.stringify(navHrefs)})`);
    // out of the NAV, not out of the app: the registry still routes it, and the
    // home page's Browse card still offers it
    await out.page.goto(`${out.origin}/`);
    await out.page.waitForSelector('.masthead');
    assert.ok((await out.page.$$eval('#main a[href^="/f/"]', (as) => as.map((a) => a.getAttribute('href')))).includes('/f/bsky.app'),
      'the home page still offers /f/bsky.app to browse');
    await out.page.goto(`${out.origin}/f/whats-hot`);
    await out.page.waitForSelector('.postrow');
    assert.ok(on.mainW >= 640 && on.mainW <= 680, `the column is 680 (${on.mainW})`);
    await out.page.evaluate(() => localStorage.setItem('forage.rail', 'off'));
    await out.page.reload();
    await out.page.waitForSelector('.postrow');
    const off = await layout(out.page);
    assert.equal(off.rail, 'off');
    assert.equal(off.tracks.length, 2, `off: nav · column, two tracks (${off.tracks.join(' ')})`);
    assert.ok(off.mainW >= 640 && off.mainW <= 680, `off: the column is still 680 (${off.mainW})`);
    assert.ok(Math.abs(off.leftMargin - off.rightMargin) <= 2, `off: the column centres (${off.leftMargin} vs ${off.rightMargin})`);
    assert.equal(await out.page.locator('#side').isVisible(), false, 'off: no rail drawn');
    await out.page.evaluate(() => localStorage.removeItem('forage.rail'));
    // …and the switch in Settings is the one place it turns off; the shell follows at once
    await out.page.goto(`${out.origin}/settings`);
    await out.page.waitForSelector('#pref-rail');
    assert.equal(await out.page.locator('#pref-rail').getAttribute('aria-checked'), 'true', 'Side panel is on by default');
    await out.page.locator('#pref-rail').click();
    assert.equal(await out.page.evaluate(() => localStorage.getItem('forage.rail')), 'off');
    assert.equal(await out.page.evaluate(() => document.querySelector('.shell').getAttribute('data-rail')), 'off', 'the shell follows the switch at once');
    await out.page.locator('#pref-rail').click();
    assert.equal(await out.page.evaluate(() => localStorage.getItem('forage.rail')), 'on');
    await out.page.goto(`${out.origin}/f/whats-hot`);
    await out.page.waitForSelector('.postrow');
    assert.equal(board.shares, rows, `every row carries a share, signed out (${board.shares} of ${rows})`);
    for (const d of board.guestDoors) {
      assert.match(d.name, /^\d[\d,.]*[km]? likes? — sign in to like$/, `the door is named with the count and the way in: ${JSON.stringify(d.name)}`);
      assert.equal(d.title, 'Sign in to like', 'the tooltip says the one thing');
      assert.equal(d.arrow, false, 'no arrow — the arrow is an action a guest cannot take');
      assert.equal(d.glyph, true, 'a person glyph instead');
      assert.equal(d.pressed, null, 'it is a door, not a toggle: no aria-pressed');
    }
    // tapping the door opens the sign-in sheet, and the count does not move
    const countBefore = board.scores[0];
    await out.page.locator('button[data-vote][data-guest]').first().click();
    await out.page.waitForSelector('dialog.authsheet[open]');
    assert.equal(await out.page.locator('button[data-vote][data-guest] .n').first().textContent(), countBefore, 'the count is unchanged after the tap');
    await out.page.keyboard.press('Escape');
    await out.page.waitForFunction(() => !document.querySelector('dialog.authsheet[open]'));
    // Phase 4b (plan 2026-08-29 post-and-thread): the ⋯ shows a guest the
    // three things a guest can do, and never a Save it cannot perform —
    // and (board-cards decision 8) a last group with ONE item that says why
    // the rest is missing and opens the sheet.
    await out.page.locator('.postrow .byline button.kebab').first().click();
    await out.page.waitForTimeout(150);
    assert.deepEqual(await out.page.$$eval('[role="menu"] [role="menuitem"] > span:first-child', (els) => els.map((e) => e.textContent.trim())),
      ['Copy text', 'Copy link', 'Open on bsky.app', 'Sign in to like, save and reply'], 'a guest\'s lens menu');
    assert.equal(await out.page.locator('[role="menu"] .msep').count(), 1, 'the door sits behind a rule');
    await out.page.locator('[role="menuitem"]:has-text("Sign in to like, save and reply")').click();
    await out.page.waitForSelector('dialog.authsheet[open]');
    await out.page.keyboard.press('Escape');
    await out.page.waitForFunction(() => !document.querySelector('dialog.authsheet[open]'));
  } finally { await out.close(); }

  // ---------- signed IN: all of it comes back ----------
  const inn = await scenario('first-visit', {
    mode: 'bluesky', initScripts: [FAKE_SIGNED_IN], responses: RESPONSES });
  try {
    await inn.page.goto(`${inn.origin}/`);
    await inn.page.waitForSelector('.nav [data-ring-pill]');
    const home = await seen(inn.page);
    assert.deepEqual(home.ringPillStops, ['mut', 'fol', 'world'],
      `signed in the pill is offered, tightest-first: ${JSON.stringify(home.ringPillStops)}`);
    assert.deepEqual(home.ringPillLive, ['mut', 'fol', 'world'],
      `and signed in every stop is live, which is the whole difference: ${JSON.stringify(home.ringPillLive)}`);

    await inn.page.goto(`${inn.origin}/f/whats-hot`);
    await inn.page.waitForSelector('.postrow');
    await inn.page.waitForTimeout(300);
    const board = await seen(inn.page);
    assert.ok(board.voteArrows > 0, 'signed in, the boost arrow is back');
    assert.equal(board.guestDoors.length, 0, 'signed in, no guest door anywhere');
    assert.equal((await layout(inn.page)).signin, 0, 'signed in, the rail carries no sign-in card');
    assert.equal(board.favorite, 1, 'signed in, the favorite star is back');
    await inn.page.locator('.postrow .byline button.kebab').first().click();
    await inn.page.waitForTimeout(150);
    const items = await inn.page.$$eval('[role="menu"] [role="menuitem"] > span:first-child', (els) => els.map((e) => e.textContent.trim()));
    assert.ok(items.includes('Save') && items.includes('Report'), `signed in, the menu is the full list: ${JSON.stringify(items)}`);
    assert.ok(!items.some((i) => /^Sign in/.test(i)), 'signed in, no Sign in item');
    await inn.page.keyboard.press('Escape');
  } finally { await inn.close(); }
}
