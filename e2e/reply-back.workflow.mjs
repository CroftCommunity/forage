// Back after replying (the owner, 2027-01-01, from his phone): "When I reply to a thread in forum mode at least and
// maybe others and submit it then try to go back it takes me to the comment box when it should take me back to
// where I was on the board prior to hitting reply." Sent or cancelled, the reply page hands the reader back to the
// page Reply was pressed on; it used to push that page again, which left the spent box behind Back.
//   1. Forum: board, thread, Reply, Send: on the thread, and Back is the board with the same row where it was
//   2. Chirp: the same
//   3. Cancel: the same
//   4. Gram: a picture's comments, Reply, Send: the comments again, on that picture; Back is the picture
//   5. the reply page opened by its address: Send puts the thread in its place, and Back never opens the box again
import assert from 'node:assert/strict';
import { scenario } from './harness/scenario.mjs';
import { FAKE_SIGNED_IN } from './harness/mock-mix.mjs';
import { RESPONSES, BOARD_PATH, PLAIN, PICTURE } from './harness/mock-topics.mjs';
import { inMode } from './harness/mock-reel.mjs';

const KNOWN = `localStorage.setItem('forage.accounts', JSON.stringify([{ did: 'did:plc:me', handle: 'me.test' }]));`;
const WROTE = { createRecord: { uri: 'at://did:plc:me/app.bsky.feed.post/mine', cid: 'cid-mine' }, getQuotes: { posts: [] } };
const row = (uri) => `.postrow[data-uri="${uri}"]`;

async function open(mode, fn) {
  const s = await scenario('first-visit', { mode: 'bluesky', initScripts: [FAKE_SIGNED_IN, KNOWN, inMode(mode)], responses: { ...WROTE, ...RESPONSES } });
  try {
    s.page.setDefaultTimeout(10000);
    await s.page.setViewportSize({ width: 390, height: 844 });
    await s.page.goto(s.origin + '/me'); // somewhere before the board, to prove Back stops at the board
    await s.page.goto(s.origin + BOARD_PATH);
    await s.page.waitForSelector(mode === 'gram' ? '.reel-item' : '.postrow', { timeout: 15000 });
    await s.page.waitForTimeout(400); // the sign-in repaints have landed
    await fn(s.page, s);
  } finally { await s.close(); }
}

const sent = (p) => p.waitForFunction(() => window.__shimHits.some((h) => h.url.includes('createRecord')));
async function write(p, how) {
  await p.waitForSelector('[data-composer] textarea');
  if (how === 'cancel') { await p.locator('[data-composer] button', { hasText: 'Cancel' }).click(); return; }
  await p.locator('[data-composer] textarea').fill('a reply from the journey');
  await p.locator('[data-composer] [data-send]').click();
  await sent(p);
}

async function fromTheBoard(mode, how) {
  await open(mode, async (p) => {
    const board = p.url();
    await p.locator(row(PLAIN)).scrollIntoViewIfNeeded();
    await p.evaluate((s) => window.scrollBy(0, document.querySelector(s).getBoundingClientRect().top - 200), row(PLAIN));
    await p.waitForTimeout(300);
    const at = await p.locator(row(PLAIN)).evaluate((n) => Math.round(n.getBoundingClientRect().top));
    await p.locator(`${row(PLAIN)} .actions a.replies`).click();
    await p.waitForURL((u) => u.pathname === '/p');
    const thread = p.url();
    await p.locator('[data-reply-open]').first().click();
    await p.waitForURL((u) => u.pathname === '/reply');
    await write(p, how);
    await p.waitForURL(thread, { timeout: 10000 });
    await p.goBack();
    await p.waitForURL(board);
    await p.waitForSelector(row(PLAIN));
    await p.waitForTimeout(400);
    const now = await p.locator(row(PLAIN)).evaluate((n) => Math.round(n.getBoundingClientRect().top));
    assert.ok(Math.abs(now - at) <= 12, `${mode}, ${how}: back on the board with the row where it was (${at}px, now ${now}px)`);
    await p.goBack();
    await p.waitForURL((u) => u.pathname === '/me');
  });
}

async function fromGramsComments() {
  await open('gram', async (p) => {
    const board = p.url();
    const frame = `.reel-item[data-post="${PICTURE}"]`;
    await p.evaluate((s) => { const i = document.querySelector(s); i.parentNode.scrollTop = i.offsetTop; }, frame);
    await p.waitForFunction((s) => document.querySelector(s).dataset.active === '1', frame);
    await p.locator(`${frame} a.replies`).click();
    const sheet = p.locator(`dialog[data-thread-sheet="${PICTURE}"][open]`);
    await sheet.locator('[data-reply-open]').first().click();
    await p.waitForURL((u) => u.pathname === '/reply');
    await write(p, 'send');
    await p.waitForURL(board);
    await sheet.waitFor({ timeout: 10000 }); // the comments again, on the picture the reply was written from
    await p.goBack();
    await p.waitForFunction(() => !document.querySelector('dialog[data-thread-sheet]'));
    assert.equal(p.url(), board);
    await p.waitForFunction((s) => document.querySelector(s)?.dataset.active === '1', frame, { timeout: 5000 })
      .catch(async () => assert.fail(`Back lands on ${await p.evaluate(() => document.querySelector('.reel-item[data-active="1"]')?.dataset.post)}`));
  });
}

async function byItsAddress() {
  await open('forum', async (p, s) => {
    await p.goto(`${s.origin}/reply?uri=${encodeURIComponent(PLAIN)}&root=${encodeURIComponent(PLAIN)}`);
    await write(p, 'send');
    await p.waitForURL((u) => u.pathname === '/p' && u.searchParams.get('uri') === PLAIN);
    await p.goBack();
    await p.waitForURL((u) => u.pathname !== '/reply' && u.pathname !== '/p', { timeout: 10000 });
  });
}

const CLAIMS = {
  forumSend: () => fromTheBoard('forum', 'send'), chirpSend: () => fromTheBoard('chirp', 'send'),
  forumCancel: () => fromTheBoard('forum', 'cancel'), gram: fromGramsComments, address: byItsAddress,
};
export async function run() {
  const only = process.env.CLAIM?.split(',');
  for (const [name, claim] of Object.entries(CLAIMS)) {
    if (only && !only.includes(name)) continue;
    try { await claim(); } catch (e) { e.message = `${name}: ${e.message}`; throw e; }
  }
}
