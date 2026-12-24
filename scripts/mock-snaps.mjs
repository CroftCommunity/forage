// Captures the UI at the workspace's standard mock viewports, so a mock can
// stand real pixels beside its claims and say what tree they came from.
// Per CroftC/.claude/MOCKS.md: every frame a mock shows — CURRENT and PROPOSED
// alike — is a capture of the engine, and the manifest names the sha behind
// each file. A drawn frame is a sketch, never what the owner approves.
//
//   node scripts/mock-snaps.mjs                       # this checkout -> plans/mocks/snaps/
//   node scripts/mock-snaps.mjs --as proposed         # files get a .proposed suffix
//   node scripts/mock-snaps.mjs --only board-lens,menu-lens   # a subset of the routes below
//       (routes: board thread board-lens board-lens-media board-lens-compact board-lens-in
//        board-lens-cards board-lens-quote board-lens-hover board-lens-refresh
//        board-lens-refresh-news board-lens-refresh-pill post-lens-quote thread-lens
//        thread-lens-quote thread-lens-sheet thread-lens-embed menu-lens focus-lens reply-lens thread-lens-reply
//        news-lens news-lens-replies news-board news-board-nothumb
//        deep-lens deep-lens-spine deep-lens-tail deep-lens-open deep-lens-run
//        deep-lens-prefs deep-lens-off
//        gif-lens gif-lens-paused gif-lens-alt gif-board
//        self-lens self-lens-count self-lens-alone
//        thread-lens-ring deep-lens-prefs-ring
//        mix-board mix-tune mix-board-current mix-tune-current
//        feeds-index starter-packs-lens starter-pack-lens
//        starter-pack-follow starter-pack-follow-done starter-pack-unfollow starter-pack-follow-guest
//        fmt-forum fmt-forum-tap fmt-forum-replies fmt-chirp fmt-type-video
//        fmt-gram-photo fmt-gram-video fmt-gram-words fmt-gram-link
//        fmt-gram-quote fmt-gram-four
//        view-clip view-gram view-nav view-clip-fol view-clip-veil view-clip-pds)
//   node scripts/mock-snaps.mjs --as current --serve ../../forage
//       # the same script and fixtures, rendering ANOTHER checkout (main): the
//       # Current frames come from the tree the owner is running, captured by
//       # the branch that proposes to change it
//   --out <dir>   somewhere other than plans/mocks/snaps
//   --skin <id>   capture in a registered skin (a skin id, not a family) — the
//                 file name and the manifest carry the id. MOCKS.md says compare
//                 in ONE skin, and the default one; this flag is for the mock
//                 where the skin IS the subject (warm-skins), and the page it
//                 feeds must say so.
//
// Two populations, both hermetic (the same trees the workflows grade):
//   memory:seeded    the e2e harness's seeded memory sandbox — board + thread
//   lens:mock-thread e2e/harness/mock-thread.mjs — the Bluesky-view thread under
//                    the load the mock is judged against (real handle lengths,
//                    a quote, depth 4, signed in). The thread the owner sees on
//                    forage.fyi is the lens, so this is the frame that matters.
//   lens:mock-gif    e2e/harness/mock-gif.mjs — the gif-embeds load: the owner's
//                    two reported klipy records verbatim (landscape and
//                    portrait), a GIF with alt a person WROTE, a tenor .gif
//                    with no verified video form, a 96-char title, and a news
//                    card as the control the alt-text setting must not touch.
//   lens:mock-deepthread e2e/harness/mock-deepthread.mjs — the thread-depth
//                    load: a quote carrying a TWELVE-deep chain in which every
//                    rung has exactly one reply, beside a two-child branch that
//                    is not a chain. The owner's 2026-09-02 screenshot, measured.
//   lens:mock-selfthread e2e/harness/mock-selfthread.mjs — the self-thread load:
//                    the poster answering their OWN image post, a chain of
//                    three (one part tied to the root's timestamp, one 3h17m
//                    later carrying a picture), a decoy self-reply the appview
//                    ranks first, the OP answering someone else, and eleven
//                    replies at the measured median. Signed in AS the poster,
//                    because the delete hazard only exists for them.
//   lens:mock-reel   e2e/harness/mock-reel.mjs — the view-modes load: the board
//                    fixture plus two more clips (a landscape and a square with
//                    alt text and the longest words on the board), so Gram
//                    frames three aspect ratios on Video, and on Photo a single
//                    picture and the four-picture carousel.
//   lens:mock-ring   e2e/harness/mock-ring.mjs — the topics board read by somebody who
//                    follows three of the people on it: Discover, Following with a
//                    shared post, a mix, a hashtag and a stranger's profile.
//   lens:mock-newspost e2e/harness/mock-newspost.mjs — the post-text load: a
//                    verbatim news record (three blocks split by \n\n, a #link
//                    facet over a truncated display URL, a link card), a
//                    thumbnail-less external, a 298-char wall, a \n list, and
//                    replies carrying a link, a tag and a mention.
// It refuses to run with uncommitted UI files in the served tree — the sha
// would otherwise name a tree the pixels are not from.
import { scenario } from '../e2e/harness/scenario.mjs';
import { RESPONSES, FAKE_SIGNED_IN, THREAD_PATH, NODE_IDS, ROOT as THREAD_ROOT } from '../e2e/harness/mock-thread.mjs';
import { RESPONSES as BOARD, BOARD_PATH, QUOTE_PATH } from '../e2e/harness/mock-board.mjs';
import { RESPONSES as NEWS, BOARD_PATH as NEWS_BOARD, THREAD_PATH as NEWS_THREAD, NODE_IDS as NEWS_NODES } from '../e2e/harness/mock-newspost.mjs';
import { RESPONSES as REFRESH } from '../e2e/harness/mock-refresh.mjs';
import { RESPONSES as DEEP, THREAD_PATH as DEEP_PATH, QUOTE_URI as DEEP_QUOTE, SPINE_URIS } from '../e2e/harness/mock-deepthread.mjs';
import { RESPONSES as GIF, BOARD_PATH as GIF_BOARD, THREAD_PATH as GIF_THREAD } from '../e2e/harness/mock-gif.mjs';
import { RESPONSES as SELF, THREAD_PATH as SELF_PATH, ALONE as SELF_ALONE, ALONE_PATH as SELF_ALONE_PATH } from '../e2e/harness/mock-selfthread.mjs';
import { RESPONSES as MIX, FAKE_SIGNED_IN as MIX_SIGNED_IN, SCIENCE as MIX_SCIENCE } from '../e2e/harness/mock-mix.mjs';
import { LIVE_FOLLOWS as FOLLOW_REPO, MEMBERS as FOLLOW_MEMBERS, R as FOLLOW_R, seeded as followSeed } from '../e2e/follow-all.workflow.mjs';
import { RESPONSES as REEL, PEOPLE_RESPONSES as REEL_PEOPLE, PDS_RESPONSES as REEL_PDS, BETA_ON as REEL_BETA, BOARD_PATH as REEL_BOARD, LABELED as REEL_LABELED, FOL_WAVE_ONE, inMode as reelMode, inScope as reelScope, HLS_DOUBLE as REEL_HLS } from '../e2e/harness/mock-reel.mjs';
import { LIVE_INDEX as OWN_INDEX_REPO, MINE as OWN_INDEX, OWN_R } from '../e2e/own-index-pds.workflow.mjs';
import * as FMT from '../e2e/harness/mock-topics.mjs';
import * as RING from '../e2e/harness/mock-ring.mjs';
import { mergeManifest } from './lib/snaps-manifest.mjs';
import { SKINS } from '../js/skins.js';
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i === -1 ? null : args[i + 1]; };
const AS = opt('--as');
if (AS && !['current', 'proposed'].includes(AS)) { console.error(`--as must be current or proposed, not ${AS}`); process.exit(2); }
const ONLY = opt('--only')?.split(',') ?? null;
const wanted = (route) => !ONLY || ONLY.includes(route);
const SERVE = resolve(opt('--serve') ?? ROOT);
const OUT = resolve(opt('--out') ?? join(ROOT, 'plans', 'mocks', 'snaps'));
const SKIN = opt('--skin');
if (SKIN && !SKINS[SKIN]) { console.error(`--skin must be a registered skin id, not ${SKIN} (known: ${Object.keys(SKINS).join(', ')})`); process.exit(2); }
// The pre-paint boot script in index.html reads this key and injects the sheet
// before first paint — the same way e2e/skins.workflow.mjs dresses a page.
const SKIN_INIT = SKIN ? [`try { localStorage.setItem('forage.skin', '${SKIN}'); } catch {}`] : [];

// The standard frames (MOCKS.md § Viewports): fun/mocks has drawn at 390×844
// since 2026-08-28; desktop is the width the e2e suite already uses.
const VIEWPORTS = { phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 900 } };

const sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: SERVE }).toString().trim();
const dirty = execFileSync('git', ['status', '--porcelain', '--', 'js', 'css', 'skins', 'index.html'], { cwd: SERVE }).toString().trim();
if (dirty) { console.error(`refusing: UI files are uncommitted in ${SERVE}, so the sha would name a tree these pixels are not from:\n` + dirty); process.exit(2); }
const baseline = `forage@${sha}`;
const suffix = `${SKIN ? `.${SKIN}` : ''}${AS ? `.${AS}` : ''}`;

mkdirSync(OUT, { recursive: true });
const files = [];
const shoot = async (page, route, population, name, vp) => {
  if (!wanted(route)) return;
  const file = `${route}.${name}${suffix}.png`;
  await page.screenshot({ path: join(OUT, file) });
  files.push({ file, route, viewport: name, ...vp, baseline, population, ...(SKIN ? { skin: SKIN } : {}) });
};

for (const [name, vp] of Object.entries(VIEWPORTS)) {
  // ---- memory:seeded — the board and its deepest thread ----
  if (wanted('board') || wanted('thread')) {
  const s = await scenario('seeded', { root: SERVE, initScripts: SKIN_INIT });
  await s.page.setViewportSize({ width: vp.width, height: vp.height });
  await s.open('#/popular'); await s.waitForSeed();
  await s.page.reload(); await s.page.waitForSelector('.postrow', { timeout: 10000 });
  await shoot(s.page, 'board', 'memory:seeded', name, vp);
  // the thread with the most comments — the one whose shape a mock cares about
  const href = await s.page.evaluate(() => [...document.querySelectorAll('.postrow')]
    // the replies pill on the action row (board-cards Phase 4) says "12 comments"
    .map((r) => ({ n: parseInt((r.querySelector('.actions a.replies')?.textContent || '').match(/\d+/)?.[0] || '0', 10), href: r.querySelector('.posttitle a')?.getAttribute('href') }))
    .sort((a, b) => b.n - a.n)[0]?.href);
  await s.page.goto(`${s.origin}/#${href}`); await s.page.reload();
  await s.page.waitForSelector('.comment', { timeout: 15000 });
  await shoot(s.page, 'thread', 'memory:seeded', name, vp);
  await s.close();
  }

  // ---- lens:mock-thread — the Bluesky-view thread, signed in, under load ----
  if (wanted('thread-lens') || wanted('menu-lens') || wanted('focus-lens')) {
  const l = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: [...SKIN_INIT, FAKE_SIGNED_IN], responses: RESPONSES });
  await l.page.setViewportSize({ width: vp.width, height: vp.height });
  await l.page.goto(`${l.origin}${THREAD_PATH}`);
  await l.page.waitForSelector('.comment[data-kind="quote"]', { timeout: 15000 }); // the quote cascade landed
  await l.page.evaluate(() => document.fonts?.ready);
  await shoot(l.page, 'thread-lens', 'lens:mock-thread', name, vp);
  // post-and-thread § B: the ⋯ menu on a reply — a bottom sheet on the phone, a popover on desktop
  if (wanted('menu-lens')) {
    await l.page.locator(`.comment[data-node-id="${NODE_IDS[0]}"] > .comment-body > .byline button.kebab`).click();
    await l.page.waitForSelector('[role="menu"]');
    await shoot(l.page, 'menu-lens', 'lens:mock-thread', name, vp);
    await l.page.keyboard.press('Escape');
  }
  // post-and-thread § F: a deep link lands on the comment, its parents above, the bar over it
  if (wanted('focus-lens')) {
    await l.page.goto(`${l.origin}${THREAD_PATH}&focus=${encodeURIComponent(NODE_IDS[2])}`);
    // wait for the BAR, not `.comment.focused`: a tree where the focus is lost
    // after the cascade repaint (main before 2026-08-30) is exactly what a
    // Current capture must be able to show
    await l.page.waitForSelector('.focus-bar', { timeout: 15000 });
    await l.page.waitForTimeout(2200); // the 2s focus tint has faded: the resting state, not the flash
    await shoot(l.page, 'focus-lens', 'lens:mock-thread', name, vp);
  }
  await l.close();
  }

  // feed-row v11 decision 24: the quote-response and the reply threaded under it,
  // scrolled to the top of the frame — the wall on the quote's own rows only
  if (wanted('thread-lens-quote')) {
    const qz = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: [...SKIN_INIT, FAKE_SIGNED_IN], responses: RESPONSES });
    await qz.page.setViewportSize({ width: vp.width, height: vp.height });
    await qz.page.goto(`${qz.origin}${THREAD_PATH}`);
    await qz.page.waitForSelector('.comment[data-kind="quote"]', { timeout: 15000 });
    await qz.page.evaluate(() => document.fonts?.ready);
    await qz.page.evaluate(() => { document.querySelector('.comment[data-kind="quote"][data-depth="0"]')?.scrollIntoView({ block: 'start' }); window.scrollBy(0, -72); });
    await qz.page.waitForTimeout(200);
    await shoot(qz.page, 'thread-lens-quote', 'lens:mock-thread', name, vp);
    await qz.close();
  }
  // feed-row v12 decision 25: the repost sheet, opened from the quote-response's ⟳
  // (on main the press toggles a repost and nothing opens — an honest Current)
  if (wanted('thread-lens-sheet')) {
    const sh = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: [...SKIN_INIT, FAKE_SIGNED_IN], responses: RESPONSES });
    await sh.page.setViewportSize({ width: vp.width, height: vp.height });
    await sh.page.goto(`${sh.origin}${THREAD_PATH}`);
    await sh.page.waitForSelector('.comment[data-kind="quote"]', { timeout: 15000 });
    await sh.page.evaluate(() => document.fonts?.ready);
    await sh.page.evaluate(() => { document.querySelector('.comment[data-kind="quote"][data-depth="0"]')?.scrollIntoView({ block: 'start' }); window.scrollBy(0, -72); });
    await sh.page.locator('.comment[data-kind="quote"][data-depth="0"] > .comment-body > .comment-actions > [data-repost]').click();
    await sh.page.waitForTimeout(400);
    await shoot(sh.page, 'thread-lens-sheet', 'lens:mock-thread', name, vp);
    await sh.close();
  }
  // feed-row v4: the /reply page (signed in, a draft already kept, so the frame shows
  // the draft line) and the thread with the quick box open under a comment
  if (wanted('reply-lens')) {
    const seeded = `try { localStorage.setItem('forage.draft:${THREAD_ROOT}', JSON.stringify({ text: 'Might as well — a pie tube is a pie tube, and the quiche would travel better than the proposal did.', savedAt: '2026-08-30T20:15:00Z' })); } catch {}`;
    const r = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: [...SKIN_INIT, FAKE_SIGNED_IN, seeded], responses: RESPONSES });
    await r.page.setViewportSize({ width: vp.width, height: vp.height });
    await r.page.goto(`${r.origin}/reply?uri=${encodeURIComponent(THREAD_ROOT)}&root=${encodeURIComponent(THREAD_ROOT)}`);
    await r.page.waitForSelector('[data-reply-target]', { timeout: 15000 });
    await r.page.evaluate(() => document.fonts?.ready);
    await shoot(r.page, 'reply-lens', 'lens:mock-thread', name, vp);
    await r.close();
  }
  // reply-embeds (owner, 2026-09-01, "reply with an image that doesn't load"):
  // the two replies that carry embeds — a picture with words above it, and a
  // WORDLESS reply whose whole content is a quote of a picture post. On main
  // both draw a byline and an action row over nothing, which is what an honest
  // Current frame has to be able to show.
  if (wanted('thread-lens-embed')) {
    const em = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: [...SKIN_INIT, FAKE_SIGNED_IN], responses: RESPONSES });
    await em.page.setViewportSize({ width: vp.width, height: vp.height });
    await em.page.goto(`${em.origin}${THREAD_PATH}`);
    await em.page.waitForSelector('.comment[data-kind="quote"]', { timeout: 15000 });
    await em.page.evaluate(() => document.fonts?.ready);
    // the WORDLESS one anchors the frame: it is the reported shape, and it is the
    // node whose Current and Proposed differ most (an empty row vs a quote card)
    await em.page.evaluate((id) => { document.querySelector(`.comment[data-node-id="${id}"]`)?.scrollIntoView({ block: 'start' }); window.scrollBy(0, -72); }, NODE_IDS[8]);
    await em.page.waitForTimeout(200);
    await shoot(em.page, 'thread-lens-embed', 'lens:mock-thread', name, vp);
    await em.close();
  }
  if (wanted('thread-lens-reply')) {
    const q = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: [...SKIN_INIT, FAKE_SIGNED_IN], responses: RESPONSES });
    await q.page.setViewportSize({ width: vp.width, height: vp.height });
    await q.page.goto(`${q.origin}${THREAD_PATH}`);
    await q.page.waitForSelector('.comment[data-kind="quote"]', { timeout: 15000 });
    await q.page.locator(`.comment[data-node-id="${NODE_IDS[2]}"] > .comment-body > .comment-actions button.reply`).click();
    await q.page.waitForSelector(`.comment[data-node-id="${NODE_IDS[2]}"] [data-composer]`);
    await q.page.evaluate((id) => document.querySelector(`.comment[data-node-id="${id}"]`)?.scrollIntoView({ block: 'start' }), NODE_IDS[2]);
    await q.page.waitForTimeout(200);
    await shoot(q.page, 'thread-lens-reply', 'lens:mock-thread', name, vp);
    await q.close();
  }

  // ---- lens:mock-board — the board, signed out (board-cards A–F, post-and-thread A/E) and signed in ----
  if (wanted('board-lens') || wanted('board-lens-media') || wanted('board-lens-cards') || wanted('board-lens-quote')) {
    const out = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: SKIN_INIT, responses: BOARD });
    await out.page.setViewportSize({ width: vp.width, height: vp.height });
    await out.page.goto(`${out.origin}${BOARD_PATH}`);
    await out.page.waitForSelector('.postrow', { timeout: 15000 });
    await out.page.evaluate(() => document.fonts?.ready);
    await shoot(out.page, 'board-lens', 'lens:mock-board', name, vp);
    // feed-row v13 (H, I, J): the link cards and the clip — the YouTube row scrolled to the top
    if (wanted('board-lens-cards')) {
      await out.page.evaluate(() => [...document.querySelectorAll('.postrow')].find((r) => r.querySelector('[data-extcard][data-provider="youtube"]'))?.scrollIntoView({ block: 'start' }));
      await out.page.evaluate(() => window.scrollBy(0, -72));
      await out.page.waitForTimeout(200);
      await shoot(out.page, 'board-lens-cards', 'lens:mock-board', name, vp);
    }
    // feed-row v16: the QUOTE row — the quoted post and its video, in the feed.
    // Scrolled to the top of the frame, because the row is what the report was
    // about: before this it was the quoter's sentence over nothing.
    if (wanted('board-lens-quote')) {
      await out.page.evaluate(() => document.querySelector('.postrow .card.quoted, .postrow [data-quoted]')?.closest('.postrow')?.scrollIntoView({ block: 'start' }));
      await out.page.evaluate(() => window.scrollBy(0, -72));
      await out.page.waitForTimeout(200);
      await shoot(out.page, 'board-lens-quote', 'lens:mock-board', name, vp);
    }
    // board-cards § D: the media stage — the portrait post scrolled to the top of the frame
    if (wanted('board-lens-media')) {
      await out.page.evaluate(() => document.querySelector('.postrow .media-stage, .postrow .stage, .postrow img')?.closest('.postrow')?.scrollIntoView({ block: 'start' }));
      await out.page.waitForTimeout(200);
      await shoot(out.page, 'board-lens-media', 'lens:mock-board', name, vp);
    }
    // the fixture's pictures point at cdn.test and never load — the stage is
    // sized from the aspect ratio, which is the point — so drain the resource
    // errors the browser logs for them; this is a capture, not a gate
    out.consoleErrors(); out.errors();
    await out.close();
  }
  // feed-row v16: the same quote on its POST PAGE — the second surface
  // quotedContext renders on, and the one that showed the quoted words with no
  // video. Two surfaces, one shape: the pair is the frame worth comparing.
  if (wanted('post-lens-quote')) {
    const q = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: SKIN_INIT, responses: BOARD });
    await q.page.setViewportSize({ width: vp.width, height: vp.height });
    await q.page.goto(`${q.origin}${QUOTE_PATH}`);
    await q.page.waitForSelector('.head-byline', { timeout: 15000 });
    await q.page.evaluate(() => document.fonts?.ready);
    await shoot(q.page, 'post-lens-quote', 'lens:mock-board', name, vp);
    q.consoleErrors(); q.errors();
    await q.close();
  }
  // feed-row v1: the board at COMPACT density — the phpBB skin's preference and
  // the owner's phone (2026-08-30). Same skin as every other frame (MOCKS.md
  // rule 4: compare in one skin), so the density is the only axis that moves.
  if (wanted('board-lens-compact')) {
    const cmp = await scenario('first-visit', { root: SERVE, mode: 'bluesky', responses: BOARD,
      initScripts: ["try { localStorage.setItem('forage.boardview', 'compact'); } catch {}"] });
    await cmp.page.setViewportSize({ width: vp.width, height: vp.height });
    await cmp.page.goto(`${cmp.origin}${BOARD_PATH}`);
    await cmp.page.waitForSelector('.postrow', { timeout: 15000 });
    await cmp.page.evaluate(() => document.fonts?.ready);
    // at the picture post, found by its handle (a tree that renders no stage in
    // compact — main before feed-row — is exactly what the Current frame must show)
    await cmp.page.evaluate(() => [...document.querySelectorAll('.postrow')]
      .find((r) => r.querySelector('.who')?.textContent.includes('erislovesgardens'))?.scrollIntoView({ block: 'start' }));
    await cmp.page.waitForTimeout(200);
    await shoot(cmp.page, 'board-lens-compact', 'lens:mock-board', name, vp);
    cmp.consoleErrors(); cmp.errors();
    await cmp.close();
  }
  // feed-row v10, decision 22: the row under the pointer — desktop only, since a
  // phone has no pointer and the rule is fenced by (hover: hover). The second
  // row scrolled to the top of the frame and its text hovered: on main the text
  // underlines and the row stays as it is; on the branch the row lights.
  // ---- lens:mock-refresh — the control bar's right end, and the feed CHANGING.
  // A separate scenario because its fixture declares getFeed? as a sequence:
  // page one, then page one with three arrivals on top. The at-rest frame is
  // captured on BOTH trees (it is the bar's layout that changed); the news and
  // pill frames need the seam this branch introduces, so on a tree without it
  // they are skipped rather than faked — a mock shows the engine or nothing.
  if (wanted('board-lens-refresh') || wanted('board-lens-refresh-news') || wanted('board-lens-refresh-pill')) {
    const rf = await scenario('first-visit', { root: SERVE, mode: 'bluesky',
      initScripts: [...SKIN_INIT, FAKE_SIGNED_IN], responses: REFRESH });
    await rf.page.setViewportSize({ width: vp.width, height: vp.height });
    await rf.page.goto(`${rf.origin}${BOARD_PATH}`);
    await rf.page.waitForSelector('.postrow', { timeout: 15000 });
    await rf.page.evaluate(() => document.fonts?.ready);
    await shoot(rf.page, 'board-lens-refresh', 'lens:mock-refresh', name, vp);
    const hasSeam = await rf.page.evaluate(() => typeof window.__forageCheckForNew === 'function');
    if (hasSeam) {
      if (wanted('board-lens-refresh-news')) {
        await rf.page.evaluate(() => { window.__shimAdvance(); return window.__forageCheckForNew(); });
        await rf.page.waitForSelector('[data-refresh][data-state="news"]', { timeout: 10000 });
        await rf.page.waitForTimeout(150);
        await shoot(rf.page, 'board-lens-refresh-news', 'lens:mock-refresh', name, vp);
      }
      // D14: the same pending count, seen from where the bar no longer is
      if (wanted('board-lens-refresh-pill')) {
        if (!wanted('board-lens-refresh-news')) {
          await rf.page.evaluate(() => { window.__shimAdvance(); return window.__forageCheckForNew(); });
          await rf.page.waitForSelector('[data-refresh][data-state="news"]', { timeout: 10000 });
        }
        await rf.page.evaluate(() => window.scrollTo(0, 1200));
        await rf.page.waitForSelector('[data-newspill]', { timeout: 10000 });
        await rf.page.waitForTimeout(200);
        await shoot(rf.page, 'board-lens-refresh-pill', 'lens:mock-refresh', name, vp);
      }
    } else {
      console.log(`  (skipped board-lens-refresh-news/pill at ${name}: ${SERVE} has no refresh control)`);
    }
    rf.page.on('console', () => {});
    await rf.close().catch(() => {});
  }

  if (wanted('board-lens-hover') && name === 'desktop') {
    const hov = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: SKIN_INIT, responses: BOARD });
    await hov.page.setViewportSize({ width: vp.width, height: vp.height });
    await hov.page.goto(`${hov.origin}${BOARD_PATH}`);
    await hov.page.waitForSelector('.postrow', { timeout: 15000 });
    await hov.page.evaluate(() => document.fonts?.ready);
    // the row's top clear of the sticky masthead, so the lit band's whole extent is in the frame
    await hov.page.evaluate(() => { document.querySelectorAll('.postrow')[1]?.scrollIntoView({ block: 'start' }); window.scrollBy(0, -72); });
    await hov.page.locator('.postrow').nth(1).locator('.posttitle').hover(); // v13: the text is text
    await hov.page.waitForTimeout(200);
    await shoot(hov.page, 'board-lens-hover', 'lens:mock-board', name, vp);
    hov.consoleErrors(); hov.errors();
    await hov.close();
  }
  // ---- lens:mock-gif — the gif-embeds mock's frames -----------------------
  // The surface the owner reported twice on 2026-09-02: a GIF on a REPLY, which
  // is where they met it both times. Three frames, because the change is a
  // player AND two settings, and a setting with one frame cannot be judged:
  // the defaults, autoplay off (the overlay a reader actually presses), and
  // alt text on.
  const GIF_FRAMES = [
    ['gif-lens', []],
    // autoplay off: the paused state, which is also what a reader with
    // prefers-reduced-motion gets without touching anything
    ['gif-lens-paused', ["try { localStorage.setItem('forage.gifautoplay','off'); } catch {}"]],
    // alt text on: the "ALT: <title again>" duplication comes BACK, on purpose
    // — that is what the switch is for, and the frame has to show its cost
    ['gif-lens-alt', ["try { localStorage.setItem('forage.alttext','on'); } catch {}"]],
  ];
  for (const [route, prefs] of GIF_FRAMES) {
    if (!wanted(route)) continue;
    const gw = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: [...SKIN_INIT, ...prefs, FAKE_SIGNED_IN], responses: GIF });
    await gw.page.setViewportSize({ width: vp.width, height: vp.height });
    await gw.page.goto(`${gw.origin}${GIF_THREAD}`);
    await gw.page.waitForSelector('.comment', { timeout: 15000 });
    await gw.page.evaluate(() => document.fonts?.ready);
    await gw.page.waitForTimeout(200);
    await shoot(gw.page, route, 'lens:mock-gif', name, vp);
    gw.consoleErrors(); gw.errors();
    await gw.close();
  }
  // the same GIFs as board ROWS, with the news card below them as the control
  if (wanted('gif-board')) {
    const gb = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: SKIN_INIT, responses: GIF });
    await gb.page.setViewportSize({ width: vp.width, height: vp.height });
    await gb.page.goto(`${gb.origin}${GIF_BOARD}`);
    await gb.page.waitForSelector('.postrow', { timeout: 15000 });
    await gb.page.evaluate(() => document.fonts?.ready);
    await gb.page.waitForTimeout(200);
    await shoot(gb.page, 'gif-board', 'lens:mock-gif', name, vp);
    gb.consoleErrors(); gb.errors();
    await gb.close();
  }
  // ---- lens:mock-newspost — the post-text mock's frames -------------------
  // The surface the owner compared on 2026-09-01: a news post's own words at the
  // thread head, and the same words on the board row beside it.
  if (wanted('news-lens') || wanted('news-lens-replies')) {
    const nw = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: [...SKIN_INIT, FAKE_SIGNED_IN], responses: NEWS });
    await nw.page.setViewportSize({ width: vp.width, height: vp.height });
    await nw.page.goto(`${nw.origin}${NEWS_THREAD}`);
    await nw.page.waitForSelector('.comment', { timeout: 15000 });
    await nw.page.evaluate(() => document.fonts?.ready);
    await shoot(nw.page, 'news-lens', 'lens:mock-newspost', name, vp);
    // the replies: a link, a #tag and an @mention in the first one — dead text
    // on main, because a thread node's shape carries no facets at all
    if (wanted('news-lens-replies')) {
      await nw.page.evaluate((id) => { document.querySelector(`.comment[data-node-id="${id}"]`)?.scrollIntoView({ block: 'start' }); window.scrollBy(0, -72); }, NEWS_NODES[0]);
      await nw.page.waitForTimeout(200);
      await shoot(nw.page, 'news-lens-replies', 'lens:mock-newspost', name, vp);
    }
    nw.consoleErrors(); nw.errors();
    await nw.close();
  }
  // the same post as a ROW, above the thumbnail-less external, the 298-char wall
  // and the \n list — the board's half of the same question
  if (wanted('news-board')) {
    const nb = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: SKIN_INIT, responses: NEWS });
    await nb.page.setViewportSize({ width: vp.width, height: vp.height });
    await nb.page.goto(`${nb.origin}${NEWS_BOARD}`);
    await nb.page.waitForSelector('.postrow', { timeout: 15000 });
    await nb.page.evaluate(() => document.fonts?.ready);
    await shoot(nb.page, 'news-board', 'lens:mock-newspost', name, vp);
    // the link whose page has no og:image, scrolled to the top of the frame: on
    // main the lens builds no media for it at all and the link goes nowhere
    await nb.page.evaluate(() => { [...document.querySelectorAll('.postrow')]
      .find((r) => r.textContent.includes('press.example.org'))?.scrollIntoView({ block: 'start' }); window.scrollBy(0, -72); });
    await nb.page.waitForTimeout(200);
    await shoot(nb.page, 'news-board-nothumb', 'lens:mock-newspost', name, vp);
    nb.consoleErrors(); nb.errors();
    await nb.close();
  }
  // thread-depth (owner, 2026-09-02: "deep nested threads not collapsed by
  // default … hard to follow and read"). Three frames off ONE population,
  // because the three things that go wrong go wrong in three places:
  //   deep-lens        the head and the ordinary replies — the control
  //   deep-lens-spine  the descent, anchored on the quote the chain hangs off
  //   deep-lens-tail   the far end: the deepest rungs and the depth-10 boundary
  // self-thread (2026-09-03): the poster's own continuation chain in the post's
  // head — one post, read as one narrative (owner's decision on the v1 frames).
  // `-count` anchors on the count row, which a phone pushes below the fold.
  const SELF_ROUTES = [
    ['self-lens', SELF, SELF_PATH], ['self-lens-count', SELF, SELF_PATH],
    // the owner's own tree: one self-reply, no comments, both counts on screen
    ['self-lens-alone', SELF_ALONE, SELF_ALONE_PATH],
  ];
  if (SELF_ROUTES.some(([route]) => wanted(route))) {
    for (const [route, responses, path] of SELF_ROUTES) {
      if (!wanted(route)) continue;
      const sp = await scenario('first-visit', { root: SERVE, mode: 'bluesky',
        initScripts: [...SKIN_INIT, FAKE_SIGNED_IN], responses });
      await sp.page.setViewportSize({ width: vp.width, height: vp.height });
      await sp.page.goto(`${sp.origin}${path}`);
      // the head's action row is the last thing the thread paints, and it is
      // the row carrying the count this mock is about
      await sp.page.waitForSelector('.head-actions', { timeout: 15000 });
      await sp.page.evaluate(() => document.fonts?.ready);
      // a `-count` frame is ANCHORED on the count row rather than shot from the
      // top: on a phone the post's picture pushes it below 844px, and the count
      // is the claim the frame exists to hold. Anchored on the node, never on a
      // scroll offset — the columns differ in height by design.
      if (route.endsWith('-count')) {
        await sp.page.evaluate(() => {
          document.querySelector('.head-actions')?.scrollIntoView({ block: 'center' });
        });
        await sp.page.waitForTimeout(200);
      }
      await shoot(sp.page, route, 'lens:mock-selfthread', name, vp);
      await sp.close();
    }
  }
  if (wanted('deep-lens') || wanted('deep-lens-spine') || wanted('deep-lens-tail') || wanted('deep-lens-open') || wanted('deep-lens-run')) {
    const dp = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: [...SKIN_INIT, FAKE_SIGNED_IN], responses: DEEP });
    await dp.page.setViewportSize({ width: vp.width, height: vp.height });
    await dp.page.goto(`${dp.origin}${DEEP_PATH}`);
    await dp.page.waitForSelector('.comment[data-kind="quote"]', { timeout: 15000 }); // the quote cascade landed
    await dp.page.evaluate(() => document.fonts?.ready);
    await shoot(dp.page, 'deep-lens', 'lens:mock-deepthread', name, vp);
    // anchored on a NODE, never on a scroll offset: the two columns differ in
    // height by design, so the same pixel offset would frame different rungs
    const anchor = async (id) => {
      await dp.page.evaluate((nid) => {
        document.querySelector(`.comment[data-node-id="${CSS.escape(nid)}"]`)?.scrollIntoView({ block: 'start' });
        window.scrollBy(0, -72);
      }, id);
      await dp.page.waitForTimeout(200);
    };
    if (wanted('deep-lens-spine')) { await anchor(DEEP_QUOTE); await shoot(dp.page, 'deep-lens-spine', 'lens:mock-deepthread', name, vp); }
    // SPINE_URIS[4] is depth 5 — the rung Phase B folds at, so this frame is the
    // one place all three columns can be compared: main runs on past it, Phase A
    // runs on past it flat, Phase A+B stops there behind a bar. Anchoring DEEPER
    // captured nothing under A+B (the anchor was inside the fold, so
    // scrollIntoView had no box to scroll to and the frame stayed at the top —
    // an honest capture of a useless frame).
    // the whole chain open, anchored at the START of the flattened run (depth 2):
    // decision 3's frames are about how often a label repeats down a run, and a
    // frame that begins below the run's first rung cannot show that
    if (wanted('deep-lens-run')) {
      while (await dp.page.locator('.deep-bar').count()) await dp.page.locator('.deep-bar').first().click();
      // the presses left focus on whatever followed the removed bar, and a
      // focus ring in a frame reads as a highlight nobody put there
      await dp.page.evaluate(() => document.activeElement?.blur());
      await anchor(SPINE_URIS[1]);
      await shoot(dp.page, 'deep-lens-run', 'lens:mock-deepthread', name, vp);
      await dp.page.reload();
      await dp.page.waitForSelector('.comment[data-kind="quote"]', { timeout: 15000 });
    }
    if (wanted('deep-lens-tail') || wanted('deep-lens-open')) { await anchor(SPINE_URIS[4]); }
    if (wanted('deep-lens-tail')) await shoot(dp.page, 'deep-lens-tail', 'lens:mock-deepthread', name, vp);
    // the bar pressed. On a tree with no bar this is the same frame as the tail,
    // which is the honest Current: there is no such control to press.
    if (wanted('deep-lens-open')) {
      const bar = dp.page.locator('.deep-bar').first();
      if (await bar.count()) { await bar.click(); await anchor(SPINE_URIS[4]); }
      await shoot(dp.page, 'deep-lens-open', 'lens:mock-deepthread', name, vp);
    }
    dp.consoleErrors(); dp.errors();
    await dp.close();
  }
  // thread-depth Phase C (owner, 2026-09-03: "the settings should be adjustable
  // for the user in advanced on their profile"). Two frames the earlier phases
  // could not have: the dials themselves, and the thread with BOTH turned off —
  // which is the claim that makes them real settings rather than a milder
  // version of our opinion. On main the Advanced panel simply has no such
  // section and the thread is main's thread, which is the honest Current.
  // ---- lens:mock-thread, RINGED — the reader at Follows, following the root's author ----
  // ring-universe (owner, 2026-09-04): the frame that shows the punch-hole (a post
  // from inside the ring shows its strangers' replies and quotes) and the thread
  // pill muting Mutuals, whom nobody on this thread is. On main the same load
  // drew every stranger's quote as a [removed] stub, which is what the owner saw.
  if (wanted('thread-lens-ring')) {
    const RINGED = { ...RESPONSES,
      'getFollows': { follows: [{ did: 'did:plc:root', handle: 'quietcartographer.bsky.social' }] },
      'getFollowers': { followers: [] } };
    const AT_FOLLOWS = "try { localStorage.setItem('forage.ringscope', 'fol'); } catch {}";
    const rg = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: [...SKIN_INIT, FAKE_SIGNED_IN, AT_FOLLOWS], responses: RINGED });
    await rg.page.setViewportSize({ width: vp.width, height: vp.height });
    await rg.page.goto(`${rg.origin}${THREAD_PATH}`);
    await rg.page.waitForSelector('[data-thread-ring]', { timeout: 15000 });
    await rg.page.waitForSelector('.comment, .empty', { timeout: 15000 });
    // the members walk lands after the paint and swaps the bar; on main there is
    // no such swap, so this is a bounded wait rather than a selector
    await rg.page.waitForSelector('[data-thread-ring] input:disabled', { timeout: 3000 }).catch(() => {});
    await rg.page.waitForTimeout(400); // and the cascade
    await rg.page.evaluate(() => document.fonts?.ready);
    await shoot(rg.page, 'thread-lens-ring', 'lens:mock-thread', name, vp);
    await rg.close();
  }
  // ---- lens:mock-mix — the mixes population (plan 2026-09-08) ----
  // Proposed: /m/home (the Home board, dealt) and /mixes/home (the rows).
  // Current is captured from main, where neither address exists: the nearest
  // surfaces are /f/following (where the door lands today, with the Feeds-only
  // sidebar) and /me (where subscriptions are managed today) — the -current
  // routes, so a run against main captures those under their own names.
  // Science is set to More before the board frame, so the deal's share and
  // the greyed rows are both visible.
  for (const [route, path, setup] of [
    ['mix-board', '/m/home', "try { localStorage.setItem('forage.mixes', JSON.stringify({ home: { name: 'Home', overrides: { ['feed:" + MIX_SCIENCE + "']: { on: true, weight: 2 } } }, mixes: [{ slug: 'weekend-reads', name: 'Weekend reads', rows: {} }] })); } catch {}"],
    ['mix-tune', '/mixes/home', "try { localStorage.setItem('forage.mixes', JSON.stringify({ home: { name: 'Home', overrides: { ['feed:" + MIX_SCIENCE + "']: { on: true, weight: 2 }, 'hashtag:foraging': { on: false, weight: 1 } } }, mixes: [{ slug: 'weekend-reads', name: 'Weekend reads', rows: {} }] })); } catch {}"],
    // not /f/following: on main, under this fixture, the door lands there before
    // the saved feeds have registered and paints "Unknown feed" (a race the mix
    // board does not have — it awaits the subscriptions). Discover is curated
    // and registered at load, so it is the honest "a board on main" frame.
    ['mix-board-current', '/f/whats-hot', ''],
    ['mix-tune-current', '/me', ''],
  ]) {
    if (!wanted(route)) continue;
    const mx = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: [...SKIN_INIT, MIX_SIGNED_IN, setup].filter(Boolean), responses: MIX });
    await mx.page.setViewportSize({ width: vp.width, height: vp.height });
    await mx.page.goto(`${mx.origin}${path}`);
    await mx.page.waitForSelector(path.startsWith('/mixes') ? '[data-mix-row]' : path === '/me' ? '[data-advanced]' : '.postrow', { timeout: 15000 });
    await mx.page.evaluate(() => document.fonts?.ready);
    await mx.page.waitForTimeout(300);
    await shoot(mx.page, route, 'lens:mock-mix', name, vp);
    await mx.close();
  }
  if (wanted('deep-lens-prefs')) {
    const pf = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: [...SKIN_INIT, FAKE_SIGNED_IN], responses: DEEP });
    await pf.page.setViewportSize({ width: vp.width, height: vp.height });
    await pf.page.goto(`${pf.origin}/me`);
    await pf.page.waitForSelector('[data-advanced]', { timeout: 15000 });
    await pf.page.locator('[data-advanced] summary').click();
    await pf.page.evaluate(() => document.fonts?.ready);
    await pf.page.evaluate(() => { document.querySelector('[data-advanced]')?.scrollIntoView({ block: 'start' }); window.scrollBy(0, -72); });
    await pf.page.evaluate(() => document.activeElement?.blur()); // the summary press left a ring
    await pf.page.waitForTimeout(200);
    await shoot(pf.page, 'deep-lens-prefs', 'lens:mock-deepthread', name, vp);
    await pf.close();
  }
  // The same page scrolled to the ring's own settings — the exemption and, on
  // the branch, the punch-hole under it. The plain prefs frame ends above both
  // at 900px, so a capture of it is byte-identical on either tree and cannot be
  // evidence of a change there (ring-universe, 2026-09-04: measured, 143318 B twice).
  if (wanted('deep-lens-prefs-ring')) {
    const pr = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: [...SKIN_INIT, FAKE_SIGNED_IN], responses: DEEP });
    await pr.page.setViewportSize({ width: vp.width, height: vp.height });
    await pr.page.goto(`${pr.origin}/me`);
    await pr.page.waitForSelector('[data-advanced]', { timeout: 15000 });
    await pr.page.locator('[data-advanced] summary').click();
    await pr.page.evaluate(() => document.fonts?.ready);
    await pr.page.evaluate(() => { document.querySelector('#pref-ringopen')?.closest('label')?.scrollIntoView({ block: 'center' }); });
    await pr.page.evaluate(() => document.activeElement?.blur());
    await pr.page.waitForTimeout(200);
    await shoot(pr.page, 'deep-lens-prefs-ring', 'lens:mock-deepthread', name, vp);
    await pr.close();
  }
  if (wanted('deep-lens-off')) {
    const OFF = "try{localStorage.setItem('forage.threadflatten','off');localStorage.setItem('forage.threadfold','off');}catch{}";
    const of = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: [...SKIN_INIT, FAKE_SIGNED_IN, OFF], responses: DEEP });
    await of.page.setViewportSize({ width: vp.width, height: vp.height });
    await of.page.goto(`${of.origin}${DEEP_PATH}`);
    await of.page.waitForSelector('.comment[data-kind="quote"]', { timeout: 15000 });
    await of.page.evaluate(() => document.fonts?.ready);
    await of.page.evaluate((nid) => {
      document.querySelector(`.comment[data-node-id="${CSS.escape(nid)}"]`)?.scrollIntoView({ block: 'start' });
      window.scrollBy(0, -72);
    }, SPINE_URIS[4]);
    await of.page.waitForTimeout(200);
    await shoot(of.page, 'deep-lens-off', 'lens:mock-deepthread', name, vp);
    await of.close();
  }
  if (wanted('board-lens-in')) {
    const inn = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: [...SKIN_INIT, FAKE_SIGNED_IN], responses: BOARD });
    await inn.page.setViewportSize({ width: vp.width, height: vp.height });
    await inn.page.goto(`${inn.origin}${BOARD_PATH}`);
    await inn.page.waitForSelector('.postrow', { timeout: 15000 });
    await inn.page.evaluate(() => document.fonts?.ready);
    await shoot(inn.page, 'board-lens-in', 'lens:mock-board', name, vp);
    inn.consoleErrors(); inn.errors();
    await inn.close();
  }
}

// ---- feed-index (plan 2026-09-08): the index on /feeds, the starter pack
// surfaces, and the rail as panels. The POPULATION is the committed index
// itself (data/feed-index.json, served from the tree being captured — the
// widest counts and the labelled rows the harvest found are in it), plus a
// starter pack fixture built to stress the head card: a 5-digit member count, a
// long name, a warn label, and a member sample. On a Current capture (main)
// /starter-packs and /sp do not exist — the frame is the route's honest absence.
for (const [name, vp] of Object.entries(VIEWPORTS)) {
  const FEED_INDEX_ROUTES = ['feeds-index', 'starter-packs-lens', 'starter-pack-lens'];
  if (!FEED_INDEX_ROUTES.some(wanted)) continue;
  const POP = 'at://did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.generator/whats-hot';
  const PACK = 'at://did:plc:mockpack/app.bsky.graph.starterpack/3kmock';
  // ...RESPONSES first: the signed-in account's preferences, mutes and profile
  // (mock-thread's fixtures) — without them the moderation posture fails to
  // load and every frame carries a red toast that is not the mock's subject.
  const FI = {
    ...RESPONSES,
    'resolveHandle': { did: 'did:plc:mockpack' },
    'getTrendingTopics': { topics: [{ topic: 'Gardening', link: '/profile/did:plc:z72i7hdynmk6r22z27h6tvur/feed/whats-hot' }] },
    'getPopularFeedGenerators': { feeds: [
      { uri: POP, displayName: 'Discover', description: 'Trending content from your personal network', likeCount: 39410, creator: { handle: 'bsky.app' }, did: 'did:web:discover.bsky.app' }] },
    'getFeedGenerators': { __echoFeeds: { displayName: 'hydrated', likeCount: 12345, creator: { handle: 'curator.example' }, labels: [] } },
    // one fresh post, so the popular row reads LIVE under the default "Hide
    // inactive" (an empty feed would hide the only Bluesky-listed row)
    'getFeed?': { feed: [{ post: { uri: 'at://did:plc:a/app.bsky.feed.post/p1', cid: 'bafyp1', indexedAt: new Date().toISOString(),
      record: { $type: 'app.bsky.feed.post', text: 'still alive', createdAt: new Date().toISOString() },
      author: { did: 'did:plc:a', handle: 'alive.test', displayName: 'Alive' }, likeCount: 1, replyCount: 0, repostCount: 0 } }] },
    'getFeedGenerator?': { view: { uri: POP, displayName: 'Discover', creator: { handle: 'bsky.app' } }, isOnline: true, isValid: true },
    // follow-all (plan 2026-09-14): a signed-in /sp/ reads the member list live to
    // decide whether to offer Unfollow all; an empty list keeps this frame the head card
    'getList?': { list: { uri: 'at://did:plc:mockpack/app.bsky.graph.list/l1', listItemCount: 14930 }, items: [] },
    'getStarterPack?': { starterPack: { uri: PACK, cid: 'bafymock',
      record: { name: 'Everyone who ever gardened on this network, and their feeds too — a long name', description: 'A starter pack built to stress the head card: five-digit members, a week count, a label, three feeds.', feeds: [] },
      creator: { did: 'did:plc:mockpack', handle: 'a-rather-long-curator-handle.bsky.social', displayName: 'A Curator With A Long Name' },
      // no label on the fixture: every label a guest floor knows HIDES the pack outright (DL-035),
      // and the frame is the head card, not the hidden state — the labelled rows are in the
      // feeds-index frames, from the real index
      joinedAllTimeCount: 12045, joinedWeekCount: 37, list: { uri: 'at://did:plc:mockpack/app.bsky.graph.list/l1', listItemCount: 14930 }, labels: [],
      feeds: [{ uri: POP, displayName: 'Discover', likeCount: 39410, creator: { handle: 'bsky.app' } },
        { uri: 'at://did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.generator/video', displayName: 'Video', likeCount: 7044, creator: { handle: 'bsky.app' } }],
      listItemsSample: Array.from({ length: 12 }, (_, i) => ({ subject: { did: `did:plc:m${i}`, handle: `member-${i}.bsky.social`, displayName: i % 3 ? `Member ${i}` : null, avatar: null } })) } },
  };
  const PATHS = { 'feeds-index': '/feeds', 'starter-packs-lens': '/starter-packs', 'starter-pack-lens': '/sp/a-rather-long-curator-handle.bsky.social/3kmock' };
  // Exact waits, so a frame is never the skeleton (`.card.skeleton`) or an
  // error state by accident. A Current capture (main) has no starter pack
  // routes: the not-found view (`.empty`) is the frame we want there.
  const WAIT = AS === 'current'
    // (main has carried the starter pack routes since 2026-09-09, so a Current capture
    // now waits for the page OR its absence — whichever the served tree has)
    ? { 'feeds-index': '[data-discover-feed]', 'starter-packs-lens': '#main .empty, [data-starter-pack]', 'starter-pack-lens': '#main .empty, [data-starter-pack-head]' }
    : { 'feeds-index': '[data-provenance="index"]', 'starter-packs-lens': '[data-starter-pack]', 'starter-pack-lens': '[data-starter-pack-head]' };
  for (const route of FEED_INDEX_ROUTES) {
    if (!wanted(route)) continue;
    const fx = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: [...SKIN_INIT, FAKE_SIGNED_IN], responses: FI, realIndex: true });
    await fx.page.setViewportSize({ width: vp.width, height: vp.height });
    await fx.page.goto(`${fx.origin}${PATHS[route]}`);
    try {
      await fx.page.waitForSelector(WAIT[route], { timeout: 15000 });
    } catch (e) {
      // say what the page held instead — a timeout with no page is a guess
      const seen = await fx.page.evaluate(() => ({ url: location.pathname, main: (document.querySelector('#main')?.innerText || '').slice(0, 300).replace(/\n+/g, ' | '),
        misses: (window.__shimMisses || []).slice(0, 5) })).catch(() => null);
      console.error(`${route} ${name}: waited for ${WAIT[route]} — page held ${JSON.stringify(seen)}`);
      throw e;
    }
    await fx.page.waitForTimeout(600); // hydration and the rail's index read settle
    await fx.page.evaluate(() => document.fonts?.ready);
    await shoot(fx.page, route, 'lens:feed-index', name, vp);
    // A Current capture serves main, which has no data/feed-index.json: the
    // 404 the store reports with words is the frame's whole point, and the
    // harness's close() would otherwise fail the run on that console error.
    await fx.close().catch((e) => console.error(`  (${route} ${name}: ${String(e.message).split('\n')[0]})`));
  }
}

// ---- follow-all (plan 2026-09-14): the confirm pages, signed in and as a
// guest, and the result state after the button. The population is built to
// STRESS the page: 150 members (the official client's cap — three getList
// pages), long display names with emoji, a labelled member, a blocked one,
// a muted one, two already followed, and me. The Current frame for the
// confirm routes is their honest absence on main (`.empty`); for /sp/ it is
// the head card as it is, captured by the feed-index block above.
for (const [name, vp] of Object.entries(VIEWPORTS)) {
  const FOLLOW_ROUTES = ['starter-pack-follow', 'starter-pack-follow-done', 'starter-pack-unfollow', 'starter-pack-follow-guest'];
  if (!FOLLOW_ROUTES.some(wanted)) continue;
  const STRESS = [
    ...FOLLOW_MEMBERS.slice(0, 6),
    ...Array.from({ length: 144 }, (_, i) => ({ did: `did:plc:s${i}`, handle: i % 11 === 0 ? `a-very-long-handle-that-someone-actually-registered-${i}.bsky.social` : `member-${i}.bsky.social`,
      displayName: i % 9 === 0 ? `A display name that runs long enough to wrap on a phone ${i} 🌱🍄` : (i % 4 ? `Member ${i}` : null) })),
  ];
  const J = '/sp/curator.test/3sp';
  const PATHS = { 'starter-pack-follow': `${J}/follow`, 'starter-pack-follow-done': `${J}/follow`, 'starter-pack-unfollow': `${J}/unfollow`, 'starter-pack-follow-guest': `${J}/follow` };
  const WAIT = AS === 'current'
    ? Object.fromEntries(FOLLOW_ROUTES.map((r) => [r, '#main .empty']))
    : { 'starter-pack-follow': '[data-follow-all-commit]', 'starter-pack-follow-done': '[data-follow-all-result]', 'starter-pack-unfollow': '[data-follow-all-commit]', 'starter-pack-follow-guest': '[data-follow-all-door]' };
  for (const route of FOLLOW_ROUTES) {
    if (!wanted(route)) continue;
    const guest = route === 'starter-pack-follow-guest';
    const fx = await scenario('first-visit', { root: SERVE, mode: 'bluesky',
      initScripts: [...SKIN_INIT, ...(guest ? [] : [FAKE_SIGNED_IN]), FOLLOW_REPO(followSeed(), STRESS)], responses: FOLLOW_R });
    await fx.page.setViewportSize({ width: vp.width, height: vp.height });
    await fx.page.goto(`${fx.origin}${PATHS[route]}`);
    try {
      if (route === 'starter-pack-follow-done' && AS !== 'current') {
        await fx.page.waitForSelector('[data-follow-all-commit]', { timeout: 15000 });
        await fx.page.click('[data-follow-all-commit]');
      }
      await fx.page.waitForSelector(WAIT[route], { timeout: 15000 });
    } catch (e) {
      const seen = await fx.page.evaluate(() => ({ url: location.pathname, main: (document.querySelector('#main')?.innerText || '').slice(0, 300).replace(/\n+/g, ' | '),
        misses: (window.__shimMisses || []).slice(0, 5) })).catch(() => null);
      console.error(`${route} ${name}: waited for ${WAIT[route]} — page held ${JSON.stringify(seen)}`);
      throw e;
    }
    await fx.page.waitForTimeout(400);
    await fx.page.evaluate(() => document.fonts?.ready);
    await shoot(fx.page, route, 'lens:follow-all', name, vp);
    await fx.close().catch((e) => console.error(`  (${route} ${name}: ${String(e.message).split('\n')[0]})`));
  }
}

// ---- view modes (plan 2026-09-14-plan-clips, mock v3): the board arriving in
// Gram on Video (view-clip, named for the mode it was until 2026-12-23) and on Photo, signed in, and the nav with the View pill under
// the ring pill — on the phone that is the drawer, opened by the burger; on the
// desktop the nav is in view on every board, so the frame is the forum board.
// A Current capture serves main, where the key is unknown and the board is
// rows: that frame is the honest "before".
// v4 adds the people-scope reel (view-clip-fol: Follows, the count line naming
// the source, the active frame's muted player mounted — the player is W30's
// double, so the poster is what the capture shows) and the veiled frame
// (view-clip-veil: the labeled clip scrolled to, closed, never playing). Both
// need the ring's exemption OFF for a /f/ board (the fixture board is a feed),
// which is what a reader who wants a feed scoped sets; a mix needs nothing.
// view-clip-pds (Phase 6): the Follows reel read from the members' DATA SERVERS with the
// Beta switch on — the count line says so; counts hydrated from the AppView.
const VIEW_ROUTES = ['view-clip', 'view-gram', 'view-nav', 'view-clip-fol', 'view-clip-veil', 'view-clip-pds'];
for (const [name, vp] of Object.entries(VIEWPORTS)) {
  for (const route of VIEW_ROUTES) {
    if (!wanted(route)) continue;
    const people = route === 'view-clip-fol' || route === 'view-clip-veil' || route === 'view-clip-pds';
    const pds = route === 'view-clip-pds';
    const mode = route === 'view-gram' ? 'gram' : route === 'view-nav' ? 'forum' : 'gram';
    const type = route === 'view-gram' ? 'photo' : 'video';
    const vx = await scenario('first-visit', { root: SERVE, mode: 'bluesky',
      initScripts: [...SKIN_INIT, FAKE_SIGNED_IN, reelMode(mode), ...(mode === 'gram' ? [FMT.ofType(type)] : []), REEL_HLS, ...(people ? [reelScope('fol')] : []), ...(pds ? [REEL_BETA] : [])],
      responses: pds ? REEL_PDS : people ? REEL_PEOPLE : REEL });
    await vx.page.setViewportSize({ width: vp.width, height: vp.height });
    await vx.page.goto(`${vx.origin}${REEL_BOARD}`);
    await vx.page.waitForSelector((AS === 'current' && !people) || mode === 'forum' ? '.postrow' : `.reel[data-reel="${mode}"]`, { timeout: 15000 });
    await vx.page.evaluate(() => document.fonts?.ready);
    // view-nav: the control in the top bar (D7 v5) — the board's head, no drawer
    if (route !== 'view-nav' && AS !== 'current') {
      await vx.page.waitForFunction(() => document.querySelectorAll('.reel-item[data-active="1"]').length === 1, null, { timeout: 5000 }).catch(() => {});
    }
    if (route === 'view-clip-veil' && AS !== 'current') {
      const i = FOL_WAVE_ONE.indexOf(REEL_LABELED.uri);
      await vx.page.evaluate((n) => { const r = document.querySelector('.reel'); r.scrollTop = r.clientHeight * n; }, i);
      await vx.page.waitForFunction((uri) => document.querySelector(`.reel-item[data-post="${uri}"]`)?.dataset.active === '1', REEL_LABELED.uri, { timeout: 5000 }).catch(() => {});
    }
    await vx.page.waitForTimeout(300);
    await shoot(vx.page, route, 'lens:mock-reel', name, vp);
    await vx.close().catch((e) => console.error(`  (${route} ${name}: ${String(e.message).split('\n')[0]})`));
  }
}

// ---- lens:mock-topics — formats and types (plan 2026-12-23-plan-formats-and-types) ----
// `current` renders the same posts in the same mode on main, which has Forum and Gram only.
const FMT_ROUTES = { 'fmt-forum': ['forum'], 'fmt-forum-tap': ['forum', { to: FMT.PLAIN }], 'fmt-forum-replies': ['forum', { to: FMT.PLAIN, tap: true }],
  'fmt-chirp': ['chirp'], 'fmt-type-video': ['forum', { type: 'video' }],
  'fmt-gram-photo': ['gram', { to: FMT.PICTURE }], 'fmt-gram-video': ['gram', { to: FMT.WIDE }],
  'fmt-gram-words': ['gram', { to: FMT.PLAIN }], 'fmt-gram-link': ['gram', { to: FMT.YT }],
  'fmt-gram-quote': ['gram', { to: FMT.QUOTE }], 'fmt-gram-four': ['gram', { to: FMT.FOUR }] };
await Promise.all(Object.entries(VIEWPORTS).map(async ([name, vp]) => {
  for (const [route, [mode, { tap = false, type = null, to = null } = {}]] of Object.entries(FMT_ROUTES)) {
    if (!wanted(route)) continue;
    const f = await scenario('first-visit', { root: SERVE, mode: 'bluesky',
      initScripts: [...SKIN_INIT, FAKE_SIGNED_IN, reelMode(mode), REEL_HLS, ...(type ? [FMT.ofType(type)] : [])], responses: FMT.RESPONSES });
    await f.page.setViewportSize({ width: vp.width, height: vp.height });
    await f.page.goto(`${f.origin}${FMT.BOARD_PATH}`);
    await f.page.waitForSelector(mode === 'gram' ? '.reel-item' : '.postrow', { timeout: 15000 });
    await f.page.waitForTimeout(500);
    if (tap) {
      await f.page.locator(`[data-topic="${to}"] [data-topic-replies]`).click();
      await f.page.locator(`[data-topic="${to}"] a.topic-more`).waitFor();
    }
    if (to) await f.page.evaluate((id) => {
      const frame = document.querySelector(`.reel-item[data-post="${id}"]`);
      if (frame) { const r = frame.closest('.reel'); r.scrollTop = [...r.querySelectorAll('.reel-item')].indexOf(frame) * r.clientHeight; return; }
      document.querySelector(`[data-uri="${id}"]`)?.scrollIntoView({ block: 'start' }); scrollBy(0, -75);
    }, to);
    await f.page.waitForTimeout(500);
    // the fixture has no bytes to play: draw the frame's buttons as they are while it does
    await f.page.evaluate(() => { const v = document.querySelector('.reel-item[data-active="1"] video'); if (!v) return;
      Object.defineProperty(v, 'paused', { value: false }); v.dispatchEvent(new Event('play')); });
    await shoot(f.page, route, 'lens:mock-topics', name, vp);
    await f.close();
  }
}));

// ---- lens:mock-ring — the ring on a board (plan 2026-12-24-plan-ring-on-the-board) ----
// route → [address, ring, { mode, type, guest, follows, find, drawer, tap }]. On main the same
// reader and the same stored ring, so a Current frame is what that reader has today.
const RING_ROUTES = {
  'ring-world': [RING.BOARD_PATH, 'world'],
  'ring-fol': [RING.BOARD_PATH, 'fol'],
  'ring-none': [RING.BOARD_PATH, 'mut'],
  'ring-stops': [RING.BOARD_PATH, 'hop', { stops: true }],
  'ring-shared': ['/f/following', 'fol', { find: RING.SHARED }],
  'ring-opened': ['/f/following', 'fol', { find: RING.SHARED, tap: true }],
  'ring-mix': ['/m/home', 'fol'],
  'ring-tag': ['/h/bogs', 'fol'],
  'ring-profile': [RING.PROFILE_PATH, 'fol'],
  'ring-guest': [RING.BOARD_PATH, 'fol', { guest: true }],
  'ring-reading': [RING.BOARD_PATH, 'fol', { follows: 'slow' }],
  'ring-failed': [RING.BOARD_PATH, 'fol', { follows: 'down' }],
  'ring-gram': [RING.BOARD_PATH, 'fol', { mode: 'gram', type: 'video' }],
  'ring-drawer': [RING.BOARD_PATH, 'fol', { drawer: true }],
};
const RING_FOLLOWS = {
  slow: `{ const f = window.fetch.bind(window); window.fetch = async (u, i) => { if (String(u.url || u).includes('getFollows')) await new Promise((r) => setTimeout(r, 60000)); return f(u, i); }; }`,
};
await Promise.all(Object.entries(VIEWPORTS).map(async ([name, vp]) => {
  await Promise.all(Object.entries(RING_ROUTES).map(async ([route, [path, scope, o = {}]]) => {
    if (!wanted(route)) return;
    const r = await scenario('first-visit', { root: SERVE, mode: 'bluesky',
      initScripts: [...SKIN_INIT, ...(o.guest ? [] : [FAKE_SIGNED_IN]), reelScope(scope), reelMode(o.mode ?? 'forum'), REEL_HLS, `localStorage.setItem('forage.note.topics', '1');`,
        ...(o.stops ? [`localStorage.setItem('forage.ringstops', '["mut","fol","hop","world"]');`] : []),
        ...(o.type ? [FMT.ofType(o.type)] : []), ...(RING_FOLLOWS[o.follows] ? [RING_FOLLOWS[o.follows]] : [])],
      responses: { ...RING.RESPONSES, ...(o.follows === 'down' ? { 'getFollows': { __status: 502, body: { error: 'UpstreamFailure' } } } : {}) } });
    try {
      await r.page.setViewportSize({ width: vp.width, height: vp.height });
      await r.page.goto(`${r.origin}${path}`);
      await r.page.waitForSelector('.sortbar, .reel', { timeout: 15000 });
      await r.page.waitForTimeout(900);
      if (o.tap) {
        await r.page.locator(`[data-uri="${o.find}"] a.replies`).first().click();
        await r.page.waitForTimeout(700);
      } else if (o.find) await r.page.evaluate((id) => { document.querySelector(`[data-uri="${id}"]`)?.scrollIntoView({ block: 'center' }); }, o.find);
      if (o.drawer && name === 'phone') await r.page.locator('.navburger').click();
      await r.page.evaluate(() => { document.activeElement?.blur(); return document.fonts?.ready; });
      await r.page.waitForTimeout(400);
      await shoot(r.page, route, 'lens:mock-ring', name, vp);
    } finally { await r.close().catch((e) => console.error(`  (${route} ${name}: ${String(e.message).split('\n')[0]})`)); }
  }));
}));

// ---- lens:own-index — your discovery index on the atmo provider account ----
// (plan 2026-09-21 own-index-on-the-pds, Phase 4). The Discovery index section
// under Advanced on /me in its four states: a file on this browser (what main
// has today — the Current frame is the same section without the second dial),
// kept on the account as the file, kept as a link (the link row open), and a
// kept file whose blob cannot be fetched (the fallback sentence, the choice
// untouched). The population STRESSES the status line: her index carries the
// shipped counts' order of magnitude in words, a name long enough to wrap, and
// a link long enough to break.
for (const [name, vp] of Object.entries(VIEWPORTS)) {
  const OWN_ROUTES = ['own-index-browser', 'own-index-file', 'own-index-link', 'own-index-fallback'];
  if (!OWN_ROUTES.some(wanted)) continue;
  const LONG_NAME = 'Gardeners of the Pacific Northwest and the Salish Sea — the 2026 harvest list 🌱';
  const LONG_LINK = 'https://gardeners-of-the-pacific-northwest.example/indexes/2026/discovery-index-v1.json';
  const BLOB = { $type: 'blob', ref: { $link: 'bafkreimock' }, mimeType: 'application/json', size: 1074115 };
  const STAMP = { createdAt: '2026-09-14T20:19:42.065Z', updatedAt: '2026-09-21T09:00:00.000Z' };
  const DEVICE = `try { if (localStorage.getItem('forage.feedindex') === null) localStorage.setItem('forage.feedindex', ${JSON.stringify(JSON.stringify({ mode: 'add', own: { index: OWN_INDEX, name: 'gardeners-2026-09-14.json', generatedAt: '2026-09-14T20:19:42.065Z' } }))}); } catch {}`;
  const SEED = {
    'own-index-browser': [DEVICE, OWN_INDEX_REPO()],
    'own-index-file': [OWN_INDEX_REPO({ record: { $type: 'fyi.forage.feedindex', kind: 'file', file: BLOB, mode: 'add', name: LONG_NAME, ...STAMP }, blobs: { bafkreimock: JSON.stringify(OWN_INDEX) } })],
    'own-index-link': [OWN_INDEX_REPO({ record: { $type: 'fyi.forage.feedindex', kind: 'url', url: LONG_LINK, mode: 'replace', ...STAMP }, links: { [LONG_LINK]: OWN_INDEX } })],
    'own-index-fallback': [OWN_INDEX_REPO({ record: { $type: 'fyi.forage.feedindex', kind: 'file', file: BLOB, mode: 'add', name: LONG_NAME, ...STAMP } }), "try { localStorage.setItem('__blobfail', '1'); } catch {}"],
  };
  const KEPT = { 'own-index-browser': 'browser', 'own-index-file': 'account-file', 'own-index-link': 'account-link', 'own-index-fallback': 'account-file' };
  for (const route of OWN_ROUTES) {
    if (!wanted(route)) continue;
    const ox = await scenario('first-visit', { root: SERVE, mode: 'bluesky', initScripts: [...SKIN_INIT, FAKE_SIGNED_IN, ...SEED[route]], responses: OWN_R });
    await ox.page.setViewportSize({ width: vp.width, height: vp.height });
    await ox.page.goto(`${ox.origin}/me`);
    try {
      await ox.page.waitForSelector('[data-advanced]', { timeout: 15000 });
      await ox.page.evaluate(() => { document.querySelector('[data-advanced]').open = true; });
      await ox.page.waitForSelector('[data-index-status]', { timeout: 15000 });
      // the store has loaded — on the branch. On main the line is written once, before the
      // index loads, and nothing repaints it: "Loading…" IS the Current frame, honestly.
      if (AS !== 'current') await ox.page.waitForFunction(() => document.querySelector('[data-index-status]')?.dataset.indexStatus !== 'loading', null, { timeout: 15000 });
      // the branch: wait for the account half to land (the record read, the file fetched or refused)
      if (AS !== 'current') await ox.page.waitForFunction((k) => document.querySelector('[data-index-status]')?.dataset.indexKept === k, KEPT[route], { timeout: 15000 });
    } catch (e) {
      const seen = await ox.page.evaluate(() => ({ url: location.pathname, status: document.querySelector('[data-index-status]')?.textContent?.slice(0, 200), misses: (window.__shimMisses || []).slice(0, 5) })).catch(() => null);
      console.error(`${route} ${name}: page held ${JSON.stringify(seen)}`);
      throw e;
    }
    await ox.page.evaluate(() => document.fonts?.ready);
    await ox.page.evaluate(() => {
      // the section on the branch; on main, the heading above the status line
      const st = document.querySelector('[data-index-status]');
      const head = [...(st?.parentElement?.children || [])].find((c) => c.tagName === 'H3' && /Discovery index/.test(c.textContent));
      (document.querySelector('[data-feedindex-section]') || head || st)?.scrollIntoView({ block: 'start' });
      window.scrollBy(0, -72);
    });
    await ox.page.evaluate(() => document.activeElement?.blur());
    await ox.page.waitForTimeout(300);
    await shoot(ox.page, route, 'lens:own-index', name, vp);
    await ox.close().catch((e) => console.error(`  (${route} ${name}: ${String(e.message).split('\n')[0]})`));
  }
}

const manifestPath = join(OUT, 'manifest.json');
const existing = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : null;
const manifest = mergeManifest(existing, { capturedAt: new Date().toLocaleDateString('sv-SE') /* local day, not UTC's */, files });
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
console.log(`${baseline}${SKIN ? ` in ${SKIN}` : ''}${AS ? ` as ${AS}` : ''} — ${files.length} snaps in ${OUT}`);
