// The wide lens UI (6d): #/lens routes render the owner's Bluesky as a forum
// through the SAME components the memory tier uses — postRow and commentNode
// consume the lens shapes unchanged. Read-first: every write surface is a
// frontier chip backed by a ledger entry (DL-013..015), never a dead button.
// Identity is the OAuth session (2c): js/auth/session.js wraps the vendored
// official client; the library owns persistence (IndexedDB) and refresh, so
// sign-in survives reloads. The lens consumes { did, handle, fetchHandler }.

import { el, timeAgo, fmtScore, domainOf, plural } from '../util.js';
import { openMenu } from './menu.js';
import { postRow, commentNode, vote, focusComment, skeleton, emptyState, toast, reportSheet, whoNode, byline, providerMark as providerMarkNode } from './components.js';
import * as providerMark from '../provider-mark.js';
import * as drafts from '../drafts.js';
import { go, goInstead, navKind, rerenderNow, replacePath, dispatch, currentPath, cameFrom, entryKey } from '../router.js';
import { appFor } from '../auth/hosts.js';
import { navTree } from './nav.js';
import { SCOPES, scopeFor } from '../rings.js';
import * as ringScope from '../ring-scope.js';
import * as beta from '../beta.js';
import { extractTarget, directPath, threadPath, isDid } from '../share-target.js';
import { lastBoard, setLastBoard, landingBoard, boardPath, DIRECTORY } from '../last-board.js';
import * as signinReturn from '../signin-return.js';
import * as mixesModel from '../mixes.js';
import * as mixesPds from '../mixes-pds.js';
import { createLens, LENS_PERMS, facetSegments, trimCardLink, slugifyFeedName, sortWindow, affordanceFor,
  feedCardModel, threadNodeStyle, feedPath, parseFeedRoute, sessionGateMessage, canDelete, sourceLabel,
  sortFeeds, filterFeeds, platforms, liveFeeds, absentStops } from '../substrates/lens.js';
import { initSession, createAccountRoster, isOAuthCallback } from '../auth/session.js';
import { hostById, featuredHosts, otherHosts, canCreateAccount } from '../auth/hosts.js';
import { heroDismissed, dismissHero, EMBLEM } from '../hero.js';
import { stage, carousel, grid, gifStage } from './stage.js';
import * as gifAutoplay from '../gif-autoplay.js';
import * as altText from '../alt-text.js';
import * as threadShape from '../thread-shape.js';
import * as pictures from '../pictures.js';
import * as lang from '../lang.js';
import { density, densityDial } from '../board-density.js';
import { sortBar, TIMEFRAMES, WALK_TIMEFRAMES, nearestTimeframe } from './sortbar.js';
import * as viewMode from '../view-mode.js';
import { reel } from './reel.js';
import { topicsOf, orderTopics, copiesAgree, ringTopics } from '../topics.js';
import * as typeFilter from '../type-filter.js';
import * as clipAutoplay from '../clip-autoplay.js';
import * as mediaPosters from '../media-posters.js';
import { originWords, FILTER as REEL_FILTER } from '../reel-plan.js';
import { refreshControl } from './refresh-control.js';
import * as boardCache from '../board-cache.js';
import { planFollows, planUnfollows, CHUNK_SIZE } from '../follow-all.js';
import { sortItems } from '../engines/rank.js';
import { createIndexStore } from '../feed-index-store.js';
import * as indexPrefs from '../index-prefs.js';
import * as indexPds from '../index-pds.js';
import * as rail from '../rail.js';
import { POST_LIMITS, IMAGE_LIMITS, graphemes, withTag } from '../compose.js';
import * as pageSize from '../page-size.js';
import * as boardBuffer from '../board-buffer.js';
import { settingsView } from './views.js';
import * as usage from '../usage/app.js';
import { countingLens } from '../usage/actions.js';
import { tagSubs, subscribeTag, normalizeTag } from '../tagsubs.js';
// P5: the published half. Where a subscription is STORED is that module's
// business — every surface below asks the same question ("am I subscribed?")
// and gets one answer whether the tag lives on this device or in the repo.
import { cachedPublished, refreshPublished, publishTag, unpublishTag,
         effectiveTags, isEffectivelySubscribed, unsubscribeEverywhere } from '../tagsubs-pds.js';
import { observeTags, topTags, SORTS, sortLabel, cloudSizes } from '../tag-stats.js';
import { trendingTags, trendingTtl, setTrendingTtl, DEFAULT_TTL_MS } from '../trending-tags.js';
import { HASHTAG_SECTIONS, SECTION_IDS, sectionLabel, sectionEnabled, setSectionEnabled, enabledSections } from '../hashtag-prefs.js';

let manager = null;        // null = not booted; 'unavailable' = origin has no OAuth client
let session = null;        // the lens session shape, set after restore
// Decision 8 (plan 2026-08-29 post-and-thread): the masthead shows the
// account's picture. Fetched once per sign-in, fire-and-forget — a failure
// leaves the initials stand-in, which is the loading state anyway.
let sessionAvatarUrl = null;
export function sessionAvatar() { return session ? sessionAvatarUrl : null; }
// 4b "Hide for me": device-local, like the density preference. The substrate
// applies it through the posture; this file owns reading and writing it.
const HIDDEN_KEY = 'forage.hidden';
const hiddenUris = new Set((() => { try { return JSON.parse(localStorage.getItem(HIDDEN_KEY) || '[]'); } catch { return []; } })());
const persistHidden = () => { try { localStorage.setItem(HIDDEN_KEY, JSON.stringify([...hiddenUris])); } catch { /* private mode */ } };
// Posts the reader deleted this visit. A board redraws from what it already holds
// (js/board-cache.js), so a post that is gone is left out as the board is drawn.
const deletedUris = new Set();
const isGone = (uri) => hiddenUris.has(uri) || deletedUris.has(uri);
// Take it off the board that is showing, in place: a rebuild loses the reader's spot.
// False when it stands on no board, a thread's own post for one.
function leaveBoard(uri) {
  const rows = [...document.querySelectorAll(`.postrow[data-uri="${CSS.escape(uri)}"]`)];
  // what was said about a topic outlives it, so its board is drawn again
  const boards = new Set(rows.map((node) => node.closest('.topics')).filter(Boolean));
  const flat = new Set();
  for (const node of rows) {
    if (node.closest('.topics')) continue;
    flat.add(node.closest('.card'));
    (node.closest('.reel-item') ?? node).remove();
  }
  for (const card of flat) recounts.get(card)?.();
  for (const card of boards) holdingRow(() => redraws.get(card)());
  return rows.length > 0;
}
const redraws = new WeakMap(); // a board of topics → draw it again from the posts it holds
const recounts = new WeakMap(); // any board → say again how many its ring lets through
// Topics grow where they stand, so new posts can land above the reader. Draw, and put the
// first row they could see back where it was.
function holdingRow(draw) {
  const under = document.querySelector('.masthead')?.getBoundingClientRect().bottom ?? 0;
  const seen = [...document.querySelectorAll('.topics .postrow[data-uri]')].map((n) => ({ uri: n.dataset.uri, box: n.getBoundingClientRect() }))
    .filter(({ box }) => box.bottom > under && box.top < window.innerHeight);
  draw();
  for (const { uri, box } of seen) {
    const now = document.querySelector(`.topics .postrow[data-uri="${CSS.escape(uri)}"]`);
    if (!now) continue;
    window.scrollBy({ top: now.getBoundingClientRect().top - box.top, behavior: 'instant' });
    return;
  }
}
// The ring-graph source (plan 2026-09-08-plan-beta-pds-walker): composed in main.js — the
// UI layer imports no substrate but the read-only lens (test/invariants.test.js) — and set
// here through setGraphSource. Every lens asks it at CALL time, so flipping the beta switch
// needs no new lens: forgetRings() and a re-sync (main.js) are enough. Unset or null →
// lens.js walks the AppView as before.
let graphSource = null;
const betaGraphSource = (args) => (graphSource ? graphSource(args) : null);
export function setGraphSource(fn) { graphSource = fn; lens.forgetRings(); }
// Phase 6 (plan 2026-09-14-plan-clips): the people-scope reel's content seam, the same
// shape — consulted at call time, so the Beta switch applies to the next wave
let postsSource = null;
const betaPostsSource = (args) => (postsSource ? postsSource(args) : null);
export function setPostsSource(fn) { postsSource = fn; }
export function forgetRings() { lens.forgetRings(); }
const newLens = (options) => countingLens(createLens(options), usage.action); // counts the writes that go through
let lens = newLens({ hiddenUris, graphSource: betaGraphSource, postsSource: betaPostsSource });
// feed-index Phase 2: the index that ships with the app, read once per page
// load and then from memory (js/feed-index-store.js). D-own: the forager's
// own file folds in through js/index-prefs.js; the settings page reloads it.
const indexStore = createIndexStore({ own: indexPrefs.current() });
let bootPromise = null;   // the in-flight boot, SHARED — see bootAuth()
// which feeds the account has saved (join state). Fetched ONCE per session
// and shared — the header card and the sidebar both need it, and a race
// between them showed the wrong Join/Leave label.
const savedFeedUris = new Set();
// 3s: and which of those are FAVORITED (pinned to the top row of the official
// app). Saved and pinned are two different states in savedFeedsPrefV2 — Forage
// used to force both at once, quietly rearranging that top row.
const pinnedFeedUris = new Set();
let savedFeedsPromise = null;
// the published mixes, read once per session (mixes-on-the-pds); reset with the feeds
let publishedMixesPromise = null;
const roster = createAccountRoster();
function ensureSavedFeeds() {
  if (!session) return Promise.resolve(savedFeedUris);
  if (!savedFeedsPromise) {
    savedFeedsPromise = lens.feeds()
      .then((fs) => {
        for (const f of fs) {
          // v11: registering a saved feed under its slug happens HERE, in the
          // one place that fetches them. It used to happen in the rail's Feeds
          // card as a side effect of drawing a row — so removing that card (a
          // duplicate of the left nav) would have quietly broken `/f/<slug>`
          // for every feed you had joined.
          registerSource({ slug: f.slug, humanSlug: f.humanSlug, title: f.title, kind: f.kind, creator: f.creator,
            source: f.kind === 'author' ? { kind: 'author', actor: f.id }
              : f.kind === 'timeline' ? { kind: 'timeline' } : { kind: f.kind, uri: f.id } });
          if (f.kind !== 'feed') continue;
          savedFeedUris.add(f.id);
          if (f.pinned) pinnedFeedUris.add(f.id);
        }
        return fs;
      })
      .catch(() => []);
  }
  return savedFeedsPromise;
}

// a repaint, and it says so — a bare popstate here read as a Back (see router)
const rerender = () => rerenderNow();

// 3i: the OAuth identity, for the bluesky masthead. null = signed out;
// 'connecting' while restore is in flight (the masthead must never ask for a
// sign-in it is about to restore).
// 3i (owner: "launch oauth directly"): the masthead control starts the
// authorize redirect via the ENTRYWAY — bsky.social collects the handle; no
// local form. The sidebar card's Bluesky button is this same call.
export async function startDirectSignIn() {
  // 4k: through the REGISTRY, not a hardcoded string. The masthead keeps the
  // one-tap Bluesky path on purpose (owner, 2026-08-27) — the plural path is
  // the sheet, reachable from the sidebar card on every signed-out surface.
  return beginSignIn(hostById('bsky').entryway);
}

// The single door every sign-in goes through: the masthead's direct path, the
// sidebar card, each row of the host sheet, and the any-server handle field. It
// is also where the page being left is written down, so no way of starting a
// sign-in can forget to (js/signin-return.js). `options` is
// FORWARDED, never synthesised — an options-less sign-in must not invent a
// prompt, which is why this branches instead of passing `options` through as
// undefined and trusting every layer below to keep treating that as absent.
async function beginSignIn(handle, options) {
  const from = currentPath(); // where the press happened, whatever the boot wait below allows
  await ensureAuthBoot();
  if (!manager || manager === 'unavailable') {
    return toast('Sign-in is origin-bound — works on forage.fyi and localhost.', 'err');
  }
  signinReturn.remember(from);
  try { await (options ? manager.signIn(handle, options) : manager.signIn(handle)); }
  catch (e) { toast('Sign-in failed: ' + e.message, 'err'); }
}

// ---- the host sheet (plan 2026-08-26-3, Phase C) -------------------------
// Forage has no accounts of its own, so the front door's job is to route you to
// a server rather than register you. A single "Sign in with Bluesky" button
// teaches a newcomer that atproto is one company's product; a stacked list with
// visibly different rules teaches the truth by showing it.
//
// Native <dialog> + showModal(), NOT a hand-rolled div. Probed under the
// harness (Phase 0 D2) rather than assumed: it supplies focus entry, Esc, focus
// return to the trigger, and background inertness with no code, and axe can see
// inside an open one — proved by planting an unnamed button in the probe,
// because a clean scan would have proved nothing. Modals are precisely where
// hand-rolling fails, and every one of those behaviours is a thing a keyboard
// visitor needs and a sighted mouse user never notices missing.
//
// Built FRESH per open and removed on close: the rows are static, but the
// "Another provider" field is not, and a lingering singleton would carry a
// half-typed handle from one visit into the next.
const ATMO_GLOSS = 'A Personal Data Server provider in the open social Atmosphere';

function authSheet() {
  const titleId = 'authsheet-title';
  const dialog = el('dialog', { class: 'authsheet', 'data-auth-sheet': '1', 'aria-labelledby': titleId });
  const close = el('button', { type: 'button', class: 'sheet-x', 'aria-label': 'Close' }, '✕');
  close.addEventListener('click', () => dialog.close());

  // One row shape for both panels. The two-direction rule (open offers Create,
  // invite-only shows the WORDS in the create slot) is a property of the host,
  // not of the panel it sits on — so a host that changes posture moves panels
  // and changes its controls in one edit to the registry.
  const hostRow = (h) => {
    const actions = el('div', { class: 'sheet-actions' });
    if (canCreateAccount(h)) {
      const create = el('button', { type: 'button', class: 'btn primary sm', 'data-host-create': '1' }, 'Create account');
      // prompt=create is not decoration: driven end to end against the open
      // hosts (Phase 0 D1), it lands in the registration wizard rather than the
      // sign-in screen. Without that evidence this button and the one beside it
      // would be two routes to the same page wearing different words.
      create.addEventListener('click', () => beginSignIn(h.entryway, { prompt: 'create' }));
      actions.append(create);
    } else {
      // The words sit in the CREATE slot rather than after the row, so the
      // column stays aligned and the italic explains the button that is
      // missing. An invite-only host still ADVERTISES create; offering it
      // would send someone to a screen that then demands a code.
      actions.append(el('span', { class: 'sheet-invite' }, 'invite only'));
    }
    const go = el('button', { type: 'button', class: 'btn sm', 'data-host-signin': '1' }, 'Sign in');
    go.addEventListener('click', () => beginSignIn(h.entryway));
    actions.append(go);
    return el('div', { class: 'sheet-row', 'data-host-row': h.id },
      el('span', { class: 'sheet-host' }, h.label), actions);
  };

  // The front page is the hosts a newcomer can JOIN from here (owner,
  // 2026-08-29). Invite-only hosts are one tap in, below.
  const list = el('div', { class: 'sheet-list' }, ...featuredHosts().map(hostRow));

  // Everything not on the short list reaches the same seam. The list is an
  // editorial convenience, not a boundary — this is what keeps it from being
  // one. The panel carries the invite-only hosts first (a member of one still
  // signs in by name, and the words in the create slot say why there is no
  // Create), then the handle field for any atproto host at all.
  const handle = el('input', { type: 'text', id: 'sheet-other-handle', 'data-host-other-handle': '1',
    placeholder: 'you.example.com', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false' });
  const form = el('form', { class: 'sheet-other-form' },
    el('label', { for: 'sheet-other-handle', class: 'xs muted' }, 'Your handle on any atmo provider'),
    el('div', { class: 'row', style: 'gap:6px;margin-top:4px' }, handle,
      el('button', { type: 'submit', class: 'btn primary sm', 'data-host-other-go': '1' }, 'Continue')));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = handle.value.trim().replace(/^@+/, '');
    if (!v) return toast('Enter your handle — for example you.example.com.', 'err');
    beginSignIn(v);
  });
  const panel = el('div', { class: 'sheet-other', hidden: true },
    el('div', { class: 'sheet-list' }, ...otherHosts().map(hostRow)), form);
  const other = el('button', { type: 'button', class: 'btn sm sheet-more', 'data-host-other': '1' }, 'Another provider');
  const showOther = () => { other.hidden = true; panel.hidden = false; handle.focus(); };
  other.addEventListener('click', showOther);

  dialog.append(
    el('div', { class: 'row spread' },
      // "atmo" is the owner's word (2026-08-29) for a home on the open social
      // Atmosphere. The gloss is a native <abbr title>: it hovers on a desktop
      // and assistive tech reads it, but touch cannot hover — so the sentence
      // below says the same thing in plain sight, and the tooltip is a bonus,
      // not the only copy of the definition.
      el('h2', { id: titleId, style: 'margin:0' }, 'Choose your ',
        el('abbr', { class: 'sheet-gloss', title: ATMO_GLOSS }, 'atmo'), ' provider'), close),
    el('p', { class: 'xs muted' },
      `Forage has no accounts of its own. You sign in with an account from an atmo provider — ${ATMO_GLOSS.charAt(0).toLowerCase()}${ATMO_GLOSS.slice(1)}. Bluesky is one of many, and each sets its own rules.`),
    list, other, panel);
  return { dialog, showOther };
}

// ---- the emblem hero (plan 2026-08-26-3, Phase D) ------------------------
// The lens had no front door. The rook-and-wreath emblem with its sign-in call
// has existed since the first build — in boardView(), in the MEMORY population
// — while production defaults to the lens, so the one surface a first-time
// visitor actually lands on was the one surface without it.
//
// STACKED on a phone, emblem full width above the copy. The side-by-side
// variant was built, measured (198px, 32% of the fold against 289px, 42%) and
// rejected on sight by the owner: at 46% width the rook and the wreath stop
// reading and the headline wraps into the close control. It is not a smaller
// version of what was asked for. If this ever has to shrink, cut a line of
// copy, not the art.
//
// Home only, signed out only, dismissible forever.
function heroCard() {
  const card = el('div', { class: 'card hero-lens', 'data-hero': '1' });
  const x = el('button', { type: 'button', class: 'hero-x', 'data-hero-dismiss': '1',
    'aria-label': 'Hide this' }, '✕');
  x.addEventListener('click', () => {
    // The view removes the node; js/hero.js only persists. So a reader in
    // private mode still gets a ✕ that does something — it hides it for this
    // visit and forgets — rather than one that silently no-ops.
    dismissHero();
    card.remove();
  });
  const cta = el('button', { type: 'button', class: 'btn primary', 'data-hero-cta': '1' },
    'Sign in or create an account');
  cta.addEventListener('click', () => openAuthSheet());
  card.append(x,
    el('img', { class: 'hero-emblem', src: EMBLEM.src, srcset: EMBLEM.srcset,
      sizes: EMBLEM.sizes, alt: EMBLEM.alt,
      width: '1600', height: '576', decoding: 'async' }),
    el('div', { class: 'hero-copy' },
      el('strong', { class: 'hero-head' }, 'Forage the open web.'),
      el('p', { class: 'small' },
        'Your Bluesky as a forum — feeds are boards, threads are threads. Forage has no accounts of its own: you bring one from Bluesky or any other atmo provider.'),
      cta));
  return card;
}

// `other` opens it at the other-provider panel, for a reader whose press already
// said that (the sign-in card's second button; owner, 2026-12-22).
export function openAuthSheet({ other = false } = {}) {
  // Never rendered signed in. Checked here as well as at the trigger, because
  // the trigger is markup and this is the door.
  if (session) return;
  const { dialog, showOther } = authSheet();
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  if (other) showOther(); // after showModal, which puts the focus on the first control
}

// Phase-1 live-proof finding: a click during the session-restore window used to
// vanish — the view re-rendered underneath it and nothing was said. Every
// session-gated control asks this, so "still restoring" and "signed out" never
// get conflated again.
function sessionGate(action) {
  const authState = manager && manager !== 'unavailable' && manager.state ? manager.state() : 'signed-out';
  return sessionGateMessage({ signedIn: !!session, authState }, action);
}

// On the way back from sign-in the address is `/?code=…`, and the landing rule would draw the directory while the
// exchange runs (plan 2027-01-01, phase 10; O4 in the owner's recording). This says what is happening instead.
export function signingInView() {
  return { main: el('div', { 'data-signing-in': '1', role: 'status' }, el('p', { class: 'muted' }, 'Signing you in\u2026'), skeleton(6)), side: null };
}

export function sessionIdentity() {
  if (session) return `@${session.handle}`;
  // A device that knows its account is restoring it, even before the sign-in code has loaded: not a guest
  // (plan 2027-01-01, phase 10; the owner's recording showed Sign in and "Mixes need an account" meanwhile).
  if (!manager && accountSettling) return 'connecting';
  if (manager && manager !== 'unavailable' && manager.state && ['unknown', 'pending'].includes(manager.state())) return 'connecting';
  return null;
}

// Exported for main.js: an OAuth callback landing must complete the exchange
// BEFORE the router replaces the hash (the code lives in the fragment).
export async function ensureAuthBoot() { return bootAuth(); }

// Boot once, and make every caller WAIT for that one boot. The distinction is
// the whole point: a boolean `bootStarted` flag also boots once, but the second
// caller returns immediately while the first is still in flight, so `await
// ensureAuthBoot()` resolves before the session exists.
//
// That cost a production sign-in outage (2026-08-26). main.js deliberately
// awaits this before dropping the OAuth params from the URL — "must complete
// the exchange BEFORE the hash changes" — and the early return made that await
// a no-op, so replaceState wiped the fragment while the vendored client was
// still loading. The exchange then read an empty URL, client.init() returned
// undefined, and restore() correctly reported signed-out. Every layer behaved
// as written; the guard was the lie.
//
// Same fix, same reason, as the ring cache (3x): cache the PROMISE, so racing
// callers share one piece of work instead of one of them racing past it.
// Unlike the ring cache we never drop a rejected promise — the body catches
// everything itself, so failure is already a settled 'unavailable' state, and
// re-running boot on every repaint after a metadata failure would hammer it.
// The account's mutes, blocks and label settings are on their way. A page is filtered as
// it is fetched, so a board waits for them: asked for sooner it would show what the
// reader muted, and then be asked for again. Whoever sets this redraws once it clears. A
// device that knows no account has nobody to wait for, so a guest's board starts at once.
// Set from the start: the first board is drawn just before the boot is asked for.
let accountSettling = roster.list().length > 0;
function bootAuth() {
  if (bootPromise) return bootPromise;
  bootPromise = (async () => {
    try {
      const m = await initSession();
      if (!m) { manager = 'unavailable'; accountSettling = false; rerender(); return; }
      manager = m;
      m.onChange(() => rerender());
      // Whether this boot ARRIVED as an OAuth callback, read before anything
      // clears it — main.js drops the params only after awaiting this function,
      // which is the whole point of the Phase 0 fix.
      const fromCallback = isOAuthCallback(location.search) || isOAuthCallback(location.hash);
      const s = await m.restore(); // restores a saved session OR completes a callback
      if (s) {
        // taken before the session is adopted, because adopting it repaints and
        // the `/` route would otherwise land on — and fetch — the last board
        if (fromCallback) returnTo = signinReturn.take();
        await adoptSession(s);
      } else if (fromCallback) {
        // 4k: the state that used to be SILENT. An authorization came back and
        // produced no session — which is NOT the same as an ordinary
        // signed-out boot, and must not render as one. Every layer behaved as
        // written when this last happened, and the only instrument was a human
        // noticing they were still logged out.
        toast('Sign-in did not complete — the authorization came back but no session was created. Try again.', 'err');
      }
    } catch (e) {
      manager = 'unavailable';
      toast(e.message, 'err'); // vendor drift / metadata failures speak, never blank
    }
    accountSettling = false;
    rerender();
  })();
  return bootPromise;
}

async function adoptSession(s) {
  // Resolve the handle for display — unauth describeRepo (D2-proven); the DID
  // stands in if resolution fails (display nicety, never a gate).
  let handle = s.did;
  try {
    const r = await fetch(`https://bsky.social/xrpc/com.atproto.repo.describeRepo?repo=${encodeURIComponent(s.did)}`);
    if (r.ok) handle = (await r.json()).handle ?? s.did;
  } catch { /* keep the did */ }
  accountSettling = true;
  session = { did: s.did, handle, fetchHandler: (p, i) => manager.fetch(p, i) };
  // Following has no creator to put in an address, so the page must know it by
  // name — now, not when the saved feeds land: `/` may be about to return there.
  registerSource(FOLLOWING);
  lens = newLens({ session, hiddenUris, graphSource: betaGraphSource, postsSource: betaPostsSource });
  // Your discovery index on the account (plan 2026-09-21): read the record and
  // the file it names, then the store starts from HER index with HER mode.
  // Fire-and-forget for the same reason the ring warm-up is: a failure here
  // must never break sign-in — it leaves the words on the settings page.
  // A reload repaints, so it waits for a change: no record on the account (the
  // usual case) is the index already shown, and a repaint while the reel mounts
  // loads a second playlist.
  indexPds.refresh(lens, s.did)
    .then(() => {
      if (session?.did !== s.did) return;
      const next = indexPds.effective(s.did);
      if (indexStore.holds(next)) return;
      return indexStore.reload(next).then(() => rerender());
    })
    .catch((e) => console.warn('forage: your discovery index on your account did not load', e));
  sessionAvatarUrl = null;
  lens.profile(s.did).then((p) => { if (session?.did === s.did) { sessionAvatarUrl = p.avatar; rerender(); } })
    .catch((e) => console.warn('forage: could not load your profile picture', e));
  savedFeedUris.clear();
  pinnedFeedUris.clear();
  savedFeedsPromise = null; publishedMixesPromise = null;
  // Apply the reader's ring while the board is still painting.
  //
  // This line used to read `lens.ringMembers('mutuals')`, and it had been dead
  // since the rungs were renamed to me/mut/fol/hop/world: 'mutuals' is not a
  // rung id, so the call rejected with "unknown rung" every time and the
  // `.catch(() => {})` swallowed it. A warm-up that silently never warmed
  // anything, kept honest-looking by its own error handler.
  //
  // Fire-and-forget stays right for the same reason it was before — a failure
  // here must never break sign-in — but it now warms the scope the reader is
  // ACTUALLY on, and repaints when it lands so the first board is not drawn
  // unscoped and then quietly re-scoped underneath them.
  // One that cannot be read leaves everyone on the board, and the board says so.
  syncRingScope().catch((e) => console.warn('forage: could not read who you follow', e))
    .then(() => ringMoved() || rerenderNow());
  roster.remember({ did: s.did, handle }); // 3k: this device knows this account now
  // 3f: mirror the account's moderation posture — mute a word on bsky.app and
  // it is muted here. A failure runs unfiltered WITH WORDS, never silently.
  try {
    await lens.loadPosture();
  } catch (e) {
    toast('Moderation settings could not load — the lens is running unfiltered: ' + e.message, 'err');
  } finally {
    accountSettling = false;
  }
}

// Push the reader's ring onto the lens posture. Every board, thread and search
// result shapes through that posture, so this one call is what makes the pill
// site-wide; nothing downstream opts in.
export async function syncRingScope() {
  if (!session) return null;
  return lens.applyScope(ringScope.scope(), { opensThreads: ringScope.opensThreads() });
}
// The ring that is on the screen now, for a control that has to go back to it.
export const ringInForce = () => lens.ringState().applied ?? 'world';

// ---- the ring on a board (plan 2026-12-24-plan-ring-on-the-board) ----
//
// A bar above the board's name chooses the ring, and a line above its posts says what the
// ring did. Moving it redraws the board that is there: its posts are already on the page.
function ringNow() {
  const scope = ringScope.scope();
  if (scope === 'world' || (!session && !accountSettling)) return { scope: 'world', state: 'ready' };
  const { applied, error } = lens.ringState();
  if (applied === scope) return { scope, state: 'ready' };
  if (error) return { scope, state: 'failed' };
  return { scope, state: applied === null ? 'waiting' : 'reading' };
}
const ringMoves = new WeakMap(); // a board's bar → bring its board under the ring; false when the page must be built again
export const ringMoved = () => ringMoves.get(document.querySelector('[data-board-ring]'))?.() ?? false;

// `redraw` draws the board from the posts it holds, and does nothing while they are still on their
// way: Gram would take a frame drawn then for one the reader was already on. `rebuilds` is true when the ring also
// decides where the posts come from, which is so for Gram's people.
function boardRing({ redraw, rebuilds = () => false, says = true }) {
  const locked = !session && !accountSettling;
  const bar = el('div', { class: 'ringbar on-board', 'data-board-ring': '1' }, ringScope.ringPill(el, { block: true, locked,
    ariaLabel: 'How close — whose posts you see', onPicked: (id) => ringScope.setScope(id) }));
  const line = el('div', { class: 'ringline', 'data-ring-line': '1', role: 'status' });
  const at = (id) => bar.querySelector(`[data-scope="${id}"]`);
  let counted = {};
  const offers = {
    world: ['Show World', () => { ringScope.setScope('world'); at('world')?.focus({ preventScroll: true }); }],
    retry: ['Try again', () => ringScope.setScope(ringScope.scope())],
  };
  const paint = () => {
    const words = says ? ringScope.ringWords({ ...ringNow(), ...counted, locked }) : null;
    if ((words?.text ?? '') === line.dataset.says) return; // said once is said
    line.dataset.says = words?.text ?? '';
    const [label, onclick] = offers[words?.offer] ?? [];
    line.replaceChildren(...(words ? [el('span', {}, words.text)] : []), ...(label ? [el('button', { type: 'button', class: 'linkish', onclick }, label)] : []));
  };
  ringMoves.set(bar, () => {
    if (rebuilds()) return false;
    const chosen = at(locked ? 'world' : ringScope.scope());
    if (chosen) chosen.checked = true;
    paint();
    redraw();
    return true;
  });
  paint();
  return { bar, line, say: (count) => { counted = count; paint(); } };
}

// 3f: the read-only Moderation panel — we mirror and respect; the network's
// own surface manages (the lens tenet applied to settings). putPreferences-
// based management from Forage is a registered frontier.
function moderationPanel() {
  if (!session) return null;
  const p = lens.posture();
  const line = (label, value) => el('div', { class: 'row spread' },
    el('span', { class: 'xs' }, label), el('span', { class: 'xs muted' }, String(value)));
  return el('div', { class: 'card', 'data-moderation-panel': '1' },
    el('h2', {}, 'Your moderation'),
    el('div', { class: 'xs muted', style: 'margin-bottom:4px' },
      'Mirrored from your account — Forage stores none of it.'),
    line('Muted words', p.mutedWords.length),
    line('Muted accounts', p.mutedDids.size),
    line('Blocked accounts', p.blockedDids.size),
    line('Label filters', p.labelPrefs.size),
    line('Adult content', p.adultEnabled ? 'enabled' : 'off'),
    el('div', { class: 'xs', style: 'margin-top:6px' },
      el('a', { href: 'https://bsky.app/moderation', target: '_blank', rel: 'noopener noreferrer' },
        'Edit on bsky.app ↗')));
}

// What "Hide for me" put away, and the way back its message promises.
function hiddenPostsCard() {
  const n = hiddenUris.size;
  if (!n) return null;
  const card = el('div', { class: 'card', 'data-hidden-posts': '1' },
    el('div', { class: 'row spread' },
      el('span', { class: 'xs' }, `${n} ${n === 1 ? 'post' : 'posts'} hidden on this device`),
      el('button', { type: 'button', class: 'btn sm', 'data-unhide': '1', onclick: () => {
        for (const uri of [...hiddenUris]) lens.hide(uri, false);
        persistHidden();
        card.remove();
        toast('Hidden posts show again.', 'ok');
      } }, 'Show them again')));
  return card;
}

// Guest boards: the probe-verified unauth-200 surface (feed-URI and author
// sources). Signed in, the list is replaced by the account's saved feeds.
const CURATED = [
  // 4h: the FALLBACK name, not the name. Probed 2026-08-26: the network
  // reports displayName "Discover" for this rkey. Kept as a fallback for the
  // offline/failed-resolve case, and checked against the network by
  // e2e/curated-names-live.workflow.mjs (LIVE=1) so drift is reported, not shipped.
  { slug: 'whats-hot', title: 'Discover', kind: 'feed',
    source: { kind: 'feed', uri: 'at://did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.generator/whats-hot' } },
  // 4h: the FALLBACK name again — probed 2026-08-26, this account reports
  // displayName "Bluesky". It had been shipping as "Bluesky Team", which the
  // account has never called itself.
  //
  // v11 (owner, 2026-09-01: "remove Bluesky from the default feed on the left"):
  // `inNav: false` keeps it OUT of the left nav's Feeds list and nowhere else.
  // It stays in this registry because that is what makes /f/bsky.app resolve,
  // and it stays on the home page's Browse card, which is a list of what a
  // guest can open rather than a list of their boards. A guest's Feeds section
  // is now Discover and the directory — the two boards a signed-out reader can
  // actually read — where one company's own account was a default nobody chose.
  { slug: 'bsky.app', title: 'Bluesky', kind: 'author', inNav: false,
    source: { kind: 'author', actor: 'bsky.app' } },
];
const FOLLOWING = { slug: 'following', title: 'Following', kind: 'timeline', source: { kind: 'timeline' } };
const sources = new Map(CURATED.map((c) => [c.slug, c]));
// `@creator/id`: what a feed is registered under so its shareable address finds
// it, and the same string the address carries after /f/ (null without a creator).
const qualifiedId = (feed) => feedPath(feed)?.slice('/f/'.length) ?? null;
// Register a source under its canonical slug, its human alias (3i: route on
// either, display the display name) and its shareable address. First wins — an
// alias that would collide with an existing key is dropped, never ambiguous.
function registerSource(entry) {
  if (!sources.has(entry.slug)) sources.set(entry.slug, entry);
  if (entry.humanSlug && !sources.has(entry.humanSlug)) sources.set(entry.humanSlug, entry);
  const id = entry.source?.kind === 'feed' ? qualifiedId({ creator: entry.creator, rkey: entry.slug }) : null;
  if (id && !sources.has(id)) sources.set(id, entry);
}

const chip = (label, title) => el('span', { class: 'frontier-chip', title }, label);

// 3c: boost = like. Optimistic flip lives in voteBox; this handler does the
// network truth. Bury has no Bluesky analogue (DL-011 likes-only) — words,
// then the 'gated' signal so voteBox reverts silently.
//
// A quoted post drawn as a topic may not say what the reader did to it (stateKnown false,
// js/substrates/lens.js), and is asked before the first write: a second like of one post is
// a record nobody can see to remove.
async function learnState(p) {
  if (p.stateKnown === false) Object.assign(p, await lens.readerState(p.id));
}
const acted = (p) => { p.actedAt = Date.now(); }; // for the other copies of it (js/topics.js)
function lensVote(p) {
  return async (next) => {
    await learnState(p);
    if (next === p.myVote) { acted(p); return { myVote: p.myVote, likes: p.likes }; }
    // The `next === -1` branch and its DL-011 toast are gone with the control
    // that produced them (plan 2026-08-27-1). Nothing in the app can send -1
    // now; js/schema.js is what stops anything else from doing so (Phase 5).
    if (next === 1) {
      const { likeUri } = await lens.like(p.id, p.cid);
      p.likeUri = likeUri; // so an immediate unboost knows its rkey
    } else {
      if (!p.likeUri) throw new Error('no like to remove');
      await lens.unlike(p.likeUri);
      p.likeUri = null;
    }
    // the post is what a repaint draws from: a like kept only by the button was
    // forgotten on More, and the next press wrote a second one
    p.likes += next - p.myVote;
    p.myVote = next;
    acted(p);
    return { myVote: p.myVote, likes: p.likes };
  };
}
// 3f: facet-aware body — links live, mentions link OUT (the lens tenet),
// #tags emphasized (they become /h/ doorways at 3g). Byte-indexed decode in
// the substrate; this only renders segments.
// (tagChips — the chip row under a post — retired by v13: the tags are links in the text)
function facetNodes(text, facets) {
  return facetSegments(text, facets).map((seg) => {
    if (!seg.facet) return seg.text;
    if (seg.facet.type === 'link') return el('a', { href: seg.facet.value, target: '_blank', rel: 'noopener noreferrer' }, seg.text);
    if (seg.facet.type === 'mention') return el('a', { href: `https://bsky.app/profile/${seg.facet.value}`, target: '_blank', rel: 'noopener noreferrer', title: 'Profiles live on bsky.app — Forage is a lens' }, seg.text);
    if (seg.facet.type === 'tag') return el('a', { href: `/h/${encodeURIComponent(seg.facet.value)}`, 'data-tag': seg.facet.value, title: 'Open this hashtag as a board' }, seg.text);
    return seg.text;
  });
}
// post-text: the words the thread head shows. The post's body when it has one
// (the title is a placeholder or an alt-derived stand-in otherwise), minus the
// trailing url that the external card below already carries in full.
function headWords(p) {
  const raw = p.body || p.title || '';
  const { text, facets } = trimCardLink(raw, p.facets, p.media?.kind === 'external' ? p.media.uri : null);
  return facetNodes(text.slice(0, 300), facets);
}
function facetedBody(p) {
  if (p.maskedRemoved || !p.body) return null;
  // post-text: one renderer. This was a verbatim copy of facetNodes' segment
  // mapping, and the two had already started to drift.
  const bodyEl = el('div', { class: 'clamp' }, ...facetNodes(p.body, p.facets));
  if (p.warnLabels) {
    const veil = el('details', { 'data-warn': p.warnLabels.join(',') },
      el('summary', { class: 'xs muted' }, `content warning: ${p.warnLabels.join(', ')} — click to view`), bodyEl);
    return veil;
  }
  return bodyEl;
}

// 3f: the network's trust signals, display-only — never a gate.
function verifiedBadge(p) {
  if (p.verified === 'valid') return el('span', { class: 'xs', title: 'Verified on Bluesky' }, ' ✓');
  if (p.verified === 'trusted') return el('span', { class: 'xs', title: 'Trusted verifier on Bluesky' }, ' ✪');
  return '';
}

// 3i: media in card mode — images as lazy thumbs (fullsize behind a click),
// video as its thumbnail linking out (playback is bsky.app's job for now).
// `inGram`: the picture is the screen, with the post's words over it.
function mediaNode(p, { inGram = false } = {}) {
  const altCaption = !inGram && altText.shown();
  if (!p.media) return null;
  if (p.media.kind === 'images') {
    // board-cards decision 4: every picture stands on a stage (js/ui/stage.js).
    // 4i: an author who wrote alt text has named this link already — the img's
    // alt IS the link's accessible name. Where they did not, we name what the
    // link DOES and stop there. We do NOT invent a description of a picture
    // nobody has described: a fabricated alt makes a screen reader worse while
    // turning this gate green, which is the worst of both.
    // decision 5: one picture is a stage; up to "pictures shown at once" is a
    // grid; more fold into a carousel (js/pictures.js owns the rule)
    const linkAttrs = { target: '_blank', rel: 'noopener noreferrer' };
    const layout = pictures.layoutFor(p.media.items.length, pictures.active());
    const i = p.media.items[0];
    const picture = layout === 'grid' ? grid({ items: p.media.items, linkAttrs })
      : layout === 'carousel' ? carousel({ items: p.media.items, linkAttrs })
      : stage({ kind: 'images', thumb: i.thumb, alt: i.alt, aspect: i.aspect, link: i.full,
          linkLabel: i.alt ? null : 'Image, opens full size', linkAttrs });
    // gif-embeds phase 4: the alt a person wrote, printed where it can be read
    // without a screen reader. Hidden by default (the owner's choice); the
    // <img alt> above is written either way (D7).
    return altCaption ? withAltCaption(picture, p.media.items) : picture;
  }
  if (p.media.kind === 'video') {
    // v13 decision 30 (owner: "this video seems to open directly on bluesky
    // instead of playing the content"): the clip plays HERE. The stage is the
    // poster; the press mounts a <video> on the post's HLS playlist — Safari
    // plays HLS natively, Chromium and Firefox through vendored hls.js, loaded
    // only now. Nothing is fetched from the video host before the press.
    const link = `https://bsky.app/profile/${p.author}/post/${p.id.split('/').pop()}`;
    if (!p.media.playlist) {
      return el('div', { class: 'media-strip' },
        el('a', { href: link, target: '_blank', rel: 'noopener noreferrer', title: 'Video — plays on bsky.app' }, el('span', { class: 'tag' }, '▶ video')));
    }
    return stage({ kind: 'video', thumb: p.media.thumb || '', alt: '[video]', aspect: p.media.aspect, playLabel: 'Play video',
      onPlay: (node) => mountVideo(node, { playlist: p.media.playlist, poster: p.media.thumb, fallback: link, inGram }) });
  }
  if (p.media.kind === 'gif') return gifCard(p, altCaption);
  if (p.media.kind === 'external') return externalCard(p);
  return null;
}

// gif-embeds phase 4: alt text as a VISIBLE caption, off unless asked for.
//
// Today alt lives only in `<img alt>`, which is right for a screen reader and
// invisible to everyone else. The owner asked for a switch; the default is
// hide, because the case that prompted it was Bluesky auto-filling a GIF's alt
// with the GIF's own title and printing the same words twice.
//
// D7: this adds a caption. It never removes the `<img alt>` written above it —
// a display preference must not become an accessibility regression.
function altCaptionNode(items) {
  const named = items.map((i, n) => ({ alt: (i.alt || '').trim(), n })).filter((x) => x.alt);
  if (!named.length) return null;
  const many = items.length > 1;
  return el('div', { class: 'alt-caption', 'data-alt-text': '1' },
    ...named.map(({ alt, n }) => el('div', {},
      // numbered only when there is more than one picture to tell apart
      many ? el('span', { class: 'muted' }, `${n + 1}. `) : null, alt)));
}
// The reader's setting, on rows. Not in Gram: its picture is the screen, and in this wrapper it stood 0 px high (2026-12-23). The ALT badge says it is there.
function withAltCaption(picture, items) {
  const caption = altCaptionNode(items);
  return caption ? el('div', { class: 'stages' }, picture, caption) : picture;
}

// gif-embeds phase 2: the GIF CARD (owner, 2026-09-02 — "the gif shuld show a
// play/pause overlay … not just tha tpost, but that TYPE of post").
//
// The stage is a player rather than a still thumbnail with a link out. D8
// (revised 2026-09-16, owner from the phone: "I don't want to this alt text
// under images or gifs unless the setting is checked"): the caption — the
// GIF's title, its alt and its host — is printed ONLY when the alt-text
// setting is on. bsky.app hides the title and host for a GIF (`hideDetails`)
// and forage now does the same by default: a GIF's title IS its alt for
// practically every record Bluesky's composer writes ("ALT: <the title>"), so
// printing the title under the picture was the alt text the setting promised
// to hide, under another name. With the setting on, the whole caption comes
// back: title, alt (only when it says something the title does not), host —
// the link out rides with it.
//
// D7 still holds: `<img alt>` / the player's accessible name are written in
// both states — this governs a VISIBLE caption only.
function gifCard(p, captionOn = altText.shown()) {
  const { uri, thumb, title, alt, player, sources, src, aspect } = p.media;
  const host = domainOf(uri) || '';
  const name = title || host || 'GIF';
  const linkAttrs = { target: '_blank', rel: 'noopener noreferrer' };
  const altIsTitle = !!alt && alt.trim() === (title || '').trim();
  const altLine = captionOn && !!alt && !altIsTitle;
  return el('div', { class: 'extcard', 'data-extcard': '1', 'data-gifcard': '1', 'data-provider': 'gif',
    'data-gif-caption': captionOn ? 'on' : 'off' },
    gifStage({ player, sources, src, thumb, alt, aspect, autoplay: gifAutoplay.enabled() }),
    captionOn ? el('a', { class: 'ext-caption', href: uri, ...linkAttrs, 'aria-label': `${name} — opens in a new tab` },
      // the auto-filled duplicate: the title IS the alt, so the one line is both
      el('div', { class: 'ext-title', 'data-ext-title': '1', 'data-alt-text': altIsTitle ? '1' : null }, name),
      altLine ? el('div', { class: 'ext-desc', 'data-alt-text': '1' }, alt) : null,
      el('div', { class: 'ext-host' }, el('span', { 'data-ext-host': '1' }, host))) : null);
}

// v13 decisions 29 and 31: the EXTERNAL CARD — the picture on a stage (centred,
// contain-fit, the blurred backdrop; a book cover is no longer pinned to an
// edge), then the title, the description and the host, the whole caption one
// link out. A YouTube link says so and PLAYS IN PLACE: the press swaps the
// stage for YouTube's embed (the nocookie host, autoplay on the press only);
// until then nothing loads from YouTube — the picture is the post's own.
// 4i still holds: the thumbnail is decorative (alt=''), the anchor is named.
function youtubeId(uri) {
  try {
    const u = new URL(uri);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    if (host === 'youtu.be') return u.pathname.slice(1).split('/')[0] || null;
    if (host === 'youtube.com' || host === 'music.youtube.com') {
      if (u.pathname === '/watch') return u.searchParams.get('v');
      const m = /^\/(?:shorts|embed|live)\/([^/?]+)/.exec(u.pathname);
      return m ? m[1] : null;
    }
  } catch { /* not a url */ }
  return null;
}
function externalCard(p) {
  const { uri, thumb, title, description } = p.media;
  const host = domainOf(uri) || '';
  const name = title || host || 'external link';
  const yt = youtubeId(uri);
  const linkAttrs = { target: '_blank', rel: 'noopener noreferrer' };
  // post-text: a page with no og:image gives us no thumbnail. The card is its
  // words then — title, description, host — and NOT an empty stage; before this
  // the lens refused to build the media at all and the link went nowhere.
  const picture = !thumb ? null
    : yt
    ? stage({ kind: 'external', thumb, alt: '', playLabel: `Play ${name} on YouTube, here`,
        onPlay: (node) => {
          const frame = el('iframe', { class: 'ext-embed', src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(yt)}?autoplay=1`,
            title: name, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: '', referrerpolicy: 'strict-origin-when-cross-origin' });
          node.replaceChildren(frame);
        } })
    : stage({ kind: 'external', thumb, alt: '', link: uri, linkLabel: `${name} — opens in a new tab`, linkAttrs });
  return el('div', { class: 'extcard', 'data-extcard': '1', ...(thumb ? {} : { 'data-nothumb': '1' }), ...(yt ? { 'data-provider': 'youtube' } : {}) },
    picture,
    el('a', { class: 'ext-caption', href: uri, ...linkAttrs, 'aria-label': `${name} — opens in a new tab` },
      el('div', { class: 'ext-title', 'data-ext-title': '1' }, name),
      description ? el('div', { class: 'ext-desc' }, description.length > 160 ? description.slice(0, 160) + '…' : description) : null,
      el('div', { class: 'ext-host' },
        yt ? el('span', { class: 'ext-provider', 'data-ext-provider': '1' }, el('span', { 'aria-hidden': 'true' }, '▶ '), 'YouTube') : null,
        el('span', { 'data-ext-host': '1' }, host))));
}

// the vendored HLS demuxer, loaded once and only when a browser needs it
let hlsLoading = null;
function loadHls() {
  if (window.Hls) return Promise.resolve(window.Hls);
  if (!hlsLoading) {
    hlsLoading = new Promise((resolve, reject) => {
      const sc = el('script', { src: '/vendor/hls.light.min.js' });
      sc.addEventListener('load', () => (window.Hls ? resolve(window.Hls) : reject(new Error('hls.js loaded but defined nothing'))));
      sc.addEventListener('error', () => reject(new Error('the video player could not load')));
      document.head.append(sc);
    });
  }
  return hlsLoading;
}

// Could the demuxer play here? This is the test hls.js's own `Hls.isSupported()`
// runs, hoisted so the routing decision can be made WITHOUT first downloading
// 385 KB to ask it.
function mseHlsSupported() {
  const MS = window.ManagedMediaSource || window.MediaSource || window.WebKitMediaSource;
  try {
    return !!MS && typeof MS.isTypeSupported === 'function'
      && MS.isTypeSupported('video/mp4;codecs="avc1.42E01E,mp4a.40.2"');
  } catch { return false; }
}

// LIVE 2026-08-31, the owner on Chrome for Android: a clip mounted, showed its
// poster, and then sat at 0:00 behind a broken-media glyph with nothing said.
// The routing asked `canPlayType('application/vnd.apple.mpegurl')` FIRST and
// took any non-empty answer as proof — but Chrome 147 answers "maybe" on
// Android and macOS while its native HLS demuxer then fails on playlists like
// Bluesky's (video-dev/hls.js#7827; hls.js's own README now warns that a
// browser "may report support but potentially fail to play certain streams
// natively"). So a non-empty canPlayType is NOT evidence, and the branch it
// guarded was the silent one: only the hls.js path ever said anything.
//
// The gate that IS evidence: take the native path only where the browser
// claims HLS and hls.js could not have helped anyway —
//   · Safari 17.1+, where `ManagedMediaSource` is Safari's and Safari's alone,
//     and native HLS is both the better player and 385 KB cheaper;
//   · older iOS Safari, which has no MSE at all for hls.js to run on.
// Everything else — Chrome, Edge, Chromium on Android, Firefox — goes through
// the demuxer, which is what actually plays these playlists.
function nativeHlsFirst(video) {
  if (!video.canPlayType('application/vnd.apple.mpegurl')) return false;
  return 'ManagedMediaSource' in window || !mseHlsSupported();
}

// Gram's words lie over the foot of the video, where the browser's own controls would be. So
// a tap on the picture pauses and resumes, and two buttons do that and the sound: for a
// keyboard, and for whoever would not think to tap.
const icon = (paths) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const SPEAKER = '<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>';
const VIDEO_ICONS = Object.freeze({
  pause: icon('<path d="M8 5v14M16 5v14" stroke-width="4"/>'), play: icon('<path d="M7 4l13 8-13 8z" fill="currentColor"/>'),
  silent: icon(`${SPEAKER}<path d="M17 9l5 6M22 9l-5 6"/>`), loud: icon(`${SPEAKER}<path d="M17 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12"/>`),
});
// Sound in Gram, for the page's life: off until the reader turns it on, then on for every video the reel plays,
// until they turn it off. Never stored: a new visit starts silent, as autoplay must (D3).
let reelSound = false;
// A browser may refuse sound to a video nobody pressed; then it plays silent and its button offers the sound.
function playReel(video) {
  video.muted = !reelSound;
  video.play?.()?.catch?.((e) => { if (e?.name === 'NotAllowedError' && !video.muted) { video.muted = true; video.play?.()?.catch?.(() => {}); } });
}

function videoButtons(video) {
  const turn = () => (video.paused ? video.play()?.catch?.(() => {}) : video.pause());
  const button = (name, press) => {
    const b = el('button', { type: 'button', class: 'gram-btn', [`data-video-${name}`]: '1' });
    b.addEventListener('click', press);
    return b;
  };
  const pause = button('pause', turn);
  // the reader's choice carries to the next video and back (after the owner's Pixel, 2027-01-01: "keeps muting itself as I scroll")
  const sound = button('sound', () => { video.muted = !video.muted; reelSound = !video.muted; });
  const wear = (b, picture, words) => { b.innerHTML = VIDEO_ICONS[picture]; b.setAttribute('aria-label', words); b.title = words; };
  const draw = () => {
    wear(pause, video.paused ? 'play' : 'pause', video.paused ? 'Play' : 'Pause');
    wear(sound, video.muted ? 'silent' : 'loud', video.muted ? 'Turn sound on' : 'Turn sound off');
  };
  for (const e of ['play', 'pause', 'volumechange']) video.addEventListener(e, draw);
  video.addEventListener('click', turn);
  draw();
  return [el('div', { class: 'gram-btns' }, pause, sound)];
}

function mountVideo(node, { playlist, poster, fallback, muted = false, inGram = false }) {
  const video = el('video', { class: 'stage-video', ...(inGram ? {} : { controls: '' }), autoplay: '', playsinline: '', poster: poster || '', 'data-playlist': playlist, preload: 'metadata' });
  // The reel's autoplay (D3): muted is the only way a browser starts a video
  // nobody pressed, and the property must be set before play() is asked for —
  // the attribute alone is not honoured everywhere (js/ui/stage.js, GIFs).
  if (muted) { video.muted = true; video.setAttribute('muted', ''); video.setAttribute('data-muted', '1'); }
  // The reel's clip loops (owner, 2026-09-25 — the device look found an ended
  // clip sitting at its last frame): the browser's own loop, no timer of ours,
  // and a row's clip still plays once as it always did.
  if (inGram) { video.loop = true; video.setAttribute('loop', ''); }
  node.replaceChildren(video, ...(inGram ? videoButtons(video) : []));
  const viaHls = () => loadHls().then((Hls) => {
    if (!Hls.isSupported()) throw new Error('this browser cannot play HLS video');
    const hls = new Hls();
    hls.on(Hls.Events.ERROR, (_, data) => { if (data?.fatal) { hls.destroy(); toast(`The video would not play here — it is on bsky.app: ${fallback}`, 'err'); } });
    hls.loadSource(playlist); hls.attachMedia(video);
  }).catch((e) => toast(`${e.message} — it plays on bsky.app: ${fallback}`, 'err'));
  if (nativeHlsFirst(video)) {
    // `data-player` records the DECISION and never changes — it is what the
    // workflow asserts on. Even here the browser's promise is a first try, not
    // the last word: one media error and the demuxer takes over, so a browser
    // that lies costs a retry rather than leaving a reader a broken box.
    video.dataset.player = 'native';
    video.addEventListener('error', () => {
      video.removeAttribute('src');
      video.load();
      video.dataset.playerFallback = 'hls';
      viaHls();
    }, { once: true });
    video.src = playlist;
    return;
  }
  video.dataset.player = 'hls';
  viaHls();
}

// The board view preference (card | compact) — device-local, like theme/skin.
// The density preference now lives in js/board-density.js so BOTH populations
// read one key through one module. `boardView` is kept as a local alias only
// because this file reads it in a dozen places.
const boardView = density;

// Per-page-load sort state (a view concern, like the ring).
let boardSort = 'feed';
let boardTimeframe = 'day';
// the thread's own sort, session-local like the board's (Phase 11c)
let threadSort = 'hot';
let threadFrom = 'all';
const THREAD_WINDOW_MS = { day: 86400e3, week: 6048e5, month: 2592e6, year: 31536e6 };

// The reddit-style toolbar: sort · timeframe (under Top) · view. Sorting is
// HONEST about scope — it re-orders the loaded window only (the generator
// owns the true ranking, DL-010; whole-feed live sorts are the Jetstream v2
// frontier, E139).
// `timeframes` says what THIS board's window can answer (sortbar.js). A board
// that widens by walking offers the rungs its walk can be told apart by; one
// with a real server window offers all five. The carried choice is clamped
// here, once, so the select can never show a value it does not have.
// `refresh` is the board's refresh control (feed-position D9/D13), passed in
// rather than built here because the BOARD owns the check and the pending
// list — the bar only gives it its outboard slot.
// `onType` draws again: a type narrows what is loaded and is never a question for the network.
function boardToolbar(onChange, { timeframes = TIMEFRAMES, refresh = null, onType = onChange } = {}) {
  boardTimeframe = nearestTimeframe(boardTimeframe, timeframes);
  // Phase 11c: the same bar the memory board has. Sorts the LOADED posts —
  // the feed itself is ranked by its generator (DL-010); Hot is engagement
  // over that window (decision 9), From applies to Hot and Top.
  // rebuilt on every change so From appears the moment a windowed sort is chosen
  // The density dial is the SHARED one (js/board-density.js), drawn inside the
  // sort bar's row so both populations show one control family (board-cards
  // decision 3). Redrawn with the bar — it is cheap and reads its own state.
  const barHost = el('div', { style: 'display:contents' });
  const drawBar = () => barHost.replaceChildren(sortBar({
    sorts: [['feed', 'Default'], ['hot', 'Hot'], ['new', 'New'], ['top', 'Top']],
    sort: boardSort, from: boardTimeframe, timeframes,
    onChange: ({ sort, from }) => { boardSort = sort; boardTimeframe = from; drawBar(); onChange(); },
    // decision 7: the card size dial (1–4) stands where the 3t slider stood —
    // a notch is a choice a thumb can make; the slider moved in visible jumps
    // feed-position D13: refresh sits OUTBOARD of the two display dials. It
    // acts on content where they act on presentation, and the outermost slot
    // is the one a thumb reaches — so it is last, at the column's right edge.
    extra: [typeFilter.typeSelect(el, { onPicked: onType }), el('span', { class: 'grow' }), densityDial(el, () => onChange()),
      ...(refresh ? [refresh.live, refresh.node] : [])],
  }));
  drawBar();
  return el('div', { class: 'row wrap', style: 'gap:6px;margin:6px 0;align-items:center', 'data-board-toolbar': '1' }, barHost);
}

// ---- Gram's comments in a sheet (plan 2027-01-01, phase 9) ----
// The owner, 2026-12-30, on a picture app: "if I open up the comments it opens a scroll box that I can close…
// the better". The sheet is the thread page's own view in a top-layer dialog, so there is one way to draw a
// thread. The address stays; the sheet is a history entry so Android's Back closes it, and main.js asks
// closeThreadSheet() before a popstate reaches render(), which would rebuild the reel and lose the frame.
// Not a screen for the usage counts: the address does not change and no render runs for it.
let openSheet = null;
function openThreadSheet(p, { entry = false } = {}) {
  closeThreadSheet();
  const out = lensThreadView({}, { uri: encodeURIComponent(p.id) });
  const close = el('button', { type: 'button', class: 'btn sm', 'data-sheet-close': '1' }, 'Close');
  const dialog = el('dialog', { class: 'sheet thread-sheet', 'data-thread-sheet': p.id, 'aria-label': 'Comments' },
    el('div', { class: 'row spread thread-sheet-head' }, el('strong', {}, 'Comments'), close), out.main);
  openSheet = { dialog, cleanup: out.main?._cleanup, from: document.activeElement };
  close.addEventListener('click', () => history.back());
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); history.back(); }); // Esc is Back too
  document.body.append(dialog);
  dialog.showModal();
  // `entry`: the history entry is already the sheet's (Back onto it, below): push nothing
  if (!entry) history.pushState({ ...(history.state || {}), sheet: p.id }, '');
}
// Back onto a sheet's entry after the reader left it by a link (to reply, say) opens the sheet again on its post,
// so a reply sent from Gram's comments lands where it was written, and one more Back is the picture.
export function reopenThreadSheet() {
  const uri = history.state?.sheet;
  if (typeof uri !== 'string' || openSheet) return; // the board may still be fetching: the sheet needs only the uri
  openThreadSheet({ id: uri }, { entry: true });
}
// true when there was a sheet to close (main.js then skips the render a popstate would have run)
export function closeThreadSheet() {
  if (!openSheet) return false;
  const { dialog, cleanup, from } = openSheet;
  openSheet = null;
  try { cleanup?.(); } catch (e) { console.warn('forage: the comment sheet did not clean up', e); }
  dialog.close();
  dialog.remove();
  if (from?.isConnected) from.focus({ preventScroll: true });
  return true;
}

// ---- Gram full screen (plan 2027-01-01, phase 8) ----
// The owner, 2026-12-30, on a site in the browser's full screen: "I'd like a way for it to be full screen…
// This is what I'd like it to look like." The page is the fullscreen element, not the reel: the reel is
// rebuilt on More, a type and every store change, and an element that leaves the page ends full screen.
// Where the browser has no Fullscreen API (Safari on iPhone: MDN browser-compat-data, "Only available on
// iPad"), data-immersive still takes Forage's own bar away. The View dropdown goes with the bar, so the
// reel's bar carries Exit. Never stored: a new page never opens full screen.
let fullByBrowser = false;
const immersed = () => document.documentElement.hasAttribute('data-immersive');
function paintFullScreen() {
  const on = immersed();
  for (const b of document.querySelectorAll('[data-full-screen]')) {
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
    b.textContent = on ? '\u2715' : '\u26F6';
  }
}
export function leaveFullScreen() {
  if (typeof document === 'undefined' || !immersed()) return;
  holdReelFrame();
  document.documentElement.removeAttribute('data-immersive');
  if (fullByBrowser && document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  fullByBrowser = false;
  paintFullScreen();
}
// The frame the reader was on when full screen changed, held through the layout changes that follow: the bar
// leaves, the page grows as the browser's own bars go, and Chrome on the owner's Pixel re-snapped the reel to the
// frame before (2027-01-01, "going full screen sent me back a scroll"). For a moment after the tap, every resize and
// full screen change puts the reel back on that frame.
let heldFrame = null;
function holdReelFrame() {
  const node = document.querySelector('.reel .reel-item[data-active="1"]');
  heldFrame = node ? { node, until: performance.now() + 1500 } : null;
  for (const ms of [0, 250, 700]) setTimeout(alignHeldFrame, ms);
}
function alignHeldFrame() {
  if (!heldFrame) return;
  if (performance.now() > heldFrame.until || !heldFrame.node.isConnected) { heldFrame = null; return; }
  const reel = heldFrame.node.parentNode;
  if (Math.abs(reel.scrollTop - heldFrame.node.offsetTop) > 1) reel.scrollTop = heldFrame.node.offsetTop;
}
if (typeof window !== 'undefined') window.addEventListener('resize', () => requestAnimationFrame(alignHeldFrame));

function enterFullScreen() {
  holdReelFrame();
  const root = document.documentElement;
  root.setAttribute('data-immersive', '1');
  if (typeof root.requestFullscreen === 'function') {
    root.requestFullscreen({ navigationUI: 'hide' })
      .then(() => { fullByBrowser = true; }, (e) => console.warn('forage: the browser refused full screen; Forage\u2019s bar is hidden instead', e));
  }
  paintFullScreen();
}
if (typeof document !== 'undefined') {
  // the browser's own way out (Back, a swipe down, Esc) ends Forage's as well
  document.addEventListener('fullscreenchange', () => { alignHeldFrame(); if (!document.fullscreenElement && fullByBrowser) { fullByBrowser = false; leaveFullScreen(); } });
}
function fullScreenButton() {
  const b = el('button', { type: 'button', class: 'gram-btn', 'data-full-screen': '1' });
  b.addEventListener('click', () => (immersed() ? leaveFullScreen() : enterFullScreen()));
  const on = immersed();
  b.setAttribute('aria-pressed', String(on));
  b.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
  b.textContent = on ? '\u2715' : '\u26F6';
  return b;
}

// The frame a reel was on, by address, for Back (plan 2027-01-01, phase 10). The page's life, no longer.
const reelPlaces = new Map();

// Each board's live reel observer, so a repaint can disconnect it (view modes). Kept by
// board: a view that was left behind still paints once when its fetch lands, and must not
// stop the reel that replaced it.
const reelStops = new WeakMap();
// A reel asks for more when the reader reaches its last frame, once for each length it
// has had. When the answer held nothing to frame, that frame is still the last, and
// asking again would never end: the next page is the reader's to ask for.
function nearEnd(ask) {
  let askedAt = 0;
  return (frames) => { if (frames !== askedAt) { askedAt = frames; ask(); } };
}

// How many a tap will add, where that can be promised. Hot and Top rank a window of
// everything the board holds, and a reel over the scope's people pages by waves of
// people: neither is a number of posts.
const countsPosts = (rs) => !rs && !['hot', 'top'].includes(boardSort);
const moreLabel = (rs) => (countsPosts(rs) ? `More · ${pageSize.active()}` : 'More');

// The posts renderBoard will draw, asked one at a time: the ring, the reader's languages, the
// type, and in Gram a post there is something of to show. Forum draws a topic by what it is
// about, so a post there counts by its original.
function showsOnBoard(onBoard = null) {
  const prefs = lang.active();
  const mode = viewMode.active();
  const subject = (p) => (mode === 'forum' && p.original && !isGone(p.original.id) ? p.original : p);
  const shows = (p) => !isGone(p.id) && lens.inRing(p) && lang.matches(p, prefs) && typeFilter.matches(subject(p)) && viewMode.ofKind([p], mode).length > 0;
  if (mode !== 'forum' || !onBoard) return shows;
  // In Forum a post adds a row only when its topic is new to the board (plan 2027-01-01, phase 4):
  // a response waits behind its topic's opener, so "More · 25" counts 25 topics, not 25 posts.
  const topics = new Set(onBoard.filter(shows).map((p) => subject(p).id));
  return (p) => { if (!shows(p)) return false; const k = subject(p).id; if (topics.has(k)) return false; topics.add(k); return true; };
}

// What decided which posts a page could hold: the account's mutes, blocks and label settings.
// A board's record carries it (js/board-cache.js), so a page filtered under other answers
// is fetched again. Compared by what it SAYS: signing in replaces the posture several
// times over, and an account with nothing to hide must not pay a request for each. For
// the same reason the guest's label floor is left out: a page fetched under it can hold
// too little, never something the reader asked not to see. The ring is not in it, because a
// board asks that as it draws; a thread is still shaped under it (`ringToo`).
const stamps = new WeakMap(); // a posture is never edited, and a ring can be thousands of accounts
function filteredBy({ ringToo = false } = {}) {
  const p = lens.posture();
  const known = stamps.get(p) ?? {};
  stamps.set(p, known);
  known[ringToo] ??= JSON.stringify([p.mutedWords, [...p.labelPrefs], p.adultEnabled,
    [...p.mutedDids], [...p.blockedDids], ringToo && p.ring?.members ? [...p.ring.members] : null]);
  return known[ringToo];
}

// More's memory (plan 2026-12-22, Phase 8), shared by the feed board and the mix.
//
// A redraw throws a view away and builds another from the cache record, so nothing More
// depends on may live in the view: what is kept, where the next page starts, and any
// fetch on its way belong to the BOARD. A tap and the page fetched ahead are each one
// flight under the board's key; a view built while one is in the air waits for it and
// then reads the record it left.
//
//   adopt(rec)   put the record's posts, kept posts and cursor into the view
//   fetchTap()   one tap: load, and write the board that results to the record
//   lookAhead()  { ahead, cursor, … } one page further on, or null when none is wanted
function pagedBoard({ key, ring, inForce, adopt, fetchTap, lookAhead, more, repaint }) {
  const tapKey = `${key}:tap`;
  const aheadKey = `${key}:ahead`;
  const flying = (k) => boardCache.inflight(k, { ring });
  const reread = () => {
    const rec = boardCache.read(key, { ring });
    if (rec) adopt(rec);
  };
  // Never on a redraw: only a page that has just been shown asks for the one after it.
  const schedule = () => {
    if (navigator.connection?.saveData === true || flying(aheadKey)) return;
    const from = boardCache.read(key, { ring });
    const going = from && lookAhead(from);
    if (!going) return;
    const flight = boardCache.track(aheadKey, going.then((next) => {
      // what it was fetched to follow may have been replaced since (a walk back in time)
      const rec = boardCache.read(key, { ring });
      if (rec && rec.cursor === from.cursor) boardCache.write(key, { ...rec, ...next }, { ring: inForce() });
    }), { ring });
    // Nobody asked for this page, so nobody is told it failed: the tap that wants it
    // asks again, and says so if that fails too.
    flight.then(() => { reread(); more.sync(); }, () => {});
  };
  const tap = async () => {
    const flight = flying(tapKey) || boardCache.track(tapKey, (async () => {
      await flying(aheadKey);
      reread();
      return fetchTap();
    })(), { ring });
    const got = await flight;
    reread();
    holdingRow(repaint);
    schedule();
    return got;
  };
  // a view built in the middle of either
  const join = () => {
    if (flying(tapKey)) more.ask();
    else flying(aheadKey)?.then(() => { reread(); more.sync(); }, () => {});
  };
  return { tap, schedule, join };
}

// One tap's worth, fetched before the tap: null when that much is already kept, when
// there is no further page, or when a tap here is not a number of posts.
function aheadOf(rs, { posts = [], ahead = [], cursor }, fill) {
  const n = pageSize.active();
  if (!cursor || !countsPosts(rs) || ahead.filter(showsOnBoard(posts)).length >= n) return null;
  // Nobody asked for this page. Under a ring most of it may be hidden, so it is one page and
  // not a search for a full tap's worth.
  return fill({ ahead, cursor }, n, lens.posture().ring?.members ? 1 : undefined).then((next) => ({ ahead: [...next.posts, ...next.ahead], cursor: next.cursor }));
}

// What stands under a board: ask for more, wait, hear why not, or learn that this is
// all of it (owner, 2026-12-22). `data-more-state` is idle, busy, failed or end; a
// board that has nothing yet has no control. The button is one element from idle to
// busy, so the focus a keyboard reader left on it is still there; aria-disabled and
// the guard in ask() refuse the second tap, where `disabled` would drop that focus.
function moreControl({ holds, hasMore, fetchMore, label }) {
  const node = el('div', { class: 'more' });
  const button = el('button', { type: 'button', class: 'btn primary' });
  let state = null;
  let short = null; // what a search that stopped short found, until the board is drawn anew
  const show = (next, reason = '') => {
    state = next;
    if (next === null) { delete node.dataset.moreState; node.replaceChildren(); return; }
    node.dataset.moreState = next;
    if (next === 'end') { node.replaceChildren(el('p', { class: 'muted', role: 'status' }, 'That\u2019s everything')); return; }
    button.textContent = { idle: short ?? label(), busy: 'Loading\u2026', failed: 'Retry' }[next];
    if (next === 'busy') button.setAttribute('aria-disabled', 'true'); else button.removeAttribute('aria-disabled');
    if (next === 'failed') node.replaceChildren(el('p', { class: 'more-why', role: 'alert' }, `Could not load more. ${reason}`), button);
    else if (node.lastChild !== button || node.childNodes.length > 1) node.replaceChildren(button);
  };
  const settle = () => show(!holds() ? null : hasMore() ? 'idle' : 'end');
  const ask = () => {
    if (state !== 'idle' && state !== 'failed') return;
    short = null;
    show('busy');
    fetchMore().then((got) => {
      // it looked as far as it will on one tap, and there is further to look
      if (got?.stoppedShort) short = `Found ${got.found || 'none'} — look further?`;
      settle();
    }, (e) => show('failed', e.message));
  };
  button.addEventListener('click', ask);
  // a redraw (a new sort, a font size) is not an answer: a wait or a failure stands
  const sync = () => { if (state !== 'busy' && state !== 'failed') settle(); };
  return { node, ask, sync, drawn: () => { short = null; sync(); } };
}

const langHiddenWords = (n, what, prefs) => `${n} ${what}${n === 1 ? '' : 's'} hidden by your content languages (${prefs.join(', ')}). `;

// One board renderer: applies the window sort and the view mode.
// `hasMore` is whether a further page can be asked for, for the words under a short board;
// `onType` is what choosing a type over Gram's frames does, the same as in the toolbar.
//
// `ringBar` is the board's bar and line (boardRing). What the ring hides reaches nothing but
// the line's second number: not the statistics, not the words under a short board.
function renderBoard(card, loaded, { ringBar, wholeCorpus = false, reelOrigin = null, onNearEnd = null, hasMore = false, onType = rerender } = {}) {
  const view = boardView();
  const mode = viewMode.active();
  const type = typeFilter.active();
  // 3u: the language filter runs BEFORE the window sort, so "Top" ranks what
  // you can actually read. Nothing is hidden silently — the count says so.
  // It still applies when the server ranked (4e): language is a content
  // filter, not an ordering, so it composes with either.
  const prefs = lang.active();
  const isIn = reelOrigin ? () => true : (p) => lens.inRing(p); // a people reel is MADE of the ring
  // 4e: when the SERVER ranked the whole corpus (a /h/ board), the posts arrive
  // already ordered — re-sorting locally would shuffle a ranking we did not
  // compute, and the window has already been applied at the query.
  const sorted = (list) => (wholeCorpus ? list : (mode === 'forum' ? orderTopics : sortWindow)(list, boardSort, boardTimeframe, Date.now()));
  // Posts are grouped before the ring is asked, so what stands together never depends on it.
  const arrange = () => {
    const posts = loaded.filter((p) => !isGone(p.id));
    copiesAgree(posts);
    const readable = prefs.length ? posts.filter((p) => lang.matches(p, prefs)) : posts;
    const topics = mode === 'forum' ? topicsOf(readable, { isGone }) : null;
    const typed = topics ? topics.filter((t) => typeFilter.matches(t.post, type)) : readable.filter((p) => typeFilter.matches(p, type));
    const near = topics ? ringTopics(typed, isIn) : typed.filter(isIn);
    const ordered = sorted(near);
    return { posts: posts.filter(isIn), readable: readable.filter(isIn), topics: topics && ringTopics(topics, isIn), near, ordered,
      count: { shown: ordered.length, of: sorted(typed).length, noun: topics ? 'topic' : 'post' } };
  };
  reelStops.get(card)?.();
  reelStops.delete(card);
  redraws.set(card, () => renderBoard(card, loaded, { ringBar, wholeCorpus, reelOrigin, onNearEnd, hasMore, onType }));
  recounts.set(card, () => ringBar.say(arrange().count));
  card.hidden = false;
  if (!reelOrigin && ringNow().state === 'waiting') { // strangers must not come and go
    card.classList.remove('topics');
    card.replaceChildren(skeleton(4));
    ringBar.say({});
    return;
  }
  const { posts, readable: visible, topics, near: typed, ordered, count } = arrange();
  ringBar.say(count);
  // a post in another language is still there when someone in the reader's quotes it
  const shownAnyway = new Set((topics ?? []).map((t) => t.post.id));
  const read = new Set(visible);
  const hidden = posts.filter((p) => !read.has(p) && !shownAnyway.has(p.id)).length;
  // Count what the reader was SHOWN, which is `visible` and not `posts`. The
  // first version observed before this filter ran, so a post hidden by the
  // language preference still fed the browse list — statistics about reading
  // that included things nobody could read. (Owner asked what "seen" counts;
  // answering it precisely is what found this.)
  //
  // "Seen" still means LOADED ONTO A BOARD YOU OPENED, including below the
  // fold — not scrolled past. Doing it by viewport would need an
  // IntersectionObserver per row, and the copy on /hashtags says "as your
  // boards load" rather than implying otherwise.
  observeTags(visible);
  const few = reelOrigin || !visible.length ? null : typeFilter.fewWords({ type, found: typed.length, loaded: visible.length, more: hasMore });
  const fewNode = () => (few ? [el('div', { class: 'xs muted', style: 'padding:10px', 'data-type-few': '1', role: 'status' }, few)] : []);
  card.classList.toggle('topics', !!topics);
  // Top + a narrow timeframe can legitimately empty the board — say why
  // rather than showing a blank card (the journey caught this).
  if (!wholeCorpus && !ordered.length && typed.length) {
    card.replaceChildren(el('div', { class: 'xs muted', style: 'padding:10px' },
      `Nothing in the loaded posts falls within “${boardTimeframe === 'all' ? 'all time' : boardTimeframe}”. Try a wider timeframe, or load More.`));
    return;
  }
  for (const s of document.querySelectorAll('[data-type-select]')) s.value = type; // the toolbar's and Gram's are one choice
  // View modes (plan 2026-09-14-plan-clips): gram shows the SAME posts
  // as frames instead of rows — the language filter, the window sort and the
  // ring have all applied above this line, so a frame is a row by another
  // layout and never a row the forum would not have shown. The previous
  // reel's observer is disconnected before the next is built.
  if (mode !== 'gram') leaveFullScreen(); // full screen is Gram's (plan 2027-01-01, phase 8)
  if (mode === 'gram') {
    const prev = card.querySelector('.reel');
    const link = (p) => `https://bsky.app/profile/${p.author}/post/${p.id.split('/').pop()}`;
    let items = [];
    const node = reel({ el, posts: ordered, mode, origin: reelOrigin,
      ...(reelOrigin ? { none: hasMore ? 'None from the people asked so far. More asks the next ones.' : 'None from the people asked. Widen your ring, or choose another type.' } : {}),
      tools: el('div', { class: 'reel-tools' }, typeFilter.typeSelect(el, { onPicked: onType }), fullScreenButton()),
      // A labeled frame (the posture said warn) is veiled — the label and a
      // press to show, the media closed behind it — and never autoplays. On a
      // row a miss is a blurred thumbnail; on a frame it would be a screen.
      media: (p) => (p.warnLabels
        ? el('details', { class: 'reel-veil', 'data-warn': p.warnLabels.join(',') },
            el('summary', {}, el('span', { class: 'tag' }, `content warning: ${p.warnLabels.join(', ')}`), ' press to show'),
            gramStage(p))
        : gramStage(p)),
      row: (p) => lensRow(p, 'compact', { inGram: true }),
      // D3: a video's frame on screen plays by itself — muted, the
      // reader's switch permitting, never a labeled one, never before it is on
      // screen — and rests when it leaves. Nothing is fetched for a frame the
      // reader has not reached, and nothing at all with the switch off.
      activate: (p, item) => {
        reelPlaces.set(currentPath(), p.id); // where to come back to (plan 2027-01-01, phase 10)
        if (items.length && item === items[items.length - 1] && onNearEnd) onNearEnd(items.length);
        if (!clipAutoplay.enabled() || p.warnLabels || !p.media?.playlist) return;
        // Not before we know who is reading: the first paint runs while the
        // session is still restoring, and is replaced the moment it lands — a
        // player mounted on that paint is a playlist fetched for nobody
        // (the journey caught it as two loads for one frame, 2026-09-21).
        // "Settled" means the paint will not be replaced by the session landing:
        // the origin has no sign-in, or the manager has answered and — if it
        // answered signed-in — the view has adopted that session (adoptSession
        // resolves the handle first, and repaints when it is done).
        const auth = manager && typeof manager.state === 'function' ? manager.state() : null;
        const settled = manager === 'unavailable' || (auth && auth !== 'unknown' && (auth !== 'signed-in' || !!session));
        // And not while the account settles: the session is set, but the reel on the page is
        // still the guest's until the redraw that ends it (journey, 2026-12-24).
        if (!settled || accountSettling) return;
        const st = item.querySelector('.reel-stage .stage[data-stage="video"]');
        if (st && !st.querySelector('video')) { mountVideo(st, { playlist: p.media.playlist, poster: p.media.thumb, fallback: link(p), muted: !reelSound, inGram: true }); if (reelSound) playReel(st.querySelector('video')); }
        else if (st?.querySelector('video')) playReel(st.querySelector('video'));
      },
      rest: (p, item) => {
        item.querySelector('video')?.pause();
        // YouTube's player takes no word from us: put the picture back
        if (item.querySelector('iframe')) item.querySelector('.reel-stage').replaceChildren(gramStage(p));
      },
    });
    items = [...node.querySelectorAll('.reel-item')];
    if (node._cleanup) reelStops.set(card, node._cleanup);
    // Arriving in a mode lands you ON the reel: the board's head card and
    // sort bar scroll away under the masthead so a frame is the screen (the
    // first capture showed a frame whose row sat below the fold, 2026-09-21).
    // Once, on the first paint as a reel — a repaint after More keeps the
    // reader's place: the frames before the new ones are the same frames, so
    // the same scroll offset shows the same frame.
    // read BEFORE the swap: a detached scroller reports 0 (the first More in a
    // reel snapped the reader back to the first frame, 2026-09-21)
    // Another type is another set of frames: it starts at its first.
    const prevTop = prev ? (prev.dataset.type === type ? prev.scrollTop : 0) : null;
    node.dataset.type = type;
    card.replaceChildren(node, ...fewNode());
    const back = prevTop === null && navKind() === 'pop' ? node.querySelector(`.reel-item[data-post="${CSS.escape(reelPlaces.get(currentPath()) ?? '')}"]`) : null;
    if (prevTop !== null) node.scrollTop = prevTop;
    // Back to a reel lands on the frame the reader left, not its first (O2 in the owner's recording, S2 0:23-0:36)
    else if (back) requestAnimationFrame(() => { (card.querySelector('.reel') ?? node).scrollIntoView({ block: 'start' }); node.scrollTop = back.offsetTop; });
    // The reel on the board by then: a redraw in the same frame has already replaced this one.
    else if (typeof node.scrollIntoView === 'function') requestAnimationFrame(() => (card.querySelector('.reel') ?? node).scrollIntoView({ block: 'start' }));
    return;
  }
  card.replaceChildren(...(topics ? ordered.map((t) => topicNode(t, view)) : ordered.map((p) => lensRow(p, view))), ...fewNode());
  if (hidden > 0) {
    card.append(el('div', { class: 'xs muted', style: 'padding:6px', 'data-lang-hidden': String(hidden) },
      langHiddenWords(hidden, 'post', prefs), el('a', { href: '/me' }, 'change that ›')));
  }
  // v11: the second clause was `boardSort === 'top' && boardTimeframe !== 'all'`,
  // which the first already covers — it read as though "all time" were exempt
  // from the loaded-window caveat, and now that All time walks like every other
  // rung it plainly is not. Same condition, one clause.
  if (!wholeCorpus && boardSort !== 'feed' && ordered.length) {
    card.append(el('div', { class: 'xs muted', style: 'padding:6px' },
      'Sorted within the loaded posts — load More to widen the window.'));
  }
  card.hidden = !card.childNodes.length; // the line has said that none of it is from this ring
}

// 3v: the breadcrumb on a board row is a link people copy, so give it the
// shareable form whenever the registry knows who made the feed.
const feedHrefFor = (slug) => {
  const entry = sources.get(slug);
  return (entry && feedPath({ creator: entry.creator, rkey: entry.slug })) || `/f/${slug}`;
};

// Plan 2026-08-28-1: what a row IS, said above its title. A reply names and
// links the comment it answers — `/p?uri=` opens the thread the conversation
// actually lives in, and the envelope already paid for the author + excerpt. A
// repost says who repeated it, because the row's byline is the ORIGINAL
// author's and without this line the repeat reads as their fresh post.
// In a topic (`under` is the post it stands beneath, null for the topic's own) what it
// answers is said only when that is not right above, and a repost says it as well.
function kindContext(p, under) {
  const inTopic = under !== undefined;
  const answers = p.replyTo?.uri && p.replyTo.uri !== under && (inTopic || p.itemKind === 'reply') ? answersLine(p) : null;
  const near = lens.ringSharer(p); // the reason it is here at all, whichever copy this is
  const reposted = !near && p.itemKind !== 'repost' ? null
    : el('div', { class: 'xs muted repost-context', 'data-repost-context': '1' },
      `⟳ reposted by ${near ?? p.repostBy ? '@' + (near ?? p.repostBy) : '[unknown]'}`);
  return answers && reposted ? el('div', {}, reposted, answers) : answers ?? reposted;
}
function answersLine(p) {
    const who = p.replyTo.author ? `@${p.replyTo.author}` : 'the conversation';
    const cut = p.replyTo.excerpt.length > 90 ? p.replyTo.excerpt.slice(0, 90) + '…' : p.replyTo.excerpt;
    return el('div', { class: 'xs reply-context', 'data-reply-context': p.replyTo.uri },
      '↩ replying to ',
      el('a', { href: `/p?uri=${encodeURIComponent(p.replyTo.uri)}` },
        cut ? `${who}: “${cut}”` : who));
}

// ---- Forum: topics (plan 2026-12-23-plan-formats-and-types) ----
//
// The post people are talking about, one row, and the way to what was said about it. Since plan
// 2027-01-01 (phase 4) a board is its topics alone, as reddit.com is: the owner, 2026-12-30, "we
// should only be seeing kind of top level threads". What the board holds about a topic waits
// behind its opener with the network's best replies, and a topic that is here only because of
// what somebody said about it names them in one line above it.
function topicNode(topic, view) {
  const { post, responses } = topic;
  const said = (p, depth, under) => {
    const row = lensRow(p, 'compact', { under });
    row.classList.add('said');
    row.style.setProperty('--depth', Math.min(depth, 2)); // a phone has room for three levels
    return row;
  };
  return el('article', { class: 'topic', 'data-topic': post.id }, topicWhy(topic), lensRow(post, view, { under: null }),
    el('div', { class: 'topic-said' }, topicReplies(post, responses, said)));
}

// Who brought a topic the board does not hold itself: the ring counts it because of them, and
// with their words behind the opener this line is the reason it is on the page.
function topicWhy({ post, loaded, responses }) {
  if (loaded || !responses.length) return null;
  const people = [...new Set(responses.map((r) => r.post.author).filter(Boolean))];
  const quoted = responses.every((r) => !r.post.replyTo && (r.post.quoted?.uri === post.id || r.post.original?.id === post.id));
  const replied = responses.every((r) => !!r.post.replyTo);
  const who = `@${people[0] ?? 'someone'}`;
  const words = people.length > 1 ? `${who} and ${plural(people.length - 1, 'other')} responded`
    : quoted ? `${who} quoted this` : replied ? `${who} replied` : `${who} responded`;
  return el('div', { class: 'xs muted topic-brought', 'data-topic-why': '1' }, `\u2934 ${words}`);
}

// What the reader opened under a topic, by the topic's uri, for as long as the page lives
// and the rules it was read under hold. { rules, state, posts, why, paint }
const openedReplies = new Map();
// Joined and not encoded: a ring can be thousands of accounts, and every topic asks.
const repliesRules = () => `${session?.did ?? ''} ${!!lens.posture().ring?.opensThreads} ${filteredBy({ ringToo: true })}`;
// A board brings few replies with it (2 topics in 197 on Discover, 2026-12-23), so they are
// asked for one topic at a time, when the reader asks (owner, 2026-12-23). `held` are the
// responses the board itself holds ({ post, depth, under }): a tap shows them first, then the
// network's best replies that are not among them, and asks nothing when they are all of it.
function topicReplies(post, held, said) {
  const host = el('div', {});
  const rules = repliesRules();
  const onBoard = new Set(held.map((r) => r.post.id));
  const heldReplies = held.filter((r) => r.post.replyTo?.uri === post.id).length;
  const count = post.commentCount;
  const thread = () => el('a', { class: 'topic-more', href: `/p?uri=${encodeURIComponent(post.id)}` }, count === 1 ? 'Open the thread ›' : `See all ${plural(count, 'reply', 'replies')} ›`);
  const button = (words, busy = false) => {
    const b = el('button', { type: 'button', class: 'topic-more', 'data-topic-replies': '1', 'data-held': String(held.length), ...(busy ? { 'aria-disabled': 'true' } : {}) }, words);
    if (!busy) b.addEventListener('click', ask);
    return b;
  };
  const heldRows = () => held.filter((r) => !isGone(r.post.id)).map((r) => said(r.post, r.depth, r.under));
  const drawn = () => {
    const rec = openedReplies.get(post.id);
    if (rec?.rules !== rules) {
      if (!count && !held.length) return [];
      return [button(count === 1 ? 'Show 1 reply' : count ? `Show top replies · ${fmtScore(count)}` : `Show ${plural(held.length, 'response')}`)];
    }
    rec.paint = paint;
    if (rec.state === 'busy') return [...heldRows(), button('Loading…', true)];
    if (rec.state === 'gone') return [el('p', { class: 'topic-why', role: 'status' }, 'This post has been deleted.')];
    if (rec.state === 'failed') return [...heldRows(), el('p', { class: 'topic-why', role: 'alert' }, `Could not load the replies. ${rec.why}`), button('Try again')];
    const fresh = rec.posts.filter((p) => !onBoard.has(p.id) && !isGone(p.id)).map((p) => said(p, 0, post.id));
    const rows = [...heldRows(), ...fresh];
    return [...(rows.length ? rows : [el('p', { class: 'topic-why', role: 'status' }, 'No other replies to show here.')]), ...(count ? [thread()] : [])];
  };
  const paint = () => {
    const focused = host.contains(document.activeElement);
    host.replaceChildren(...drawn());
    if (focused) host.querySelector('.topic-more')?.focus({ preventScroll: true });
  };
  const ask = () => {
    const rec = { rules, state: 'busy', posts: [], why: '', paint };
    openedReplies.set(post.id, rec);
    // what the board holds is every reply there is: nothing to ask the network for
    if (heldReplies >= count) { rec.state = 'open'; paint(); return; }
    paint();
    lens.topReplies(post.id, { except: [...onBoard] })
      .then((posts) => Object.assign(rec, { state: 'open', posts }), (e) => {
        if (!e.gone) console.warn('forage: replies refused', e);
        Object.assign(rec, e.gone ? { state: 'gone' } : { state: 'failed', why: e.message });
      })
      .then(() => rec.paint()); // whichever drawing of this topic is on the page by now
  };
  paint();
  return host;
}

// Gram's screen for a post with no picture or video of its own: its words, large, and
// under them the link or the post it quotes.
const isWordsOnly = (p) => typeFilter.typeOf(p) === 'text' && !(p.media?.kind === 'external' && p.media.thumb);
function gramStage(p) {
  if (!isWordsOnly(p)) return mediaNode(p, { inGram: true });
  const long = (p.body || '').length > 140;
  // it scrolls when the words outgrow a small screen, so a keyboard has to reach it
  const node = el('div', { class: 'gram-words', 'data-long': long ? '1' : null, tabindex: long || p.media || p.quoted ? '0' : null },
    el('div', { class: 'gram-page' }, el('div', { class: 'posttext' }, ...headWords(p)),
      p.media ? mediaNode(p) : null, p.quoted ? quotedContext(p.quoted) : null));
  node.addEventListener('click', (e) => { // the words open the thread, as they do on a row
    if (e.target.closest('a, button, video, iframe') || window.getSelection?.()?.toString()) return;
    node.closest('.reel-item')?.querySelector('.actions a.replies')?.click();
  });
  return node;
}
// What a picture's frame has no room to draw: where a link goes, and what a post quotes.
function gramNote(p) {
  if (isWordsOnly(p)) return null;
  const line = (attrs, ...kids) => el('a', { class: 'gram-note', ...attrs }, ...kids);
  if (p.media.kind === 'external') {
    return line({ href: p.media.uri, target: '_blank', rel: 'noopener noreferrer' }, p.media.title || domainOf(p.media.uri), ` · ${domainOf(p.media.uri)} ↗`);
  }
  if (!p.quoted || p.quoted.unavailable) return null;
  return line({ href: `/p?uri=${encodeURIComponent(p.quoted.uri)}` }, `❝ ${p.quoted.authorName || p.quoted.author}: ${p.quoted.excerpt || 'a post'}`);
}

// Compact as old Reddit made for a phone (plan 2027-01-01, phase 6; the owner, 2026-12-30: "I expect
// a compact to look more like this old Reddit but mobile optimized"): a board's own row shows its
// picture, video poster or link image as a thumbnail at the right, and what it quotes as one line.
// It reverses feed-row v1 (2026-08-30, the picture at full size in both densities) by the owner's
// decision D-Q3. Only a board's top rows: the responses under an opener and Gram's row keep theirs.
function thumbNode(p) {
  const m = p.media;
  if (!m) return null;
  const src = m.kind === 'images' ? m.items[0]?.thumb : m.thumb;
  if (!src) return null;
  const badge = m.kind === 'video' || m.kind === 'gif' ? '\u25B6' : m.kind === 'images' && m.items.length > 1 ? String(m.items.length) : null;
  return el('div', { class: 'row-thumb', 'data-thumb-kind': m.kind },
    el('img', { src, alt: m.kind === 'images' ? (m.items[0]?.alt || '') : '', loading: 'lazy', decoding: 'async' }),
    badge ? el('span', { class: 'row-thumb-badge', 'aria-hidden': 'true' }, badge) : null);
}
// a link card's name and host in one line, beside the thumbnail that stands for its picture
function linkLine(m) {
  let host = '';
  try { host = new URL(m.uri).host.replace(/^www\./, ''); } catch { /* not a url we can name */ }
  return el('a', { class: 'xs muted quoted-line', 'data-link-line': '1', href: m.uri, target: '_blank', rel: 'noopener noreferrer' },
    '\u2197 ', m.title || host, m.title && host ? ` \u00B7 ${host}` : '');
}
function quotedLine(card) {
  const gone = deletedUris.has(card.uri) || hiddenUris.has(card.uri) || card.unavailable;
  if (gone) return quotedContext(card); // the words for what happened to it are the card's
  const cut = card.excerpt && card.excerpt.length > 80 ? card.excerpt.slice(0, 80) + '\u2026' : card.excerpt || '';
  return el('a', { class: 'xs muted quoted-line', 'data-quoted-line': '1', href: `/p?uri=${encodeURIComponent(card.uri)}` },
    '\u275D ', `@${card.author}`, cut ? `: ${cut}` : '');
}

// `inGram` is the reel's row (js/ui/reel.js), laid over a frame that already IS the media,
// or the words: it does not say either a second time.
const lensRow = (p, view = 'card', { inGram = false, under } = {}) => {
  // feed-row v1 (2026-08-30): the picture shows in BOTH densities. Compact
  // tightens the row — padding, byline, no body preview, no tag chips — but
  // does not take the post's content out of it. The owner's phone runs the
  // phpBB skin, which prefers compact, and showed a feed with no pictures
  // beside a thread page with them; the 40px title-thumb that stood in for a
  // placeholder-titled compact row went with the rule.
  const showsMedia = !inGram && !!p.media && !p.maskedRemoved;
  // quote-embed (owner, 2026-09-01, on a quote of a video): the row shows what
  // the post QUOTES. Until now p.quoted rendered on the post page alone, so a
  // quote-post's row was the quoter's sentence over nothing — the reader had to
  // open the thread to find out what was being talked about, and the video the
  // post is entirely about never appeared at all. Same rule as feed-row v1's
  // picture: it shows in BOTH densities, because compact tightens a row without
  // taking the post's content out of it, and a quote's content is the quote.
  // Not under the post it quotes: a topic has that right above.
  const showsQuote = !inGram && !!p.quoted && !p.maskedRemoved && p.quoted.uri !== under;
  // old Reddit: a board's own rows (phase 6). Media with no picture to make a thumbnail of keeps its card.
  const thumb = view === 'compact' && !inGram && under == null && showsMedia ? thumbNode(p) : null;
  const threadPath = `/p?uri=${encodeURIComponent(p.id)}`;
  // v13 (E, H): a post's words are TEXT — faceted, so its #tags, links and
  // mentions are live in place (owner: "I don't love how we extract every
  // hashtag and present it under and have it in the original") — and an
  // external post's words are text too; the card under them is the link. A
  // title with no words (the alt-derived one) stays plain.
  const titleNode = p.maskedRemoved ? undefined
    : inGram && (isWordsOnly(p) || p.placeholderTitle || p.titleFromAlt) ? null
    // alt-title (owner, 2026-09-16): with the picture on the row, neither
    // stand-in prints above it — not "[image]", not the alt. bsky.app shows a
    // text-less post as its picture alone (the alt is a corner badge, and the
    // full text lives in the image viewer); until now the alt printed above
    // the picture as if the author had written it, and as a link at that.
    : showsMedia && (p.placeholderTitle || p.titleFromAlt) ? null
    // post-text: the row trims the card's own url too — the row shows the card
    // (bodyNode, below), so the raw url would be printed twice there as well
    : p.body ? el('div', { class: 'posttitle posttext' }, ...headWords(p))
    // a stand-in title on a row that cannot show its media is plain words —
    // never postRow's default anchor, which `.posttitle.posttext a` paints blue
    : p.title ? el('div', { class: 'posttitle posttext', 'data-alt-title': '1' }, p.title)
    : undefined;
  const row = postRow(p, !!session, {
    onVote: lensVote(p),
    onGuest: session ? null : openAuthSheet, // board-cards decision 1: the guest's pill is the door
    href: threadPath,
    permalink: `${location.origin}${threadPath}`, // decision 2: the row's share
    // v13 (E): the row's own ground opens the thread — through the replies LINK's
    // press, so it is a link navigation (scroll to the top, history) and not go()'s
    // popstate, which keeps the scroll the way back/forward must
    open: (wrap) => wrap.querySelector('.actions a.replies')?.click(),
    menuGroups: (row) => lensMenuGroups(row, { kind: 'post', onDeleted: () => {
      // your own post, deleted from its row's ⋯: the row leaves the list in
      // place rather than the whole feed refetching around it
      if (!leaveBoard(row.id)) rerender();
    } }), // 4b
    aboveNode: kindContext(p, under),
    // 3i: never duplicate the text. Card mode carries the media or the link card;
    // compact is dense (the picture stays — feed-row v1). No chip row (v13).
    bodyNode: showsMedia || showsQuote
      ? el('div', { class: 'rowbody' },
        !showsMedia ? null : !thumb ? mediaNode(p) : p.media.kind === 'external' ? linkLine(p.media) : null,
        showsQuote ? (view === 'compact' && !inGram && under == null ? quotedLine(p.quoted) : quotedContext(p.quoted)) : null)
      : inGram ? gramNote(p) : null,
    ...(thumb ? { titleNode: el('div', { class: 'compact-head' }, titleNode ?? el('div', { class: 'posttitle posttext' }), thumb) }
      : titleNode !== undefined ? { titleNode } : {}),
    // a Bluesky post's text is body text, a link post's included (v13)
    textPost: true,
    authorBadge: verifiedBadge(p),
    // feed-row v2: the provider mark, unless the reader switched it off
    ...(providerMark.enabled() ? { provider: providerMark.providerOf(p.author), providerLabel: providerMark.markLabel(providerMark.providerOf(p.author), p.author) } : {}),
    metaExtra: langChip(p),
    // feed-row v7: no feed line under a lens row — the board's own header names
    // it once (v5's `@handle` crumb for author boards went with it)
    feedCrumb: false,
    domainLine: false, // v13 (J): the card carries the host
    compact: view === 'compact',
    // Gram's rail carries Save as well (plan 2027-01-01, phase 2); the forum's row keeps it in ⋯
    ...(inGram ? { saveButton: saveButton(p) } : {}),
  });
  // Gram's comments open in a sheet over the frame (plan 2027-01-01, phase 9). The replies link is the one door:
  // the rail's button, a tap on the words and the row's ground all press it. A modified click still opens /p.
  if (inGram) row.querySelector('.actions a.replies')?.addEventListener('click', (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    openThreadSheet(p);
  });
  return row;
};

// 3u: name the language when the post declared one you do not read. With no
// preference stored the browser's language stands in, so a mixed board is
// legible before anyone has chosen anything.
function langChip(p) {
  const code = lang.annotate(p, lang.active(), typeof navigator !== 'undefined' ? navigator.language : null);
  return code ? el('span', { class: 'chip lang-chip', 'data-lang-chip': code, title: `This post declares its language as ${code}` }, code) : null;
}

// board-cards decision 6: the rail — the guest's sign-in card first, then
// Trending last (the home page draws Trending in its column and passes
// trending: false). One order, so seven views cannot each invent one.
//
// v11 (owner, 2026-09-01: "remove this duplicate box on the right"): the Feeds
// card is GONE. It listed exactly what the left nav's Feeds section lists — the
// curated boards for a guest, your saved feeds signed in — and its "browse ›"
// pointed where the nav's "Browse all feeds" already points. Two lists of one
// thing, side by side, is a question about which one is authoritative.
//
// feed-index Phase 4 (owner, 2026-09-04: "a couple of user choosable
// panels"): the rail is the reader's ORDERED
// LIST of panels (js/rail.js) — the sign-in card for a guest, then Trending. A view
// that draws Trending in its own column passes trending: false and it steps aside.
function lensRail({ trending = true } = {}) {
  const draw = { trending: () => (trending ? trendingRail() : null), signin: () => (session ? null : sessionCard()) };
  return rail.panels().map((id) => draw[id]?.()).filter(Boolean);
}

function sessionCard() {
  if (manager === null) { bootAuth(); return el('div', { class: 'card' }, el('div', { class: 'xs muted' }, 'Connecting sign-in…')); }
  if (manager === 'unavailable') {
    return el('div', { class: 'card' },
      el('div', { class: 'small' }, 'Read-only on this origin'),
      el('div', { class: 'xs muted' }, 'Sign in with Bluesky works on forage.fyi and localhost (the OAuth client is origin-bound).'));
  }
  if (manager.state && (manager.state() === 'unknown')) {
    return el('div', { class: 'card' }, el('div', { class: 'xs muted' }, 'Restoring your session…'));
  }
  if (session) {
    const out = el('button', { class: 'btn sm' }, 'Sign out');
    out.addEventListener('click', async () => {
      try { await manager.signOut(); } catch (e) { toast(e.message, 'err'); }
      session = null;
      lens = newLens({ hiddenUris });
      savedFeedUris.clear();
      pinnedFeedUris.clear();
      savedFeedsPromise = null; publishedMixesPromise = null;
      // (the new lens above has no ring memory — the graph belongs to the
      // account that just left)
      toast('Signed out.', 'ok');
      rerender();
    });
    return el('div', { class: 'card' },
      el('div', { class: 'row spread' },
        el('div', { class: 'small' }, `Signed in as @${session.handle}`), out),
      el('div', { class: 'xs muted' }, 'Your Bluesky session (OAuth) — it survives reloads and refreshes itself.'));
  }
  if (manager.state && manager.state() === 'pending') {
    return el('div', { class: 'card' }, el('div', { class: 'small' }, 'Finishing sign-in…'),
      el('div', { class: 'xs muted' }, 'Completing the Bluesky authorization redirect.'));
  }
  // Owner, 2026-12-22: the masthead's button asked for nothing and this one
  // refused until a handle was typed. A provider start is server-first
  // (croft-pwa/docs/DESIGN.md, flow rule 5): Bluesky's own page asks who you
  // are, and a handle is only ever needed for a provider that is not on a list —
  // which is the second button's sheet, opened at that field.
  const btn = el('button', { type: 'button', class: 'btn primary sm' }, 'Sign in with Bluesky');
  btn.addEventListener('click', () => startDirectSignIn());
  // 4l (owner, 2026-08-27): the sheet's entry point lives HERE rather than on
  // the masthead. The masthead keeps the one-tap Bluesky path settled back in
  // 3i ("launch OAuth DIRECTLY"), and reversing that six phases later needed a
  // better reason than symmetry. This card renders on every signed-out surface,
  // so a visitor whose server is not Bluesky stops depending on a hero that
  // exists on one page and can be dismissed forever.
  const more = el('button', { type: 'button', class: 'btn sm sheet-open', 'data-open-auth-sheet': '1' },
    'Another provider');
  more.addEventListener('click', () => openAuthSheet({ other: true }));
  // The words are the owner's, verbatim (2026-12-22).
  return el('div', { class: 'card', 'data-signin-card': '1' },
    el('h2', {}, 'Sign in'),
    el('div', { class: 'xs muted', style: 'margin-bottom:6px' },
      "You sign in on your atmo provider's own page — your password never touches Forage. Unlocks your saved feeds, Following, and search."),
    el('div', { class: 'row wrap', style: 'gap:6px' }, btn, more));
}

// The ring dial, then the five nav rows, then five addresses — all three are
// gone. The ring is a display SCOPE now (js/ring-scope.js): one pill in the
// left nav, and what it changes is the contents of whatever board you are
// already on rather than which board that is. `activeRing` was page-lifetime
// state, then a URL segment; it is a device-local preference, and the board you
// are on is still shareable, reloadable and remembered — by its own slug.

// The left nav. Curated rows for a guest, the reader's saved feeds once they
// land — and it keeps the curated rows rather than emptying if that fetch
// fails.
export function lensNav(current) {
  const guestFeeds = CURATED.filter((c) => c.inNav !== false).map((c) => ({ slug: c.slug, title: c.title }));
  // The nav reads the published mixes from the CACHE and never fetches them:
  // every hermetic journey pins zero unrouted reads, and a sidebar that opens
  // a network read on every page is exactly the thing they exist to catch
  // (six workflows went red the first time this fetched here, 2026-09-08).
  // The read happens once per session on the first mix surface — and the
  // door is /m/home, so for a signed-in reader that is the first page.
  const mixesNow = () => (session ? mixesPds.effectiveMixes(session?.did) : []);
  const host = el('div', { 'data-navhost': '1' },
    navTree({ el, session, feeds: guestFeeds, tags: effectiveTags(session?.did), current, mixes: mixesNow() }));
  if (session) {
    ensureSavedFeeds().then((feeds) => {
      if (!session) return;
      host.replaceChildren(navTree({ el, session, current, tags: effectiveTags(session?.did), mixes: mixesNow(),
        feeds: feeds.map((f) => ({ slug: f.slug, title: f.title, maker: f.creator,
          href: feedPath({ creator: f.creator, rkey: f.slug }) || `/f/${f.slug}` })) }));
    }).catch(() => { /* the nav keeps the curated rows rather than emptying */ });
  }
  return host;
}

// Which nav row is current, from the path alone — so the marker cannot drift
// from the address bar.
// currentBoardId / landingPath survive the ring boards; the rungs do not.
// /r/<rung> and its merged fan-out board were retired on 2026-09-03 (the ring
// became a display scope), so a board id is now a feed slug or a hashtag and
// never a rung.
export function currentBoardId(path) {
  const m = /^\/m\/([^/?]+)/.exec(path);
  if (m) return `mix-${decodeURIComponent(m[1])}`;
  if (path === '/mixes' || path.startsWith('/mixes/')) return 'mixes';
  const h = /^\/h\/([^/?]+)/.exec(path);
  if (h) return `tag-${decodeURIComponent(h[1])}`;
  const f = /^\/f\/([^/?]+)/.exec(path);
  if (f) return decodeURIComponent(f[1]);
  if (path === '/feeds') return 'feeds';
  if (path === '/trending') return DIRECTORY;
  if (path === '/usage') return 'usage';
  if (path.startsWith('/hashtags')) return 'hashtags';
  return DIRECTORY;
}

// V5: where `/` lands, as a PATH, for the route handler to redirect to. It
// lives here because it needs the session, and it returns a path rather than
// performing the navigation because a view that redirects itself is a view
// that cannot be rendered — which is exactly what the first attempt did.
//
// A completed sign-in goes back to the page it was started from, once. Only a
// boot that arrived as a callback sets `returnTo`: a visit that starts at `/`
// lands by the rule, whatever an abandoned sign-in left behind.
let returnTo = null;
export function landingPath() {
  if (session && returnTo) {
    const path = returnTo;
    returnTo = null;
    return path;
  }
  const landing = landingBoard({ signedIn: !!session, stored: lastBoard(), registered: (slug) => sources.has(slug) });
  if (landing === DIRECTORY) return null;
  return boardPath(landing);
}

export function lensHomeView() {
  const main = el('div', {},
    // The hero comes FIRST and outside the <h1>: it is the front door, and a
    // door behind the sign is not a door. Home only (owner) — a hero on every
    // board would be an ad rather than a welcome.
    !session && !heroDismissed() ? heroCard() : null,
    el('h1', {}, 'The Lens'),
    trendingRail(),
    el('div', { class: 'card' },
      el('p', { class: 'small' },
        'Your Bluesky, shaped as a forum: feeds are the boards, threads are threads, and a like here is a real like on Bluesky — the arrow promotes a post rather than reacting to it. Signed out, the lens is read-only.'),
      // It stated a limitation without naming one thing you would gain. The
      // controls a guest cannot use are ABSENT rather than dangled, so this is
      // where the answer to "what would an account get me" actually lives —
      // once, in prose, instead of six muted nags across every surface.
      ...(session ? [] : [el('p', { class: 'small', 'data-account-adds': '1' },
        'With an account you get your own ring — following, mutuals, and one step past them — plus joining and favouriting feeds, liking posts, and posting and replying. Forage has no accounts of its own; you bring one from Bluesky or any other atmo provider.')]),
      el('div', { class: 'row wrap', style: 'gap:6px' },
        ...(session ? [] : [chip('guest search: needs sign-in (DL-014)', 'searchPosts is 403 unauthenticated — probe-verified')]),
        chip('saves: deferred (DL-015)', 'Bookmarks are not public API surface yet'))),
    el('div', { class: 'card' },
      el('h2', {}, 'Browse'),
      el('div', { class: 'stack' },
        ...CURATED.map((c) => el('div', {}, el('a', { href: `/f/${c.slug}` }, `f/${sourceLabel(c)}`), el('span', { class: 'xs muted' }, ` — ${c.kind}`))))));
  return { main, side: el('div', { class: 'side' }, ...lensRail({ trending: false })) };
}

// 3v: /f/ has two shapes. A creator-qualified path (/f/@handle/rkey) is the
// SHAREABLE one and resolves cold — handle → did → feed — so a stranger with
// the link gets the board. A bare slug still works for in-session navigation
// and for every link already shared, but it cannot resolve cold: an rkey has
// no did, and nothing resolves one without a repo.
export function lensFeedView(params) {
  const route = parseFeedRoute(params);
  if (route.kind === 'slug') {
    const entry = sources.get(route.slug);
    if (!entry) {
      return { main: emptyState('Unknown feed',
        'This link is missing the feed’s creator, so it only works while browsing. Open Discover and find it by name — the link from there can be shared.',
        el('a', { class: 'btn primary', href: '/feeds' }, 'Browse feeds')), side: null };
    }
    return feedBoardView(entry);
  }

  // An address this page has already resolved — or that Trending handed out, uri
  // and all — is an ordinary board: drawn in this turn, under its own key, so
  // Back restores it and a redraw asks nobody who made it.
  const id = qualifiedId({ creator: route.handle, rkey: route.rkey });
  // (While the address is being resolved it is not known yet, even if the Trending
  // panel beside it has just registered the same feed: the answer is on its way.)
  const known = resolving.has(id) ? null : sources.get(id);
  if (known) {
    const info = justResolved.get(id);
    if (!accountSettling) justResolved.delete(id); // a board still waiting has not used it
    return feedBoardView(known, info);
  }

  const host = el('div', {}, skeleton(6));
  const side = el('div', { class: 'side' }, ...lensRail());
  resolveOnce(id, route)
    // Hidden is the account's answer and is never kept: moderation settings load
    // after the session does, so the next draw must ask again.
    .then((info) => { if (info.hidden) host.replaceChildren(hiddenFeedState()); })
    .catch((e) => host.replaceChildren(emptyState('Could not open that feed',
      `@${route.handle} / ${route.rkey} — ${e.message}`, el('a', { class: 'btn', href: '/feeds' }, 'Browse feeds'))));
  return { main: host, side };
}

// Resolving a cold address, once however many draws are waiting on it: render()
// runs on every store change, and each run would otherwise ask again. When the
// answer lands the feed is registered under the address AS TYPED (a did, or a
// handle since renamed) and the page redrawn, now as an ordinary board. The
// answer itself is lent to that one draw and dropped — a later fetch asks again,
// under the moderation settings of its day.
const resolving = new Map();
const justResolved = new Map();
function resolveOnce(id, { handle, rkey }) {
  if (resolving.has(id)) return resolving.get(id);
  const flight = lens.resolveFeed({ handle, rkey });
  resolving.set(id, flight);
  flight.then((info) => {
    resolving.delete(id);
    if (info.hidden) return;
    const entry = { slug: rkey, humanSlug: slugifyFeedName(info.title), title: info.title,
      kind: 'feed', creator: info.creator, source: { kind: 'feed', uri: info.uri } };
    registerSource(entry);
    sources.set(id, entry);
    justResolved.set(id, info);
    rerender();
  }, () => resolving.delete(id));
  return flight;
}

const hiddenFeedState = () => emptyState('This feed is hidden by your moderation settings',
  'It carries an adult content label and your Bluesky account has adult content turned off. Forage mirrors that setting and adds no switch of its own — change it in your Bluesky settings if you want it back.');

// Where a reel's frames come from (plan 2026-09-14-plan-clips, D1 (a)). A feed or a hashtag
// is its own posts, through the ring like its rows. Following and a mix, at a people-scope,
// are the scope's people: lens.reel() fans out over them. Null means "the board is the
// reel": also for All and Text, which nobody's author feed can be asked for whole (plan
// 2026-12-23, phase 3).
function reelScopeFor(feedKind) {
  const type = typeFilter.active();
  if (viewMode.active() !== 'gram' || !session || !(type in REEL_FILTER) || ['feed', 'hashtag'].includes(feedKind)) return null;
  const scope = ringScope.scope();
  return scope === 'world' ? null : { type, scope };
}
const sameReel = (kind, rs) => JSON.stringify(reelScopeFor(kind)) === JSON.stringify(rs);
// So a new type can mean other people's posts, and then the board is built again.
const afterType = (kind, rs, repaint) => () => (sameReel(kind, rs) ? repaint() : rerender());
// the count line's source sentence is js/reel-plan.js's originWords — pure,
// unit-tested, and the one place the +1 cap is said out loud. Phase 6 adds where
// the frames were READ from and whether their counts are known: a page from the
// data servers says so, and says when the network's view did not answer.
function reelOriginLine(rs, m) {
  const via = m.via === 'pds' || m.via === 'mixed' ? ' · from their data servers' : '';
  const counts = m.via && m.via !== 'appview' && m.hydrated === false ? ' · no counts or labels: the network\u2019s view did not answer' : '';
  return originWords({ scope: rs.scope, total: m.total, pool: m.pool }) + via + counts;
}
// One fetch shape for both roads: a page of the board, or a wave of the reel.
function reelPage(rs, { cursor = null, title = null } = {}) {
  return lens.reel(rs.type, rs.scope, { cursor, known: [...mediaPosters.known(rs.type)], title })
    .then((r) => { if (r.posters.length) mediaPosters.remember(rs.type, r.posters); return r; });
}

function feedBoardView(entry, preInfo) {
  const main = el('div', {});
  const rs = reelScopeFor(entry.source.kind);
  let reelMembers = { total: 0, pool: 0 };
  // Remember this board as the one to come back to. The only writer of the
  // last-board memory left with the ring boards on 2026-09-03, so `/` has
  // landed on Following for everyone since; a mix board remembers itself the
  // same way (plan 2026-09-08, D5: a returning reader keeps their last board).
  // Kept as an address that opens in a page which has never met the feed, and
  // for a signed-in reader only: a guest lands on the directory whatever is
  // stored, and theirs would become the next sign-in's landing.
  if (session) setLastBoard((entry.source.kind === 'feed' && qualifiedId({ creator: entry.creator, rkey: entry.slug })) || entry.slug);
  const allPosts = [];
  let nextCursor = null;
  let ahead = []; // fetched and not yet shown (js/board-buffer.js)
  // phases 0/2/4: what this board was showing when you left it. Read BEFORE
  // anything is drawn, because a hit paints synchronously and a miss must not
  // have drawn a skeleton it is about to replace.
  // a reel over the scope's people is a different board from the feed's rows,
  // so it remembers itself under its own key (and forgets with the scope)
  const cacheKey = rs ? `${boardCache.keyOf(entry)}:reel:${rs.type}:${rs.scope}` : boardCache.keyOf(entry);
  const ring = filteredBy();
  const ringBar = boardRing({ says: !rs, rebuilds: () => !sameReel(entry.source.kind, rs), redraw: () => { if (card.isConnected) { repaint(); announce(); } } });
  const cached = boardCache.read(cacheKey, { ring });
  let lastInfo = cached?.info ?? null;
  const fetchPage = (cursor) => (rs ? reelPage(rs, { cursor, title: entry.title }) : lens.feed(entry.source, { title: entry.title, cursor }));
  // read off the RESULT (and kept in the record), never set in a fetch's .then:
  // render() can rebuild this view while the first fetch is in flight, and the
  // rebuilt view shares the promise but not the closure that would have set it
  const takeMembers = (r) => { if (rs && Number.isInteger(r?.members)) reelMembers = { total: r.members, pool: r.pool ?? r.members, via: r.via, hydrated: r.hydrated }; };
  reelMembers = cached?.members ?? { total: 0, pool: 0 };
  const remember = () => boardCache.write(cacheKey,
    { posts: allPosts.slice(), ahead, cursor: nextCursor, info: lastInfo, at: Date.now(), ring, ...(rs ? { members: reelMembers } : {}) }, { ring: filteredBy() });
  const card = el('div', { class: 'card' });
  const more = moreControl({
    label: () => moreLabel(rs),
    holds: () => (allPosts.length > 0 && ringNow().state !== 'waiting') || !!rs, // a ring's people are asked a few at a time, and the first few may have none
    hasMore: () => !!nextCursor || ahead.length > 0,
    fetchMore: () => paged.tap(),
  });
  const paged = pagedBoard({
    key: cacheKey, ring, inForce: () => filteredBy(), more, repaint: () => repaint(),
    adopt: (rec) => { allPosts.splice(0, Infinity, ...rec.posts); ahead = rec.ahead ?? []; nextCursor = rec.cursor ?? null; reelMembers = rec.members ?? reelMembers; },
    lookAhead: (rec) => aheadOf(rs, rec, (from, n, maxFetches) => boardBuffer.fill(from, { fetchNext: fetchPage, isShowable: showsOnBoard(allPosts), n, maxFetches })),
    fetchTap: async () => {
      let next;
      if (countsPosts(rs)) {
        next = await boardBuffer.fill({ ahead, cursor: nextCursor }, { fetchNext: fetchPage, isShowable: showsOnBoard(allPosts), n: pageSize.active() });
      } else {
        // no number was promised: whatever is kept, and one page
        const page = nextCursor ? await fetchPage(nextCursor) : { posts: [], cursor: null };
        takeMembers(page);
        next = { posts: [...ahead, ...page.posts], ahead: [], cursor: page.cursor || null };
      }
      allPosts.push(...next.posts);
      ahead = next.ahead;
      nextCursor = next.cursor;
      remember();
      return next;
    },
  });
  const askAtEnd = nearEnd(() => more.ask());
  const onType = afterType(entry.source.kind, rs, () => repaint());
  const repaint = () => {
    renderBoard(card, allPosts, { ringBar, reelOrigin: rs ? reelOriginLine(rs, reelMembers) : null,
      // backpressure: reaching the last frame is the ask for the next wave
      onNearEnd: askAtEnd, hasMore: !!nextCursor || ahead.length > 0, onType });
    more.drawn();
  };
  const headerHost = el('div', {});
  // feed-position Phase 5: what changed while you were gone. The check reads
  // page one and counts what sits ABOVE the top post the reader is holding —
  // it never writes into the board. Accepting is the press (D6): restoring is
  // automatic, refreshing is a press.
  //
  // Deliberately independent of Phases 0–4: the count needs only "is there
  // anything newer than allPosts[0]", not the board record, so this ships and
  // is judged on its own.
  let pending = [];
  // Only posts the board would show are news; the rest wait with them for a wider ring.
  const newsCount = () => pending.filter(showsOnBoard(allPosts)).length;
  const announce = () => { const n = newsCount(); refresh.setState(n ? 'news' : 'rest', n); };
  const refresh = refreshControl({
    onRefresh: () => {
      if (newsCount()) {
        allPosts.unshift(...pending);
        pending = [];
        refresh.setState('rest');
        repaint();
        remember();
        window.scrollTo(0, 0);
        return;
      }
      refresh.setState('busy');
      checkForNew().finally(announce);
    },
  });
  const checkForNew = () => {
    if (rs) return Promise.resolve(); // a reel has no "newer than the top" — its top is a deal
    const top = allPosts[0]?.id;
    return lens.feed(entry.source, { title: entry.title })
      .then((f) => {
        const known = new Set(allPosts.map((p) => p.id));
        // what is ABOVE the post the reader is holding — a post further down
        // that we simply never paged to is not news, it is depth
        const idx = f.posts.findIndex((p) => p.id === top);
        const fresh = (idx === -1 ? f.posts : f.posts.slice(0, idx)).filter((p) => !known.has(p.id));
        pending = fresh;
        announce();
      })
      .catch(() => refresh.setState('rest'));
  };
  // The deterministic seam the mock captures and the parity claims drive, in
  // the shape js/auth/session.js already uses for its fake manager. A timer
  // would make both of them wait on a clock they cannot see.
  window.__forageCheckForNew = checkForNew;
  // 4f: a /f/ board has no server window (DL-032), so "Top · this week" widens
  // by paging backwards on a budget and then says which of the three ways it
  // ended. The note is part of the answer, not decoration.
  const deepNote = el('div', { class: 'xs muted', style: 'padding:6px', 'data-deepen': '1' });
  let deepening = false;
  // v11 (owner, 2026-09-01), two changes to WHEN this runs:
  //
  // - "All time" walks. It used to be the one window that returned here without
  //   widening, so it ranked whatever the previous choice happened to have
  //   loaded — measured: 210 posts where "this year" ranked 240. A rung that
  //   promises the most and delivers the least inverts the whole ladder, which
  //   is the incoherence the owner was looking at. Infinity as the target means
  //   the walk never "covers"; it ends on the budget or on the feed running out,
  //   and says which.
  // - Hot walks too. From applies to Hot and Top alike (decision 9) and means
  //   the same window in both, so widening one and not the other made
  //   "Hot · today" and "Top · today" two different promises under one control.
  const WINDOWED = ['hot', 'top'];
  const deepen = () => {
    if (rs || deepening || !WINDOWED.includes(boardSort)) { deepNote.replaceChildren(''); return; }
    const hours = { day: 24, week: 168, month: 720, year: 8760, all: Infinity }[boardTimeframe];
    const span = boardTimeframe === 'all' ? 'as far back as it goes' : `the last ${boardTimeframe}`;
    deepening = true;
    deepNote.replaceChildren(`Widening to ${span}…`);
    lens.deepen(entry.source, { toHours: hours, nowMs: Date.now() })
      .then((out) => {
        allPosts.length = 0;
        allPosts.push(...out.posts);
        nextCursor = out.cursor || null;
        ahead = []; // the walk started again from the top and holds these itself
        repaint();
        remember();
        deepNote.replaceChildren(
          out.outcome === 'covered'
            ? `Ranked every post this feed served in the last ${boardTimeframe} (${out.pages} page${out.pages === 1 ? '' : 's'}).`
            : out.outcome === 'exhausted'
              ? `This feed only goes back ${out.reachedHours}h — that is everything it has, ranked.`
              : boardTimeframe === 'all'
                ? `Ranked the last ${out.reachedHours}h — as far back as this feed lets us page.`
                : `This feed posts faster than we can page: ranked the last ${out.reachedHours}h of it, not the whole ${boardTimeframe}.`);
      })
      .catch((e) => deepNote.replaceChildren(`Could not widen the window: ${e.message}`))
      .finally(() => { deepening = false; });
  };
  // 4a: for a FEED source the card is also the moderation gate — an
  // adult-labelled generator must not paint its board when the account (or a
  // guest, who has no preferences to mirror) has adult content off. Both reads
  // fly in parallel and the paint waits on the pair, so the gate costs latency
  // = max(info, feed), never sum, and there is no flash of gated content.
  const isFeedSource = entry.source.kind === 'feed' && !!entry.source.uri;
  // Asked only when a board is really being fetched: a redraw reads the record or
  // joins the flight already in the air, and both carry the answer.
  const infoReady = () => (isFeedSource
    // 3v: a cold resolve already fetched this — do not ask twice
    ? Promise.all([preInfo ? Promise.resolve(preInfo) : lens.feedInfo(entry.source.uri), ensureSavedFeeds()])
        .then(([info]) => info)
        .catch(() => null)   // the board still works without its card
    : Promise.resolve(null));
  // ONE paint, reached from a record or from the network. It must be callable
  // synchronously: `render()` is the popstate handler, and the browser applies
  // the saved offset after that handler returns and before the next frame — so
  // a board that is still fetching when it returns has already lost the reader's
  // place, in every engine (measured chromium/webkit/firefox 2026-09-01).
  const paint = (info) => {
    lastInfo = info ?? lastInfo;
    if (lastInfo) headerHost.replaceChildren(feedHeaderCard(lastInfo));
    main.replaceChildren(
      ringBar.bar,
      el('div', { class: 'row spread wrap' },
        // 4h: `info` is the network's answer and is already resolved here —
        // reaching past it for the registry string is how a retired name shipped.
        el('h1', {}, lastInfo?.title || entry.title)), // the DL chips are gone (feed-row v4)
      headerHost,
      // this board widens by walking, so it offers what a walk can tell apart
      boardToolbar(() => { repaint(); deepen(); }, { timeframes: WALK_TIMEFRAMES, refresh, onType }),
      ringBar.line,
      allPosts.length || rs ? card : emptyState('Nothing here', 'This source returned no posts.'),
      deepNote,
      more.node);
    repaint();
    // the pill follows the reader only once the bar is on the page to watch
    const stop = refresh.watch();
    main._cleanup = () => { stop(); if (window.__forageCheckForNew === checkForNew) delete window.__forageCheckForNew; };
  };

  if (cached) {
    // Phase 0/2: a rebuild or a Back asks the record, not the network. This is
    // also why arriving at a board no longer costs four fetches — `render()`
    // runs on every store change and each run used to re-fetch.
    allPosts.push(...cached.posts);
    nextCursor = cached.cursor ?? null;
    ahead = cached.ahead ?? [];
    paint(cached.info);
    usage.shown('board', main);
    paged.join();
    // On return to board (owner, 2026-09-02, choosing among three candidate
    // triggers). A cache hit means you have been here before, so this mount is
    // either Back out of a post or a walk back to a board you were reading —
    // both are the moment "what did I miss" has an answer.
    //
    // Keyed on ARRIVING, not on mounting: render() re-runs on every store change
    // and each run hits the cache, so a check keyed on the mount would ask the
    // network on a timer nobody chose. It costs one page-one request per return
    // and cannot move the reader — checkForNew only counts and announces.
    if (navKind() !== 'rerender') checkForNew();
  } else {
    main.append(
      ringBar.bar,
      el('div', { class: 'row spread wrap' }, el('h1', {}, entry.title)),
      ringBar.line,
      skeleton(6));
    if (!accountSettling) {
      const flight = boardCache.inflight(cacheKey, { ring })
        || boardCache.track(cacheKey, Promise.all([infoReady(), fetchPage(null)]), { ring });
      flight.then(([info, f]) => {
        if (info?.hidden) {
          main.replaceChildren(hiddenFeedState());
          return;
        }
        takeMembers(f);
        allPosts.push(...f.posts);
        nextCursor = f.cursor || null;
        paint(info);
        remember();
        paged.schedule();
      }).catch((e) => main.replaceChildren(emptyState('Lens fetch failed', e.message)))
        .finally(() => usage.shown('board', main));
    }
  }
  // the board's identity travels with the view, so main.js can ask scroll memory
  // where this board was without needing to know what a board is
  return { main, side: el('div', { class: 'side' }, ...lensRail()), boardKey: cacheKey };
}

// 3e/3q: a quote-response rendered as thread continuation. 3q gives it a left
// WALL — quoted material, the same grammar the feed blurb uses — so it reads
// as a top-level thread ON the post rather than blending into the replies
// below it (which carry the green collapse gutter instead). The ❝ marker keeps
// the distinction in words; the node still opens as its own thread, because
// the conversation genuinely branched into a new room.
// Phase 9 (plan 2026-08-29 post-and-thread, decision 5): a quote-response
// renders THROUGH commentNode — avatar column, byline, vote stack, the same
// action row — with a wall on its outer edge and two additions: the byline
// says "⟳ quoted this", and the action row carries a Repost glyph (O6: a real
// write, 4a-iii). No tint, no "open its thread" (the ⋯ has Open on bsky.app).
// ---- Mixes (plan 2026-09-08) ----
//
// The published half is read once per session (mixes-on-the-pds, Phase 4):
// a mix saved to the PDS from another device is a row here without a visit
// to the Mixes page. A failed read leaves the cache's last set in force.
function ensurePublishedMixes() {
  if (!session?.did) return Promise.resolve(null);
  if (!publishedMixesPromise) publishedMixesPromise = mixesPds.refreshPublished(lens, session.did).catch(() => null);
  return publishedMixesPromise;
}
export function forgetPublishedMixes() { publishedMixesPromise = null; }
//
// The reader's subscriptions, in the shape js/mixes.js takes: the saved feeds
// as lens.feeds() returns them (timeline included) and the effective tags.
// Resolved here, in the view, so the model never reaches for a session.
function readerSubscriptions() {
  if (!session) return Promise.resolve([]);
  return ensureSavedFeeds().then((feeds) => mixesModel.subscriptions({
    feeds: feeds.map((f) => ({ kind: f.kind, uri: f.id, title: f.title, slug: f.slug })),
    tags: effectiveTags(session?.did),
  }));
}

const mixInfoLine = ({ sourceCount, failures, sort }) => {
  const parts = [`${sourceCount} source${sourceCount === 1 ? '' : 's'}`];
  if (failures.length) parts.push(`${failures.length} of ${sourceCount} did not answer — ${failures.map((f) => f.title).join(', ')}`);
  if (sort === 'new') parts.push('New ignores weights');
  return el('div', { class: 'xs muted', style: 'padding:0 6px 6px', 'data-mix-info': '1' }, parts.join(' · '));
};

// /m/<slug> — the board. One request per enabled row, dealt; the toolbar's
// other sorts read the row weight (D1). "More" pages only the rows that still
// have a cursor and re-deals the whole set, so the top of the board never
// moves under the reader.
export function lensMixView(params) {
  const slug = decodeURIComponent(params.slug || '');
  const meta = mixesPds.effectiveMixes(session?.did).find((m) => m.slug === slug);
  if (!session && sessionIdentity() === 'connecting') return { main: el('div', { 'data-settling': '1', role: 'status', 'aria-label': 'Signing you in' }, skeleton(6)), side: null };
  if (!session) {
    return { main: emptyState('Mixes need an account', 'A mix is made of the feeds and hashtags you subscribed to, so it needs you signed in.'), side: null };
  }
  if (!meta) {
    return { main: emptyState('No such mix', `There is no mix called “${slug}” on this device.`,
      el('a', { class: 'btn primary', href: '/mixes' }, 'Your mixes')), side: null };
  }
  setLastBoard(`m/${slug}`);
  const main = el('div', {});
  const rs = reelScopeFor('mix');
  let reelMembers = { total: 0, pool: 0 };
  const cacheKey = rs ? `mix:${slug}:reel:${rs.type}:${rs.scope}` : `mix:${slug}`;
  const ring = filteredBy();
  const ringBar = boardRing({ says: !rs, rebuilds: () => !sameReel('mix', rs), redraw: () => { if (card.isConnected) repaint(); } });
  // a redraw or a Back shows what was loaded; following a link to the mix asks again
  const cached = ['pop', 'rerender'].includes(navKind()) ? boardCache.read(cacheKey, { ring }) : null;
  // where each source left off; a people reel keeps its one cursor here as { reel }
  let cursors = {};
  let failures = [];
  let rows = [];
  let rowsReady = Promise.resolve();
  let allPosts = [];
  let ahead = []; // fetched and not yet shown (js/board-buffer.js)
  const remember = () => boardCache.write(cacheKey, {
    posts: allPosts.slice(), ahead, cursor: cursors, at: Date.now(),
    info: { failures, rowCount: rows.length, members: reelMembers }, ring,
  }, { ring: filteredBy() });
  const takeWave = (r) => { // a wave, not a deal of sources: append, keep the one cursor
    allPosts = [...allPosts, ...r.posts];
    cursors = r.cursor ? { reel: r.cursor } : {};
    failures = r.failures.map((f) => ({ id: f.did, title: f.did, error: f.error }));
    reelMembers = { total: r.members, pool: r.pool ?? r.members, via: r.via, hydrated: r.hydrated };
  };
  const nextWave = () => reelPage(rs, { cursor: cursors.reel || null, title: meta.name });
  const orNull = (map) => (Object.keys(map).length ? map : null);
  // One tap's reading of the sources. Each refill is dealt by itself and follows what is
  // on the board: dealing the whole set again gives a source that had run dry its turns
  // back, above the reader. A source that does not answer keeps its place and sits out
  // the rest of this tap: without its cursor it would read as one that had run out, and
  // the board would say "everything". When none answers at all, there is no page.
  const pager = () => {
    const held = new Set([...allPosts, ...ahead].map((p) => p.id));
    const waiting = {};
    let silent = failures;
    let first = true;
    return {
      waiting, silent: () => silent,
      fetchNext: async (at) => {
        const page = await lens.mix(rows, { slug, name: meta.name, cursors: at || {} });
        if (first && page.sources.length && page.sources.every((src) => !src.ok)) {
          throw new Error(page.failures.map((f) => `${f.title}: ${f.error}`).join(' \u00b7 '));
        }
        first = false;
        const asked = new Set(page.sources.map((src) => src.id));
        silent = [...silent.filter((f) => !asked.has(f.id)), ...page.failures];
        for (const f of page.failures) if (at?.[f.id]) waiting[f.id] = at[f.id];
        const posts = page.posts.filter((p) => !held.has(p.id));
        for (const p of posts) held.add(p.id);
        return { posts, cursor: orNull(page.cursors) };
      },
    };
  };
  const card = el('div', { class: 'card' });
  const infoHost = el('div', {});
  const more = moreControl({
    label: () => moreLabel(rs),
    holds: () => (allPosts.length > 0 && ringNow().state !== 'waiting') || !!rs, // a ring's people are asked a few at a time, and the first few may have none
    hasMore: () => Object.keys(cursors).length > 0 || ahead.length > 0,
    fetchMore: () => paged.tap(),
  });
  const paged = pagedBoard({
    key: cacheKey, ring, inForce: () => filteredBy(), more, repaint: () => repaint(),
    adopt: (rec) => {
      allPosts = rec.posts; ahead = rec.ahead ?? []; cursors = rec.cursor ?? {};
      failures = rec.info?.failures ?? failures; reelMembers = rec.info?.members ?? reelMembers;
    },
    lookAhead: (rec) => {
      const from = pager();
      return aheadOf(rs, { posts: rec.posts ?? allPosts, ahead: rec.ahead, cursor: orNull(rec.cursor) }, (at, n, maxFetches) => rowsReady
        .then(() => boardBuffer.fill(at, { fetchNext: from.fetchNext, isShowable: showsOnBoard(rec.posts ?? allPosts), n, maxFetches })))
        ?.then((next) => ({ ...next, cursor: { ...next.cursor, ...from.waiting }, info: { ...rec.info, failures: from.silent() } }));
    },
    fetchTap: async () => {
      await rowsReady;
      if (rs) { takeWave(await nextWave()); remember(); return null; }
      const from = pager();
      const counted = countsPosts(rs);
      const next = await boardBuffer.fill({ ahead, cursor: orNull(cursors) }, counted
        ? { fetchNext: from.fetchNext, isShowable: showsOnBoard(allPosts), n: pageSize.active() }
        : { fetchNext: from.fetchNext, isShowable: () => true, n: Infinity, maxFetches: 1 }); // no number was promised: one page
      allPosts = [...allPosts, ...next.posts];
      ahead = next.ahead;
      cursors = { ...next.cursor, ...from.waiting };
      failures = from.silent();
      remember();
      return counted ? next : null;
    },
  });
  const askAtEnd = nearEnd(() => more.ask());
  const onType = afterType('mix', rs, () => repaint());
  const repaint = () => {
    renderBoard(card, allPosts, { ringBar, reelOrigin: rs ? reelOriginLine(rs, reelMembers) : null,
      onNearEnd: askAtEnd, hasMore: Object.keys(cursors).length > 0 || ahead.length > 0, onType });
    infoHost.replaceChildren(rs ? '' : mixInfoLine({ sourceCount: rows.length, failures, sort: boardSort }));
    more.drawn();
  };
  const paint = () => {
    main.replaceChildren(
      ringBar.bar,
      el('div', { class: 'row spread wrap' }, el('h1', {}, meta.name),
        el('a', { class: 'btn sm', href: `/mixes/${encodeURIComponent(slug)}` }, 'Tune this mix')),
      boardToolbar(() => repaint(), { onType }),
      infoHost,
      ringBar.line,
      allPosts.length || rs ? card : emptyState('Nothing came back', 'Every source in this mix answered with nothing, or did not answer.'),
      more.node);
    repaint();
  };
  // one first page however many redraws land while it is on its way: each joins it
  const firstPage = () => boardCache.inflight(cacheKey, { ring })
    || boardCache.track(cacheKey, Promise.all([readerSubscriptions(), ensurePublishedMixes()]).then(async ([subs]) => {
      const enabled = mixesPds.effectiveEnabledRows(session?.did, slug, subs);
      if (!enabled.length) return { enabled, page: null };
      return { enabled, page: await (rs ? nextWave() : lens.mix(enabled, { slug, name: meta.name })) };
    }), { ring });
  const load = () => firstPage().then(({ enabled, page }) => {
    rows = enabled;
    if (!page) {
      main.replaceChildren(emptyState('Nothing is in this mix yet',
        meta.home ? 'Every subscription in Home is switched off. Turn some back on and this board fills.'
          : 'A new mix starts empty — pick the feeds and hashtags that belong in it.',
        el('a', { class: 'btn primary', href: `/mixes/${encodeURIComponent(slug)}` }, 'Open Mixes')));
      return;
    }
    if (rs) takeWave(page);
    else { allPosts = page.posts; cursors = page.cursors; failures = page.failures; }
    paint();
    remember();
    paged.schedule();
  }).catch((e) => main.replaceChildren(emptyState('Could not build this mix', e.message)))
    .finally(() => usage.shown('board', main));
  if (cached) {
    cursors = cached.cursor || {};
    ahead = cached.ahead || [];
    failures = cached.info?.failures || [];
    rows = { length: cached.info?.rowCount || 0 };
    reelMembers = cached.info?.members || { total: 0, pool: 0 };
    allPosts = cached.posts;
    paint();
    usage.shown('board', main);
    paged.join();
    // the rows are needed for More, which waits for them; resolve them quietly
    rowsReady = readerSubscriptions().then((subs) => { rows = mixesPds.effectiveEnabledRows(session?.did, slug, subs); });
  } else {
    main.append(ringBar.bar, el('div', { class: 'row spread wrap' }, el('h1', {}, meta.name)), ringBar.line, skeleton(6));
    if (!accountSettling) load();
  }
  return { main, side: el('div', { class: 'side' }, ...lensRail()), boardKey: cacheKey };
}

// /mixes — the reader's mixes, and New mix.
export function lensMixesView() {
  if (!session && sessionIdentity() === 'connecting') return { main: el('div', { 'data-settling': '1', role: 'status', 'aria-label': 'Signing you in' }, skeleton(6)), side: null };
  if (!session) return { main: emptyState('Mixes need an account', 'A mix is made of the feeds and hashtags you subscribed to, so it needs you signed in.'), side: null };
  const list = el('div', { class: 'card', 'data-mix-list': '1' });
  const paintList = () => list.replaceChildren(
    ...mixesPds.effectiveMixes(session?.did).map((m) => el('div', { class: 'row spread', style: 'padding:6px 0;align-items:center;gap:8px', 'data-mix-entry': m.slug },
      el('div', { class: 'row', style: 'gap:8px;align-items:center' },
        el('a', { href: `/m/${encodeURIComponent(m.slug)}` }, m.name),
        el('span', { class: 'chip', 'data-mix-where': m.published ? 'pds' : 'local' }, m.published ? 'Saved to PDS' : 'Local only')),
      el('a', { class: 'btn sm', href: `/mixes/${encodeURIComponent(m.slug)}` }, 'Tune'))));
  paintList();
  ensurePublishedMixes().then(() => { if (session) paintList(); });
  const nameBox = el('input', { type: 'text', placeholder: 'Weekend reads', 'aria-label': 'New mix name', maxlength: '60' });
  const make = el('button', { class: 'btn primary', type: 'button' }, 'New mix');
  const form = el('form', { class: 'row', style: 'gap:8px;align-items:center;margin-top:10px', 'data-new-mix': '1' }, nameBox, make);
  form.addEventListener('submit', (e) => { e.preventDefault(); make.click(); });
  make.addEventListener('click', () => {
    try { go(`/mixes/${encodeURIComponent(mixesModel.createMix(nameBox.value))}`); } catch (e) { toast(e.message, 'err'); }
  });
  const main = el('div', {},
    el('h1', {}, 'Your mixes'),
    el('p', { class: 'muted small' },
      'A mix is one board dealt from several of your subscriptions — the accounts you follow, feeds and hashtags — a few from each in turn. Home holds everything you subscribed to; a mix you make starts empty and takes what you pick. You can add a hashtag by name while tuning a mix. Each row has a switch and a weight: Less, Normal or More of that source, under every sort but New. A mix saved to your PDS follows you to every Forage you sign into and is readable by anyone, like your follows; one kept local stays on this device.'),
    list, form);
  return { main, side: el('div', { class: 'side' }, ...lensRail()) };
}

// The row a reader has just added, so the repaint can put them on its weight.
let justAddedRow = null;

// /mixes/<slug> — one row per subscription: a switch and a three-notch weight.
// Hashtags can also be added here by name (mixesPds.addHashtag).
// Pages, not modals; every control at the 44px floor (.switch, .ringseg).
export function lensMixEditView(params) {
  const slug = decodeURIComponent(params.slug || '');
  if (!session && sessionIdentity() === 'connecting') return { main: el('div', { 'data-settling': '1', role: 'status', 'aria-label': 'Signing you in' }, skeleton(6)), side: null };
  if (!session) return { main: emptyState('Mixes need an account', 'Sign in to tune a mix.'), side: null };
  const did = session.did;
  const meta = mixesPds.effectiveMixes(did).find((m) => m.slug === slug);
  if (!meta) {
    return { main: emptyState('No such mix', `There is no mix called “${slug}” on this device.`,
      el('a', { class: 'btn primary', href: '/mixes' }, 'Your mixes')), side: null };
  }
  const main = el('div', {}, el('h1', {}, meta.name), skeleton(4));
  let dialSeq = 0;
  // One door for every edit: a published mix writes through to the record, a
  // local one to this device. Errors are said, never swallowed.
  const setRow = (id, patch) => (meta.published
    ? mixesPds.setPublishedRow(lens, did, slug, id, patch)
    : Promise.resolve(mixesModel.setRow(slug, id, patch)));
  const weightDial = (row) => {
    const group = `mixw-${++dialSeq}`;
    const segs = mixesModel.WEIGHTS.flatMap((w) => {
      const id = `${group}-w${String(w).replace('.', '')}`;
      return [
        el('input', { type: 'radio', name: group, id, class: 'ringpill-in', 'data-weight': String(w),
          checked: row.weight === w || false,
          onchange: () => { setRow(row.id, { weight: w }).catch((e) => toast(e.message, 'err')); } }),
        el('label', { class: 'ringseg', for: id, title: `${mixesModel.weightLabel(w)} — ×${w} of this in the mix` },
          mixesModel.weightLabel(w)),
      ];
    });
    return el('div', { class: 'ringpill', role: 'radiogroup', 'aria-label': `Weight of ${row.title}` }, ...segs);
  };
  const boardHref = (row) => (row.kind === 'hashtag' ? `/h/${encodeURIComponent(row.source.tag)}`
    : row.kind === 'timeline' ? '/f/following' : null);
  const rowEl = (row) => {
    // `.switch-state` as everywhere else a switch is written: the 2em floor
    // keeps "On" and "Off" the same width, so the dial beside it does not
    // shift between an on row and an off one.
    const sw = el('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(row.on),
      'data-mix-on': '1', 'aria-label': `${row.on ? 'On' : 'Off'}: ${row.title}` },
      el('span', { class: 'switch-state' }, row.on ? 'On' : 'Off'));
    const sayState = (on) => { sw.querySelector('.switch-state').textContent = on ? 'On' : 'Off'; };
    sw.addEventListener('click', () => {
      const on = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', String(on));
      sw.setAttribute('aria-label', `${on ? 'On' : 'Off'}: ${row.title}`);
      sayState(on);
      setRow(row.id, { on }).catch((e) => {
        // the write failed: the switch goes back to what the record says
        sw.setAttribute('aria-checked', String(!on));
        sw.setAttribute('aria-label', `${!on ? 'On' : 'Off'}: ${row.title}`);
        sayState(!on);
        toast(e.message, 'err');
      });
    });
    const href = boardHref(row);
    const name = href ? el('a', { href }, row.title) : el('span', {}, row.title);
    const gone = row.subscribed ? null : el('span', { class: 'chip', title: 'You unsubscribed from this; the row is kept so you can see it was here' }, 'no longer subscribed');
    const remove = row.subscribed ? null : el('button', { type: 'button', class: 'btn sm', 'aria-label': `Remove ${row.title} from this mix` }, 'Remove');
    if (remove) remove.addEventListener('click', () => {
      (meta.published ? mixesPds.removePublishedRow(lens, did, slug, row.id) : Promise.resolve(mixesModel.removeRow(slug, row.id)))
        .then(() => rerenderNow()).catch((e) => toast(e.message, 'err'));
    });
    // .mixrow, not a wrapping .row.spread: the name wraps inside its own block
    // and the controls keep their column, so one long title does not throw the
    // card's alignment off (css/app.css § a mix's rows).
    return el('div', { class: 'mixrow', 'data-mix-row': row.id,
      ...(row.subscribed ? {} : { 'data-unsubscribed': '1' }) },
      el('div', { class: 'mixrow-name' }, name, gone),
      el('div', { class: 'mixrow-controls' }, sw, row.subscribed ? weightDial(row) : remove));
  };
  // Add a hashtag without leaving the mix. Joining it is the consequence worth
  // saying beside the field: it reaches the sidebar and Home, not this mix alone.
  const tagBox = el('input', { type: 'text', placeholder: '#gardening', 'aria-label': 'Hashtag to add to this mix',
    autocapitalize: 'none', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'done' });
  const tagAdd = el('button', { class: 'btn', type: 'submit' }, 'Add');
  const tagForm = el('form', { 'data-mix-add-tag': '1', class: 'mixadd' },
    el('div', { class: 'mixadd-line' }, tagBox, tagAdd),
    el('div', { class: 'xs muted' }, meta.home
      ? 'Adding a hashtag joins it, so it also appears in your sidebar.'
      : 'Adding a hashtag joins it, so it also appears in your sidebar and in Home.'));
  tagForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (tagAdd.disabled) return;
    tagAdd.disabled = true;
    mixesPds.addHashtag(lens, did, slug, tagBox.value).then(({ id, tag, added }) => {
      toast(added ? `#${tag} is in ${meta.name}` : `#${tag} is already in ${meta.name}`);
      justAddedRow = { slug, id };
      rerenderNow();
    }).catch((err) => { tagAdd.disabled = false; toast(err.message, 'err'); });
  });
  const KINDS = [['timeline', 'Following'], ['feed', 'Feeds'], ['list', 'Lists'], ['hashtag', 'Hashtags']];
  const nameBox = el('input', { type: 'text', value: meta.name, 'aria-label': 'Mix name', maxlength: '60' });
  const save = el('button', { class: 'btn sm', type: 'button' }, 'Rename');
  save.addEventListener('click', () => {
    (meta.published ? mixesPds.renamePublished(lens, did, slug, nameBox.value) : Promise.resolve(mixesModel.renameMix(slug, nameBox.value)))
      .then(() => rerenderNow()).catch((e) => toast(e.message, 'err'));
  });
  const del = meta.home ? null : el('button', { class: 'btn sm', type: 'button', 'data-delete-mix': '1' }, 'Delete this mix');
  if (del) {
    // two presses, no dialog: the first arms, the second deletes. A published
    // mix comes back to the device first, then goes — one door for delete.
    del.addEventListener('click', () => {
      if (!del.dataset.armed) { del.dataset.armed = '1'; del.textContent = 'Press again to delete'; return; }
      (meta.published ? mixesPds.unpublishMix(lens, did, slug) : Promise.resolve())
        .then(() => { mixesModel.deleteMix(slug); go('/mixes'); })
        .catch((e) => toast(e.message, 'err'));
    });
  }
  // Save to PDS / Remove from PDS — the tagsub control, per mix. Publishing
  // moves the mix into the repo (readable by anyone, like your follows) and off
  // this device; removing brings it back. Disabled with a reason while the
  // account cannot be reached, because a delete aimed at a cache is a delete
  // aimed at nothing.
  const pdsBtn = el('button', { class: 'btn sm', type: 'button', 'data-mix-pds': meta.published ? 'remove' : 'save' },
    meta.published ? 'Remove from PDS' : 'Save to PDS');
  pdsBtn.addEventListener('click', () => {
    pdsBtn.disabled = true;
    (meta.published ? mixesPds.unpublishMix(lens, did, slug) : mixesPds.publishMix(lens, did, slug))
      .then(() => rerenderNow())
      .catch((e) => { pdsBtn.disabled = false; toast(e.message, 'err'); });
  });
  Promise.all([readerSubscriptions(), ensurePublishedMixes()]).then(([subs]) => {
    const m = mixesPds.effectiveMix(did, slug, subs);
    const groups = KINDS.map(([kind, label]) => {
      const rs = m.rows.filter((r) => r.kind === kind && r.subscribed);
      const add = kind === 'hashtag' ? tagForm : null; // drawn even with no hashtag joined yet
      return rs.length || add ? el('div', {}, el('h3', { style: 'font-size:var(--t-md);margin:12px 0 2px' }, label), ...rs.map(rowEl), add) : null;
    }).filter(Boolean);
    const orphans = m.rows.filter((r) => !r.subscribed);
    main.replaceChildren(
      el('div', { class: 'row spread wrap' }, el('h1', {}, m.name),
        el('a', { class: 'btn sm primary', href: `/m/${encodeURIComponent(slug)}` }, 'Open the board')),
      el('p', { class: 'muted small' }, m.home
        ? 'Home is everything you subscribed to. A subscription you add later joins it on its own, at Normal. Switch a row off and it is not fetched; the weight is remembered for when you switch it back on.'
        : 'This mix takes only the rows you switch on. A subscription you add later is listed here, off, until you choose it.'),
      el('div', { class: 'card', 'data-mix-rows': '1' }, ...groups,
        orphans.length ? el('div', {}, el('h3', { style: 'font-size:var(--t-md);margin:12px 0 2px' }, 'No longer subscribed'), ...orphans.map(rowEl)) : null),
      el('div', { class: 'card' },
        el('div', { class: 'row wrap', style: 'gap:8px;align-items:center' }, nameBox, save, del),
        el('div', { class: 'row wrap', style: 'gap:8px;align-items:center;margin-top:10px' },
          el('span', { class: 'chip', 'data-mix-where': m.published ? 'pds' : 'local' }, m.published ? 'Saved to PDS' : 'Local only'),
          pdsBtn,
          el('span', { class: 'xs muted' }, m.published
            ? 'This mix lives in your account: every Forage you sign into sees it, and so can anyone who reads your repo.'
            : 'This mix lives on this device. Save it to your account and it follows you.'))));
    // straight to the new row's weight: adding and tuning are one errand
    if (justAddedRow?.slug === slug) {
      const added = [...main.querySelectorAll('[data-mix-row]')].find((n) => n.dataset.mixRow === justAddedRow.id);
      justAddedRow = null;
      added?.scrollIntoView({ block: 'center' });
      added?.querySelector('input[type="radio"]:checked')?.focus({ preventScroll: true });
    }
  }).catch((e) => main.replaceChildren(emptyState('Could not read your subscriptions', e.message)));
  return { main, side: el('div', { class: 'side' }, ...lensRail()) };
}

function quoteNode(node, ctx) {
  return commentNode(node, {
    ...ctx,
    bylineExtra: (n) => (n.kind === 'quote'
      ? el('span', { class: 'kind', title: 'A quote-response: this author quoted the post above' },
        el('span', { 'aria-hidden': 'true' }, '\u27F3 '), `quoted ${n.depth ? 'that' : 'this'}`)
      : ctx.bylineExtra?.(n) || null),
    extraActions: (n) => ctx.extraActions?.(n) || null, // v12 decision 25: ⟳ comes from the thread ctx for every node, the quote included
    continueStub: (n) => (n.kind === 'quote'
      ? el('a', { class: 'continue-stub', href: `/p?uri=${encodeURIComponent(n.quoteUri)}` },
        `→ ${n.deferred} more quote${n.deferred === 1 ? '' : 's'} of this, in its own thread`)
      : ctx.continueStub?.(n) || null),
  });
}

// 4a-iii / Phase 9: the Repost glyph — icon only, a count beside it, pressed
// when it is your repost. feed-row v12 decision 25 (owner: "the same button
// for us should just popup with a dialogue that allows us to add commentary
// or not and if we hit post without then it's just a plain repost"): the
// figure is reposts + quotes (bsky.app's: social-app PostControls sums them),
// and a press opens the sheet below instead of toggling. A guest sees the
// figure and nothing opens (the like's door pattern is the sheet's Post).
const repostFigure = (p) => (p.repostCount || 0) + (p.quoteCount || 0);
function repostControl(p) {
  const n = el('span', { class: 'n' }, fmtScore(repostFigure(p)));
  if (!session) {
    return el('span', { class: 'cbtn', 'data-repost': '1', 'data-readonly': '1', role: 'img',
      'aria-label': plural(repostFigure(p), 'repost') }, el('span', { 'aria-hidden': 'true' }, '\u27F3'), n);
  }
  const b = el('button', { type: 'button', class: 'cbtn', 'data-repost': '1', 'aria-pressed': String(!!p.repostUri),
    'aria-haspopup': 'dialog', 'aria-label': 'Repost', title: 'Repost, or quote with a comment' }, el('span', { 'aria-hidden': 'true' }, '\u27F3'), n);
  b.addEventListener('click', () => repostSheet(p, { onChange: () => { n.textContent = fmtScore(repostFigure(p)); b.setAttribute('aria-pressed', String(!!p.repostUri)); } }));
  return b;
}

// Decision 25's sheet: one box, one Post. Words → a QUOTE post of mine that
// embeds the node (it lands in the thread under the node it quotes, with the
// ⟳ tell, once the thread refetches); no words → a plain repost, which no
// thread shows; already reposted → Remove repost. A quote is a post: it goes
// away through its own ⋯ → Delete, not through this sheet. Native <dialog>,
// the mute-words sheet's pattern (DESIGN.md's one exception to pages).
function repostSheet(p, { onChange } = {}) {
  const box = el('textarea', { rows: '4', 'data-repost-text': '1', placeholder: 'Add a comment — or leave this empty to repost as it is', 'aria-label': 'Your comment (optional)' });
  const count = countRing();
  const post = el('button', { type: 'button', class: 'btn primary', 'data-repost-post': '1' }, 'Post');
  const cancel = el('button', { type: 'button', class: 'btn', 'data-repost-cancel': '1' }, 'Cancel');
  const remove = p.repostUri ? el('button', { type: 'button', class: 'btn danger', 'data-repost-remove': '1' }, 'Remove repost') : null;
  const dialog = el('dialog', { class: 'sheet repost-sheet', 'data-repost-sheet': '1', 'aria-label': 'Repost' },
    el('div', { class: 'row spread' }, el('strong', {}, 'Repost'),
      el('button', { type: 'button', class: 'sheet-x', 'aria-label': 'Close' }, '✕')),
    el('p', { class: 'small muted' }, 'With a comment it is a quote — a post of yours that shows this one, and it appears under it here. Without one it is a plain repost.'),
    box, el('div', { class: 'row spread' }, el('span', {}), count.node),
    el('div', { class: 'sheet-actions' }, remove, cancel, post));
  const sync = () => { const left = POST_LIMITS.graphemes - graphemes(box.value.trim()); count.paint(left); post.disabled = left < 0; };
  box.addEventListener('input', sync); sync();
  dialog.querySelector('.sheet-x').addEventListener('click', () => dialog.close());
  cancel.addEventListener('click', () => dialog.close());
  remove?.addEventListener('click', async () => {
    remove.disabled = true;
    try {
      await lens.unrepost(p.repostUri);
      p.repostUri = null; p.repostCount = Math.max(0, (p.repostCount || 0) - 1); onChange?.();
      dialog.close(); toast('Repost removed.', 'ok');
    } catch (e) { remove.disabled = false; toast(e.message, 'err'); }
  });
  post.addEventListener('click', async () => {
    const text = box.value.trim();
    post.disabled = true;
    try {
      if (!text) {
        const { repostUri } = await lens.repost(p.id, p.cid);
        p.repostUri = repostUri; p.repostCount = (p.repostCount || 0) + 1; onChange?.();
        dialog.close(); toast('Reposted.', 'ok');
      } else {
        await lens.publish({ text, quote: { uri: p.id, cid: p.cid } });
        p.quoteCount = (p.quoteCount || 0) + 1; onChange?.();
        dialog.close(); toast('Posted — your quote will show under this once the thread refreshes.', 'ok');
        rerender();
      }
    } catch (e) { post.disabled = false; console.warn('forage: repost refused', e); toast(e.message, 'err'); }
  });
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  box.focus();
}

// 3r: one dispatch for every thread node. The substrate says which kind it is;
// the view only draws.
// ---- the ⋯ menu on the lens (4b; decision 3) ------------------------------
// post · thread · account groups, separators only, destructive last; a guest
// gets only what a guest can do. Own posts carry no Mute/Block/Report: the
// last group is Delete instead (owner, 2026-09-16 — it used to be a button in
// the action row, the one control there that was not about answering the
// post; bluesky-view pins it in the menu now).
async function copyText(text, what) {
  try { await navigator.clipboard.writeText(text); toast(`${what} copied.`, 'ok'); }
  catch (e) { console.warn('forage: clipboard write failed', e); toast(`Could not copy the ${what.toLowerCase()} — your browser refused the clipboard.`, 'err'); }
}

async function afterPostureWrite(msg) {
  try { await lens.loadPosture(); } catch (e) { console.warn('forage: posture reload failed', e); }
  if (msg) toast(msg, 'ok');
  rerender();
}

function muteWordSheet() {
  const input = el('input', { class: 'form', type: 'text', placeholder: 'a word, or #tag', 'aria-label': 'Word or tag to mute' });
  const save = el('button', { type: 'button', class: 'btn primary' }, 'Mute');
  const cancel = el('button', { type: 'button', class: 'btn' }, 'Cancel');
  const dialog = el('dialog', { class: 'sheet', 'aria-label': 'Mute words & tags' },
    el('div', { class: 'row spread' }, el('strong', {}, 'Mute words & tags'),
      el('button', { type: 'button', class: 'sheet-x', 'aria-label': 'Close' }, '✕')),
    el('p', { class: 'small muted' }, 'Muted on your Bluesky account — posts containing it disappear here and in every app that honours your settings. A leading # mutes a tag only. Forage\u2019s own hashtag preferences are on your account page.'),
    input, el('div', { class: 'sheet-actions' }, cancel, save));
  dialog.querySelector('.sheet-x').addEventListener('click', () => dialog.close());
  cancel.addEventListener('click', () => dialog.close());
  save.addEventListener('click', async () => {
    const word = input.value.trim();
    if (!word) return;
    save.disabled = true;
    try {
      const wrote = await lens.muteWord(word);
      dialog.close();
      await afterPostureWrite(wrote ? `Muted ${word}.` : `${word} was already muted.`);
    } catch (e) { save.disabled = false; toast(e.message, 'err'); }
  });
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  input.focus();
}

// Save, from the ⋯ menu or from Gram's rail (plan 2027-01-01, phase 2; the owner, 2026-12-30:
// "heart comment repost send and save. You should just go ahead and do that"). One press is one
// request: a second one while the first is on its way is dropped. Every Save button for the post
// is told in place, never by a repaint, which would lose the reader's place (owner, 2026-09-16).
const saving = new Set();
function paintSave(uri, on, busy = false) {
  for (const b of document.querySelectorAll(`[data-save][data-uri="${CSS.escape(uri)}"]`)) {
    b.setAttribute('aria-pressed', String(!!on));
    b.setAttribute('aria-label', on ? 'Unsave' : 'Save');
    b.querySelector('[data-save-glyph]').textContent = on ? '\u2605' : '\u2606';
    b.querySelector('.n').textContent = on ? 'Saved' : 'Save';
    if (busy) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy');
  }
}
async function toggleSave(p) {
  if (!session) { openAuthSheet(); return; }
  if (saving.has(p.id)) return;
  saving.add(p.id);
  const on = !p.saved;
  paintSave(p.id, p.saved, true);
  try {
    await learnState(p);
    if (p.saved !== on) await lens.bookmark(p.id, p.cid, on);
    p.saved = on; acted(p); toast(on ? 'Saved.' : 'Removed from saved.', 'ok');
  } catch (e) { console.warn('forage: bookmark refused', e); toast(e.message, 'err'); }
  finally { saving.delete(p.id); paintSave(p.id, p.saved); }
}
function saveButton(p) {
  const b = el('button', { type: 'button', class: 'cbtn', 'data-save': '1', 'data-uri': p.id, 'aria-pressed': String(!!p.saved),
    'aria-label': p.saved ? 'Unsave' : 'Save', title: 'Save to your saved posts on Bluesky' },
    el('span', { 'aria-hidden': 'true', 'data-save-glyph': '1' }, p.saved ? '\u2605' : '\u2606'), el('span', { class: 'n' }, p.saved ? 'Saved' : 'Save'));
  b.addEventListener('click', () => toggleSave(p));
  return b;
}

function lensMenuGroups(p, { kind, onDeleted }) {
  const rkey = String(p.id).split('/').pop();
  const app = appFor(session?.serverMetadata?.issuer ?? null); // v13 decision 28
  // decision 10: a comment's link is its root's thread, focused on it
  const link = kind === 'comment' && p.postId && p.postId !== p.id
    ? `${location.origin}/p?uri=${encodeURIComponent(p.postId)}&focus=${encodeURIComponent(p.id)}`
    : `${location.origin}/p?uri=${encodeURIComponent(p.id)}`;
  const first = [
    { label: 'Copy text', icon: '⧉', onSelect: () => copyText(p.body || p.title || '', 'Text') },
    { label: 'Copy link', icon: '🔗', onSelect: () => copyText(link, 'Link') },
    // v13 decision 28: the reader's own provider's app when the registry names one; bsky.app otherwise, and the item says so
    { label: `Open on ${app.host}`, icon: '↗', onSelect: () => window.open(`${app.url}/profile/${encodeURIComponent(p.author)}/post/${rkey}`, '_blank', 'noopener') },
  ];
  // board-cards decision 8: the guest's menu ends with the door, behind a rule
  if (!session) return [first, [{ label: 'Sign in to like, save and reply', icon: '\u2192', onSelect: () => openAuthSheet() }]];
  // No repaint after the write: nothing on the row or the head shows saved
  // state, and this menu is built fresh per press from `p` itself, so the next
  // press reads Unsave without one. The rerender() that used to follow rebuilt
  // the whole board under the sheet and lost the reader's place in the stream
  // (owner, from the phone, 2026-09-16); Mute thread below never had it.
  // Gram's rail has the same press (plan 2027-01-01, phase 2): toggleSave, one for both.
  first.push({ label: p.saved ? 'Unsave' : 'Save', icon: '☆', onSelect: () => toggleSave(p) });
  const rootUri = kind === 'comment' ? (p.postId || p.id) : p.id;
  const thread = [
    { label: p.threadMute ? 'Unmute thread' : 'Mute thread', icon: '🔕', onSelect: async () => {
      const on = !p.threadMute;
      try { await learnState(p); await lens.muteThread(rootUri, on); p.threadMute = on; acted(p); toast(p.threadMute ? 'Thread muted — no notifications from it.' : 'Thread unmuted.', 'ok'); }
      catch (e) { console.warn('forage: mute thread refused', e); toast(e.message, 'err'); }
    } },
    { label: 'Mute words & tags', icon: '⛉', onSelect: () => muteWordSheet() },
  ];
  const hide = [{ label: 'Hide for me', icon: '⌀', onSelect: () => {
    lens.hide(p.id, true); persistHidden();
    const node = document.querySelector(`[data-node-id="${CSS.escape(p.id)}"]`);
    if (node) node.remove(); else if (!leaveBoard(p.id)) rerender();
    toast('Hidden on this device. Your account page can unhide it.', 'ok');
  } }];
  const own = session && p.authorId === session.did;
  const posture = lens.posture();
  const muted = posture.mutedDids.has(p.authorId);
  const blockUri = posture.blockUriByDid.get(p.authorId);
  // Your own post or reply: the last group is the one destructive act that is
  // yours to take. Named for what it takes (post vs reply), because two items
  // reading "Delete" on one page is the ambiguity that cost the owner a post
  // on 2026-09-03. canDelete, not `own`: it also checks the uri parses and
  // its repo is this session's, the same gate deletePost applies.
  const account = own ? (canDelete(p, session) ? [
    { label: kind === 'comment' ? 'Delete reply' : 'Delete post', icon: '🗑', danger: true,
      onSelect: () => deleteSheet(p, { what: kind === 'comment' ? 'reply' : 'post', onDone: onDeleted }) },
  ] : []) : [
    { label: muted ? 'Unmute account' : 'Mute account', icon: '🔇', onSelect: async () => {
      try { await lens.muteActor(p.authorId, !muted); await afterPostureWrite(muted ? `Unmuted @${p.author}.` : `Muted @${p.author}. Their posts disappear here and on Bluesky.`); }
      catch (e) { console.warn('forage: mute refused', e); toast(e.message, 'err'); }
    } },
    { label: blockUri ? 'Unblock account' : 'Block account', icon: '⛔', onSelect: async () => {
      try {
        if (blockUri) await lens.unblock(blockUri); else await lens.block(p.authorId);
        await afterPostureWrite(blockUri ? `Unblocked @${p.author}.` : `Blocked @${p.author}. Blocks are public on Bluesky — they can see it.`);
      } catch (e) { console.warn('forage: block refused', e); toast(e.message, 'err'); }
    } },
    { label: 'Report', icon: '⚑', danger: true, onSelect: () => reportSheet({
      what: kind === 'comment' ? 'this reply' : 'this post',
      reasons: [['spam', 'Spam'], ['rude', 'Harassment or rudeness'], ['misleading', 'Misleading'], ['sexual', 'Unwanted sexual content'], ['violation', 'Breaks Bluesky\u2019s rules'], ['other', 'Something else']],
      onSubmit: async ({ reason, detail }) => { await lens.report({ uri: p.id, cid: p.cid }, reason, detail); toast('Report sent to your moderation service.', 'ok'); },
    }) },
  ];
  return [first, thread, hide, account];
}

function lensNode(node, ctx) {
  return threadNodeStyle(node).walled ? quoteNode(node, ctx) : commentNode(node, ctx);
}

// 3e inbound: any post that IS a quote shows what it quotes, linked home.
//
// quote-embed (owner, 2026-09-01): the quoted post's MEDIA renders here too,
// through the same mediaNode every other surface uses — the report was a quote
// of a video whose card showed the words and no video, and a second renderer
// for quoted media is how the two would drift apart again. mediaNode reads
// exactly three things off a post, so the quoted card lends it three: its own
// media, and the author and uri its video fallback link is built from.
//
// A quote whose target is gone says so in words. It used to draw a card reading
// "❝ [unknown]" over nothing at all — on the post page one bad card, and
// in the feed row one on every such post.
const QUOTE_GONE_WORDS = {
  notFound: 'the quoted post has been deleted',
  blocked: 'the quoted post is from someone you have blocked, or who has blocked you',
  detached: 'its author detached the quoted post from this quote',
  hidden: 'the quoted post is hidden by your settings',
};
function quotedContext(card) {
  // hidden or deleted since the board was read
  const gone = deletedUris.has(card.uri) ? 'notFound' : hiddenUris.has(card.uri) ? 'hidden' : null;
  const quoted = gone ? { uri: card.uri, unavailable: gone } : card;
  if (quoted.unavailable) {
    return el('div', { class: 'card quoted', style: 'margin-top:6px', 'data-quoted': quoted.unavailable },
      el('div', { class: 'xs muted' }, '❝ ', QUOTE_GONE_WORDS[quoted.unavailable] || 'the quoted post is unavailable'));
  }
  return el('div', { class: 'card quoted', style: 'margin-top:6px', 'data-quoted': '1' },
    // Named the way every OTHER byline in the app names people (owner,
    // 2026-09-01, on the v1 mock: "the name in the quote box … should be the
    // human readable alias name"): whoNode owns that rule — the chosen name,
    // the handle in the tooltip and the accessible name, the handle itself when
    // no name was chosen. Sending this card through the same function is what
    // stops it drifting from the row's byline a second time.
    //
    // The link goes to the author's board HERE rather than to their bsky.app
    // profile, which is where the post page's head byline already sends it. The
    // old outbound link was this card's own invention.
    el('div', { class: 'xs muted' }, '❝ quoting ',
      whoNode(quoted.author, quoted.authorName, '', `/u/${encodeURIComponent(quoted.author)}`)),
    quoted.excerpt ? el('div', { class: 'small' }, quoted.excerpt) : null,
    quoted.media ? mediaNode({ media: quoted.media, author: quoted.author, id: quoted.uri }) : null,
    el('div', { class: 'xs' }, el('a', { href: `/p?uri=${encodeURIComponent(quoted.uri)}` }, 'open the original ↳')));
}

// 3m: the affordance strip — the one place /f/ and /h/ differ. Same chrome
// above and below; different promise here.
function affordanceStrip(stream, onPosted) {
  const a = affordanceFor(stream);
  const host = el('div', { class: 'card', 'data-affordance': a.targetable ? 'targetable' : 'curated' });
  // 3w: the promise is now KEPT. A hashtag board is targetable, so its button
  // opens a real composer; a feed still gets none, because we cannot promise
  // entry to a program whose criteria are unpublished (DL-025).
  const compose = a.composeLabel
    ? (() => {
        const b = el('button', { class: 'btn sm primary', 'data-compose': '1' }, a.composeLabel);
        b.addEventListener('click', () => {
          const gate = sessionGate('post');
          if (gate) return toast(gate, 'err');
          if (host.querySelector('[data-composer]')) return;
          host.append(composerCard({ tag: stream.key, onDone: onPosted }));
        });
        return b;
      })()
    : null;
  host.append(el('div', { class: 'row spread wrap', style: 'gap:8px;align-items:center' },
    el('div', { style: 'min-width:0' },
      el('div', { class: 'small' }, el('strong', {}, a.headline)),
      el('div', { class: 'xs muted', style: 'white-space:pre-wrap' }, a.detail)),
    compose));
  return host;
}

// The seam between one part of a post and the next (2026-09-03).
//
// Owner: "for parts 1, 2, 3 posts I want to display them as ONE POST where
// 1/3 is the post and when you open it they are all there as one narrative."
// So the seam is a hairline and a number, and nothing else in the reading
// line — a part gets no second byline, because the author is the same person
// and repeating the avatar and the name would read as a new speaker.
//
// It cannot be NOTHING, which is what it was until today: a part arrived as
// bare words with no number, no time and nothing that could delete it, so the
// owner read their own comment as text they had appended to their post and
// pressed the only Delete on the card, which was the post's. Everything the
// strip used to spend a line on now lives in the part's own ⋯ menu: when it
// was written, its link, and its own delete. One tap further away, still on
// the part rather than on the post.
function partSeam(part, onDeleted) {
  const menu = el('button', { class: 'kebab', type: 'button',
    'aria-label': `More, on part ${part.part} of ${part.parts}`,
    'aria-haspopup': 'menu', 'aria-expanded': 'false' }, '⋯');
  menu.addEventListener('click', () => openMenu({ anchor: menu, groups: partMenuGroups(part, onDeleted) }));
  return el('div', { class: 'part-seam', 'data-part': String(part.part) },
    // The number is the accessible name too: "2/3" read aloud is "two three".
    el('span', { class: 'part-badge', 'aria-label': `Part ${part.part} of ${part.parts}`,
      title: `Part ${part.part} of ${part.parts} — the author continuing their own post` },
      `${part.part}/${part.parts}`),
    el('span', { class: 'part-rule', 'aria-hidden': 'true' }),
    menu);
}

// A part's menu. Deliberately short: this is a paragraph of a post, not a post
// in a list, so it offers what belongs to a paragraph — where it is, when it
// landed, and the ability to take it back — and none of the thread-level items
// (mute thread, save, hide) that would be the POST's answer, not this part's.
function partMenuGroups(part, onDeleted) {
  const link = `${location.origin}/p?uri=${encodeURIComponent(part.id)}`;
  const first = [
    { label: `Written ${timeAgo(part.createdTs)} ago`, icon: '🕘',
      onSelect: () => toast(new Date(part.createdTs).toLocaleString(), 'ok') },
    { label: 'Copy link to this part', icon: '🔗', onSelect: () => copyText(link, 'Link') },
  ];
  if (!canDelete(part, session)) return [first];
  // Destructive last and behind its own rule, the way every other menu here
  // ends — and it names the PART, because the post has a Delete of its own
  // in its own ⋯ menu and the two were indistinguishable once already. The
  // same sheet asks before it goes: a one-tap delete from a menu is the same
  // hazard as a one-tap button.
  return [first, [{ label: `Delete part ${part.part}`, icon: '🗑', danger: true,
    onSelect: () => deleteSheet(part, { what: `part ${part.part}`, onDone: onDeleted }) }]];
}

// Phase 2: deleting. Deleting is irreversible and federated — the record
// leaves your repo but copies may already be elsewhere — so it takes two
// deliberate acts. It used to be a button in the action row that armed itself
// in place ("Delete" → "Really delete?"); the owner moved it into the ⋯ menu
// (2026-09-16), so the second act is this sheet: the menu item names what it
// takes, and the sheet says once more what deleting does and asks. A native
// <dialog>, the report and mute-word sheets' pattern — the menu it opens from
// is one already, so nothing is frozen that was not. Cancel, Esc and the
// scrim all keep the post; only the red button takes it.
function deleteSheet(post, { what = 'post', onDone } = {}) {
  if (!canDelete(post, session)) return;
  const confirm = el('button', { type: 'button', class: 'btn danger', 'data-delete-confirm': '1' }, `Delete ${what}`);
  const cancel = el('button', { type: 'button', class: 'btn', 'data-delete-cancel': '1' }, 'Cancel');
  const dialog = el('dialog', { class: 'sheet', 'data-delete-sheet': '1', 'aria-label': `Delete this ${what}?` },
    el('div', { class: 'row spread' }, el('strong', {}, `Delete this ${what}?`),
      el('button', { type: 'button', class: 'sheet-x', 'aria-label': 'Close' }, '✕')),
    el('p', { class: 'small muted' }, 'It is removed from your Bluesky account, here and in every app. Anyone who already saw it may still have a copy — deleting removes the record, it does not un-send it.'),
    el('div', { class: 'sheet-actions' }, cancel, confirm));
  dialog.querySelector('.sheet-x').addEventListener('click', () => dialog.close());
  cancel.addEventListener('click', () => dialog.close());
  confirm.addEventListener('click', async () => {
    confirm.disabled = true;
    try {
      await lens.deletePost(post.id);
      deletedUris.add(post.id);
      dialog.close();
      toast(`Deleted — the ${what} is gone from your Bluesky account too.`, 'ok');
      onDone?.();
    } catch (e) {
      confirm.disabled = false;
      toast('Delete failed: ' + e.message, 'err');
    }
  });
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  cancel.focus(); // the safe answer is the one under the finger
}

// 3w: the composer. The pure module owns what a post IS — the two limits, the
// byte-indexed facets, the reply refs — so this only collects text and shows
// the writer what the composer would say before they send it. The counter goes
// NEGATIVE past the limit rather than clamping, because clamping hides that
// their words are being cut.
// feed-row v4 (owner, 2026-08-30): a reply is a PAGE (/reply — the post you
// are answering above the box, so you can read it) or, under a comment, a
// quick box — textarea, Send, Cancel, nothing else. Both keep what you typed
// as a draft in this browser (js/drafts.js), keyed by the post answered: Cancel
// keeps it, Send clears it, Discard throws it away. Text only in v4: the image
// strip composerCard carries is not on a reply box (recorded on the mock, O7).
// The image picker, shared by the composer and the reply page (feed-row v6;
// it closes O7). Alt text is REQUIRED — probe-verified, the server refuses a
// record whose image omits it — and a blank alt would pass the server while
// leaving the post unreadable to anyone using a screen reader, so Send stays
// disabled until every attached image is described. Files are held here and
// uploaded on Send, not on select: an unreferenced blob is garbage-collected
// within minutes, so uploading early risks it expiring mid-compose. `gif`
// adds a second door that takes a .gif from the device — GIF SEARCH (Tenor
// through a proxy, as bsky.app does) is an external API nobody here has
// verified, so it is the recorded follow-on, not a button that does nothing.
const ICON = {
  image: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/></svg>',
  gif: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><text x="12" y="15.5" text-anchor="middle" font-size="8" font-weight="700" font-family="system-ui,sans-serif" fill="currentColor" stroke="none">GIF</text></svg>',
  emoji: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.2 2.2 1.8 3.5 1.8s2.5-.6 3.5-1.8"/><path d="M9 9.5h.01M15 9.5h.01" stroke-width="2.6"/></svg>',
};
function imagePicker({ onChange, gif = false }) {
  const picked = [];
  const strip = el('div', { class: 'row wrap', style: 'gap:8px;margin-top:8px' });
  const input = (kind, accept) => {
    const i = el('input', { type: 'file', accept, multiple: true, style: 'display:none', 'data-image-input': kind });
    i.addEventListener('change', () => {
      for (const f of [...i.files]) {
        if (picked.length >= IMAGE_LIMITS.count) { toast(`A post holds ${IMAGE_LIMITS.count} images.`, 'err'); break; }
        if (f.size > IMAGE_LIMITS.bytes) { toast(`${f.name} is ${Math.round(f.size / 1000)}kB and the limit is ${IMAGE_LIMITS.bytes / 1000}kB.`, 'err'); continue; }
        const entry = { file: f, alt: '', url: URL.createObjectURL(f), aspectRatio: null };
        // the dimensions come free from the preview we are about to draw, and
        // sending them stops a viewer's feed jumping as the image loads
        const probe = new Image();
        probe.onload = () => { entry.aspectRatio = { width: probe.naturalWidth, height: probe.naturalHeight }; };
        probe.src = entry.url;
        picked.push(entry);
      }
      i.value = '';
      drawStrip(); onChange();
    });
    return i;
  };
  const imageInput = input('image', 'image/*');
  const gifInput = gif ? input('gif', 'image/gif') : null;
  const imageButton = el('button', { type: 'button', class: 'cbtn iconbtn', 'data-attach-image': '1', 'aria-label': 'Add image', title: 'Add image', html: ICON.image });
  imageButton.addEventListener('click', () => imageInput.click());
  const gifButton = gif ? el('button', { type: 'button', class: 'cbtn iconbtn', 'data-attach-gif': '1', 'aria-label': 'Add a GIF from your device', title: 'Add a GIF from your device', html: ICON.gif }) : null;
  gifButton?.addEventListener('click', () => gifInput.click());
  const drawStrip = () => {
    strip.replaceChildren(imageInput, gifInput, ...picked.map((p, i) => {
      // aria-label, not the placeholder alone: a placeholder is not a reliable
      // accessible name — it disappears the moment someone types
      const alt = el('input', { type: 'text', 'data-image-alt': String(i),
        'aria-label': `Alt text for image ${i + 1} of ${picked.length} (required)`,
        placeholder: 'Describe this image (required)', value: p.alt });
      alt.addEventListener('input', () => { p.alt = alt.value; onChange(); });
      const drop = el('button', { type: 'button', class: 'btn sm', 'data-image-remove': String(i), title: 'Remove this image' }, '×');
      drop.addEventListener('click', () => { URL.revokeObjectURL(p.url); picked.splice(i, 1); drawStrip(); onChange(); });
      return el('div', { class: 'card', style: 'padding:6px;min-width:180px;flex:1' },
        el('div', { class: 'row', style: 'gap:6px;align-items:center' }, el('img', { src: p.url, alt: '', class: 'thumb' }), drop),
        alt);
    }));
  };
  drawStrip();
  return { picked, strip, imageInput, imageButton, gifButton,
    undescribed: () => picked.some((p) => !p.alt.trim()),
    revoke: () => { for (const p of picked) URL.revokeObjectURL(p.url); } };
}

// The remaining-count ring (bsky.app's): the number, and a ring that fills as
// the 300 graphemes go; red past the limit.
function countRing() {
  const num = el('span', { class: 'n', 'data-count': '1' }, String(POST_LIMITS.graphemes));
  const R = 8, C = 2 * Math.PI * R;
  const ring = el('span', { class: 'count-ring', 'data-count-ring': '1', 'aria-hidden': 'true',
    html: `<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="${R}" fill="none" stroke="currentColor" stroke-opacity=".25" stroke-width="2"/><circle class="arc" cx="10" cy="10" r="${R}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}" transform="rotate(-90 10 10)"/></svg>` });
  const arc = ring.querySelector('.arc');
  const node = el('span', { class: 'count', 'data-remaining': '1', role: 'status' }, num, ring);
  return { node, paint(left) {
    const used = Math.min(1, Math.max(0, (POST_LIMITS.graphemes - left) / POST_LIMITS.graphemes));
    arc.setAttribute('stroke-dashoffset', String(C * (1 - used)));
    num.textContent = String(left);
    node.classList.toggle('over', left < 0);
    node.setAttribute('aria-label', left >= 0 ? `${left} characters left` : `${-left} characters over`);
  } };
}

// A small emoji palette (feed-row v6): a button, a grid of common emoji, and
// an insert at the caret. Hermetic — no picker library, no network.
const EMOJI = ['😀', '😂', '🥲', '😍', '🤔', '😮', '😢', '😡', '🙏', '👍', '👎', '👏', '🙌', '❤️', '💔', '🔥', '✨', '🎉', '💯', '👀', '🌱', '🌿', '🍄', '🌻', '🐸', '🐦', '🥧', '☕', '🍞', '🧀', '📚', '🎵', '🚲', '🏕️', '🌧️', '☀️', '⭐', '✅', '❓', '‼️'];
function emojiButton(textarea, onInsert) {
  const palette = el('div', { class: 'emoji-palette', 'data-emoji-palette': '1', role: 'group', 'aria-label': 'Emoji', hidden: '' },
    ...EMOJI.map((e) => { const b = el('button', { type: 'button', class: 'emoji', 'aria-label': e }, e); b.addEventListener('click', () => {
      const s = textarea.selectionStart ?? textarea.value.length, t = textarea.selectionEnd ?? s;
      textarea.value = textarea.value.slice(0, s) + e + textarea.value.slice(t);
      textarea.selectionStart = textarea.selectionEnd = s + e.length;
      palette.hidden = true; btn.setAttribute('aria-expanded', 'false'); textarea.focus(); onInsert();
    }); return b; }));
  const btn = el('button', { type: 'button', class: 'cbtn iconbtn', 'data-emoji': '1', 'aria-label': 'Add emoji', title: 'Add emoji', 'aria-expanded': 'false', html: ICON.emoji });
  btn.addEventListener('click', () => { palette.hidden = !palette.hidden; btn.setAttribute('aria-expanded', String(!palette.hidden)); });
  return { btn, palette };
}

const replyPath = (parentUri, rootUri, fromSlug) =>
  `/reply?uri=${encodeURIComponent(parentUri)}&root=${encodeURIComponent(rootUri)}${fromSlug ? `&from=${encodeURIComponent(fromSlug)}` : ''}`;

function replyBox({ parentUri, replyTo, onDone, onCancel, quick = false, autofocus = false }) {
  const stored = drafts.load(parentUri);
  const box = el('textarea', { rows: quick ? '3' : '6', 'data-composer-text': '1', placeholder: 'Write your reply…', 'aria-label': 'Your reply' });
  if (stored) box.value = stored.text;
  const count = countRing();
  const status = el('span', { class: 'xs muted', 'data-draft-status': '1' });
  const discard = el('button', { type: 'button', class: 'linkish xs', 'data-draft-discard': '1' }, 'Discard draft');
  const send = el('button', { type: 'button', class: 'btn sm primary', 'data-send': '1' }, 'Send');
  const cancel = el('button', { type: 'button', class: 'btn sm', 'data-cancel': '1' }, 'Cancel');
  // the page's box carries the tools (image · GIF · emoji, bottom-left, bsky's
  // row — owner 2026-08-30); the quick box stays a text box with its count
  const pics = quick ? null : imagePicker({ onChange: () => sync(), gif: true });
  const emoji = quick ? null : emojiButton(box, () => sync());
  const paintDraft = (d) => {
    status.textContent = d ? `Draft saved in this browser · ${new Date(d.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : '';
    discard.hidden = !d;
  };
  paintDraft(stored);
  let timer = null;
  const sync = () => {
    const left = POST_LIMITS.graphemes - graphemes(box.value.trim());
    count.paint(left);
    const hasContent = box.value.trim() || pics?.picked.length;
    const undescribed = pics?.undescribed() ?? false;
    send.disabled = left < 0 || !hasContent || undescribed;
    send.title = undescribed ? 'Every image needs alt text before this can be sent' : '';
  };
  box.addEventListener('input', () => { sync(); clearTimeout(timer); timer = setTimeout(() => paintDraft(drafts.save(parentUri, box.value)), 400); });
  sync();
  discard.addEventListener('click', () => { clearTimeout(timer); drafts.clear(parentUri); box.value = ''; sync(); paintDraft(null); box.focus(); });
  cancel.addEventListener('click', () => { clearTimeout(timer); if (box.value.trim()) drafts.save(parentUri, box.value); pics?.revoke(); onCancel?.(); });
  send.addEventListener('click', async () => {
    send.disabled = true; clearTimeout(timer);
    try {
      // upload NOW, adjacent to the post — an unreferenced blob expires within minutes
      const images = [];
      for (const pc of pics?.picked ?? []) {
        send.replaceChildren(`Uploading ${images.length + 1}/${pics.picked.length}…`);
        images.push({ blob: await lens.uploadImage(pc.file), alt: pc.alt.trim(), aspectRatio: pc.aspectRatio });
      }
      send.replaceChildren('Send');
      await lens.publish({ text: box.value, replyTo, images, langs: lang.active().slice(0, 1),
        navLang: typeof navigator !== 'undefined' ? navigator.language : null });
      pics?.revoke();
      drafts.clear(parentUri);
      toast('Reply sent — it is on your Bluesky account too.', 'ok');
      onDone?.();
    } catch (e) { toast('Reply failed: ' + e.message, 'err'); send.disabled = false; }
  });
  const tools = quick ? null : el('div', { class: 'reply-tools' }, pics.imageButton, pics.gifButton, emoji.btn);
  const card = el('div', { class: 'card reply-box' + (quick ? ' quick' : ''), 'data-composer': '1', ...(quick ? { 'data-quick': '1' } : {}) },
    quick ? null : el('div', { class: 'row spread', style: 'align-items:center;margin-bottom:6px' }, cancel, send),
    box,
    pics?.strip ?? null,
    emoji?.palette ?? null,
    quick
      ? el('div', { class: 'row spread wrap', style: 'gap:8px;align-items:center;margin-top:6px' },
        el('div', { class: 'row wrap', style: 'gap:8px;align-items:center' }, status, discard),
        el('div', { class: 'row', style: 'gap:8px;align-items:center' }, count.node, cancel, send))
      : el('div', { class: 'reply-bar' },
        tools,
        el('div', { class: 'reply-bar-right' }, status, discard, count.node)));
  if (autofocus) queueMicrotask(() => box.focus());
  return card;
}

// /reply?uri=<parent>&root=<root>[&from=<slug>] — the post (or comment) you
// are answering, then the box. Sent or cancelled, you land back on the thread.
const replyCameFrom = new Map(); // the reply page's history entry → the page its reader came from
export function lensReplyView(params, query) {
  const parentUri = query.uri ? decodeURIComponent(query.uri) : null;
  const rootUri = query.root ? decodeURIComponent(query.root) : parentUri;
  if (!parentUri) return { main: emptyState('Nothing to reply to', 'Missing post uri.'), side: null };
  const threadHref = `/p?uri=${encodeURIComponent(rootUri)}${parentUri !== rootUri ? `&focus=${encodeURIComponent(parentUri)}` : ''}`;
  const gate = sessionGate('reply');
  if (gate) return { main: emptyState('Sign in to reply', gate, el('a', { class: 'btn', href: threadHref }, 'Back to the thread')), side: null };
  const from = sources.get(query.from);
  const src = from ? { feedId: `lens:${from.slug}`, feedSlug: from.slug, feedTitle: from.title }
                   : { feedId: 'lens:thread', feedSlug: 'thread', feedTitle: 'Thread' };
  // Sent or cancelled, the reply page hands its reader back to the page Reply was pressed on, as Back would, and
  // that page is drawn afresh (a thread shows the reply; Gram's sheet reopens on its picture). It used to push the
  // thread again, which left this page behind Back: after sending, Back opened an empty box (the owner,
  // 2027-01-01). Reached by its address instead, the thread takes this page's place in history.
  if (navKind() === 'link' && cameFrom()) replyCameFrom.set(entryKey(), cameFrom());
  const leave = () => (replyCameFrom.has(entryKey()) ? history.back() : goInstead(threadHref));
  const main = el('div', {}, skeleton(4));
  Promise.all([lens.thread(parentUri, src), parentUri === rootUri ? null : lens.thread(rootUri, src)])
    .then(([t, rt]) => {
      const p = t.post; const rootPost = rt ? rt.post : p;
      const replyTo = { root: { uri: rootPost.id, cid: rootPost.cid }, parent: { uri: p.id, cid: p.cid } };
      const pr = providerMark.enabled() ? providerMark.providerOf(p.author) : null;
      const target = el('div', { class: 'card reply-target', 'data-reply-target': p.id },
        el('div', { class: 'xs muted', style: 'margin-bottom:6px' }, p.id === rootUri ? 'Replying to the post' : 'Replying to this comment'),
        byline({ name: p.author, ts: p.createdTs, avatar: p.avatar || null,
          whoNode: p.author ? whoNode(p.author, p.authorName, verifiedBadge(p)) : el('span', { class: 'who muted' }, '[removed]'),
          mark: pr ? providerMarkNode(pr, providerMark.markLabel(pr, p.author)) : null,
          menu: () => lensMenuGroups(p, { kind: 'post' }) }),
        facetedBody(p),
        p.media && !p.maskedRemoved ? mediaNode(p) : null);
      main.replaceChildren(
        el('div', { class: 'row wrap', style: 'gap:6px;margin-bottom:8px' },
          el('a', { href: threadHref, class: 'xs' }, `f/${src.feedSlug}`), el('span', { class: 'xs muted' }, '› Reply')),
        target,
        replyBox({ parentUri: p.id, replyTo, autofocus: true, onDone: leave, onCancel: leave }));
    })
    .catch((e) => main.replaceChildren(emptyState('Could not load the post', e.message, el('a', { class: 'btn', href: threadHref }, 'Back to the thread'))));
  return { main, side: el('div', { class: 'side' }, ...lensRail()) };
}

function composerCard({ tag, replyTo, onDone }) {
  const box = el('textarea', { rows: '3', 'data-composer-text': '1',
    placeholder: tag ? `Post to #${tag}…` : 'Write a reply…' });
  const remaining = el('span', { class: 'xs muted', 'data-remaining': '1' });
  const note = el('span', { class: 'xs muted' },
    tag ? `#${tag} is added for you if you don’t write it.` : '');
  const send = el('button', { class: 'btn sm primary' }, replyTo ? 'Reply' : 'Post');
  const cancel = el('button', { class: 'btn sm' }, 'Cancel');
  // Phase 3: images — the picker is shared with the reply box (feed-row v6);
  // alt text is REQUIRED and Post stays disabled until every image has it
  const pics = imagePicker({ onChange: () => sync() });
  const picked = pics.picked, strip = pics.strip, filePicker = pics.imageInput, attach = pics.imageButton;

  const card = el('div', { class: 'card', 'data-composer': '1', style: 'margin-top:8px' },
    box,
    strip,
    el('div', { class: 'row spread wrap', style: 'gap:8px;align-items:center;margin-top:6px' },
      el('div', { class: 'row', style: 'gap:8px;align-items:center' }, remaining, note),
      el('div', { class: 'row', style: 'gap:6px' }, attach, cancel, send)));

  const sync = () => {
    // count what will actually be SENT, board tag included — otherwise the
    // number lies by exactly the length of the tag
    const willSend = tag ? withTag(box.value, tag) : box.value.trim();
    const left = POST_LIMITS.graphemes - graphemes(willSend);
    remaining.textContent = left >= 0 ? `${left} left` : `${-left} over`;
    remaining.classList.toggle('over', left < 0);
    const undescribed = picked.some((p) => !p.alt.trim());
    // an image is something to say, so text may be empty when one is attached
    const hasContent = willSend.trim() || picked.length;
    send.disabled = left < 0 || !hasContent || undescribed;
    send.title = undescribed ? 'Every image needs alt text before this can be posted' : '';
  };
  box.addEventListener('input', sync);
  sync();

  cancel.addEventListener('click', () => card.remove());
  send.addEventListener('click', async () => {
    send.disabled = true;
    try {
      // upload NOW, adjacent to the post — an unreferenced blob expires within
      // minutes, so uploading at file-select could leave a dead ref behind
      const images = [];
      for (const p of picked) {
        send.replaceChildren(`Uploading ${images.length + 1}/${picked.length}…`);
        images.push({ blob: await lens.uploadImage(p.file), alt: p.alt.trim(), aspectRatio: p.aspectRatio });
      }
      send.replaceChildren(replyTo ? 'Reply' : 'Post');
      await lens.publish({ text: box.value, tag, replyTo, images,
        langs: lang.active().slice(0, 1),
        navLang: typeof navigator !== 'undefined' ? navigator.language : null });
      for (const p of picked) URL.revokeObjectURL(p.url);
      toast('Posted — it is on your Bluesky account too.', 'ok');
      card.remove();
      onDone?.();
    } catch (e) {
      toast('Post failed: ' + e.message, 'err');
      send.disabled = false;
    }
  });
  return card;
}

// 3k: the profile header — the bsky card, read-only (editing lives there).
// feed-row v7 (owner, 2026-08-31): Follow lives on the profile page. Signed
// out it is the door to sign-in (board-cards decision 1's shape); your own page
// has none. Optimistic like the like; a refusal reverts and says so.
function followButton(p) {
  if (session && p.did === session.did) return null;
  let uri = p.followingUri || null;
  const btn = el('button', { type: 'button', class: 'btn sm' + (uri ? '' : ' primary'), 'data-follow': '1', 'aria-pressed': String(!!uri),
    ...(session ? {} : { 'data-guest': '1', title: 'Sign in to follow' }) }, uri ? 'Following' : 'Follow');
  const paint = () => { btn.textContent = uri ? 'Following' : 'Follow'; btn.setAttribute('aria-pressed', String(!!uri)); btn.classList.toggle('primary', !uri); };
  btn.addEventListener('click', async () => {
    if (!session) return openAuthSheet();
    const had = uri; uri = had ? null : 'pending'; paint(); btn.disabled = true;
    try {
      if (had) { await lens.unfollow(had, p.did); uri = null; }
      else { uri = (await lens.follow(p.did)).followUri; }
      ringMoved();
    } catch (e) { uri = had; toast((had ? 'Unfollow' : 'Follow') + ' failed: ' + e.message, 'err'); }
    paint(); btn.disabled = false;
  });
  return btn;
}

function profileHeader(p, extra) {
  return el('div', { class: 'card', 'data-profile-header': '1' },
    p.banner ? el('img', { src: p.banner, alt: '', class: 'profile-banner', loading: 'lazy' }) : null,
    el('div', { class: 'row wrap', style: 'gap:12px;align-items:flex-start' },
      p.avatar ? el('img', { src: p.avatar, alt: '', class: 'profile-avatar', loading: 'lazy' }) : null,
      el('div', { style: 'min-width:0;flex:1' },
        el('h1', { style: 'margin:0' }, p.displayName,
          p.verified === 'valid' ? el('span', { class: 'xs', title: 'Verified on Bluesky' }, ' ✓') : null,
          p.verified === 'trusted' ? el('span', { class: 'xs', title: 'Trusted verifier' }, ' ✪') : null),
        el('div', { class: 'small muted' }, `@${p.handle}`),
        el('div', { class: 'row wrap', style: 'gap:12px;margin-top:6px' },
          el('span', { class: 'small' }, el('strong', {}, fmtScore(p.followers)), ' followers'),
          el('span', { class: 'small' }, el('strong', {}, fmtScore(p.following)), ' following'),
          el('span', { class: 'small' }, el('strong', {}, fmtScore(p.posts)), ' posts')),
        p.description ? el('p', { class: 'small', style: 'margin:8px 0 0;white-space:pre-wrap' }, p.description) : null,
        el('div', { class: 'xs', style: 'margin-top:6px' },
          el('a', { href: `https://bsky.app/profile/${p.handle}`, target: '_blank', rel: 'noopener noreferrer' },
            'Profile settings live on bsky.app ↗')),
        extra || null)));
}

// 3k: the account menu — switch between fully separate signed-in accounts,
// add another, or sign out. The OAuth library keeps each session isolated.
export function accountMenu() {
  const accounts = roster.list();
  const rows = accounts.map((a) => {
    const active = session && a.did === session.did;
    const b = el('button', { class: 'btn sm' + (active ? '' : ' primary'), 'data-switch-did': a.did },
      `@${a.handle}${active ? ' (active)' : ''}`);
    if (active) b.disabled = true;
    else b.addEventListener('click', async () => {
      try {
        const s = await manager.switchTo(a.did);
        await adoptSession(s);
        toast(`Switched to @${a.handle}`, 'ok');
        rerender();
      } catch (e) { toast(`Could not switch: ${e.message}. Sign in again to re-add it.`, 'err'); }
    });
    return b;
  });
  const add = el('button', { class: 'btn sm' }, '+ Add another account');
  add.addEventListener('click', () => startDirectSignIn());
  const out = el('button', { class: 'btn sm' }, 'Sign out');
  out.addEventListener('click', async () => {
    const did = session?.did;
    try { await manager.signOut(); } catch (e) { toast(e.message, 'err'); }
    if (did) roster.forget(did);
    session = null; lens = newLens({ hiddenUris }); savedFeedUris.clear(); pinnedFeedUris.clear(); savedFeedsPromise = null; publishedMixesPromise = null;
    indexStore.reload(indexPds.effective(null)).catch(() => {});
    toast('Signed out.', 'ok');
    rerender();
  });
  return el('div', { class: 'card', 'data-account-menu': '1' },
    el('h2', { style: 'margin:0 0 6px' }, 'Accounts'),
    el('div', { class: 'xs muted', style: 'margin-bottom:6px' },
      'Each account is completely separate — its own session, feeds, and moderation.'),
    el('div', { class: 'row wrap', style: 'gap:6px' }, ...rows),
    el('div', { class: 'row wrap', style: 'gap:6px;margin-top:8px' }, add, out));
}

// 3k: any user's profile — the persistent /u/<handle> surface.
export function lensUserView(params) {
  const handle = decodeURIComponent(params.handle);
  let repaint = () => {};
  const ringBar = boardRing({ redraw: () => repaint() }); // nothing until the profile's posts are in
  const main = el('div', {}, ringBar.bar, skeleton(4));
  Promise.all([lens.profile(handle), lens.feed({ kind: 'author', actor: handle }, { title: `@${handle}` })])
    .then(([p, board]) => {
      const card = el('div', { class: 'card' });
      repaint = () => renderBoard(card, board.posts, { ringBar, onType: () => repaint() });
      // A profile board is ONE page and has no More: its window is neither a
      // server query nor a walk, it is the loaded posts. All five rungs stay,
      // because on a quiet account one page of 30 spans years and each of them
      // filters it differently — the case that is degenerate on a fast feed is
      // the live one here. What it cannot do is widen, and the board says so.
      main.replaceChildren(ringBar.bar, profileHeader(p, followButton(p)), boardToolbar(repaint), ringBar.line,
        board.posts.length ? card : emptyState('No posts', 'Nothing here yet.'));
      repaint();
    })
    .catch((e) => main.replaceChildren(emptyState('Profile fetch failed', e.message)));
  return { main, side: el('div', { class: 'side' }, ...lensRail()) };
}

// 3j/3p: the feed's ONE box. It used to be two — this card and a separate
// affordance strip — which restated the <h1>'s title and then the description
// twice (observed 2026-08-26). Now: logo, who curates it, likes, Join/Leave on
// the same line, and the feed's own description QUOTED beneath, because that
// prose is the only inclusion rule that exists (DL-025). feedCardModel decides
// what belongs; this function only draws it.
// The feed's description: one line on a phone until a tap opens it (plan 2027-01-01, phase 7), whole elsewhere
// (the CSS clamps only at phone width, so a wide screen never needs the tap).
function feedBlurb(m) {
  const node = el('div', { class: 'feed-blurb' + (m.blurbIsOwnWords ? '' : ' muted'), 'data-feed-blurb': m.blurbIsOwnWords ? 'feed' : 'ours' }, m.blurb);
  // a control only where it is clamped: on a wide screen the words are all there and there is nothing to open
  if (typeof matchMedia !== 'function' || !matchMedia('(max-width: 480px)').matches) return node;
  Object.entries({ role: 'button', tabindex: '0', 'aria-expanded': 'false', title: m.blurb }).forEach(([k, v]) => node.setAttribute(k, v));
  const flip = () => node.setAttribute('aria-expanded', String(node.getAttribute('aria-expanded') !== 'true'));
  node.addEventListener('click', flip);
  node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
  return node;
}

function feedHeaderCard(info, onChange) {
  const m = feedCardModel(info, { signedIn: !!session });
  const savedNow = () => savedFeedUris.has(info.uri);
  const favNow = () => pinnedFeedUris.has(info.uri);

  // 3s: favorite = pin it to the top row, the same row bsky.app shows. It is
  // NOT joining: you can be joined without pinning, and favoriting something
  // you never joined joins you too (pinned-but-unsaved is not a real state).
  const star = el('button', { class: 'btn sm star', 'data-feed-favorite': '1',
    'aria-pressed': String(favNow()), title: 'Favorite — pin this feed to the top of your feeds' },
    favNow() ? '★' : '☆');
  star.addEventListener('click', async () => {
    if (!session) return toast('Sign in to favorite feeds — it pins to your Bluesky account.', 'err');
    const want = !favNow();
    star.disabled = true;
    try {
      await lens.favoriteFeed(info.uri, want);
      if (want) { pinnedFeedUris.add(info.uri); savedFeedUris.add(info.uri); } else pinnedFeedUris.delete(info.uri);
      toast(want ? 'Favorited — pinned to the top of your feeds.' : 'Unfavorited — still joined.', 'ok');
      onChange?.();
    } catch (e) { toast((want ? 'Favorite' : 'Unfavorite') + ' failed: ' + e.message, 'err'); }
    finally {
      star.disabled = false;
      star.setAttribute('aria-pressed', String(favNow()));
      star.replaceChildren(favNow() ? '★' : '☆');
      btn.replaceChildren(savedNow() ? 'Leave' : 'Join');
      btn.classList.toggle('primary', !savedNow());
    }
  });

  const btn = el('button', { class: 'btn sm' + (savedNow() ? '' : ' primary') }, savedNow() ? 'Leave' : 'Join');
  btn.addEventListener('click', async () => {
    if (!session) return toast('Sign in to join feeds — it saves to your Bluesky account.', 'err');
    const want = !savedNow();
    btn.disabled = true;
    try {
      await (want ? lens.joinFeed(info.uri) : lens.leaveFeed(info.uri));
      if (want) { savedFeedUris.add(info.uri); } else { savedFeedUris.delete(info.uri); pinnedFeedUris.delete(info.uri); }
      star.setAttribute('aria-pressed', String(pinnedFeedUris.has(info.uri)));
      star.replaceChildren(pinnedFeedUris.has(info.uri) ? '★' : '☆');
      toast(want ? 'Joined — it is in your feeds on Bluesky too.' : 'Left the feed.', 'ok');
      onChange?.();
    } catch (e) { toast((want ? 'Join' : 'Leave') + ' failed: ' + e.message, 'err'); }
    finally { btn.disabled = false; btn.replaceChildren(savedNow() ? 'Leave' : 'Join'); btn.classList.toggle('primary', !savedNow()); }
  });
  // 4g (ADR-004): adoption signals no Bluesky endpoint exposes — how many
  // people QUOTED this feed, how many starter packs include it. Two requests
  // to Constellation for the one feed you are looking at, never a fan-out over
  // a corpus. It renders only if it answers: an absent signal must never read
  // as "0 shares" (ADR-004 point 2), so this line simply does not appear.
  const adoption = el('div', { class: 'xs muted', 'data-adoption': 'pending' });
  lens.adoption(info.uri).then((a) => {
    if (!a) { adoption.remove(); return; }
    const part = (n, recent, one, many) =>
      n ? `${fmtScore(n)} ${n === 1 ? one : many}${recent ? ` (${recent} this week)` : ''}` : null;
    const bits = [part(a.quotes.total, a.quotes.d7, 'share', 'shares'),
                  part(a.packs.total, a.packs.d7, 'starter pack', 'starter packs')].filter(Boolean);
    if (!bits.length) { adoption.remove(); return; }
    adoption.setAttribute('data-adoption', 'shown');
    adoption.replaceChildren(bits.join(' · '));
  }).catch(() => adoption.remove());

  // feed-row v7 (owner, 2026-08-31): ONE line — the likes, then the curator as
  // a link OUT to bsky.app (their profile lives there, not here) — the
  // description quoted under it, and the card outlined so the feed's own box
  // reads apart from the rows
  // v11 (owner, 2026-09-01): the curator READS as a name — "Curated by Bluesky"
  // — and the handle it is really made of stays in the hover and the href. An
  // account with no display name has only its handle, and that is what shows.
  const curatorLabel = m.creatorName || (m.creator ? `@${m.creator}` : '@unknown');
  const curatorTitle = m.creator
    ? `@${m.creator} — their profile, on bsky.app`
    : 'This feed’s creator could not be resolved';
  // v11 (owner: "should be right aligned inside the feed information box"): v8
  // right-aligned it inside the TEXT BLOCK, which shrink-wraps its content, so
  // on a wide card the curator stopped a long way short of the box's edge and
  // the alignment was invisible. `flex:1` on the group and on the block is what
  // makes the line as wide as the card, which is what "inside the box" meant.
  return el('div', { class: 'card highlight', 'data-feed-header': '1', 'data-affordance': 'curated' },
    el('div', { class: 'row spread wrap', style: 'gap:10px;align-items:center' },
      el('div', { class: 'row', style: 'gap:10px;align-items:center;min-width:0;flex:1' },
        m.avatar ? el('img', { src: m.avatar, alt: '', class: 'feed-avatar', loading: 'lazy' }) : null,
        el('div', { style: 'min-width:0;flex:1' },
          // v8 (owner): likes at the left, the curator right-aligned on the same line
          el('div', { class: 'small feed-line', 'data-feed-line': '1' },
            el('strong', { 'data-feed-likes': '1' }, `${fmtScore(m.likeCount)} likes`),
            el('span', { 'data-feed-curator': '1' }, 'Curated by ',
              m.creator
                ? el('a', { href: m.creatorUrl, target: '_blank', rel: 'noopener noreferrer', title: curatorTitle }, curatorLabel)
                : curatorLabel)),
          adoption)),
      // A guest manages nothing here — the header reads as a thing you are
      // looking at rather than one you own. Absent, not disabled (owner).
      // v11: absent means the GROUP too. An empty flex item is zero-wide but
      // still costs the row's 10px gap, and that gap was the whole reason the
      // curator stopped 11px short of the card's edge once the line was made
      // full-width — a nothing that was still taking up space.
      session ? el('div', { class: 'row', style: 'gap:6px;align-items:center' }, star, btn) : null),
    // v11: no blurb at all for a guest on a feed whose description addresses an
    // account it does not have (GUEST_BLIND_BLURBS) — an absent line, not an
    // empty one, so nothing is left behind where the quote was.
    m.blurb ? feedBlurb(m) : null,
    m.degraded ? el('div', { class: 'xs muted' }, 'This feed’s server is not responding right now.') : null);
}

// 3j: feed discovery — /feeds. Popular generators, searchable (unauth-200),
// each with its own Join.
// Browse hashtags. Two lists, because there are exactly two honest sources.
//
// Bluesky has NO hashtag discovery — probed 2026-08-28: getTrends carries post
// counts and a hot/cooling status, and every result is a feed generator, with
// an opaque rkey for a topic. So this cannot say "popular on Bluesky", and it
// does not pretend to. It offers what you have SEEN (counted locally as boards
// render) and what a SEARCH turns up (real posts, whose tags are real and in
// use). The copy says which is which, because a ranked list with no stated
// sample reads as authoritative.
// Page-lifetime, like the board sort above it — a chosen ordering is not worth
// a stored preference until someone asks for it to stick.
let seenSort = 'count';
let trendMode = 'list';   // the LIST is the default: it is the one with numbers
let seenFilter = '';
let seenShowAll = false;
const SEEN_PAGE = 12;

// One view, two shapes. `/hashtags` is three SLICES; `/hashtags/:section` is
// one of them at full depth. Same code builds both, because a full page that
// drifted from its slice would be two answers to one question — and the slice
// is the one people see first, so the drift would be invisible.
export function lensHashtagsView(params = {}) {
  const section = SECTION_IDS.includes(params.section) ? params.section : null;
  const full = (id) => section === id;
  const subCount = effectiveTags(session?.did).length;
  // Each list states its own sample IN ITS OWN TERMS: "3 posts in your boards"
  // counts posts you read, "on 2 of 30 results" counts a search's hits. Two
  // different denominators, so one shared phrasing would have flattened them
  // into a number that means neither.
  const rows = (tags, label) => {
    if (!tags.length) return el('div', { class: 'xs muted', style: 'padding:6px' }, 'Nothing yet.');
    const stack = el('div', { class: 'stack' });
    for (const row of tags) {
      const { tag, count } = row;
      stack.append(el('div', { class: 'row spread', style: 'align-items:center;gap:8px;padding:4px 0' },
        el('div', {},
          el('a', { href: `/h/${encodeURIComponent(tag)}`, 'data-browse-tag': tag }, `#${tag}`),
          el('span', { class: 'xs muted' }, ` — ${label(count, row)}`)),
        tagSubButton(tag)));
    }
    return stack;
  };

  // The default slice is small enough to scan; "Show all" exists because a
  // browse surface that only ever shows a top-N cannot answer "what else is in
  // there", which is the question someone browsing is actually asking.
  const seenList = el('div', { 'data-loaded-tags': '1' });
  const countLine = el('div', { class: 'xs muted', style: 'margin-top:6px' });
  const paintSeen = () => {
    const all = topTags(Infinity, { sort: seenSort });
    const q = seenFilter.trim().toLowerCase();
    const matching = q ? all.filter((t) => t.tag.includes(q)) : all;
    const shown = (seenShowAll || full('loaded')) ? matching : matching.slice(0, SEEN_PAGE);
    seenList.replaceChildren(rows(shown,
      (n, r) => `${plural(n, 'post')} · ${plural(r.likes || 0, 'like')}`));
    const rest = matching.length - shown.length;
    countLine.replaceChildren(
      matching.length === all.length
        ? `${plural(all.length, 'hashtag')} loaded so far.`
        : `${matching.length} of ${plural(all.length, 'hashtag')} match "${seenFilter.trim()}".`);
    if (rest > 0) {
      const more = el('button', { class: 'btn sm', style: 'margin-left:8px', 'data-show-all': '1' }, `Show all ${matching.length}`);
      more.addEventListener('click', () => { seenShowAll = true; rerender(); });
      countLine.append(more);
    } else if (seenShowAll && matching.length > SEEN_PAGE) {
      const less = el('button', { class: 'btn sm', style: 'margin-left:8px', 'data-show-all': '0' }, 'Show fewer');
      less.addEventListener('click', () => { seenShowAll = false; rerender(); });
      countLine.append(less);
    }
  };

  const sortBar = el('div', { class: 'row wrap', style: 'gap:6px', 'data-tag-sort': '1' });
  for (const id of SORTS) {
    const b = el('button', { class: 'btn sm' + (seenSort === id ? ' primary' : ''),
      'data-sort': id, 'aria-pressed': String(seenSort === id) }, sortLabel(id));
    b.addEventListener('click', () => { seenSort = id; rerender(); });
    sortBar.append(b);
  }
  const filterInput = el('input', { type: 'text', class: 'form', value: seenFilter,
    placeholder: 'Filter…', 'data-tag-filter': '1', 'aria-label': 'Filter loaded hashtags' });
  filterInput.addEventListener('input', () => { seenFilter = filterInput.value; paintSeen(); });

  const seenCard = el('div', { class: 'card' },
    el('h2', {}, 'Hashtags loaded'),
    el('div', { class: 'xs muted', style: 'margin-bottom:8px' },
      'Every post on a board you opened, including below the fold, and only what your language settings let through. Not scrolling — loading. This is YOUR reading, not the network: Bluesky publishes no list of popular hashtags.'),
    el('div', { class: 'row wrap', style: 'gap:8px;align-items:center;margin-bottom:8px' }, sortBar, filterInput),
    seenList, countLine);
  paintSeen();

  // The cloud is a REPRESENTATION of the list, never a replacement for it. The
  // list is the default and the one with the numbers in it; the toggle is one
  // click away in both directions. Sizes are bounded (js/tag-stats.js) so the
  // rarest tag is still readable — a cloud whose small end is unreadable has
  // hidden its own data behind a decoration.
  const cloud = (tags) => {
    const box = el('div', { class: 'tagcloud', 'data-tagcloud': '1' });
    for (const t of cloudSizes(tags)) {
      box.append(el('a', {
        href: `/h/${encodeURIComponent(t.tag)}`, 'data-browse-tag': t.tag,
        // The accessible name carries the COUNT, because for a screen reader
        // the font size — the only place the count is shown here — does not
        // exist. Same information, both ways of reading.
        'aria-label': `#${t.tag}, ${plural(t.count, 'post')}`,
        style: `font-size:${t.size}px`,
      }, `#${t.tag}`));
    }
    return box;
  };
  const modeBar = (id, current, onPick) => {
    const bar = el('div', { class: 'row wrap', style: 'gap:6px', 'data-view-mode': id });
    for (const [mode, label] of [['list', 'List'], ['cloud', 'Cloud']]) {
      const b = el('button', { class: 'btn sm' + (current === mode ? ' primary' : ''),
        'data-mode': mode, 'aria-pressed': String(current === mode) }, label);
      b.addEventListener('click', () => { onPick(mode); rerender(); });
      bar.append(b);
    }
    return bar;
  };

  // ---- trending: derived, cached, and honest about its sample ----
  const trendList = el('div', {}, skeleton(3));
  const trendNote = el('div', { class: 'xs muted', style: 'margin-top:6px' });
  const INTERVALS = [[15 * 60 * 1000, 'every 15 minutes'], [DEFAULT_TTL_MS, 'hourly'],
    [6 * 60 * 60 * 1000, 'every 6 hours'], [24 * 60 * 60 * 1000, 'daily']];
  const ttlSel = el('select', { class: 'form', 'data-trend-ttl': '1', 'aria-label': 'How often to refresh trending' },
    ...INTERVALS.map(([ms, label]) => el('option', { value: String(ms), selected: trendingTtl() === ms || false }, label)));
  ttlSel.addEventListener('change', () => { setTrendingTtl(Number(ttlSel.value)); rerender(); });

  trendingTags(lens).then((t) => {
    const slice = full('trending') ? t.tags : t.tags.slice(0, SEEN_PAGE);
    trendList.replaceChildren(t.tags.length
      ? (trendMode === 'cloud' ? cloud(slice) : rows(slice, (n) => `${plural(n, 'post')} in the sample`))
      : el('div', { class: 'xs muted', style: 'padding:6px' },
          'Nothing to read right now — trending was unavailable.'));
    // Say what was actually looked at. "Trending hashtags" would claim a
    // ranking Bluesky does not publish; this says which posts were counted.
    trendNote.replaceChildren(t.sampled.feeds
      ? `Tags on ${plural(t.sampled.posts, 'post')} across ${plural(t.sampled.feeds, 'trending feed')}${t.stale ? ' — last read a while ago; the network is not answering now' : ''}.`
      : 'No sample yet.');
  }).catch((e) => {
    trendList.replaceChildren(emptyState('Trending unavailable', e.message));
  });

  const trendCard = el('div', { class: 'card', 'data-trending-tags': '1' },
    el('h2', {}, 'Trending now'),
    el('div', { class: 'xs muted', style: 'margin-bottom:8px' },
      'Bluesky publishes no hashtag ranking, so this reads the tags on posts inside the feeds that are trending. It is a barometer of the network, not a chart of it.'),
    el('div', { class: 'row wrap', style: 'gap:8px;align-items:center;margin-bottom:8px' },
      modeBar('trending', trendMode, (m) => { trendMode = m; }),
      el('span', { class: 'xs muted' }, 'Refresh'), ttlSel),
    trendList, trendNote);

  const input = el('input', { type: 'text', class: 'form', placeholder: 'Find a hashtag…', 'data-tag-search': '1', 'aria-label': 'Search hashtags' });
  const out = el('div', {});
  const go = () => {
    const q = input.value.trim();
    if (!q) return;
    if (!session) { out.replaceChildren(el('div', { class: 'xs muted' }, 'Search needs a session — Bluesky returns 403 to guests (DL-014).')); return; }
    out.replaceChildren(skeleton(3));
    lens.search(q, { limit: full('search') ? 100 : 30 }).then((board) => {
      // Harvest the tags off real posts. This is what reaches BEYOND what you
      // have read: a tag nobody in your boards uses still shows up here if
      // anyone on the network is using it.
      const counts = new Map();
      for (const p of board.posts || []) {
        const tags = new Set((p.facets || []).flatMap((f) => (f.features || [])
          .filter((ft) => (ft.$type || '').endsWith('#tag')).map((ft) => normalizeTag(ft.tag)).filter(Boolean)));
        for (const t of tags) counts.set(t, (counts.get(t) || 0) + 1);
      }
      const found = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([tag, count]) => ({ tag, count }));
      const total = (board.posts || []).length;
      out.replaceChildren(found.length
        ? rows(found, (n) => `on ${n} of ${plural(total, 'result')}`)
        : emptyState('No tags in those results', 'The search matched posts, but none of them carried a hashtag.'));
    }).catch((e) => out.replaceChildren(emptyState('Search failed', e.message)));
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  const btn = el('button', { class: 'btn sm primary' }, 'Search');
  btn.addEventListener('click', go);
  // LOGGED OUT the control is absent, not disabled and not waiting to refuse.
  // searchPosts answers 403 to everyone without a session (DL-014, re-probed
  // 2026-08-29 — plain and with tag=), so an input here would take a query and
  // only then admit it could never help. That is the shape the owner rejected
  // for the ring dial: "putting a bunch of pop up landmines, even if it's our
  // own pop up, is a bad plan." Same treatment as ringDial got in 49cf873 —
  // the capability is still NAMED, so a reader learns it exists, and what
  // unlocks it is said once in words.
  //
  // The other two sections stay: trending and loaded are both public, verified
  // against the live API on 2026-08-29. Hiding them alongside this one would
  // be punishing a reader for a limit that is not theirs.
  const searchCard = session
    ? el('div', { class: 'card' },
        el('h2', {}, 'Find a hashtag'),
        el('div', { class: 'xs muted', style: 'margin-bottom:6px' },
          'Searches real posts and reports the tags they carry — so this reaches past what you happen to have read.'),
        el('div', { class: 'row', style: 'gap:6px' }, input, btn), out)
    : el('div', { class: 'card', 'data-search-gated': '1' },
        el('h2', {}, 'Find a hashtag'),
        el('div', { class: 'small' },
          'With an account you can search the network for hashtags — which is how you find corners nobody you follow has posted in yet.'),
        el('div', { class: 'xs muted', style: 'margin-top:4px' },
          'Bluesky answers search only for signed-in readers, so there is nothing to show here until then. Trending and your loaded tags below work either way.'));

  // Owner's ordering (2026-08-28): search, then trending, then what you have
  // loaded. P2 makes them three equal slices with their own full pages.
  // The way into a section's own page, and back out of it. Present on a slice,
  // absent on the page it leads to — a "see all" on the page that already
  // shows all is a link to where you are.
  const seeAll = (id, label) => full(id) || section
    ? null
    : el('div', { style: 'margin-top:8px' },
        el('a', { class: 'small', href: `/hashtags/${id}`, 'data-see-all': id }, `${label} →`));
  searchCard.append(seeAll('search', 'Search on its own page') || '');
  trendCard.append(seeAll('trending', 'All trending tags') || '');
  seenCard.append(seeAll('loaded', 'Every hashtag you have loaded') || '');

  const cards = { search: searchCard, trending: trendCard, loaded: seenCard };
  // A section's own page shows that section WHETHER OR NOT it is switched on in
  // Advanced: you got here by asking for it by name, and refusing a direct
  // request because of a display preference would be the setting overreaching.
  if (section) {
    return { main: el('div', {},
      el('div', { class: 'row', style: 'gap:8px;align-items:center;margin-bottom:4px' },
        el('a', { class: 'small', href: '/hashtags', 'data-back-to-hashtags': '1' }, '← Hashtags')),
      el('h1', {}, sectionLabel(section)), cards[section]), side: null };
  }
  const on = enabledSections();
  const main = el('div', {}, el('h1', {}, 'Hashtags'));
  // Hiding all three is allowed — the SETTING does not refuse the last
  // unchecking, because a control that silently declines to do what it says is
  // worse than an empty page. The page explains itself and offers the way back.
  if (!on.length) {
    main.append(emptyState('Every section is switched off',
      'Turn one back on under Advanced on your account page.'),
      el('a', { class: 'btn sm', href: '/me' }, 'Open settings'));
  } else for (const id of on) main.append(cards[id]);
  return { main, side: null };
}

// feed-index Phase 2: the index's own status, in words, every time a count
// line paints — how old it is, whose it is, or why it is absent.
function indexStatusWords() {
  const s = indexStore.status();
  const when = s.generatedAt ? ` (built ${s.generatedAt.slice(0, 10)})` : '';
  switch (s.status) {
    case 'forage': return when;
    case 'merged': return ` Your index over Forage's${when}.`;
    case 'mine': return ' Your index, in place of Forage\'s.';
    case 'off': return ' The index is off — this is the live list alone (Advanced, on your account page).';
    case 'missing': return ' The index did not load — this is the live list alone.';
    case 'invalid': return ` The index was refused (${s.errors[0] || 'malformed'}) — this is the live list alone.`;
    default: return '';
  }
}

// feed-index Phase 3. The noun is the network's own, "starter pack" (docs/NAMING.md).
const starterPackPath = (row) => `/sp/${encodeURIComponent(row.creator)}/${encodeURIComponent(row.uri.split('/').pop())}`;
const bandWord = ['under 10', '10+', '100+', '1,000+', '10,000+'];

// feed-index Phase 3: /starter-packs — the index's starter packs, searched and
// sorted from memory. No live counts on the list (a starter pack's joins arrive
// when it is opened); the BAND is the order, and the row says so. Popular,
// never "trending": 52 packs in 145k had any weekly joins (D6).
export function lensStarterPacksView() {
  const results = el('div', { class: 'stack' }, skeleton(4));
  const countLine = el('div', { class: 'xs muted', style: 'margin:6px 0' });
  const controls = el('div', { class: 'row wrap', style: 'gap:6px;margin-top:8px', 'data-starter-pack-controls': '1' });
  const input = el('input', { type: 'text', placeholder: 'Search starter packs…', 'data-starter-pack-search': '1' });
  let corpus = [];
  let query = '';
  let sort = 'popular';
  let creator = '';

  const card = (j) => el('div', { class: 'card', 'data-starter-pack': j.uri },
    el('div', { class: 'row spread wrap', style: 'gap:8px;align-items:center' },
      el('div', { style: 'min-width:0' },
        el('a', { href: starterPackPath(j) }, j.name),
        el('div', { class: 'xs muted' },
          `by @${j.creator} · ${j.members} member${j.members === 1 ? '' : 's'} · ${bandWord[j.band] || '?'} joined`,
          j.feedCount ? ` · names ${j.feedCount} feed${j.feedCount === 1 ? '' : 's'}` : '',
          j.lang ? ` · ${j.lang}` : '',
          j.warnLabels ? ` · ${j.warnLabels.join(', ')}` : ''),
        el('div', { class: 'xs muted', 'data-provenance': j.source || 'index' }, j.source === 'mine' ? 'in your index' : 'in the index'))),
    j.desc ? el('div', { class: 'xs muted', style: 'margin-top:4px' }, j.desc) : null);

  const SORTS = {
    popular: (a, b) => (b.band - a.band) || a.name.localeCompare(b.name),
    members: (a, b) => (b.members - a.members) || a.name.localeCompare(b.name),
    feeds: (a, b) => (b.feedCount - a.feedCount) || (b.band - a.band) || a.name.localeCompare(b.name),
    name: (a, b) => a.name.localeCompare(b.name),
  };
  const paint = () => {
    const base = query ? lens.indexStarterPacks(indexStore.search(query).starterPacks, indexStore) : corpus;
    const asked = [...base].filter((j) => !creator || j.creator === creator);
    // a pack that declares a language honours the reader's; one that declares none is shown
    const prefs = lang.active();
    const shown = asked.filter((j) => lang.matches({ langs: j.lang ? [j.lang] : [] }, prefs)).sort(SORTS[sort]);
    const hidden = asked.length - shown.length;
    results.replaceChildren(...(shown.length ? shown.map(card)
      : [emptyState('No starter packs found', hidden ? 'What there is declares a language you have not chosen.' : query ? 'Nothing in the index matched that.' : 'The index has no starter packs to show.' + indexStatusWords())]));
    countLine.replaceChildren(`${shown.length} of ${corpus.length} starter packs in the index${query ? ` matching “${query}”` : ''}` +
      ` — ordered by ${sort === 'popular' ? 'how many people joined, in bands' : sort}.${indexStatusWords()}`,
      hidden ? el('div', { 'data-lang-hidden': String(hidden) }, langHiddenWords(hidden, 'pack', prefs), el('a', { href: '/me' }, 'change that ›')) : '');
  };
  const buildControls = () => {
    const sortSel = el('select', { 'data-starter-pack-sort': '1', class: 'pillsel', 'aria-label': 'Order' },
      ...[['popular', 'Popular'], ['members', 'Most members'], ['feeds', 'Most feeds'], ['name', 'By name']]
        .map(([v, l]) => el('option', { value: v, selected: sort === v || false }, l)));
    sortSel.addEventListener('change', () => { sort = sortSel.value; paint(); });
    const counts = new Map();
    for (const j of corpus) counts.set(j.creator, (counts.get(j.creator) || 0) + 1);
    const top = [...counts].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 40);
    const creatorSel = el('select', { 'data-starter-pack-creator': '1', class: 'pillsel', 'aria-label': 'Curator' },
      el('option', { value: '', selected: creator === '' || false }, 'Any curator'),
      ...top.map(([h, n]) => el('option', { value: h, selected: creator === h || false }, `@${h} (${n})`)));
    creatorSel.addEventListener('change', () => { creator = creatorSel.value; paint(); });
    controls.replaceChildren(sortSel, creatorSel);
  };
  indexStore.ready().then(() => {
    corpus = lens.indexStarterPacks(indexStore.starterPacks(), indexStore);
    buildControls();
    paint();
  });
  const run = () => { query = input.value.trim(); paint(); };
  input.addEventListener('input', run);
  return {
    main: el('div', {},
      el('h1', {}, 'Browse starter packs'),
      el('p', { class: 'small muted' }, 'These are the ones the index knows about; open one to see who is in it and which feeds it names.'),
      el('div', { class: 'card' }, el('div', { class: 'row', style: 'gap:6px' }, input), controls),
      countLine, results),
    side: el('div', { class: 'side' }, ...lensRail()),
  };
}

// feed-index Phase 3: /sp/<handle>/<rkey> — one starter pack, live. Its feeds
// (live, then the index's edges as names when the record lists none), a
// sample of its members, and its joins. No "follow all" here (D-follow: its
// own plan); the link out goes to the network's page, where that button is.
export function lensStarterPackView(params) {
  const handle = decodeURIComponent(params.handle);
  const rkey = decodeURIComponent(params.rkey);
  const host = el('div', {}, skeleton(5));
  const side = el('div', { class: 'side' }, ...lensRail());
  Promise.all([indexStore.ready(), lens.resolveStarterPack({ handle, rkey })])
    .then(([, j]) => {
      if (j.hidden) {
        host.replaceChildren(emptyState('This starter pack is hidden', 'Your moderation settings hide it, so Forage does not show it.',
          el('a', { class: 'btn', href: '/starter-packs' }, 'Browse starter packs')));
        return;
      }
      const inIndex = indexStore.starterPack(j.uri);
      const feedRows = j.feeds.length ? j.feeds
        : lens.indexRows(indexStore.feedsInPack(j.uri).map((u) => indexStore.feed(u)).filter(Boolean), indexStore);
      const feedCard = (f) => el('div', { class: 'card', 'data-starter-pack-feed': f.uri },
        el('a', { href: `/f/${encodeURIComponent(f.creator)}/${encodeURIComponent(f.uri.split('/').pop())}` }, f.title),
        el('div', { class: 'xs muted' }, `by @${f.creator}${f.likeCount === null ? '' : ` · ${fmtScore(f.likeCount)} likes`}${f.source === 'index' ? ' · from the index' : ''}`),
        f.description ? el('div', { class: 'xs muted', style: 'margin-top:4px' }, f.description) : null);
      const person = (m) => el('a', { class: 'row', style: 'gap:8px;align-items:center;min-height:44px', href: `/u/${encodeURIComponent(m.handle)}`, 'data-starter-pack-member': m.handle },
        m.avatar ? el('img', { src: m.avatar, alt: '', class: 'feed-avatar', loading: 'lazy' }) : null,
        el('span', {}, m.displayName || `@${m.handle}`, el('span', { class: 'xs muted' }, ` @${m.handle}`)));
      const outHref = `https://bsky.app/starter-pack/${encodeURIComponent(j.creator)}/${encodeURIComponent(rkey)}`;
      // Follow all / Unfollow all (plan 2026-09-14): two standing actions, each
      // to its own confirm page. A guest's button is the door. Unfollow all is
      // offered only when the LIVE list says she follows at least one member —
      // the index carries no members, so this is one getList read, after the
      // head has painted, and a failed read says so rather than hiding the button.
      const followAll = session
        ? el('a', { class: 'btn primary', href: starterPackHref(handle, rkey, '/follow'), 'data-starter-pack-follow-all': '1' }, 'Follow everyone in it')
        : el('button', { type: 'button', class: 'btn primary', 'data-starter-pack-follow-all': '1' }, 'Follow everyone in it');
      if (!session) followAll.addEventListener('click', () => openAuthSheet());
      const actions = el('div', { class: 'row wrap', style: 'gap:8px;margin-top:10px;align-items:center' }, followAll);
      if (session && j.listUri) {
        lens.listMembers(j.listUri).then((members) => {
          const { counts } = planUnfollows(members);
          actions.setAttribute('data-starter-pack-members-live', String(counts.unfollow));
          if (counts.unfollow > 0) {
            actions.append(el('a', { class: 'btn', href: starterPackHref(handle, rkey, '/unfollow'), 'data-starter-pack-unfollow-all': '1' },
              'Unfollow everyone in it'), el('span', { class: 'xs muted' }, `You follow ${plural(counts.unfollow, 'person', 'people')} on it.`));
          }
        }).catch((e) => {
          actions.setAttribute('data-starter-pack-members-live', 'failed');
          actions.append(el('span', { class: 'xs muted' }, `Could not read the member list — ${e.message}`));
        });
      }
      host.replaceChildren(
        el('div', { class: 'row', style: 'gap:8px;align-items:center;margin-bottom:4px' },
          el('a', { class: 'small', href: '/starter-packs', 'data-back-to-starter-packs': '1' }, '← Starter packs')),
        el('div', { class: 'card', 'data-starter-pack-head': j.uri },
          el('h1', { style: 'margin:0' }, j.name),
          el('div', { class: 'small muted' }, `by ${j.creatorName ? `${j.creatorName} ` : ''}@${j.creator}`),
          el('div', { class: 'row wrap', style: 'gap:12px;margin-top:6px' },
            el('span', { class: 'small' }, el('strong', {}, fmtScore(j.members)), ' members'),
            el('span', { class: 'small' }, el('strong', {}, fmtScore(j.joinedAllTime)), ' joined, all time'),
            j.joinedWeek ? el('span', { class: 'small' }, el('strong', {}, fmtScore(j.joinedWeek)), ' this week') : null),
          j.description ? el('p', { class: 'small', style: 'margin:8px 0 0;white-space:pre-wrap' }, j.description) : null,
          j.warnLabels ? el('div', { class: 'xs muted', style: 'margin-top:6px' }, `Labelled: ${j.warnLabels.join(', ')}`) : null,
          el('div', { class: 'xs muted', style: 'margin-top:6px' }, inIndex ? 'In the index.' : 'Not in the index — opened from a link.'),
          actions,
          el('div', { class: 'xs', style: 'margin-top:6px' },
            el('a', { href: outHref, target: '_blank', rel: 'noopener noreferrer', 'data-starter-pack-out': '1' }, 'Open on bsky.app ↗'),
            el('span', { class: 'muted' }, ' — the network\'s own page for it.'))),
        el('h2', {}, feedRows.length ? `Feeds it names (${feedRows.length})` : 'Feeds'),
        ...(feedRows.length ? feedRows.map(feedCard) : [el('div', { class: 'xs muted' }, 'This starter pack names no feeds.')]),
        el('h2', {}, `People (${j.members})`),
        el('div', { class: 'card' }, ...(j.sample.length ? j.sample.map(person) : [el('div', { class: 'xs muted' }, 'No sample of members came back.')]),
          j.members > j.sample.length ? el('div', { class: 'xs muted', style: 'margin-top:6px' }, `Showing ${j.sample.length} of ${j.members}; the full list is on bsky.app.`) : null));
    })
    .catch((e) => host.replaceChildren(emptyState('Could not open that starter pack',
      `@${handle} / ${rkey} — ${e.message}`, el('a', { class: 'btn', href: '/starter-packs' }, 'Browse starter packs'))));
  return { main: host, side };
}

// ---- Follow all / Unfollow all (plan 2026-09-14-plan-jumpstart-follow-all) ----
// The confirm step, one view with a direction. The member list is read LIVE
// (the index carries no members); the plan of who to follow — or unfollow —
// is the pure core's; the write is the lens' one applyWrites caller, ≤ 50 a
// call. A failed chunk stops the run and the page says how far it got, with
// "Try the rest" re-reading the list so what landed is skipped (D7) — nothing
// is remembered here. A guest reads the same page; the button is the door.
function starterPackHref(handle, rkey, tail = '') {
  return `/sp/${encodeURIComponent(handle)}/${encodeURIComponent(rkey)}${tail}`;
}

// D6 (owner, 2026-09-14: "flip all or flip any"): every member is a row, and a
// row carries its own button — Follow, or Unfollow with *Following* beside it —
// unless it is skipped for a reason, which the row says instead. The per-row
// write is the SAME lens call as the bulk one, with one op: a single follow made
// here still says which starter pack it came through (D2), and the invariants stay
// as they are. A guest sees the rows and no buttons.
const SKIP_WORDS = { me: 'you', blocked: 'blocked', muted: 'muted', hidden: 'hidden by your settings' };

function followRow(entry, { onFollow, onUnfollow }) {
  const { m } = entry;
  const row = el('div', { class: 'row', style: 'gap:8px;align-items:center;min-height:44px', 'data-follow-row': m.did });
  const paint = () => {
    // the Unfollow button says the state; the word is for a reader with no button
    const right = entry.followingUri
      ? [onUnfollow ? el('button', { type: 'button', class: 'btn sm', 'data-unfollow-one': m.did }, 'Unfollow')
        : el('span', { class: 'xs muted' }, 'Following')]
      : entry.skip
        ? [el('span', { class: 'xs muted', 'data-follow-row-skip': entry.skip }, SKIP_WORDS[entry.skip])]
        : [onFollow ? el('button', { type: 'button', class: 'btn sm', 'data-follow-one': m.did }, 'Follow') : null];
    // replaceChildren stringifies a null (the first mock capture read "null" on
    // every avatar-less row): every child list here is filtered
    row.replaceChildren(...[
      m.avatar ? el('img', { src: m.avatar, alt: '', class: 'feed-avatar', loading: 'lazy' }) : null,
      el('a', { href: `/u/${encodeURIComponent(m.handle)}`, style: 'flex:1;min-width:0' },
        m.displayName || `@${m.handle}`, el('span', { class: 'xs muted' }, ` @${m.handle}`)),
      ...right].filter(Boolean));
    if (entry.followingUri) row.setAttribute('data-follow-state', 'following'); else row.removeAttribute('data-follow-state');
    const btn = row.querySelector('button');
    if (btn) btn.addEventListener('click', async () => {
      btn.disabled = true;
      try { await (entry.followingUri ? onUnfollow(entry) : onFollow(entry)); }
      catch (e) { toast(e.reason || e.message, 'err'); btn.disabled = false; return; }
      paint();
    });
  };
  paint();
  return { row, paint };
}

// The plan's counts, from the rows' CURRENT state — every per-row flip moves
// them, so the heading, the sentence and the big button always agree.
function followCounts(entries) {
  const c = { follow: 0, following: 0, me: 0, blocked: 0, muted: 0, hidden: 0 };
  for (const e of entries) {
    if (e.followingUri) c.following += 1;
    else if (e.skip) c[e.skip] += 1;
    else c.follow += 1;
  }
  return c;
}

function followPlanSentence(direction, c, total) {
  const n = direction === 'follow' ? c.follow : c.following;
  if (!session) {
    return direction === 'follow'
      ? `Sign in to follow everyone in it, or anyone in it. Forage adds ${plural(n, 'follow record')} to your account, in batches of ${CHUNK_SIZE}, and skips anyone you already follow, block or mute.`
      : `Sign in to see who on this list you follow. Forage removes those follow records from your account, in batches of ${CHUNK_SIZE}.`;
  }
  if (direction === 'follow') {
    const skipped = c.me + c.blocked + c.muted + c.hidden;
    const words = ['me', 'blocked', 'muted', 'hidden'].filter((k) => c[k]).map((k) => (k === 'me' ? 'you' : `${c[k]} ${SKIP_WORDS[k]}`));
    const head = n
      ? `Forage will add ${plural(n, 'follow record')} to your account, in batches of ${CHUNK_SIZE}.` + (c.following ? ` Already following ${c.following}.` : '')
      : `You follow ${plural(c.following, 'person', 'people')} on this list — everyone Forage would add.`;
    return head + (skipped ? ` Skipped ${skipped} (${words.join(', ')}).` : '');
  }
  if (!n) return `You follow nobody on this list.`;
  return `Forage will remove ${plural(n, 'follow record')} from your account — everyone on this list you follow, whenever you followed them — in batches of ${CHUNK_SIZE}.`
    + (total - n ? ` ${total - n} on the list you do not follow.` : '');
}

function starterPackFollowPage(params, direction) {
  const handle = decodeURIComponent(params.handle);
  const rkey = decodeURIComponent(params.rkey);
  const host = el('div', { 'data-follow-all-page': direction }, skeleton(5));
  const side = el('div', { class: 'side' }, ...lensRail());
  const back = () => el('div', { class: 'row', style: 'gap:8px;align-items:center;margin-bottom:4px' },
    el('a', { class: 'small', href: starterPackHref(handle, rkey), 'data-back-to-starter-pack': '1' }, '← Back to the starter pack'));
  const verb = direction === 'follow' ? 'Follow' : 'Unfollow';
  const past = direction === 'follow' ? 'Followed' : 'Unfollowed';

  const render = async () => {
    const j = await lens.resolveStarterPack({ handle, rkey });
    if (j.hidden) {
      host.replaceChildren(back(), emptyState('This starter pack is hidden',
        'Your moderation settings hide it, so Forage will not follow or unfollow anyone in it.',
        el('a', { class: 'btn', href: '/starter-packs' }, 'Browse starter packs')));
      return;
    }
    if (!j.listUri) {
      host.replaceChildren(back(), emptyState('This starter pack names no list', 'There is nobody here to follow or unfollow.',
        el('a', { class: 'btn', href: starterPackHref(handle, rkey) }, 'Back to the starter pack')));
      return;
    }
    const members = await lens.listMembers(j.listUri);
    const via = { uri: j.uri, cid: j.cid };
    // one entry per member: the reason it is skipped (never 'following' — that
    // is the followingUri's job, and it moves), and the uri when followed
    const reasons = new Map(planFollows(members, { myDid: session?.did || null }).skipped
      .filter((s) => s.reason !== 'following').map((s) => [s.member.did, s.reason]));
    const entries = members.map((m) => ({ m, followingUri: m.followingUri, skip: reasons.get(m.did) || null }));
    // the direction's targets first, then the rest — a page is read top down
    const isTarget = (e) => (direction === 'follow' ? !e.followingUri && !e.skip : !!e.followingUri);
    entries.sort((a, b) => Number(isTarget(b)) - Number(isTarget(a)));

    const title = el('h1', { style: 'margin:0' });
    const planLine = el('p', { class: 'small', 'data-follow-all-plan': '1' });
    const progress = el('div', { class: 'small', 'data-follow-all-progress': '1', 'aria-live': 'polite', role: 'status' });
    const result = el('div', { class: 'small', style: 'margin-top:8px' });
    const commit = el('button', { type: 'button', class: 'btn primary', 'data-follow-all-commit': '1' });
    const targets = () => entries.filter(isTarget);
    const paintHead = () => {
      const c = followCounts(entries);
      const n = targets().length;
      title.textContent = n ? `${verb} ${plural(n, 'person', 'people')}` : `Nobody left to ${verb.toLowerCase()}`;
      planLine.textContent = followPlanSentence(direction, c, entries.length);
      commit.textContent = `${verb} ${plural(n, 'person', 'people')}`;
      commit.hidden = !session || n === 0;
    };
    const onFollow = session ? async (e) => { const done = await lens.followAll([e.m.did], { via }); e.followingUri = done.get(e.m.did) || null; paintHead(); } : null;
    const onUnfollow = session ? async (e) => { await lens.unfollowAll([e.followingUri], { dids: [e.m.did] }); e.followingUri = null; paintHead(); } : null;
    const rows = new Map(entries.map((e) => [e.m.did, followRow(e, { onFollow, onUnfollow })]));
    const repaint = (dids) => { for (const did of dids) rows.get(did)?.paint(); };
    paintHead();

    const door = el('button', { type: 'button', class: 'btn primary', 'data-follow-all-door': '1' }, `Sign in to ${verb.toLowerCase()}`);
    door.addEventListener('click', () => openAuthSheet());
    const finish = (text, retry) => {
      commit.remove();
      progress.textContent = '';
      result.setAttribute('data-follow-all-result', '1');
      result.replaceChildren(...[text, retry ? ' ' : null, retry].filter(Boolean));
    };
    commit.addEventListener('click', async () => {
      const batch = targets();
      const n = batch.length;
      commit.disabled = true;
      const onProgress = (done, total) => { progress.textContent = `${verb}ing… ${done} of ${total}`; };
      const settle = (uris) => {
        for (const e of batch) {
          if (direction === 'follow') { const uri = uris.get(e.m.did); if (uri) e.followingUri = uri; }
        }
      };
      try {
        if (direction === 'follow') {
          settle(await lens.followAll(batch.map((e) => e.m.did), { via, onProgress, wholePack: true }));
        } else {
          await lens.unfollowAll(batch.map((e) => e.followingUri), { dids: batch.map((e) => e.m.did), onProgress });
          for (const e of batch) e.followingUri = null;
        }
        repaint(batch.map((e) => e.m.did)); paintHead();
        finish(`${past} ${plural(n, 'person', 'people')}.`);
      } catch (e) {
        const done = e.done ?? 0;
        if (direction === 'follow' && e.followed) settle(e.followed);
        else for (const en of batch.slice(0, done)) en.followingUri = null;
        repaint(batch.map((en) => en.m.did)); paintHead();
        const retry = el('button', { type: 'button', class: 'btn sm', 'data-follow-all-retry': '1' }, 'Try the rest');
        retry.addEventListener('click', () => { host.replaceChildren(skeleton(5)); render().catch(fail); });
        finish(`${past} ${done} of ${n}; the rest did not go through — ${e.reason || e.message}`, retry);
      }
    });
    host.replaceChildren(back(), title,
      el('div', { class: 'xs muted' }, `A starter pack by @${j.creator}: ${j.name}`),
      planLine, session ? commit : door, progress, result,
      el('div', { class: 'card', style: 'margin-top:10px' }, ...[...rows.values()].map((r) => r.row)));
  };
  const fail = (e) => host.replaceChildren(back(), emptyState('Could not open that starter pack',
    `@${handle} / ${rkey} — ${e.message}`, el('a', { class: 'btn', href: '/starter-packs' }, 'Browse starter packs')));
  render().catch(fail);
  return { main: host, side };
}

export const lensStarterPackFollowView = (params) => starterPackFollowPage(params, 'follow');
export const lensStarterPackUnfollowView = (params) => starterPackFollowPage(params, 'unfollow');

// feed-index Phase 2b (D-own, owner 2026-09-08: "user manageable in case they
// want to dump ours and upload their own … equitable … LTS … independence from
// a central authority"): the Discovery index section under Advanced. Three
// words for the mode — Add (yours over Forage's), Replace (yours alone), Off
// (the live list only) — and one way in for a file: paste it or pick it. The
// file goes through the same validator ours does; a refused one says which
// row and why and leaves the previous good one standing. Device-local; the
// PDS record that follows you is the named follow-up.
function discoveryIndexSection() {
  // Plan 2026-09-21 own-index-on-the-pds, Phase 4: the same section, with ONE
  // more choice under the dial — where the file is kept. On this browser
  // (the default), on your atmo provider account as the file (a blob in your
  // repo), or as a link Forage fetches when you ask. The account half is
  // js/index-pds.js; the words on the status line say which place is in use
  // and how old the copy is, and a fetch that failed says so without touching
  // the choice (§ E). A guest reads the first option only, in a sentence.
  const did = session?.did || null;
  const acct = did ? indexPds.cachedAccount(did) : null;
  const rec = acct?.record || null;
  const own = indexPrefs.own();
  const oldOwn = indexPrefs.oldOwn();
  const eff = indexPds.effective(did);
  const kept = rec ? (rec.kind === 'file' ? 'account-file' : 'account-link') : 'browser';
  const st = indexStore.status();
  const status = el('div', { class: 'xs muted', 'data-index-status': st.status, 'data-index-kept': rec ? kept : (own ? 'browser' : 'none'), style: 'margin-bottom:6px' });
  const day = (iso) => (iso ? String(iso).slice(0, 10) : '');
  const sentence = (words) => `${words.charAt(0).toUpperCase()}${words.slice(1)}.`;
  const say = () => {
    const s = indexStore.status();
    const shipped = s.generatedAt ? `Forage's index was built ${day(s.generatedAt)}` : 'Forage\'s index';
    const now = { forage: `${shipped} — ${s.counts.feeds} feeds, ${s.counts.starterPacks} starter packs. In use.`,
      merged: `${shipped}; yours is laid over it (${s.counts.feeds} feeds in all).`,
      mine: `Yours alone is in use (${s.counts.feeds} feeds, ${s.counts.starterPacks} starter packs).`,
      off: 'The index is off: browse shows the live popular list alone.',
      missing: 'Forage\'s index did not load; browse shows the live list alone.',
      invalid: `Forage's index was refused (${s.errors[0] || 'malformed'}); browse shows the live list alone.`,
      loading: 'Loading…' }[s.status] || '';
    const fetched = acct?.fetchedAt ? `, fetched ${day(acct.fetchedAt)}` : '';
    const yours = rec
      ? (rec.kind === 'file'
        ? `Yours: ${rec.name || 'your file'} — kept on your atmo provider account as the file${fetched}.`
        : `Yours: ${rec.name ? `${rec.name} — ` : ''}the link ${rec.url}, kept on your atmo provider account${fetched}.`)
      : own ? `Your file: ${own.name || 'unnamed'}, ${own.index.feeds.length} feeds, ${own.index.starterPacks.length} starter packs — on this browser only.`
        : oldOwn ? sentence(indexPds.oldWords(oldOwn.version))
          : 'No file of yours is stored.';
    const fallback = eff.fallback ? ` ${sentence(eff.fallback)}` : '';
    status.textContent = `${now} ${yours}${fallback}`;
    status.dataset.indexStatus = s.status;
  };
  say();
  // the line is written before the index has loaded on a cold page, and on main
  // nothing repainted it — a guest read "Loading…" until they pressed something
  // (the mock's Current frames say so). Repaint once the store is ready.
  if (st.status === 'loading') indexStore.ready().then(say).catch(() => {});
  const errBox = el('div', { class: 'xs', 'data-feedindex-errors': '1', style: 'white-space:pre-wrap;color:var(--danger,#b00)' });
  const settle = () => indexStore.reload(indexPds.effective(did)).then(() => rerenderNow());
  // One `.pillsel` dial, the same dressing as the thread dials above it: a
  // 44px control on a phone. (Radios were tried first; a closed <details>
  // does not hide a display:flex label, and Chrome kept them at 13px under
  // the tap floor — mobile-fit.workflow.mjs caught it.)
  const modeValue = indexPrefs.mode() === 'off' ? 'off' : rec ? rec.mode : oldOwn ? 'forage' : indexPrefs.mode();
  const MODES = [['forage', 'Forage\'s index — the file that ships with the app'],
    ['add', 'Add mine — my file laid over Forage\'s; mine wins where they name the same thing'],
    ['replace', 'Replace with mine — my file alone'],
    ['off', 'Off — no index; the live popular list only']];
  // max-width: a select is as wide as its longest option, and "Add mine — my
  // file laid over Forage's; …" is wider than a phone (own-index journey,
  // 2026-09-21: the dial reached 581px at 390 and the page scrolled sideways)
  const modeSel = el('select', { class: 'pillsel', id: 'feedindex-mode', 'data-feedindex-mode': '1', 'aria-label': 'Which discovery index to use', style: 'max-width:100%' },
    ...MODES.map(([id, label]) => el('option', { value: id, selected: modeValue === id || false,
      disabled: (id === 'replace' || id === 'add') && !own && !rec ? true : false }, label)));
  modeSel.addEventListener('change', async () => {
    const mode = modeSel.value;
    errBox.textContent = '';
    modeSel.disabled = true;
    try {
      if (rec && did) {
        // with a record: add/replace edit it in place; Off is this device's (D4);
        // Forage's brings the file back here first, so nothing is lost
        if (mode === 'add' || mode === 'replace') { await indexPds.setMode(lens, did, mode); indexPrefs.setMode(mode); }
        else if (mode === 'off') indexPrefs.setMode('off');
        else { await indexPds.unpublish(lens, did); indexPrefs.setMode('forage'); }
      } else {
        indexPrefs.setMode(mode);
      }
      await settle();
    } catch (e) { errBox.textContent = e.message; modeSel.value = modeValue; modeSel.disabled = false; }
  });
  // Where it is kept — the plan's one addition. The put for a link happens on
  // its own button, because a link has to be typed first.
  const WHERE = [['browser', 'On this browser only'],
    ['account-file', 'On your atmo provider account — the file'],
    ['account-link', 'On your atmo provider account — a link']];
  const whereSel = did ? el('select', { class: 'pillsel', id: 'feedindex-where', 'data-feedindex-where': '1', 'aria-label': 'Where your index is kept', style: 'max-width:100%' },
    ...WHERE.map(([id, label]) => el('option', { value: id, selected: kept === id || false,
      disabled: id === 'account-file' && !own && rec?.kind !== 'file' ? true : false }, label))) : null;
  const linkInput = el('input', { type: 'url', id: 'feedindex-url', 'data-feedindex-url': '1', placeholder: 'https://…/index.json',
    value: rec?.kind === 'url' ? rec.url : '', 'aria-label': 'The link to your index', style: 'min-height:44px;width:100%;box-sizing:border-box' });
  const keepLink = el('button', { type: 'button', class: 'btn sm', 'data-feedindex-keep-link': '1' }, 'Keep this link');
  const linkRow = el('div', { hidden: kept === 'account-link' ? false : true, style: 'margin:6px 0' },
    el('label', { class: 'xs', for: 'feedindex-url' }, 'The link — https only; fetched now, and again whenever you press Refresh'),
    linkInput, el('div', { style: 'margin-top:6px' }, keepLink));
  const busy = (on) => { if (whereSel) whereSel.disabled = on; keepLink.disabled = on; };
  keepLink.addEventListener('click', async () => {
    errBox.textContent = '';
    busy(true);
    try {
      await indexPds.publishUrl(lens, did, { url: linkInput.value.trim(), mode: rec?.mode || (indexPrefs.mode() === 'replace' ? 'replace' : 'add') });
      await settle();
    } catch (e) { errBox.textContent = e.message; busy(false); }
  });
  if (whereSel) {
    whereSel.addEventListener('change', async () => {
      const v = whereSel.value;
      errBox.textContent = '';
      if (v === 'account-link') { linkRow.hidden = false; linkInput.focus(); return; }
      linkRow.hidden = true;
      busy(true);
      try {
        if (v === 'account-file') await indexPds.publishFile(lens, did);
        else if (v === 'browser' && rec) await indexPds.unpublish(lens, did);
        await settle();
      } catch (e) { errBox.textContent = e.message; whereSel.value = kept; busy(false); }
    });
  }
  const refresh = rec ? el('button', { type: 'button', class: 'btn sm', 'data-feedindex-refresh': '1' }, 'Refresh') : null;
  if (refresh) {
    refresh.addEventListener('click', async () => {
      errBox.textContent = '';
      refresh.disabled = true;
      const c = await indexPds.refresh(lens, did, { force: true });
      if (c.error) errBox.textContent = c.error;
      await settle();
    });
  }
  // A pasted or chosen file lands where the index is KEPT: on this browser, as
  // before; on the account, it replaces the file there (a link becomes the
  // file) — the record wins over a device file (D6), so a paste that only
  // touched the device would be a silent nothing (caught on the first mock
  // frames, 2026-09-21).
  const takeText = async (text, name) => {
    const r = indexPrefs.parseOwnText(text);
    if (!r.ok) { errBox.textContent = `Not stored — ${r.errors.slice(0, 6).join('\n')}`; return; }
    try { indexPrefs.setOwn({ index: r.index, name }); } catch (e) { errBox.textContent = e.message; return; }
    errBox.textContent = '';
    if (rec && did) {
      busy(true);
      try { await indexPds.publishFile(lens, did); } catch (e) { errBox.textContent = e.message; indexPrefs.clearOwn(); busy(false); return; }
      toast(`Stored ${name || 'your index'}: ${r.index.feeds.length} feeds, ${r.index.starterPacks.length} starter packs — kept on your atmo provider account as the file.`, 'ok');
    } else {
      toast(`Stored ${name || 'your index'}: ${r.index.feeds.length} feeds, ${r.index.starterPacks.length} starter packs. Added over Forage's.`, 'ok');
    }
    settle();
  };
  // An index saved before the format changed cannot come back to this browser,
  // so the dials refuse it and leave the record alone. Taking it off the
  // account is its own press, in its own words (plan 2026-12-22, step 13a).
  const removeOld = rec && acct.oldVersion !== null
    ? el('button', { type: 'button', class: 'btn sm', 'data-feedindex-remove-old': '1' }, 'Remove the old-format index from my account') : null;
  if (removeOld) {
    removeOld.addEventListener('click', async () => {
      errBox.textContent = '';
      removeOld.disabled = true;
      try { await indexPds.removeOld(lens, did); await settle(); } catch (e) { errBox.textContent = e.message; removeOld.disabled = false; }
    });
  }
  const paste = el('textarea', { rows: 3, placeholder: 'Paste an index file here (JSON, "v": 2)…', 'data-feedindex-paste': '1',
    style: 'width:100%;font-family:monospace;font-size:12px' });
  const pasteBtn = el('button', { type: 'button', class: 'btn sm', 'data-feedindex-store': '1' }, 'Store pasted file');
  pasteBtn.addEventListener('click', () => { if (paste.value.trim()) takeText(paste.value, 'pasted'); });
  const file = el('input', { type: 'file', accept: 'application/json,.json', 'data-feedindex-file': '1', 'aria-label': 'Choose an index file', style: 'min-height:44px' });
  file.addEventListener('change', async () => {
    const f = file.files && file.files[0];
    if (!f) return;
    takeText(await f.text(), f.name);
  });
  const clear = el('button', { type: 'button', class: 'btn sm', 'data-feedindex-clear': '1', disabled: !(own || oldOwn) || undefined }, 'Forget my file');
  clear.addEventListener('click', () => { indexPrefs.clearOwn(); settle(); });
  return [
    el('div', { 'data-feedindex-section': '1' },
      el('h3', { style: 'font-size:var(--t-md);margin:12px 0 4px' }, 'Discovery index'),
      el('div', { class: 'xs muted', style: 'margin-bottom:6px' },
        'Browse feeds and Browse starter packs start from an index — a file that ships with Forage naming thousands of feeds and starter packs, built weekly from the network. ' +
        'It is an editorial choice, so it is yours to change: lay your own file over it, use yours instead, or switch it off and browse the live list alone. ' +
        'Kept on your atmo provider account, your file follows you to every browser you sign in on — as the file itself, or as a link Forage fetches when you ask. ' +
        'The format is documented in docs/FEED-INDEX.md, and a file that does not fit it is refused with the reason.'),
      status,
      removeOld ? el('div', { style: 'margin-bottom:6px' }, removeOld) : '',
      el('label', { style: 'display:flex;flex-direction:column;align-items:flex-start;gap:4px', for: 'feedindex-mode' },
        el('span', { class: 'xs' }, 'Which index'), modeSel),
      whereSel
        ? el('label', { style: 'display:flex;flex-direction:column;align-items:flex-start;gap:4px;margin-top:6px', for: 'feedindex-where' },
          el('span', { class: 'xs' }, 'Where it is kept'), whereSel)
        : el('div', { class: 'xs muted', 'data-feedindex-guest': '1', style: 'margin-top:6px' },
          'Sign in to keep it on your atmo provider account — it follows you to every browser you sign in on.'),
      linkRow,
      el('div', { style: 'margin:8px 0 4px' }, paste),
      // NOT class="row" (see the hashtag sections above): `.row` is display:flex,
      // which overrides the UA rule hiding a closed <details>'s children
      el('div', { style: 'margin-top:6px' }, ...[pasteBtn, ' ', file, ' ', clear, refresh ? ' ' : null, refresh].filter(Boolean)),
      errBox),
  ];
}

export function lensFeedsView() {
  const results = el('div', { class: 'stack' }, skeleton(4));
  const controls = el('div', { class: 'row wrap', style: 'gap:6px;margin-top:8px', 'data-feed-controls': '1' });
  const countLine = el('div', { class: 'xs muted', style: 'margin:6px 0' });
  const input = el('input', { type: 'text', placeholder: 'Search feeds…', 'data-feed-search': '1' });

  // 4b: the loaded corpus and the view over it. Browse holds all 117 feeds, so
  // these sorts describe the whole list; a query is a slice of an unbounded
  // index, so sorting is disabled there and the server's relevance order shows.
  let corpus = [];
  let searching = false;
  let sort = 'popular';
  let platform = '';
  let videoOnly = false;
  // feed-index Phase 2: the Bluesky-listed rows are the ones the per-feed
  // probes (liveness, rising) run over — 117 requests, as before. Index rows
  // are NOT probed: the harvest's floor already buys 87% live (D5), and
  // probing ~1,500 more feeds on arrival is the cost this file exists to
  // avoid. Their counts arrive by hydration, 25 per request, in shown order.
  let browseUris = [];
  let hydrating = false;
  // device run 2026-09-14 (Pixel, offline): the live call failing must not
  // hide a present index — the file is the whole point of being offline. When
  // Bluesky did not answer, this holds the reason, the corpus is the index's
  // rows alone, and the count line says so instead of "Discovery failed".
  let liveError = null;
  let paintTimer = null;
  const paintSoon = () => { if (paintTimer) return; paintTimer = setTimeout(() => { paintTimer = null; paint(); }, 120); };
  // 4c: uri → { d7, d30, capped }. Measured lazily, ONCE per page load, the
  // first time a Rising sort is chosen — 117 requests is not something to spend
  // on arrival for a sort nobody may pick.
  let windows = new Map();
  let measuring = false;
  // 4d: uri → live | stale | empty | silent. Defaulted ON for search, where a
  // third of results are dead or stale (D6), and OFF for browse, where 0 of 117
  // popular feeds were (the filter would be dead weight there).
  let states = new Map();
  let hideDead = false;
  let probing = false;

  const card = (f) => {
    // 3v (from main): the shareable form carries the creator, and the source
    // registry keeps it so every link the app draws can use that form.
    registerSource({ slug: f.uri.split('/').pop(), humanSlug: slugifyFeedName(f.title), title: f.title,
      kind: 'feed', creator: f.creator, source: { kind: 'feed', uri: f.uri } });
    return el('div', { class: 'card', 'data-discover-feed': f.uri },
      el('div', { class: 'row spread wrap', style: 'gap:8px;align-items:center' },
        el('div', { class: 'row', style: 'gap:8px;align-items:center;min-width:0' },
          f.avatar ? el('img', { src: f.avatar, alt: '', class: 'feed-avatar', loading: 'lazy' }) : null,
          el('div', { style: 'min-width:0' },
            el('a', { href: feedPath({ creator: f.creator, uri: f.uri }) || `/f/${f.uri.split('/').pop()}` }, f.title),
            el('div', { class: 'xs muted' },
              // D2: an index row has no count until hydrated — say so, never a zero
              `by @${f.creator} · ${f.likeCount === null ? 'likes loading…' : `${fmtScore(f.likeCount)} likes`}`,
              risingNote(f),
              f.platform ? ` · built on ${f.platform}` : '',
              f.video ? ' · video' : '',
              f.lang ? ` · ${f.lang}` : ''),
            provenance(f)))),
      f.description ? el('div', { class: 'xs muted', style: 'margin-top:4px' }, f.description) : null);
  };

  // feed-index Phase 2: whose row this is, always. "Bluesky lists it" is the
  // popular list; "in the index" is the file that ships with Forage (or the
  // forager's own — the store's status says which); "in N starter packs" is the
  // edges, offline (D7).
  const provenance = (f) => {
    const bits = [];
    if (f.source === 'popular' || f.source === 'both') bits.push('Bluesky lists it');
    if (f.source === 'index' || f.source === 'both') bits.push(indexStore.status().status === 'mine' ? 'in your index' : 'in the index');
    if (f.inPacks) bits.push(`in ${f.inPacks} starter pack${f.inPacks === 1 ? '' : 's'}`);
    return bits.length ? el('div', { class: 'xs muted', 'data-provenance': f.source || 'popular' }, bits.join(' · ')) : null;
  };

  const risingNote = (f) => {
    const w = windows.get(f.uri);
    if (!sort.startsWith('rising')) return '';
    if (!w) return measuring ? ' · measuring…' : ' · not measured';
    const n = sort === 'rising7' ? w.d7 : w.d30;
    const span = sort === 'rising7' ? '7d' : '30d';
    // a full page is a floor, not a number (D2)
    return ` · ${w.capped && n >= 100 ? '100+' : n} likes in ${span}`;
  };

  const paint = () => {
    const ranked = searching ? corpus : sortFeeds(filterFeeds(corpus, { platform, video: videoOnly }), sort, windows);
    const live = hideDead ? liveFeeds(ranked, states) : null;
    const shown = live ? live.kept : ranked;
    results.replaceChildren(...(shown.length
      ? shown.map(card)
      : [emptyState('No feeds found', searching
          ? 'Nothing matched that search.'
          : 'No feed in the list matches those filters. Widen them and it comes back.')]));
    // feed-index Phase 2: two sentences, because they are two corpora. The
    // Bluesky-listed count keeps its exact wording (signin.workflow.mjs holds
    // "N of 5 feeds. Hiding…"); the index gets its own sentence after it.
    const isIdx = (f) => f.source === 'index';
    const fromIndex = corpus.filter(isIdx).length;
    const shownIndex = shown.filter(isIdx).length;
    const popular = corpus.length - fromIndex;
    const shownPopular = shown.length - shownIndex;
    const whose = indexStore.status().status === 'mine' ? 'your' : 'the';
    const base = liveError
      ? (searching
        ? `${shown.length} result${shown.length === 1 ? '' : 's'} from ${whose} index — Bluesky did not answer (${liveError}).`
        : `Bluesky did not answer (${liveError}). ${shownIndex === fromIndex ? fromIndex : `${shownIndex} of ${fromIndex}`} from ${whose} index${indexWords()}.`)
      : searching
        ? `${shown.length} result${shown.length === 1 ? '' : 's'} — ${shownIndex ? `${shownIndex} from the index first, then ` : ''}in the order Bluesky's search ranked them.`
        : shownPopular === popular
          ? `All ${popular} feeds Bluesky lists as popular.`
          : `${shownPopular} of ${popular} feeds.`;
    const indexSentence = liveError ? ''
      : fromIndex && !searching
        ? ` Plus ${shownIndex === fromIndex ? fromIndex : `${shownIndex} of ${fromIndex}`} from ${whose} index${indexWords()}.`
        : (searching ? '' : indexWords());
    // 4c: say what Rising is counting, and that joins are not countable at all
    // 4d: never filter silently — say how many went where, and keep `silent`
    // separate from `stale`, because one is an observation and the other is the
    // absence of one (D9).
    const dropped = live && (live.stale + live.silent + live.empty)
      ? ` Hiding ${[live.stale && `${live.stale} stale`, live.empty && `${live.empty} empty`,
          live.silent && `${live.silent} that did not answer`].filter(Boolean).join(', ')}.` +
        (live.silent && !session ? ' Some of those may be personalized feeds that need you signed in.' : '')
      : (hideDead && probing ? ' Checking which are still alive…' : '');
    const note = sort.startsWith('rising')
      ? ` Ranked by likes gained in the last ${sort === 'rising7' ? '7 days' : '30 days'}` +
        `${measuring ? ` — measured ${windows.size} of ${browseUris.length} so far…` : ''}` +
        `${fromIndex ? ' — over the Bluesky-listed feeds; index rows are not measured and sort by their band' : ''}. ` +
        'Joining a feed is private, so likes are the only public signal there is.'
      : '';
    countLine.replaceChildren(base + dropped + indexSentence + note);
  };

  // the index's status in words: for a loaded index just its age, which the
  // sentence above wraps; otherwise the whole reason it is absent
  const indexWords = () => {
    const s = indexStore.status();
    return s.status === 'forage' || s.status === 'merged' || s.status === 'mine' ? (s.generatedAt ? ` (built ${s.generatedAt.slice(0, 10)})` : '') : indexStatusWords();
  };

  // feed-index Phase 2: counts for index rows, 25 per request, in the order
  // they are shown, each landing into the row the list is already painting
  // from (3l's idiom). A row posture hides once its live labels arrive is
  // dropped — the file's label was a hint; the AppView's is the authority.
  const ensureHydration = () => {
    if (hydrating) return;
    const want = corpus.filter((f) => f.likeCount === null).map((f) => f.uri);
    if (!want.length) return;
    hydrating = true;
    lens.hydrateFeeds(want, {
      onFeed: (uri, row) => {
        const i = corpus.findIndex((f) => f.uri === uri);
        if (i < 0) return;
        if (row === null) corpus.splice(i, 1);
        else Object.assign(corpus[i], { likeCount: row.likeCount, avatar: row.avatar || corpus[i].avatar,
          indexedAt: row.indexedAt, description: corpus[i].description || row.description, video: corpus[i].video || row.video });
        paintSoon();
      },
    }).finally(() => { hydrating = false; paintSoon(); });
  };

  // 4b: sorting a search slice would claim to rank everything that matched, so
  // the controls disable rather than lie. Browse gets the whole corpus.
  const buildControls = () => {
    const sortSel = el('select', { 'data-feed-sort': '1', disabled: searching || undefined,
      title: searching ? 'Search results keep Bluesky\'s relevance order' : 'Orders the whole popular list' },
      ...[['popular', 'Popular'], ['likes', 'Most liked'], ['rising7', 'Rising · 7 days'],
          ['rising30', 'Rising · 30 days'], ['new', 'Newest'], ['old', 'Oldest']]
        .map(([v, l]) => el('option', { value: v, selected: sort === v || false }, l)));
    sortSel.addEventListener('change', () => { sort = sortSel.value; ensureWindows(); paint(); });

    const hosts = platforms(corpus);
    const platSel = el('select', { 'data-feed-platform': '1', disabled: searching || undefined,
      title: 'Feeds are built on services — this narrows to one builder' },
      el('option', { value: '', selected: platform === '' || false }, 'Any builder'),
      ...hosts.map(({ host, count }) =>
        el('option', { value: host, selected: platform === host || false }, `${host} (${count})`)));
    platSel.addEventListener('change', () => { platform = platSel.value; paint(); });

    const vid = el('label', { class: 'xs', style: 'display:flex;gap:4px;align-items:center' },
      el('input', { type: 'checkbox', 'data-feed-video': '1', checked: videoOnly || undefined,
        disabled: searching || undefined }), 'Video only');
    vid.querySelector('input').addEventListener('change', (e) => { videoOnly = e.target.checked; paint(); });

    // 4d: checked by default (search since 4d — a third of results were dead or
    // stale; the popular list since v11 decision 26) and a real control, not a
    // hidden behaviour.
    const alive = el('label', { class: 'xs', style: 'display:flex;gap:4px;align-items:center' },
      el('input', { type: 'checkbox', 'data-feed-alive': '1', checked: hideDead || undefined }),
      'Hide inactive');
    alive.querySelector('input').addEventListener('change', (e) => {
      hideDead = e.target.checked;
      ensureLiveness();
      paint();
    });

    controls.replaceChildren(sortSel, platSel, vid, alive);
  };

  // 4c: 24h is NOT offered. Measured over the whole corpus, only 9 of 117 feeds
  // got 2 or more likes in a day — the window is mostly ties at zero and would
  // present noise as a ranking. 7d and 30d separate them.
  const ensureWindows = () => {
    if (!sort.startsWith('rising') || measuring || windows.size) return;
    measuring = true;
    paint();
    lens.likeWindows(browseUris, {
      nowMs: Date.now(),
      // progressive: each measurement lands in the map the view is already
      // rendering from, so the list reorders as the counts arrive (3l's idiom)
      onWindow: (uri, w) => { windows.set(uri, w); paint(); },
    }).finally(() => { measuring = false; paint(); });
  };

  const ensureLiveness = () => {
    if (!hideDead || probing || states.size) return;
    probing = true;
    paint();
    lens.liveness(browseUris, {
      nowMs: Date.now(),
      onState: (uri, st) => { states.set(uri, st); paint(); },
    }).finally(() => { probing = false; paint(); });
  };

  const run = (query) => {
    searching = !!query;
    results.replaceChildren(skeleton(3));
    countLine.replaceChildren('');
    // feed-index Phase 2: browse is the popular list ∪ the index; a search is
    // the index's own matches FIRST (instant, offline, band-ranked) and then
    // the server's slice in its order, so "look wider on Bluesky" is the
    // same box. The store is ready once per page load and read from memory.
    indexStore.ready()
      .then(() => lens.discoverFeeds({ query, index: indexStore }))
      .then((feeds) => {
        liveError = null;
        const fromIndex = searching ? lens.indexRows(indexStore.search(query).feeds, indexStore) : [];
        const have = new Set(feeds.map((f) => f.uri));
        corpus = [...fromIndex.filter((f) => !have.has(f.uri)), ...feeds];
        browseUris = feeds.filter((f) => f.source !== 'index').map((f) => f.uri);
        windows = new Map();   // a new corpus invalidates the measurements
        states = new Map();
        // feed-row v11 decision 26 (owner, 2026-08-30: "make the hide inactive on
        // browse all feeds the default"): ON for the popular list too — that day
        // 46 of its 111 were stale, empty or silent (30 / 3 / 13). It was on
        // for search only (4d); the line still says how many went, and the box
        // still turns it off.
        hideDead = true;
        if (!searching) { platform = ''; videoOnly = false; }
        if (searching && sort.startsWith('rising')) sort = 'popular';
        buildControls();
        ensureWindows();
        ensureLiveness();
        paint();
        ensureHydration();
      })
      .catch((e) => {
        // The index answers alone when it can (offline, AppView down): its
        // rows, band-ranked, with the reason in the count line. Only an
        // absent index leaves the page with nothing to show.
        const rows = indexStore.feeds().length
          ? lens.indexRows(searching ? indexStore.search(query).feeds : indexStore.feeds(), indexStore)
          : [];
        if (!rows.length) {
          controls.replaceChildren();
          results.replaceChildren(emptyState('Discovery failed', e.message));
          return;
        }
        liveError = e.message;
        corpus = rows;
        browseUris = [];
        windows = new Map();
        states = new Map();
        hideDead = true;
        if (!searching) { platform = ''; videoOnly = false; }
        if (sort.startsWith('rising')) sort = 'popular';
        buildControls();
        paint();
        ensureHydration();
      });
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(input.value.trim() || undefined); });
  const go = el('button', { class: 'btn sm primary' }, 'Search');
  go.addEventListener('click', () => run(input.value.trim() || undefined));
  run();
  return {
    main: el('div', {},
      el('h1', {}, 'Browse feeds'),
      el('p', { class: 'small muted' },
        'Feeds are built by the community — each one decides its own content. How to get INTO a feed lives in its description; feeds publish no machine-readable rules.'),
      el('div', { class: 'card' },
        el('div', { class: 'row', style: 'gap:6px' }, input, go),
        controls),
      countLine,
      results),
    side: el('div', { class: 'side' }, ...lensRail()),
  };
}

// 3g: the hashtag board — /h/ in the Bluesky view. Session-gated (search is
// 403 unauthenticated, probe-verified) — guests get words + the way in.
// Subscribe / unsubscribe for a hashtag board. Deliberately the same VERB a
// feed uses (Join / Leave) rather than a new one: a subscribed hashtag is
// presented and woven in exactly like a feed, so calling it something else
// would invent a distinction the app does not have.
function tagSubButton(tag) {
  const draw = () => {
    // P5: "subscribed" now has two homes, and the button must not care. A tag
    // published from another device is genuinely subscribed here, so offering
    // to Join it again would be a lie the reader can see.
    const on = isEffectivelySubscribed(session?.did, tag);
    const b = el('button', { class: 'btn sm' + (on ? '' : ' primary'), 'data-tagsub': tag,
      'aria-pressed': String(on),
      title: on ? `Leave #${tag} — it stops appearing in your boards` : `Join #${tag} — it joins your boards and World` },
      on ? 'Leave' : 'Join');
    b.addEventListener('click', async () => {
      // Joining is always LOCAL first: local is a destination, not a waiting
      // room, and the reader chooses publicity separately on their account page.
      if (!isEffectivelySubscribed(session?.did, tag)) { subscribeTag(tag); rerender(); return; }
      b.disabled = true;
      try { await unsubscribeEverywhere(lens, session?.did, tag); }
      catch (e) { b.disabled = false; toast(e.message, 'err'); return; }
      rerender();
    });
    return b;
  };
  return draw();
}

export function lensHashtagView(params) {
  const tag = decodeURIComponent(params.tag);
  if (!session) {
    return { main: emptyState(`#${tag} needs a session`,
      'Hashtag boards ride search, which Bluesky gates behind sign-in (DL-021). Sign in and this becomes a live board.'),
      side: el('div', { class: 'side' }, ...lensRail()) };
  }
  const heading = () => el('div', { class: 'row spread', style: 'align-items:center;gap:8px' },
    el('h1', { style: 'margin:0' }, `#${tag}`), tagSubButton(tag));
  let drawn = null; // the board on the page
  const ringBar = boardRing({ redraw: () => { if (drawn) draw(drawn); } });
  const main = el('div', {}, ringBar.bar, heading(), ringBar.line, skeleton(6));
  const card = el('div', { class: 'card', 'data-board': 'hashtag' });
  const note = el('div', { class: 'xs muted', style: 'padding:6px', 'data-whole-corpus': '1' });
  // 4e: the toolbar RE-QUERIES here rather than re-sorting what loaded.
  // searchPosts takes sort and since server-side, so a hashtag board's "Top ·
  // this week" ranks every post that matched — the one place DL-010's
  // limitation genuinely lifts. The loaded-window caveat must not follow it.
  const draw = (board) => { drawn = board; renderBoard(card, board.posts, { ringBar, wholeCorpus: board.wholeCorpus, onType: () => draw(board) }); };
  const load = (first) => {
    if (!first) { drawn = null; card.hidden = false; card.replaceChildren(skeleton(3)); }
    lens.stream({ kind: 'hashtag', key: tag, sort: boardSort, timeframe: boardTimeframe, nowMs: Date.now() })
      .then((board) => {
        if (first) {
          main.replaceChildren(ringBar.bar, heading(),
            affordanceStrip({ kind: 'hashtag', key: tag }),
            // the one board with a REAL window: searchPosts takes since/until
            // server-side, so all five rungs are five different queries over
            // the whole corpus rather than five names for one page (4e)
            boardToolbar(() => load(false), { timeframes: TIMEFRAMES, onType: () => draw(drawn) }), ringBar.line,
            board.posts.length ? card : emptyState('A quiet tag', `No recent posts carry #${tag}.`),
            note);
        }
        draw(board);
        note.replaceChildren(boardSort === 'top'
          ? `Bluesky ranked every #${tag} post${boardTimeframe === 'all' ? '' : ` from the last ${boardTimeframe}`} — not only the ones loaded here. Its “top” weighs engagement, not likes alone.`
          : '');
      })
      .catch((e) => {
        if (first) main.replaceChildren(el('h1', {}, `#${tag}`), emptyState('Hashtag fetch failed', e.message));
        else card.replaceChildren(emptyState('Hashtag fetch failed', e.message));
      })
      .finally(() => usage.shown('board', main));
  };
  load(true);
  return { main, side: el('div', { class: 'side' }, ...lensRail()) };
}

// 3g: the trending rail — unspecced API; absent WITH WORDS when it breaks,
// never a blank hole. Each topic with a feed link opens as a feed stream.
function trendingRail() {
  const card = el('div', { class: 'card', 'data-trending': '1' }, el('h2', {}, 'Trending'), skeleton(3));
  lens.trending().then((topics) => {
    const rows = topics.map((t) => {
      if (!t.feedUri) return el('div', { class: 'xs muted' }, t.displayName);
      // Both halves of the feed's identity in the address (Q2, owner 2026-12-22: the
      // creator's id as given), so it opens again after a reload or in someone
      // else's browser. It was /f/trend-<id>, which only this page could open.
      registerSource({ slug: t.rkey, title: t.displayName, kind: 'feed', creator: t.did, source: { kind: 'feed', uri: t.feedUri } });
      return el('div', {}, el('a', { href: feedPath({ creator: t.did, rkey: t.rkey }) }, t.displayName),
        t.description ? el('div', { class: 'xs muted' }, t.description) : null);
    });
    card.replaceChildren(el('h2', {}, 'Trending'),
      rows.length ? el('div', { class: 'stack' }, ...rows)
        : el('div', { class: 'xs muted' }, 'Nothing trending right now.'));
  }).catch(() => card.replaceChildren(el('h2', {}, 'Trending'),
    el('div', { class: 'xs muted' }, 'Trending is unavailable (it rides an unstable API — DL-020). The rest of the lens is unaffected.')));
  return card;
}

// 3i (owner): the signed-in identity + moderation mirror live on YOUR page,
// not the front page. The masthead @handle links here.
// 3u: content languages. Bluesky publishes a post's declared language
// (app.bsky.feed.post.langs) but has NO account-level language preference —
// verified against app.bsky.actor.defs, where no such def exists. The official
// app's setting is app-local. So this one is ours, it lives on this device
// only, and the panel says so rather than implying it syncs. (DL-026)
// The choice list lives in js/lang.js, which seeds the browser default from
// it (2026-08-30) — the panel and the seed must agree on what can be shown.
const LANG_CHOICES = lang.LANG_CHOICES;

function languagePanel(onChange) {
  const current = new Set(lang.active());
  const chosen = lang.stored() !== null;
  const label = (code) => LANG_CHOICES.find(([c]) => c === code)?.[1] ?? code;
  const seed = lang.browserDefault();
  const defaultNote = chosen ? null
    : seed.length
      ? `Until you choose, this follows your browser's languages — right now ${seed.map(label).join(', ')}. Ticking or clearing a box makes it your choice.`
      : 'Your browser asks for languages Forage cannot list, so nothing is filtered until you choose.';
  const boxes = LANG_CHOICES.map(([code, label]) => {
    const box = el('input', { type: 'checkbox', value: code });
    box.checked = current.has(code);
    box.addEventListener('change', () => {
      if (box.checked) current.add(code); else current.delete(code);
      lang.set([...current]);
      onChange?.();
    });
    return el('label', { class: 'row', style: 'gap:6px;align-items:center' }, box, el('span', { class: 'small' }, label));
  });
  const clearBtn = el('button', { class: 'btn sm' }, 'Show every language');
  clearBtn.addEventListener('click', () => {
    current.clear();
    lang.clear();
    for (const l of boxes) l.querySelector('input').checked = false;
    onChange?.();
  });
  return el('div', { class: 'card', 'data-lang-panel': '1' },
    el('h2', { style: 'margin:0 0 4px' }, 'Content languages'),
    el('p', { class: 'xs muted', style: 'margin:0 0 8px' },
      'Bluesky posts declare their own language, but the account has no language setting for Forage to follow — '
      + 'the official app keeps that choice inside the app. So this one is Forage only, stored on this device, '
      + 'and it never changes anything on your Bluesky account.'),
    el('div', { class: 'row wrap', style: 'gap:10px' }, ...boxes),
    el('p', { class: 'xs muted', style: 'margin:8px 0 4px' },
      'With nothing selected, every language shows. A post that declares no language is never hidden.'),
    defaultNote ? el('p', { class: 'xs muted', 'data-lang-default': '1', style: 'margin:0 0 8px' }, defaultNote) : null,
    clearBtn);
}


// P5: hashtag subscriptions, and the choice of where each one lives.
//
// The owner's reading (2026-08-29) reframed what local storage IS here: "I'm
// actually starting to think this local prefs thing is a nice privacy option to
// have." Local is a DESTINATION. It offers something a repo structurally cannot
// — nobody can see what you follow — and this box is where a reader trades that
// away deliberately, one tag at a time, rather than by signing in.
//
// So the publicness is stated ONCE, in words, right where the decision is made.
// "PDS Save" does not carry "public" on its own; the line under the heading is
// the difference between a feature and a leak.
function hashtagSubsPanel() {
  const did = session?.did || null;
  const host = el('div', { class: 'card', 'data-tagsub-panel': '1' });

  const paint = ({ records = [], stale = false, fetchedAt = null, loading = false } = {}) => {
    const local = tagSubs().map((r) => ({ tag: r.tag, where: 'local' }));
    const pub = records.map((r) => ({ tag: r.tag, where: 'pds' }));
    const rows = [...local, ...pub].sort((a, b) => a.tag.localeCompare(b.tag));

    // Writes are OFF while the published set is stale. A cache is a display
    // fallback; aiming a create or a delete at an account Forage cannot
    // currently read is exactly the thing the plan refused to paper over.
    const frozen = !!did && (stale || loading);

    const act = async (fn, btn) => {
      btn.disabled = true;
      try { const res = await fn(); paint({ ...res, loading: false }); }
      catch (e) { btn.disabled = false; toast(e.message, 'err'); }
    };

    const rowNode = ({ tag, where }) => {
      const published = where === 'pds';
      const btn = el('button', { class: 'btn sm', 'data-pds': published ? 'remove' : 'save', 'data-tag': tag },
        published ? 'Remove from PDS' : 'PDS Save');
      if (!did) {
        btn.disabled = true;
        btn.title = 'Saving a hashtag to your account needs a session — sign in first. Joining hashtags works without one.';
      } else if (frozen) {
        btn.disabled = true;
        btn.title = "Forage can't reach your account right now.";
      } else {
        btn.addEventListener('click', () => act(
          () => (published ? unpublishTag(lens, did, tag) : publishTag(lens, did, tag)), btn));
      }
      return el('div', { class: 'row spread', 'data-tagsub-row': tag,
        style: 'align-items:center;gap:8px;padding:4px 0' },
        el('div', { class: 'row', style: 'gap:8px;align-items:center' },
          el('a', { href: `/h/${encodeURIComponent(tag)}` }, `#${tag}`),
          el('span', { class: 'chip', 'data-where': where },
            published ? 'Saved to PDS' : 'Local only')),
        btn);
    };

    // replaceChildren is not el(): it stringifies a null child into the text
    // "null" rather than dropping it. Filter before handing it the list.
    host.replaceChildren(...[
      el('h2', { style: 'margin:0 0 4px' }, 'Hashtag subscriptions'),
      // The one sentence this whole section exists to make sure nobody misses.
      el('p', { class: 'xs muted', style: 'margin:0 0 8px' },
        'PDS-saved tags are visible to anyone, like your follows, and every Forage client you sign into sees them. '
        + 'Tags kept local stay on this device and never leave it.'),
      loading ? el('div', { class: 'xs muted' }, 'Reading your account\u2026') : null,
      stale && did && !loading
        ? el('div', { class: 'xs muted', 'data-tagsub-stale': '1', style: 'margin-bottom:6px' },
            fetchedAt
              ? `Showing the last set Forage read from your account, ${timeAgo(Date.parse(fetchedAt))} ago. Saving and removing are off until it can reach your account again.`
              : "Forage hasn't been able to read your account, so only this device's tags are listed. Saving and removing are off until it can.")
        : null,
      rows.length
        ? el('div', { class: 'stack' }, ...rows.map(rowNode))
        : el('div', { class: 'xs muted', style: 'padding:6px 0' },
            'No hashtag subscriptions yet. Join one from Browse hashtags and it shows up here.'),
      !did ? el('div', { class: 'xs muted', style: 'margin-top:6px' },
        'Joining hashtags works signed out — it is device storage and asks nothing of the network. Signing in adds the option to save one to your account.') : null,
    ].filter(Boolean));
  };

  const cache = cachedPublished(did);
  // A first-ever load with a session has no cache, so it says it is reading
  // rather than flashing an empty list and then a stale warning.
  paint(did && !cache.fetchedAt ? { loading: true } : { records: cache.records, stale: !!did, fetchedAt: cache.fetchedAt });
  if (did) refreshPublished(lens, did).then((r) => { if (session) paint(r); });
  return host;
}

export function lensProfileView() {
  // E144: this page absorbed Preferences. It already carried the account
  // switcher, content languages and the moderation mirror — three "what do I
  // see" controls — so appearance joining them is the merge the owner asked
  // for rather than a new idea. It is embedded by CALLING settingsView rather
  // than by copying its markup: two copies of a skin picker is exactly how the
  // density dial drifted before (js/board-density.js says so in its header).
  // ADVANCED, collapsed by default (owner, 2026-08-28). `<details>` is used
  // rather than a hand-built toggle because it is keyboard- and
  // screen-reader-correct for free, and this is a disclosure and nothing more.
  const advanced = () => {
    const box = el('div', { class: 'stack' });
    for (const [id, label] of HASHTAG_SECTIONS) {
      const cb = el('input', { type: 'checkbox', id: `sec-${id}`, 'data-section': id,
        checked: sectionEnabled(id) || false });
      cb.addEventListener('change', () => { setSectionEnabled(id, cb.checked); });
      // NOT class="row": `.row` sets display:flex, which OVERRIDES the UA rule
      // that hides a closed <details>'s children — so the checkboxes rendered
      // (and were tappable) while the disclosure looked shut. Caught by the
      // touch-floor gate finding three inputs on a page that should have had
      // none visible.
      box.append(el('label', { class: 'seccheck', for: `sec-${id}` },
        cb, el('span', {}, label)));
    }
    // gif-embeds phase 4 (owner, 2026-09-02): show or hide alt text, hidden by
    // default. Advanced because most readers should never need it — the same
    // reason Browse Hashtags is here. D7: this prints a caption; the alt on the
    // picture itself is written either way, so a screen reader is unaffected in
    // both states.
    const altBox = el('input', { type: 'checkbox', id: 'pref-alttext', 'data-alttext': '1',
      checked: altText.shown() || false });
    altBox.addEventListener('change', () => { altText.set(altBox.checked); rerenderNow(); });
    // thread-depth Phase C (owner, 2026-09-03: "I think the settings should be
    // adjustable for the user in advanced on their profile"). Two dials, because
    // they answer different questions — one is about WIDTH and one about SCROLL —
    // and both are the numbers decision 2 on plans/mocks/thread-depth.html was
    // arguing about. `.pillsel`, the same dressing as the sort and card-size
    // selects, so the tap floor and the dark palette come for free.
    const flatSel = el('select', { class: 'pillsel', id: 'pref-threadflatten', 'data-threadflatten': '1',
      'aria-label': 'Stop indenting a chain of single replies' },
      ...threadShape.FLATTEN_CHOICES.map(([id, label]) =>
        el('option', { value: id, selected: threadShape.flatten() === id || false }, label)));
    flatSel.addEventListener('change', () => { threadShape.setFlatten(flatSel.value); threadShape.apply(); });
    const foldSel = el('select', { class: 'pillsel', id: 'pref-threadfold', 'data-threadfold': '1',
      'aria-label': 'Fold replies deeper than' },
      ...threadShape.FOLD_CHOICES.map(([id, label]) =>
        el('option', { value: id, selected: threadShape.fold() === id || false }, label)));
    // The flatten dial needs no repaint — the stylesheet reads the root attribute
    // apply() just wrote. The fold dial does: which replies arrive folded is a
    // render decision, and a thread already on screen was drawn under the old one.
    foldSel.addEventListener('change', () => { threadShape.setFold(foldSel.value); rerenderNow(); });
    // The ring, plan 2026-09-03: which stops the bar on a board offers. Advanced for
    // the same reason Browse Hashtags is — the bar itself is the everyday control and
    // most readers never need to change what is on it.
    // The punch-hole (owner, 2026-09-04): the ring is the whole universe, with
    // one exception for practicality — replies from outside it, on a post from
    // inside it. On by default; the airtight universe is the opt-in.
    const openBox = el('input', { type: 'checkbox', id: 'pref-ringopen', 'data-ringopen': '1',
      checked: ringScope.opensThreads() || false });
    openBox.addEventListener('change', () => { ringScope.setOpensThreads(openBox.checked); });
    const stopBoxes = SCOPES.map((sc) => {
      const on = ringScope.stops().includes(sc.id);
      // World is pinned: it is the ring declining to narrow, which makes it the
      // pill's off position, and a reader who removed it would have no way back
      // to it from the control itself. Shown checked and disabled rather than
      // hidden, so the pinning is visible instead of mysterious.
      const pinned = sc.id === 'world';
      const cb = el('input', { type: 'checkbox', id: `ringstop-${sc.id}`, 'data-ringstop': sc.id,
        checked: on || false, disabled: pinned || false });
      if (!pinned) {
        cb.addEventListener('change', () => {
          if (cb.checked) ringScope.addStop(sc.id); else ringScope.removeStop(sc.id);
        });
      }
      return el('label', { class: 'seccheck', for: `ringstop-${sc.id}` },
        cb, el('span', {}, `${sc.label} — ${sc.blurb}`));
    });
    return el('details', { class: 'card', 'data-advanced': '1' },
      el('summary', { style: 'cursor:pointer;min-height:44px;display:flex;align-items:center' }, 'Advanced'),
      el('div', { style: 'margin-top:8px' },
        el('h3', { style: 'font-size:var(--t-md);margin:0 0 4px' }, 'Alt text'),
        el('div', { class: 'xs muted', style: 'margin-bottom:6px' },
          'Alt text is the description an author writes for people who cannot see a picture. Off, it stays where screen readers read it, and a GIF is just the picture — no title or site under it. On, it is printed under the picture too — and a GIF gets its title, its alt and its site back, where Bluesky often fills the alt in with the GIF’s own title.'),
        el('label', { class: 'seccheck', for: 'pref-alttext' }, altBox, el('span', {}, 'Show alt text under pictures')),
        el('h3', { style: 'font-size:var(--t-md);margin:12px 0 4px' }, 'Deep threads'),
        el('div', { class: 'xs muted', style: 'margin-bottom:6px' },
          'A reply is indented to show it answered the one above it. When a comment has only ONE reply nothing branched, so past a few levels that indent costs width and says nothing — a long back-and-forth walks off the side of a phone. Auto uses a shallower point on a phone than on a desktop, because a phone runs out of room sooner.'),
        el('label', { style: 'display:flex;flex-direction:column;align-items:flex-start;gap:4px', for: 'pref-threadflatten' },
          el('span', { class: 'xs' }, 'Stop indenting a chain of single replies'), flatSel),
        el('div', { class: 'xs muted', style: 'margin:10px 0 6px' },
          'Replies deeper than this arrive folded behind one line saying how many there are. Press it and the whole branch opens where it stands — nothing is fetched again and you do not leave the page.'),
        el('label', { style: 'display:flex;flex-direction:column;align-items:flex-start;gap:4px', for: 'pref-threadfold' },
          el('span', { class: 'xs' }, 'Fold replies deeper than'), foldSel),
        ...discoveryIndexSection(),
        el('h3', { style: 'font-size:var(--t-md);margin:12px 0 4px' }, 'Your ring'),
        el('div', { class: 'xs muted', style: 'margin-bottom:6px' },
          'Your ring is how close to you a post has to come from before you see it, and the bar at the top of a board sets it. A post somebody in your ring reposted, quoted or answered counts too. These are the stops that bar offers — a tighter one shows you less, and each one includes everyone in the one before it. World is always offered: it is the ring not narrowing at all, and it is how you get everything back. Turning the ring down never turns your moderation off — blocks, mutes and muted words apply the same at every stop.'),
        ...stopBoxes,
        el('div', { class: 'xs muted', style: 'margin:10px 0 6px' },
          'A thread you open from inside your ring shows every reply, from outside it too, or you could not follow the conversation. Uncheck this and those replies go as well.'),
        el('label', { class: 'seccheck', for: 'pref-ringopen' }, openBox,
          el('span', {}, 'Show replies from outside your ring on posts from inside it')),
        el('h3', { style: 'font-size:var(--t-md);margin:12px 0 4px' }, 'Browse Hashtags'),
        el('div', { class: 'xs muted', style: 'margin-bottom:6px' },
          'Which sections appear on the Hashtags page. Unchecking all of them leaves it empty, which is allowed.'),
        box));
  };
  // Beta features (owner, 2026-09-08): switches for things being tried before they are
  // committed to. A <details> card like Advanced; a button[role=switch] like haptics (the
  // tap floor measures the control). The first: rings walked from the data servers.
  const betaCard = () => {
    const on = beta.pdsWalker();
    const sw = el('button', { type: 'button', class: 'switch', id: 'pref-pdswalker', role: 'switch', 'aria-checked': String(on) },
      el('span', { class: 'switch-state' }, on ? 'On' : 'Off'));
    sw.addEventListener('click', () => {
      const next = sw.getAttribute('aria-checked') !== 'true';
      beta.setPdsWalker(next);
      sw.setAttribute('aria-checked', String(next));
      sw.querySelector('.switch-state').textContent = next ? 'On' : 'Off';
    });
    return el('details', { class: 'card', 'data-beta': '1' },
      el('summary', { style: 'cursor:pointer;min-height:44px;display:flex;align-items:center' }, 'Beta features'),
      el('div', { style: 'margin-top:8px' },
        el('h3', { style: 'font-size:var(--t-md);margin:0 0 4px' }, 'Social tree'),
        el('div', { class: 'xs muted', style: 'margin-bottom:6px' },
          'Your social tree — the Mutuals and Follows your ring is built from — is normally read from Bluesky’s worldwide view. On, it is queried directly from the PDSs that hold the follow records (the pds-walker library), which keeps working when that view is down and remembers what it learned on this device. It changes where the tree comes from and nothing else: boards still come from the worldwide view, and World is that view by definition. Mutuals means the people you follow who follow you back — the same set either way.'),
        el('label', { class: 'seccheck', for: 'pref-pdswalker', style: 'display:flex;align-items:center;gap:8px' }, sw, el('span', {}, 'Direct social tree PDS query'))));
  };
  const usageCard = () => el('div', { class: 'card', 'data-usage-door': '1' },
    el('a', { href: '/usage' }, 'Usage data'),
    el('div', { class: 'xs muted' }, 'What Forage counts about its use, and the switch for sharing it.'));
  const prefs = () => el('div', { 'data-prefs': '1' }, hiddenPostsCard(), settingsView().main, advanced(), betaCard(), usageCard());
  if (!session) {
    return { main: el('div', {}, el('h1', {}, 'Your account'),
      el('p', { class: 'muted small' }, 'Sign in and this page carries your session and your moderation mirror.'),
      sessionCard(), hashtagSubsPanel(), prefs()), side: null };
  }
  // capture the handle NOW: an in-flight profile fetch must not read a
  // session that sign-out has since cleared (the journey caught this).
  const handle = session.handle;
  const main = el('div', {}, skeleton(3), accountMenu(), languagePanel(), hashtagSubsPanel(), moderationPanel(), prefs());
  lens.profile(handle)
    .then((p) => { if (session) main.replaceChildren(profileHeader(p), accountMenu(), languagePanel(), hashtagSubsPanel(), moderationPanel(), prefs()); })
    .catch(() => { if (session) main.replaceChildren(el('h1', {}, `@${handle}`), accountMenu(), languagePanel(), hashtagSubsPanel(), moderationPanel(), prefs()); });
  return { main, side: null };
}

export function lensThreadView(params, query) {
  const uri = query.uri ? decodeURIComponent(query.uri) : null;
  if (!uri) return { main: emptyState('No thread', 'Missing post uri.'), side: null };
  const from = sources.get(query.from);
  const src = from ? { feedId: `lens:${from.slug}`, feedSlug: from.slug, feedTitle: from.title }
                   : { feedId: 'lens:thread', feedSlug: 'thread', feedTitle: 'Thread' };
  const main = el('div', {}, skeleton(8));
  // 3r: the cascade repaints in place — a quote of a quote is worth showing,
  // never worth making the thread wait.
  let onCascade = () => {};
  // The thread's own ring, which OVERRIDES the site-wide one for this page only
  // (owner, 2026-09-03: "just overrides the thread ... so it can be adjusted in
  // a thread without opening the whole site"). Held in this closure and passed
  // as an argument, never written to storage: navigating away drops it, so
  // there is no state that can fail to be cleaned up, and the pill in the
  // masthead is exactly where the reader left it.
  let ringOverride = null;
  // A reply that your ring hid is a reply you cannot see the answer to, so the
  // widening control belongs ON the thread rather than three pages away. Built
  // by a function rather than inline because the scoped-out head below needs
  // the same pill, and a second copy of it is how two surfaces start disagreeing
  // about one control. Rebuilt on every paint: its selected segment IS the
  // override, and the override changes underneath it.
  const threadRingBar = (absent = {}) => {
    if (!session) return null;
    const pill = ringScope.ringPill(el, {
      override: ringOverride,
      ariaLabel: 'How close — this thread only',
      onPicked: (id) => { ringOverride = id; main.replaceChildren(skeleton(8)); load(); },
      absent,
    });
    return pill ? el('div', { class: 'ringbar', 'data-thread-ring': '1' }, pill) : null;
  };
  // A stop nobody on this thread belongs to is muted on the pill, with the
  // reason on hover (owner, 2026-09-04: "otherwise what's the point?"). The
  // members of every stop on the pill resolve BESIDE the thread fetch, never
  // ahead of the paint: the first build awaited them and the quote cascade —
  // which lands after the thread and finds `onCascade` wherever the paint left
  // it — arrived at the no-op and was lost (bluesky-view workflow, 2026-09-04).
  // So the thread paints exactly as before, and the bar is swapped in place when
  // the walk lands. For the default pill that walk is the follows and followers
  // the ring already pays for, cached for the session. A walk that fails mutes
  // nothing: a live segment that shows an empty thread is the lesser wrong.
  const ABSENT_REASON = {
    me: 'You are not on this thread',
    mut: 'None of your mutuals are on this thread',
    fol: 'No one you follow is on this thread',
    hop: 'No one within one hop of you is on this thread',
  };
  const stopMembers = () => {
    if (!session) return Promise.resolve(null);
    const ids = ringScope.stops();
    return Promise.all(ids.map((id) => lens.scopeMembersFor(id).then((r) => r.members)))
      .then((members) => Object.fromEntries(ids.map((id, i) => [id, members[i]])))
      .catch((e) => {
        console.warn('forage: could not tell which ring stops are empty on this thread —', e.message);
        return null;
      });
  };
  const muteEmptyStops = (membersP, authors) => membersP.then((byStop) => {
    if (!byStop || !authors) return;
    const absent = Object.fromEntries(absentStops(authors, byStop)
      .map((id) => [id, ABSENT_REASON[id] || `No one from ${scopeFor(id)?.label || id} is on this thread`]));
    const old = main.querySelector('[data-thread-ring]');
    const bar = threadRingBar(absent);
    if (old && bar) old.replaceWith(bar);
  });
  const load = () => {
  const membersP = stopMembers();
  lens.thread(uri, src, { onCascade: (t) => onCascade(t), ringOverride }).then((t) => {
    const p = t.post;
    // The head your RING hid, said out loud. shapeLensPost has returned
    // `hiddenReason: 'scope'` since the ring landed, and its comment says
    // exactly why — "a thread reached by direct link whose root your ring hides
    // needs a different empty state from a post that does not exist. It carries
    // no wording; the view owns that." No view owned it: a grep for the token
    // found the two lines that write it and nothing that reads one, so a reader
    // at Follows opening a stranger's post by link got a byline reading
    // `[removed]` over an empty heading — the app looking broken, for a policy
    // working exactly as asked.
    //
    // The share target (2026-09-04) is what forced this: EVERY shared post
    // arrives by direct link and most of them are from strangers, so the rare
    // case became the common one. The ring is not special-cased for a share —
    // that would make /share and a pasted /p link behave differently on the
    // same post, and would override a choice the reader made on purpose.
    // Say what happened, and put the control that undoes it in reach.
    if (p.hidden && p.hiddenReason === 'scope') {
      const bar = threadRingBar();
      main.replaceChildren(...[bar, emptyState('Outside your ring',
        session
          ? 'This post is from someone your ring does not reach, so its thread is empty here. Widen the ring above to read it — this thread only; the rest of the site stays where you left it.'
          : 'This post is from someone your ring does not reach, so its thread is empty here.',
        bar ? null : el('a', { class: 'btn', href: '/me' }, 'Your ring'))].filter(Boolean));
      muteEmptyStops(membersP, t.authors);
      return;
    }
    // 3w: the thread is no longer read-only — replies are a real write now.
    // A reply's PARENT is the node you answered; its ROOT is the top of the
    // thread, which for a lens thread is always the post being read. Defined
    // before the head, which uses them.
    const rootRef = { uri: p.id, cid: p.cid };
    // feed-row v4: Reply is a link to the /reply page (owner: "put reply on the
    // right side"); the inline head composer is gone — the page shows the post
    // above the box instead. v11 decision 23 moved it off the like's row to the
    // bottom of the head.
    const replyLink = el('a', { class: 'btn sm primary reply-right', 'data-reply-open': '1',
      href: replyPath(p.id, p.id, src.feedSlug === 'thread' ? null : src.feedSlug) }, 'Reply');
    // feed-row v6 (owner, 2026-08-30: "move the name here to the human display
    // name in the top left and put the f/threads content on the top right"):
    // the head opens like a row — avatar · chosen name · mark · time on the
    // left, the board's breadcrumb (and NSFW) at the right end of that line,
    // then the text, then the like row (count of replies · Reply)
    const headProvider = providerMark.enabled() ? providerMark.providerOf(p.author) : null;
    const head = el('div', { class: 'card', style: 'display:flex;gap:10px' },
      el('div', { style: 'flex:1;min-width:0' },
      el('div', { class: 'head-byline' },
        byline({ name: p.author, ts: p.createdTs, avatar: p.avatar || null,
          whoNode: p.author ? whoNode(p.author, p.authorName, verifiedBadge(p), `/u/${encodeURIComponent(p.author)}`) : el('span', { class: 'who muted' }, '[removed]'),
          mark: headProvider ? providerMarkNode(headProvider, providerMark.markLabel(headProvider, p.author)) : null,
          after: [
            el('a', { href: `/f/${src.feedSlug}`, class: 'xs head-crumb' }, `f/${src.feedSlug}`),
            p.nsfw ? el('span', { class: 'chip badge-nsfw' }, 'NSFW') : null,
          ],
          // phase 2: Delete post, in the menu's last group, only ever for a
          // post that is genuinely yours; the thread says the post is gone
          // rather than silently navigating away
          menu: () => lensMenuGroups(p, { kind: 'post', onDeleted: () => {
            main.replaceChildren(emptyState('This post was deleted',
              'It is gone from your Bluesky account. Anyone who already saw it may still have a copy — deleting removes the record, it does not un-send it.',
              el('a', { class: 'btn', href: `/f/${src.feedSlug}` }, 'Back to the board')));
          } }) })),
      // The placeholder heading ('[image]', '[video]') drops when the media
      // renders below — the picture is the thing the heading stood in for.
      // A real title (text or alt-derived) keeps its heading above the media.
      // feed-row v1: a post's text at the head is text — one step up from the
      // body, body face and weight — not a 26px serif heading (the owner's
      // phone, 2026-08-30: a four-line post filled the screen above its
      // picture). A link post's headline keeps the heading.
      // post-text (2026-09-01, the owner's forage.fyi/bsky.app comparison): the
      // head shows the post's own WORDS — faceted like the row, with the line
      // structure the author wrote. Three things were wrong here at once:
      //   - `format === 'link'` withheld `posttext`, so a Bluesky news post's
      //     280 characters rendered as a 26px serif headline. That exemption was
      //     written for a link post with a REAL title; a Bluesky external-embed
      //     post has none — `title` IS the body (shapeLensPost), so on this
      //     surface the exemption fired on every news post and never correctly
      //   - it rendered `p.title` as one raw string, so the head was the only
      //     surface with no facets: links, #tags and @mentions were dead text
      //   - it dropped every \n: 30% of live posts carry line structure
      // `pre-wrap` on .posttext keeps the breaks; the h1 stays valid because
      // facetNodes returns phrasing content only (text and anchors).
      // alt-title (2026-09-16): the alt-derived stand-in drops with the media
      // on the page too — the picture is the post; its alt is the <img>'s name
      (p.placeholderTitle || p.titleFromAlt) && p.media ? null : el('h1', { class: 'posttext' }, ...headWords(p)),
      // The post's own media, at full board size — until 2026-08-28 an image
      // post's thread page rendered no image at all.
      p.media && !p.maskedRemoved ? mediaNode(p) : null,
      // 3i: the poster's own 1/3-2/3-3/3 chain reads as the post body
      // post-text: the third copy of the segment mapping, collapsed onto
      // facetNodes; `posttext` gives the continuation its line structure too
      // 2026-09-02: and whatever the part CARRIED. A hoisted part is the post's
      // body, so it renders like one — words, then its picture / clip / link
      // card / GIF, then what it quotes. Before this the shape had no media at
      // all and an author answering their own post with a picture had it
      // silently dropped (found while building gif-embeds).
      // 2026-09-03: a part is no longer ANONYMOUS body text. It used to arrive
      // as words alone — no number, no time, no permalink, nothing that could
      // delete itself — so the owner read their own comment as something they
      // had appended to their post, and the only Delete on the card was the
      // POST's. Each part now says which part it is and carries its own
      // controls; `partMeta` is the strip that does it.
      ...(t.selfThread || []).flatMap((part) => [
        partSeam(part, rerender),
        el('div', { class: 'small posttext' }, ...facetNodes(part.text, part.facets)),
        part.media ? mediaNode(part) : null,
        part.quoted ? quotedContext(part.quoted) : null,
      ].filter(Boolean)),
      p.quoted ? quotedContext(p.quoted) : null,
      t.quotesFailed ? el('div', { class: 'row', style: 'gap:6px;margin-top:6px' },
        chip(`${t.quoteCount} quote${t.quoteCount === 1 ? '' : 's'} — couldn't fetch`, 'getQuotes failed; replies still render. Reload to retry.')) : null,
      // post-text v2, decision 7 (owner, on the v1 frames: "can we move the reply
      // count, repost count and upvote count down to the line where the reply
      // button is now?"). The counts used to have a row of their own directly
      // under the words, which put a rule of numbers between the post and the
      // card it is about — the v1 frames made that obvious once the words above
      // it stopped being a headline. They join Reply instead, so the head reads
      // words → what the post is about → what people did about it, and every
      // control that answers the post is on one line. (This supersedes feed-row
      // v11 decision 23, which moved Reply down here alone and left them behind.)
      el('div', { class: 'actions head-actions' },
        // The count is the LIST, by construction (lens.js § replyCount). It used
        // to be the appview's replyCount, which counts a hoisted part and
        // cannot count a re-rooted one — "1 reply" over "No replies", owner
        // 2026-09-03. A post in parts says so, because a reader who sees three
        // blocks of words needs to know they are one post and not three.
        el('div', { class: 'postmeta' }, t.parts > 1
          ? `${t.parts} parts · ${plural(t.replyCount, 'reply', 'replies')}`
          : plural(t.replyCount, 'reply', 'replies')), // the author and the time moved up into the byline (v6)
        repostControl(p), // v12 decision 25: ⟳ on the head too
        vote('post', p.id, p, !!session, { onVote: lensVote(p), onGuest: session ? null : openAuthSheet }), // Phase 6c: the head's pill
        replyLink)));
    const ctx = { ...LENS_PERMS,
      // post-text: a reply's words, faceted — its links, #tags and @mentions are
      // as live as the head's. The node shape carries `facets` as of this change.
      textNode: (n) => facetNodes(n.body || '', n.facets),
      // reply-embeds (owner, 2026-09-01): a reply draws what it shows and what
      // it quotes, through the SAME mediaNode and quotedContext the feed row
      // and the post head use. A reply-only renderer is how the surfaces drift
      // apart again — the rendering matrix asks all three the same question of
      // every shape for exactly that reason.
      embedNodes: (n) => [
        n.media && !n.maskedRemoved ? mediaNode(n) : null,
        n.quoted ? quotedContext(n.quoted) : null,
      ].filter(Boolean),
      // save/mod still gate; replying does not —
      // Reply sits on every node (mock v18 claim C; on forage.fyi 2026-08-30 only
      // the head offered it), the composer mounting under the node you answered
      onReply: (n, host) => {
        const gate = sessionGate('reply');
        if (gate) return toast(gate, 'err');
        if (host.querySelector('[data-composer]')) { host.replaceChildren(); return; } // a second press folds it
        // feed-row v4: the quick box — textarea, Send, Cancel; the draft survives Cancel
        host.replaceChildren(replyBox({ parentUri: n.id, replyTo: { root: rootRef, parent: { uri: n.id, cid: n.cid } },
          quick: true, autofocus: true, onDone: () => rerender(), onCancel: () => host.replaceChildren() }));
      },
      // A reply's stack is the same like the head's pill is (owner, 2026-08-29:
      // signed in, the comment arrow did nothing — it was the guest span).
      canVote: !!session, onVote: (n) => lensVote(n),
      onGuest: session ? null : openAuthSheet, // board-cards decision 1: a guest's vote stack is the door too
      // 4b: the ⋯ on every reply. phase 2: a reply you regret is the commoner
      // case than a post you regret, so your own replies carry Delete reply in
      // its last group; the node simply says so when it is gone.
      menuGroups: (n) => lensMenuGroups(n, { kind: 'comment', onDeleted: () => {
        const host = commentsCard.querySelector(`[data-node-id="${CSS.escape(n.id)}"]`);
        if (host) host.replaceChildren(el('div', { class: 'xs muted', style: 'padding:6px 0' }, 'You deleted this reply.'));
        else rerender();
      } }),
      permalink: (n) => `${location.origin}/p?uri=${encodeURIComponent(p.id)}&focus=${encodeURIComponent(n.id)}`, // decision 10
      authorHref: (n) => `/u/${encodeURIComponent(n.author)}`, // 3k: authors reach OUR profile page (which links out)
      // feed-row v2: the provider mark on comments too, unless switched off
      providerOf: providerMark.enabled() ? providerMark.providerOf : null,
      providerLabel: (h) => providerMark.markLabel(providerMark.providerOf(h), h),
      nodeRenderer: (n, c) => lensNode(n, c), // 3r: a quote nested under a reply is still a quote
      // v12 decision 25: ⟳ on every node, between Reply and the like
      extraActions: (n) => [repostControl(n)] };
    const commentsCard = el('div', { class: 'card' });
    // Phase 11c: the thread's sort bar — the top-level replies re-sorted
    // CLIENT-SIDE (the thread is already loaded whole; nothing to re-query),
    // Hot on engagement (likes + replies + reposts, the node's own children
    // standing in for a reply count), From windowing the top level only.
    const orderComments = (comments) => {
      const nowSec = Math.floor(Date.now() / 1000);
      const windowed = threadSort !== 'new' && threadFrom !== 'all'
        ? comments.filter((n) => n.createdTs >= Date.now() - THREAD_WINDOW_MS[threadFrom]) : comments;
      return sortItems(windowed, threadSort, nowSec);
    };
    let latest = t.comments;
    const paintComments = (comments) => {
      latest = comments;
      commentsCard.replaceChildren(
        sortBar({ sorts: [['hot', 'Hot'], ['top', 'Top'], ['new', 'New']], sort: threadSort, from: threadFrom,
          onChange: ({ sort, from }) => { threadSort = sort; threadFrom = from; paintComments(latest); } }),
        ...orderComments(comments).map((n) => lensNode(n, ctx)));
    };
    paintComments(t.comments);
    // decision 10: ?focus= (or a reply uri, resolved by the substrate) lands on
    // its comment; the way back is the root's own address
    const focus = query.focus ? decodeURIComponent(query.focus) : t.focus;
    const threadHref = `/p?uri=${encodeURIComponent(p.id)}`;
    const bar = focus ? focusComment(commentsCard, focus, { threadHref }) : null;
    // the cascade landed — redraw the list in place, and land on the focused
    // comment AGAIN: the repaint is a fresh tree, and the first focus went with
    // the old one (mock v20 claim F, found by the shipped capture 2026-08-30)
    onCascade = (next) => { paintComments(next.comments); if (focus) focusComment(commentsCard, focus, { threadHref }); };
    const threadRing = threadRingBar();
    main.replaceChildren(...[bar, threadRing, head, t.comments.length ? commentsCard : emptyState('No replies', 'Nothing below this post yet.')].filter(Boolean));
    muteEmptyStops(membersP, t.authors);
  }).catch((e) => main.replaceChildren(emptyState('Lens fetch failed', e.message)))
    .finally(() => usage.shown('thread', main));
  };
  load();
  return { main, side: el('div', { class: 'side' }, ...lensRail()) };
}

// ---------- /share — the door from the Bluesky app's share sheet ----------
//
// The owner, 2026-09-04, with the Bluesky app's share sheet open on a post:
// "share with Forage as a target when it's installed as a PWA, and have that
// same content open in Forage … if I see a comment thread that's like the
// 1/2/3 thing, I could share the number one straight to Forage and then just
// read it as one plain post."
//
// Forage already draws that page. `shapeLensThread` hoists an author's own
// 1/3 · 2/3 · 3/3 chain into the BODY of one post, and `lens.thread()` refetches
// from the root when handed a reply's uri — so any part of a numbered thread
// opens the whole thing, read as one post with its replies below. What was
// missing was the door, and this is it: manifest.webmanifest declares a
// `share_target` (W3C Web Share Target) pointing here, the browser navigates an
// INSTALLED Forage to /share?…, and this turns the payload into an address.
//
// THE PAYLOAD IS PARSED SOMEWHERE ELSE ON PURPOSE. js/share-target.js is pure —
// no fetch, no DOM, no clock — because everything that can go wrong about a
// shared link is decidable from a string, and a string is testable without a
// browser. This function does the two things a string cannot: at most one
// resolveHandle, and one navigation.
//
// IT REPLACES, IT NEVER PUSHES. /share is a doorway, not a page. Left in the
// history it would be an inescapable loop: Back from the thread lands here, and
// here immediately resolves forward again. Same reasoning, same call as the
// landing rule at '/' (V5) — replacePath, then dispatch.
export function lensShareView(params, query) {
  const target = extractTarget({ title: query.title, text: query.text, url: query.url });

  // Everything that needs no network lands synchronously, so there is no flash
  // of a loading state on the way to a page we could already name.
  const direct = directPath(target);
  if (direct) { replacePath(direct); return dispatch(direct); }

  if (target.kind === 'post') {
    // A did in the handle position is already resolved (social-app hands one
    // out whenever the author's handle is invalid) and must not be looked up.
    if (isDid(target.handle)) {
      const path = threadPath(target.handle, target.rkey);
      replacePath(path);
      return dispatch(path);
    }
    const main = el('div', { 'data-share-resolving': '1' },
      el('div', { class: 'xs muted', style: 'padding:6px' }, `Opening @${target.handle}'s post…`),
      skeleton(6));
    lens.resolveDid(target.handle)
      .then((did) => {
        const path = threadPath(did, target.rkey);
        replacePath(path);
        rerenderNow();
      })
      .catch((e) => main.replaceChildren(shareFailed(target, e)));
    return { main, side: null };
  }

  return { main: shareUnreadable(target), side: null };
}

// A share that named a real shape and could not be resolved. The handle is the
// part that failed — a renamed account, a typo in a hand-pasted link, or the
// network being down — so it is named, and the original link is offered whole.
function shareFailed(target, e) {
  return emptyState('Could not open that post',
    `@${target.handle} — ${e.message}`,
    el('a', { class: 'btn', href: '/' }, 'Go home'));
}

// A share Forage has no address for. Losing the payload here would be the worst
// possible answer: by the time a share fails, the reader has already left the
// app it came from, and "we could not read that" without saying what "that" was
// leaves them with nothing at all. So the text comes back, and the link — if
// there was one — is a real link out.
function shareUnreadable(target) {
  const body = target.link
    ? 'Forage opens Bluesky posts, profiles, feeds and hashtags. That link is none of those, so it is left as it arrived.'
    : 'Nothing in what was shared looks like a Bluesky link. Forage opens posts, profiles, feeds and hashtags.';
  const box = el('div', { class: 'empty', 'data-share-unreadable': '1' },
    el('h2', {}, 'Nothing to open here'),
    el('p', { class: 'muted' }, body),
    target.shared
      ? el('p', { class: 'small', style: 'word-break:break-all', 'data-share-payload': '1' }, target.shared)
      : null,
    target.link
      // rel is not decoration on an arbitrary shared URL: this link points
      // wherever the payload said, and target=_blank without noopener hands
      // that page a handle on ours.
      ? el('a', { class: 'btn', href: target.link, target: '_blank', rel: 'noopener noreferrer' }, 'Open it anyway')
      : null,
    ' ',
    el('a', { class: 'btn primary', href: '/' }, 'Go home'));
  return box;
}
