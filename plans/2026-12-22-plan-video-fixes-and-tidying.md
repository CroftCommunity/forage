# Plan 1: fixes and tidying from the 2026-12-22 recordings

date: 2026-12-22
**Status:** Pass 2 complete 2026-12-22 (independent review, run in the authoring session —
not a fresh context). Two blockers found and fixed in the plan; Q1–Q10 answered by the
owner. Open: discovery tasks D1 and D2. Next: Pass 3 (quality gates), then execution in a
new session on Opus.
repo: `CroftCommunity/forage`
baseline: `origin/main` @ `a11eae5`
branch: `claude/video-review`, worktree `CroftC/worktrees/video-review/forage`
serves: `plans/2026-12-22-plan-video-review-changes.md` (the intake: findings F1–F18, the
evidence, the owner's ten decisions). This plan cites it and does not repeat it.

## Problem Statement

On 2026-12-22 the owner used forage.fyi on his phone and recorded it. The intake sorts
what he found into three plans. This is the first: everything that is broken or mislabelled
and needs no drawing to fix.

What a reader meets today, in the order he met it:

- **He signs in and lands somewhere broken.** From Trending he taps Sign in, authorizes at
  Bluesky, and comes back to "Unknown feed" (F1). The address he lands on is a trending
  topic's, and those addresses stop working the moment the page reloads (F2).
- **Following does not load.** "Lens fetch failed … getTimeline failed HTTP 400" (F3). The
  Mutuals feed fails with 502 (F4).
- **The sign-in panel lower on the page refuses him** until he types a handle, though the
  button at the top right needs none (F13).
- **More looks dead and loads unpredictable amounts** (F5, F15).
- **Tapping a ring stop changes nothing he can see**, and the drawer shows two different
  things both called Mutuals (intake decision 9).
- **A debug-looking counter** sits over the media in Clip and Gram (F14).
- **Every board ends in a "Popular jumpstarts" panel** he wants gone, listing the same
  eight every time, one in Japanese for an English-only reader (F11, F12).
- **"Jumpstart" has to be explained** wherever it appears (F10).

Constraints: Forage deploys from `main`, so landing is releasing. The owner decided
(intake decision 5) that the rename needs no backwards compatibility. Plan 2 (formats and
types) will rebuild Gram and remove Clip, so this plan does not polish either.

## Approach

Fix what is broken before reshaping anything, in four pull requests that can each be
released alone: (A) loading and sign-in, (B) More, (C) the ring, the counter and the foot
of a board, (D) the rename. Each phase starts from a journey that fails today. Two
readings are turned into observations first (Phase 0). Nothing here needs a drawing; what
changes how a control looks is captured Current beside Proposed (Q9 decides when the owner
sees it). Why each choice was made is § Reasoning; how it ships is § Delivery shape.

## Reasoning

**Why the fixes come in this order.** Phase 1 is one line of cause behind two visible
failures and blocks a reader's first minute, so it goes first. Sign-in (2–4) is next for
the same reason. More (5–8) follows because it is the largest piece and the type filter in
Plan 2 builds on it. The ring, the counter and the foot (9–11) are small and independent.
The rename (13) goes last and alone: it touches 48 non-historical files and a stored file
format, and every earlier phase that deletes jumpstart code (11) makes it smaller.

**F3 and F4 — one cause, found by reading, not yet seen live.** Since commit `8263d15`
(2026-09-21) a board's first page is fetched with `fetchPage(null)`
(`js/ui/lens-views.js:1523`). `lens.feed` passes that `cursor: null` through, and `get()`
skips only `undefined` (`js/substrates/lens.js:1389`), so the request goes out as
`…&cursor=null`. A probe of Bluesky's public API (below) shows the literal `null` is an
error for an endpoint that parses its own cursor, and harmless for a feed generator that
ignores it — which is exactly the pattern he saw: Following (a parsed cursor) fails, the
Mutuals generator fails, For You loads. Rejected alternative: a stale cached cursor —
ruled out, the board cache is in memory and its cursor is used only by More. Still to
prove: that *his* 400 and 502 are this and nothing else (Phase 0, D1). The fix is right
regardless: a null must never be serialised as a word.

**F1 — remember the page, do not guess it.** Forage stores nothing before leaving for
Bluesky; the callback always lands on `/`, and `/` for a signed-in reader is "the last
board" (`js/last-board.js`). A guest who taps a trending topic writes that topic as the
last board (`js/ui/lens-views.js:1331` runs for guests too). Two ways to carry the page
across the redirect: (a) the OAuth `state` parameter, or (b) `sessionStorage`, which
survives a same-tab trip to another origin and back. Chosen: (b). (a) depends on the
vendored, minified OAuth client round-tripping app state, which was not traced; (b)
depends on nothing we do not own. The landing rule stays for a visit that starts at `/`.

**F2 — the address should carry what resolves it.** A trending topic's link is
`/f/trend-<id>`, which keeps half of the feed's identity. The topics response already
holds the other half, the creator's DID. Forage's two-part feed address
`/f/@<creator>/<id>` resolves cold today and accepts a DID in the creator position
without a lookup (`test/lens-intake.test.js:309-312`). So the fix is to emit that address.
Rejected: persisting the in-memory map (topics rotate; a stored id can go stale) and
resolving the DID to a handle first (one extra request per topic for a prettier address —
offered to the owner as Q2).

**F13 — the written pattern already says what he asked for.** `croft-pwa/docs/DESIGN.md`
flow rule 5: "A provider start is server-first: no handle, no `login_hint`". The sidebar
card is the one Bluesky-labelled control that breaks it. The host sheet behind "Use
another provider" already has the handle field for everyone else. So the card loses its
field and its Bluesky button calls the same function as the top-right one. Its words are
the owner's call (Q4): the same document lists "Sign in with Bluesky" as retired wording,
while the workspace audit exempts it for a button that really goes to bsky.social — which
after this change it does.

**More — make the label a promise.** Today a tap fetches 30 (a feed) or 12 per source
that still has a cursor (a mix), then ring, mute, label and language filters remove an
unpredictable share. Decision 7: a tap adds a number the reader chose (10 · 25 · 50,
default 25), and the app works one page ahead. That needs a small buffer between "posts
fetched" and "posts shown": fetch until the buffer holds N showable posts or the board
ends, show N, keep the rest. Rejected: raising the fetch limit and hoping (the filters,
not the limit, cause the variance). The buffer is the mechanism Plan 2's type filter needs
too, which is why it is built here and not there.

**The mix board refetches on any redraw** (`js/ui/lens-views.js:1676-1689`): switching
format, density or ring discards everything More loaded and starts from page one. This is
the most likely explanation for "I tapped More in Clip and was back at the top of Home"
(read from code, not reproduced). A feed board repaints from its cache instead. Phase 8
gives the mix board the same behaviour, except on a ring change, which must refetch.

**The ring — a change must reach the screen.** Tapping a stop writes the setting and
redraws, but a feed board redraws from a cache filtered under the *old* ring
(`js/board-cache.js` keys carry no scope), a failed graph walk is only a console warning,
and no board says which ring is on. Phase 9: a ring change drops the cached boards it
affects, says what it did, says when it could not, and the board's control row names the
ring when it is not World. The redesign is Plan 3.

**The counter.** Decision 8 moves the raw numbers to the developer bar. The developer bar
is a memory-sandbox tool with no way to register a line and it never shows in the Bluesky
view (`js/devbar.js`, `js/main.js:331`), so that half is not cheap. Decided by agent: the
numbers stay on the reel as `data-` attributes (inspectable, still assertable by the
journeys), and no visible line. Raised as Q6 because it departs from the letter of the
decision. The "one sentence when a filter leaves the board short" belongs with the type
filter in Plan 2.

**The foot of a board is the side rail.** What he saw at the bottom of every board on his
phone is the right-hand rail, folded under the posts on a narrow screen
(`css/app.css:156-157`). "Trending only" therefore also changes the wide-screen rail (Q1).
The panel is deleted before the rename so the rename has less to touch.

**The rename, with no compatibility.** Forms and counts are in § Verified Assumptions. It
is one pull request (decision 10) split into phases by *form*, each provable by "the old
form has zero hits". Three things make it more than find-and-replace: (1) the index file's
table name is validated, so code, the committed data file, the e2e fixture and the weekly
harvest must change in one commit; (2) a returning reader's service worker can pair new
code with a cached old index for one load unless the cache version is bumped in the same
commit; (3) the weekly harvest runs `main`'s code on Tuesdays 05:23 UTC and commits to
`main`, so the rename must not be mid-review across a Tuesday without a rebase and a
regenerate. Decided by agent: the index format version goes from 1 to 2, so an old file is
refused with "this index is version 1" instead of "starterPacks: missing" — a clearer
message for the one failure the owner accepted.

**One plan, four pull requests.** The skill's default is one PR per plan. Here landing is
releasing, so holding the sign-in fix until the rename is reviewed would keep a known
breakage live for no reason. Groups: A (Phases 1–4), B (5–8), C (9–12), D (13a–13e).

## Verified Assumptions

Verified 2026-12-22 against the worktree at `a11eae5` unless a line says otherwise.
"Agent-read" means a read-only investigator cited it and this session did not open it.

**Fetch (F3, F4)**
- `get()` serialises `null` as the word: `js/substrates/lens.js:1386-1396`; first page is
  `fetchPage(null)`: `js/ui/lens-views.js:1342`, `:1523`; `lens.feed` hardcodes
  `limit: 30`: `:1476-1477`. Opened and read by this session.
  `new URLSearchParams` + `set('cursor', null)` → `limit=30&cursor=null` (run in node).
- Probe, read-only, no account, `https://public.api.bsky.app`, 2026-12-22 11:08 (UTC-6):
  `getAuthorFeed?actor=bsky.app&limit=1` → 200; the same with `&cursor=null` → **500**
  `InternalServerError`. `getFeed` for `whats-hot` → 200 with and without `cursor=null`.
- **Not observed live:** `getTimeline` and the Mutuals generator through a signed-in PDS
  (needs a session). Carried as D1.
- The failed response's body is discarded; the message carries the status only (`:1395`).
- No test contains `cursor=null`; the e2e shim matches URLs by substring
  (`e2e/harness/shim.mjs:53`, agent-read), so the journeys cannot see it today.

**Sign-in (F1, F2, F13)** — agent-read, with the cited lines
- Top-right button → `startDirectSignIn()` → `beginSignIn('https://bsky.social')`:
  `js/main.js:129-134`, `js/ui/lens-views.js:143-162`, `js/auth/hosts.js:42`.
- Redirect URI is the origin root only: `client-metadata.json:5`.
- Callback: `js/main.js:414-421` (`router.replacePath('/')`), then the `/` route's
  `landingPath()`: `js/main.js:182-189`, `js/ui/lens-views.js:1230-1234`,
  `js/last-board.js:88-93`.
- Last board is written for guests: `js/ui/lens-views.js:1331`; key `forage.lastboard`.
- Trend slug built and registered in memory only: `js/ui/lens-views.js:3871-3887`; miss →
  "Unknown feed" with no rail: `:1268-1278`.
- Topics response carries the creator DID in `link`:
  `test/fixtures/atproto/wide-getTrendingTopics.json:4`.
- Qualified route resolves cold and takes a DID: `js/substrates/lens.js:1088-1103`,
  `:2254-2259`; `test/lens-intake.test.js:309-312`.
- Sidebar card: `sessionCard()` `js/ui/lens-views.js:1115-1172`; it calls
  `manager.signIn(handle)` directly and refuses an empty handle at `:1152`.
- Pattern: `croft-pwa/docs/DESIGN.md:228-233` (server-first), `:270-275` (retired
  wording), `:321` (forage's row); audit exemption `CroftC/.claude/bin/signin-copy.sh:52-56`.
- `sessionStorage` is used once today (`js/view-mode.js:40-41`, `forage.view`).
  **Unverified:** that Chrome on Android keeps `sessionStorage` across the trip to
  bsky.social and back in every case (a new tab opened by a password manager would not).
  Carried as D2.

**More, the reel, the ring** — agent-read
- Feed board More: one request, `limit: 30`: `js/ui/lens-views.js:1359-1368`. Mix: 12 per
  source with a cursor: `js/substrates/lens.js:1500`, `:1511-1515`;
  `test/lens-mix.test.js:80` pins "the default is 12, never 30".
- No loading state; a second tap is dropped (`:1361`, `:1645`); no end-of-board message
  (`:1357-1358`, `:1641-1642`); nothing prefetches.
- Filters between fetched and shown: `js/substrates/lens.js:763-767`, `:402-427`;
  `js/ui/lens-views.js:854-856`.
- Mix refetches on any non-Back render: `js/ui/lens-views.js:1676-1689`.
- Reel auto-clicks More at the last frame: `:1356`, `:1639`, `:905`.
- Counter: `js/ui/reel.js:55-58`; asserted in `test/reel.test.js:58-62`, `:90-92` and
  `e2e/view-modes.workflow.mjs:100`, `:131`, `:158`, `:226`.
- Ring tap: `js/ring-scope.js:102-109`, `:208`; listener `js/main.js:297-301`; cache keys
  without scope: `js/board-cache.js:79-82`; nothing calls `boardCache.clear`/`drop`.
- The two Mutuals: ring stop `js/rings.js:60`; feed title is the generator's own
  `displayName` (`data/feed-index.json:1735`, `js/substrates/lens.js:1733-1744`).
- Preference pattern: `js/card-size.js`, `js/pictures.js`; /me rows in
  `js/ui/views.js:771-801`; every `'forage.*'` literal needs a row in
  `docs/DEVICE-LOCAL.md` (`test/device-local-register.test.js`); every file under `js/`
  must be in `sw.js` `SHELL` (`test/shell.test.js:33-41`).

**The rail and the rename** — agent-read
- Rail: `lensRail()` `js/ui/lens-views.js:1087-1090`; panel ids and default order
  `js/rail.js:21-26`; stored in `forage.rail`; order pinned by
  `e2e/guest-surface.workflow.mjs:164-165`, `e2e/bluesky-view.workflow.mjs:731-735`.
- Popular list is static per weekly build: band, then members, top 8
  (`js/ui/lens-views.js:1099`); language is not applied; 78 of 1,365 packs carry `lang`.
- The word: 57 files, 552 matching lines (`git grep -ic jumpstart`). Non-historical: 9 in
  `js/`, `sw.js`, `ledger/divergence.js`, 4 in `data/`, 5 in `scripts/`, 12 in `test/`, 9
  in `e2e/`, 3 in `docs/`, `AGENTS.md`, `TODO.md`, `.github/workflows/feed-index.yml`.
  None in CSS, lexicons, HTML, `package.json`, `js/schema.js`, or any storage key *name*.
- Forms: index table `jumpstarts`; `counts.jumpstarts`; `inputs.jumpstartQueries`; the
  queries-file key; store methods `jumpstarts()`/`jumpstart()`; lens methods `jumpstart`,
  `resolveJumpstart`, `indexJumpstarts`; four `lensJumpstart*View` exports; five internal
  names; routes `/jumpstarts`, `/j/:handle/:rkey[/follow|/unfollow]`; rail panel id and
  nav item id `jumpstarts`; 16 `data-*jumpstart*` attributes (re-counted in Pass 2); about 35 visible strings;
  three script/test file names.
- Validator requires all four tables: `js/feed-index.js:95-126`; `INDEX_VERSION = 1`
  (`:20`).
- The lexicon `fyi.forage.feedindex` does not name the word; the index travels as an
  opaque blob. Its `file` description cites `docs/FEED-INDEX.md` "v": 1.
- Weekly harvest: Tuesdays 05:23 UTC, commits to `main`
  (`.github/workflows/feed-index.yml`); last three runs 2026-12-08, -16, -22 (`git log`).
- `sw.js` `CACHE = 'forage-v89'` (read by this session).

**Repo rules** — agent-read from `AGENTS.md`
- Gates (251–271): `npm test`; `npm run conformance`; `npm run reference-gate`;
  `npm run workflows`; the signed-out / restoring / signed-in checklist for affected
  screens; writes checked against a test account only.
- Invariant 6b (52–54): user-visible behaviour adds or extends an `e2e/` journey in the
  same unit.
- `CHANGELOG.md` header: the branch adds its reader-facing entry before it lands.

Anything not listed here is unverified.

## Documentation Impact

- `docs/DEVICE-LOCAL.md` — rows for `forage.signinreturn` (Phase 2) and `forage.pagesize`
  (Phase 6).
- `CHANGELOG.md` — one reader-facing entry per pull request, in the phase that ends each
  group (4, 8, 12, 13e). A new `## 2026-12` section.
- `AGENTS.md` — § Surfaces gains the page-size preference (Phase 6); lines 229–230 (the
  writes table) are renamed in Phase 13d.
- `AGENTS.md:130-133` — the `/` landing rule, stale after Phases 2 and 3 (invariant 11:
  behaviour wins and the document is corrected); updated in those phases.
- `docs/LEXICON-REGISTER.md:368` — cites the `"v": 1` shape; Phase 13a.
- `js/rail.js:8-14`, `:18-20` — a comment records the owner's 2026-09-04 panel order;
  Phase 11 replaces it and names what it supersedes
  (`plans/2026-09-08-plan-feed-index-and-jumpstarts.md:592-593`).
- `docs/NAMING.md` § Jumpstart — superseded in Phase 13e: says the word was retired
  2026-12-22, by whom, and why.
- `docs/FEED-INDEX.md` — the table name and version in Phase 13a (the phase that makes it
  stale).
- `docs/adr/0005-feed-index.md` — a dated "superseded in part" note in Phase 13a; the
  ADR's history is not rewritten.
- `lexicons/fyi.forage.feedindex.json` and `js/lexicons.js:151` — the `file` description
  cites "v": 1; Phase 13a updates the words. `CroftC/.claude/LEXICONS.md` is read first.
- `TODO.md` — seven lines use the word; open items are reworded in Phase 13e, closed ones
  left.
- `.github/workflows/feed-index.yml` — Phase 13a (the key it reads, the commit message).
- Outside this repo — **two** pull requests, one per repo, each a contested `main`
  needing a claim (`worktrees/usage-measurement` holds both repos today):
  - croft-pwa, after Phase 4: `docs/DESIGN.md:321` (forage's row describes the old card)
    and `:275` (lists "Sign in with Bluesky" as retired with no mention of the button
    exemption the audit already applies).
  - CroftC, after Phase 4 and again after 13: `.claude/bin/signin-copy.sh:52-56` (the
    comment), `.claude/COORDINATION.md:549` (quotes the harvest's commit subject),
    `.claude/TESTBED.md:35` and `.claude/DECISIONS.md:108` (the word).
- Not changed (owner default, intake decision 5): past `plans/`, `plans/mocks/`, the
  changelog's past entries. `ledger/divergence.js` **is** renamed: the intake said "the
  ledger [is] left as written", but that file is runtime code shown at `/frontiers`, not
  a record. Decided by agent; the intake is corrected to say so.
- Files added: `js/signin-return.js`, `js/page-size.js`, their tests, `e2e/more.workflow.mjs`,
  `e2e/ring-change.workflow.mjs`. Reverse search for each name: zero hits in this repo,
  `croft-pwa/js`, `croft-pwa/docs`, `CroftC/.claude` (2026-12-22), except `page-size`
  (one hit in forage, the intake's own prose) and `starterPacks` (seven files — the
  network's own API field `starterPack`, already in use; no clash with a table name).

## Delivery shape

- **Four pull requests**, merged in order A → B → C → D, each with a merge commit, each
  merged once its checks are green, without asking (Q8, owner, 2026-12-22). (Pass 1 wrote "merged once green" from an instruction held only in this
  session's memory; the committed rule is "ask before merging" — `AGENTS.md:283`,
  `CroftC/.claude/COORDINATION.md:552`. CI does gate a pull request:
  `.github/workflows/ci.yml:9`.) Each is rebased on `origin/main` first.
- **Gates before every push:** `npm test`, `npm run conformance`,
  `npm run reference-gate`, `npm run workflows`. Node from `.nvmrc` via fnm.
- **Landing is releasing** (Pages from `main`). After each merge: load forage.fyi, confirm
  the changed behaviour signed out and signed in as the standing test account
  (`CroftC/.claude/TESTBED.md`), never the owner's. If forage reports usage, sharing is
  turned off for the check.
- **Service worker:** every PR that changes a shipped file bumps `CACHE` in `sw.js` once.
- **Calendar:** the harvest is scheduled for Tuesdays 05:23 UTC but GitHub starts it
  late: the last six runs began between 12:49 UTC Tuesday and 01:21 UTC Wednesday
  (`gh run list --workflow feed-index.yml`, 2026-12-22), which is Tuesday 6:49 AM to
  7:21 PM local (UTC-6), and commit about 40 minutes later. Rule: PR D is opened and
  merged Wednesday to Monday. If it is open on a Tuesday: rebase, re-apply the table
  rename to the regenerated file, re-run the gates. A merge while a run is in flight
  makes the harvest's push fail, loudly; that week's harvest is then dispatched by hand.
- **Contested surface:** landing on forage `main` takes a claim file in
  `CroftC/.coordination/claims/` per `COORDINATION.md`.
- **Rollback:** revert the merge commit; Pages redeploys. For PR D a revert restores the
  old format and old data together, because they share the commit.
- **Mocks:** none drawn (intake decision 10). Phases 4, 5, 9 and 11 change how something
  looks. `CroftC/.claude/MOCKS.md` P1 and rule 6: what the owner approves is a capture of
  the engine, Current beside Proposed, handed over as a full path on disk. The captures
  are taken and handed over that way, for the record; no approval is sought before a
  merge (Q9, owner, 2026-12-22).
- **Tap floor and narrow screens:** `e2e/mobile-fit.workflow.mjs` gains the new controls —
  More and Retry (Phase 5), the 10 · 25 · 50 row (Phase 6), the ring name in the control
  row (Phase 9) — at 44px and at 320px wide; the ring plan records a 320px break found
  only by that gate (`plans/2026-09-03-plan-ring-as-display-scope.md:224`).

## Concurrency Map

All phases sequential: twelve of them write `js/ui/lens-views.js`.

## Phases

### Phase 0: Discovery

**Goal:** turn two readings into observations before code depends on them.

- [ ] **D1: Is `cursor=null` the cause of the owner's 400 and 502?**
  - **Probe:** signed in as the standing test account in a local build, request
    `app.bsky.feed.getTimeline?limit=30` with and without `&cursor=null`, and the Mutuals
    generator (`at://did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.generator/mutuals`)
    the same way. Record status and body for all four. Read-only.
  - **Success criteria:** with `cursor=null` → the 400 and 502 he saw; without → 200. Any
    other result means F3/F4 have a second cause and Phase 1 gains a step.
    Also answer: the null has been sent since 2026-09-21 (`git show 8263d15`), yet the
    failure was first reported 2026-12-22. Either nobody opened Following in three months
    or the server began refusing it; say which the evidence supports.
  - **Disposition:** `keep-as-fixture` — the two failure bodies go into
    `test/fixtures/atproto/` when captured.
- [ ] **D2: Does `sessionStorage` survive the round trip on his phone?**
  - **Probe:** on the Samsung (`TESTBED.md`), a local build that writes a marker to
    `sessionStorage` before the redirect and reads it on return, once through the
    top-right button with a saved password and once typing it.
  - **Success criteria:** the marker is present on return both times. Repeat in the
    installed app (home-screen icon), which can open the provider's page differently. If not, Phase 2
    carries the path in the OAuth `state` instead and gains a step to verify the vendored
    client's round trip.
  - **Disposition:** `throwaway`.

**Done when:** both answers are in § Verified Assumptions with their evidence.

### Phase 1: A first page is asked for without a cursor, and a failure says why

**Goal:** Following and the Mutuals feed load; a failed fetch shows the server's reason.
**Changes:**
- [ ] `js/substrates/lens.js` — `get()` skips `null` as it skips `undefined`; a failed
      response's `error`/`message` are read and included in the thrown message.
- [ ] `test/lens.test.js` — a null param is not serialised; a failure carries the body's
      reason; a body that is not JSON still yields the status.
- [ ] `e2e/signin.workflow.mjs` — the shim records request URLs; the Following board's
      first request contains no `cursor=`.
**Call chain:** `/f/following` → `lensFeedView` → `feedBoardView` → `fetchPage(null)` →
`lens.feed` → `fetchSource` → `get()`.
**Wiring test:** the journey assertion above — RED today (the URL contains `cursor=null`),
GREEN after.
**Depends on:** D1.
**Write-set:** the three files above.
**Risks:** the fixture keyed on `…&limit=30&cursor=` (`e2e/signin.workflow.mjs:186`)
matches the first page today only *because* of `cursor=null`. After the fix the first
page falls to the catch-all fixture two lines below (cursor `page2`), so the `signin`
journey's first paint changes. Re-key the fixture so the first page is the one without a
cursor, and expect to restate assertions that counted on the old pairing.
**Done when:**
1. **Behavioral:** signed in, Following shows posts; a forced failure reads "…HTTP 400 —
   <server's words>".
2. **Verification:** `npm run workflows` (the `signin` journey) and `npm test`.
**Validation:** moderate — after landing, open Following and Mutuals on forage.fyi as the
test account.

### Phase 2: Signing in returns you to the page you left

**Goal:** sign-in from any page comes back to that page.
**Changes:**
- [ ] `js/signin-return.js` (new) with `test/signin-return.test.js`, its `SHELL` line and
      `CACHE` bump in `sw.js`, and its `docs/DEVICE-LOCAL.md` row — one unit, each part
      enforced by an existing test. `remember(path)`, `take()` (reads once and clears),
      refuses anything that is not a same-origin path, ignores a value older than 15
      minutes.
- [ ] `js/ui/lens-views.js` — `beginSignIn` and the card's direct `manager.signIn` call
      `remember(router path)` before leaving.
- [ ] `js/main.js` — the callback branch uses `take()` in place of the hard-coded `/`;
      with nothing remembered, today's landing rule applies.
      **The destination is decided in one place.** During the callback the address is `/`
      and `bootAuth` redraws as soon as the session exists (`js/ui/lens-views.js:358`,
      `:371`), so the `/` route's landing rule (`js/main.js:182-187`) would fetch and
      paint the last board before `take()` ran. `landingPath()` therefore consults the
      remembered path first, and the journey asserts that no request for the landing
      board is made.
- [ ] `e2e/signin.workflow.mjs` — sign in from `/trending` returns to `/trending`; a
      callback with nothing remembered still lands on `/m/home`.
**Call chain:** masthead Sign in → `startDirectSignIn` → `beginSignIn` → `remember` →
redirect → `main.js` callback → `take()` → `router.replacePath`.
**Wiring test:** the `/trending` journey case — RED today (lands on `/m/home` or the last
board).
**Depends on:** D2.
**Write-set:** `js/signin-return.js` unit (4 files, one atomic unit); `js/ui/lens-views.js`
+ `js/main.js`; `e2e/signin.workflow.mjs`.
**Risks:** an open redirect if `take()` trusted its value — hence same-origin paths only,
tested. A denied authorization returns no `code`, so the callback branch never
runs and the value waits for its expiry; the next sign-in start overwrites it, and both
start sites (`:160`, `:1153`, and add-account at `:2552`) call `remember`. An account
created at the provider can take longer than 15 minutes; the reader then lands by the old
rule, which is acceptable and stated in the changelog entry. A remembered path that itself fails to resolve is Phase 3's subject.
**Done when:**
1. **Behavioral:** sign in from `/trending`, a thread, and `/u/<handle>`; each returns to
   itself.
2. **Verification:** `npm run workflows` (`signin`), `npm test`.
**Validation:** moderate — on the Samsung, after landing.

### Phase 3: A trending topic's address works after a reload

**Goal:** `/f/…` for a trending topic resolves cold; the last board is never an address
that cannot.
**Changes:**
- [ ] `js/substrates/lens.js` — `trending()` exposes the creator DID and feed id it
      already parses.
- [ ] `js/ui/lens-views.js` — `trendingRail` links with `feedPath(...)` (the two-part
      address) and registers under it; `setLastBoard` stores `@<creator>/<id>` for
      a feed that has a creator (today it stores the bare id, `:1284`, `:1331`, which
      cannot be reopened — true of every feed opened by its full address, not only
      trending ones), for signed-in readers only. The two-part route returns its board
      key and reuses the resolved feed info, so Back still restores the board at once and
      a redraw does not ask the network who made the feed again (`:1282`, `:1291`).
- [ ] `js/last-board.js` + `test/last-board.test.js` — the landing rule treats any
      stored id that is a bare one-segment id not in the registry as no memory.
- [ ] `test/lens-intake.test.js` and `e2e/bluesky-view.workflow.mjs` — the topic's href is
      two-part; loading it cold shows the board; a guest's visit writes no last board.
**Call chain:** `/trending` → `trendingRail` → link → `/f/:handle/:rkey` → `lensFeedView`
→ `lens.resolveFeed` → `feedBoardView`.
**Wiring test:** the cold-load journey case — RED today ("Unknown feed").
**Depends on:** Q2.
**Write-set:** the four files above (`test/` + `e2e/` assertions for one behaviour count
as one unit).
**Risks:** devices already hold dead values — `trend-<id>` and bare ids of unsaved feeds
(`e2e/signin.workflow.mjs:233-235` says so itself). The landing rule's "does not resolve
→ no memory" covers both; ignoring only `trend-` (the Pass 1 text) was too narrow.
`boardPath` already maps `@creator/id` correctly (`js/last-board.js:88`).
**Done when:**
1. **Behavioral:** open a trending topic, reload: the board is still there. Copy its
   address to a private window: it loads.
2. **Verification:** `npm run workflows` (`bluesky-view`), `npm test`.
**Validation:** moderate — on forage.fyi after landing, against live trending.

### Phase 4: The sign-in card signs in

**Goal:** the card's Bluesky button needs no handle; the handle lives only behind
"another provider".
**Changes:**
- [ ] `js/ui/lens-views.js` — `sessionCard`: the handle field and its label go; the
      Bluesky button calls `startDirectSignIn()`; the second button still opens the host
      sheet. Words per Q4.
- [ ] `e2e/signin.workflow.mjs` and `e2e/guest-surface.workflow.mjs` — the card has no
      input; its button starts sign-in at the entryway with no handle; the typed-handle
      path is exercised through the sheet.
- [ ] `CHANGELOG.md` — the entry for PR A (Phases 1–4).
**Call chain:** `lensRail` → `sessionCard` → button → `startDirectSignIn` → `beginSignIn`.
**Wiring test:** `signin` journey: click the card's button with nothing typed → the fake
manager records `{ handle: 'https://bsky.social' }`. RED today (a toast, no call).
**Depends on:** Phase 2 (the card must remember the page too), Q4.
**Write-set:** the four files above.
**Risks:** `e2e/a11y-skins`, `avatar-nav`, `hero`, `follow-all` use the sheet trigger
`[data-open-auth-sheet]` — kept. The card's two buttons must each clear 44px
(`e2e/mobile-fit.workflow.mjs`).
**Done when:**
1. **Behavioral:** signed out on `/trending`, tap the card's button: Bluesky's page opens.
2. **Verification:** `npm run workflows`, `npm test`.
**Validation:** moderate — Current-beside-Proposed capture on the PR; the triad checklist.

### Phase 5: More shows that it heard you, and when it has no more

**Goal:** a tap gives feedback at once; the end of a board says so; the button is centred,
full-width and prominent.
**Changes:**
- [ ] `js/ui/lens-views.js` — one `moreControl()` used by the feed board and the mix board
      in place of the two inline buttons: busy state on tap, "That's everything" at the
      end, a failure stays on screen with Retry instead of a 3-second toast.
- [ ] `css/app.css` — the control's style.
- [ ] `e2e/more.workflow.mjs` (new) — busy state appears before the response; end message
      after the last page; a failed page shows Retry and Retry works.
**Call chain:** `feedBoardView.paint` / `lensMixView.paint` → `moreControl` → `fetchPage`.
**Wiring test:** the journey — RED today on all three assertions.
**Depends on:** none.
**Write-set:** the three files above.
**Risks:** the reel clicks the More *button* at its last frame
(`js/ui/lens-views.js:1356`, `:1639`); `moreControl` exposes a function for that instead,
or the auto-advance breaks silently. `e2e/view-modes.workflow.mjs:183-188` covers it.
**Done when:**
1. **Behavioral:** tap More on Home: the button reads "Loading…" immediately; at the end
   of a short board it reads "That's everything".
2. **Verification:** `npm run workflows` (`more`, `view-modes`, `feed-position`).
**Validation:** moderate — capture on the PR; on the Samsung after landing.

### Phase 6: How many posts More adds is yours to choose

**Goal:** a preference on the account page: 10 · 25 · 50, default 25.
**Changes:**
- [ ] `js/page-size.js` (new) with `test/page-size.test.js`, `sw.js` line, and
      `docs/DEVICE-LOCAL.md` row — one unit, on the `js/card-size.js` pattern (a read that
      repairs, a write that refuses by name).
- [ ] `js/ui/views.js` — a row in the settings card.
- [ ] `e2e/more.workflow.mjs` + `AGENTS.md` § Surfaces — choosing 10 on `/me` writes the
      key; the More control's label reads "More · 10".
**Call chain:** `/me` → `settingsView` → row → `pageSize.set`; `moreControl` →
`pageSize.active()` for its label.
**Wiring test:** the journey case — RED today (no row, no label).
**Depends on:** Phase 5.
**Write-set:** as listed.
**Risks:** the label promises a count the board does not yet honour until Phase 7; Phases
6 and 7 land in the same PR, never apart.
**Done when:**
1. **Behavioral:** set 10 on the account page; every board's button says "More · 10".
2. **Verification:** `npm run workflows` (`more`), `npm test`.
**Validation:** narrow.

### Phase 7: More adds exactly that many

**Goal:** a tap adds the chosen number of showable posts, fewer only at the board's end.
**What "showable" means, per view (Pass 2):** in rows on the Default or New sort it is a
post that passes the language filter. In Clip or Gram it is a post of that kind, so the
count is media posts. Under Hot or Top the board re-sorts and windows everything it holds
(`sortWindow`, `:871`; `deepen()` replaces the list, `:1441`), so an exact count cannot be
promised: there the control reads "More" with no number. A people-scope reel pages by
waves of people, not posts, and keeps its own paging.
**Changes:**
- [ ] `js/board-buffer.js` (new) with `test/board-buffer.test.js` and its `sw.js` line — a
      pure buffer: `fill(fetchNext, isShowable, n, maxFetches)` returns n showable posts,
      the surplus, the cursor, and whether the board ended.
- [ ] `js/ui/lens-views.js` — the feed board and the mix board page through the buffer;
      "showable" is the same test `renderBoard` applies (language) on top of what the lens
      already hid.
- [ ] `e2e/more.workflow.mjs`, `test/lens-mix.test.js` — a page where 20 of 30 posts are
      language-hidden still adds 25; a mix with one empty source still adds 25; the "12,
      never 30" pin is restated as the mix's per-source fetch size.
**Call chain:** `moreControl` → board's `more()` → `boardBuffer.fill` → `fetchPage` /
`lens.mix`.
**Wiring test:** the language-hidden journey case — RED today (adds 10).
**Depends on:** Phase 6.
**Write-set:** as listed.
**Risks:** `maxFetches` (4) bounds a board whose posts are nearly all hidden; when it
stops short the control says "Found 7 — look further?". A mix re-deals all queues after a
refill and can place new posts mid-board (`js/mix-deal.js`, inferred) — the buffer hands
the mix its additions as an append, and `test/mix-deal.test.js` gains the case.
**Done when:**
1. **Behavioral:** on Home with English-only languages, each tap adds 25 rows until the
   board ends.
2. **Verification:** `npm run workflows` (`more`, `mixes`, `feed-position`), `npm test`.
**Validation:** moderate — count rows on forage.fyi after landing.

### Phase 8: The next page is already there; a mix keeps what it loaded

**Goal:** More is instant because the next page was fetched ahead; redrawing a mix does
not throw away what More loaded.
**Changes:**
- [ ] `js/ui/lens-views.js` — after a page is shown, fill the buffer one page ahead in the
      background, unless `navigator.connection.saveData` is true; the mix board repaints
      from its cache on a redraw, as the feed board does, except after a ring change.
      **One fetch per board, however often it redraws:** the ahead-fetch goes through
      `boardCache.track` under the board's key; the surplus lives in the cache record,
      not a view's closure; a redraw never schedules one; a tap while it is in flight
      joins it; if it fails nothing is shown until the reader taps, and then it is
      Phase 5's Retry. Where the browser has no `navigator.connection` (Safari, Firefox)
      working ahead is on. **The cache record carries the ring it was fetched under**, and
      a write from a fetch started under another ring is discarded — built here, not in
      Phase 9, because without it this pull request would leave a mix showing the old ring
      until the next one landed.
- [ ] `e2e/more.workflow.mjs` — the tap after an idle second makes no request; with
      save-data on, no request happens until the tap; on a mix, More then a format switch
      keeps the rows. Also: a tap during the ahead-fetch makes no second request; a
      ring change on a mix refetches and a late response from the old ring is not shown.
- [ ] `CHANGELOG.md` — the entry for PR B (Phases 5–8).
**Call chain:** board `paint` → `scheduleAhead` → `boardBuffer.fill`.
**Wiring test:** the no-request-on-tap case — RED today.
**Depends on:** Phase 7.
**Write-set:** the three files above.
**Risks:** `e2e/feed-position.workflow.mjs` P0 pins "one fetch per board navigation"; the
ahead-fetch makes that two and the pin is restated with its reason, not deleted. The
board cache's post budget (`js/board-cache.js`) must count buffered posts.
**Done when:**
1. **Behavioral:** open Home, wait, tap More: rows appear with no network wait.
2. **Verification:** `npm run workflows` (`more`, `feed-position`, `mixes`).
**Validation:** moderate — the network panel on a phone after landing.

### Phase 9: A ring change reaches the screen

**Goal:** tapping a stop changes the board, says so, and a board names its ring.
**Pass 2:** boards also go stale when the ring is applied at sign-in
(`js/ui/lens-views.js:419`) and by the beta switch (`js/main.js:317-320`), so the cache
drop belongs with `syncRingScope`'s callers, not only the pill's listener. The pill's
listener also fires for the "feeds ignore my ring" switch (`:4083`); the "Showing: …"
toast is shown only when the selected stop changed.
**Changes:**
- [ ] `js/board-cache.js` + `test/board-cache.test.js` — `dropWhere(predicate)`.
- [ ] `js/main.js` + `js/ui/lens-views.js` — on a ring change: drop cached boards the ring
      filters, close the drawer on a phone, toast "Showing: Follows"; if the graph walk
      fails, toast the failure and put the pill back; a board's control row shows the ring
      when it is not World. The feed named like a ring stop is told apart per Q3.
- [ ] `e2e/ring-change.workflow.mjs` (new) — tap Follows on a loaded Following board: the
      rows change, the toast appears, the control row says Follows; a failed walk leaves
      the pill where it was.
**Call chain:** drawer pill → `ringScope.setScope` → `main.js` listener →
`syncRingScope` → `boardCache.dropWhere` → `render`.
**Wiring test:** the journey — RED today (the rows do not change).
**Depends on:** Phase 8 (the mix board's "except after a ring change"), Q3.
**Write-set:** the cache unit; `main.js` + `lens-views.js`; the journey.
**Risks:** `test/ring-scope.test.js:38` pins the pill words "Mutuals | Follows | World"
(an owner decision of 2026-09-03) — untouched unless Q3 says otherwise.
**Done when:**
1. **Behavioral:** on Following, tap Mutuals: fewer posts, a line saying so.
2. **Verification:** `npm run workflows` (`ring-change`, `ring-universe`, `nav`).
**Validation:** moderate — as the test account after landing.

### Phase 10: The loaded-posts line leaves the screen

**Changes:**
- [ ] `js/ui/reel.js` + `css/app.css` — no visible count; the numbers stay as
      `data-reel-frames` / `data-reel-loaded` on the reel (Q6).
- [ ] `test/reel.test.js`, `e2e/view-modes.workflow.mjs` — assert the attributes and that
      no count text is visible.
**Call chain:** `renderBoard` → `reel()`.
**Wiring test:** `view-modes` journey: `.reel-count` is absent — RED today.
**Depends on:** none. **Write-set:** as listed.
**Risks:** the origin words share the count's sentence (`js/ui/reel.js:57-59`: "5 clips
from 11 people you follow · N loaded posts") and can carry a failure ("no counts or
labels: the network's view did not answer", `js/ui/lens-views.js:1313-1314`). Decided by
agent: the bar shows the origin clause alone when there is one ("From 11 people you
follow", or the failure words) and nothing otherwise; the numbers are attributes. The
empty reel's "Load More below" (`js/ui/reel.js:66`) is reworded here to match Phase 5's
control. Pinned text to restate: `e2e/view-modes.workflow.mjs:158`, `:226`,
`test/reel.test.js:92`.
**Done when:** 1. In Gram, nothing reads "N of M loaded posts". 2. `npm run workflows`
(`view-modes`), `npm test`.
**Validation:** narrow.

### Phase 11: The foot of a board is Trending

**Changes:**
- [ ] `js/rail.js` + `test/rail.test.js` — the panel list is sign-in and Trending.
- [ ] `js/ui/lens-views.js` — `jumpstartsRail` and its entry in `lensRail` are deleted.
- [ ] `e2e/guest-surface.workflow.mjs`, `e2e/bluesky-view.workflow.mjs` — the order is
      `['sign-in','Trending']` signed out, `['Trending']` signed in.
**Call chain:** every board view → `lensRail` → `rail.panels()`.
**Wiring test:** the two order assertions — RED today.
**Depends on:** Q1. **Write-set:** as listed.
**Risks:** a device whose stored `forage.rail` names only the removed panel reads as an
empty list, which today means the rail is off; the read treats "only removed panels" as
the default instead (tested). `scripts/mock-snaps.mjs` waits on `[data-rail-jumpstart]`
for one snapshot; that snapshot is retired.
**Done when:** 1. No board shows a starter-pack panel; the drawer's browse link still
works. 2. `npm run workflows`, `npm test`.
**Validation:** moderate — phone and wide screen.

### Phase 12: The starter-pack browse page honours your languages

**Changes:**
- [ ] `js/ui/lens-views.js` — the browse list hides a pack whose `lang` is set and not
      among the reader's content languages, with the same "N hidden by your content
      languages — change that" line a board uses. A pack with no `lang` is shown.
- [ ] `e2e/feed-index.workflow.mjs` — with English only, the fixture's Portuguese pack
      ("Brasil no Bluesky", `lang: "pt"`) is hidden and counted. The fixture has no
      Japanese pack; 真剣な人たち is only in the shipped data.
- [ ] `sw.js` — the `CACHE` bump for PR C (no earlier phase in this group names it).
- [ ] `CHANGELOG.md` — the entry for PR C (Phases 9–12).
**Call chain:** `/jumpstarts` → `lensJumpstartsView` → `lang.matches`.
**Wiring test:** the journey case — RED today.
**Depends on:** none. **Write-set:** as listed.
**Risks:** only 78 of 1,365 packs carry `lang`, so most non-English packs stay visible;
the entry says "packs that declare a language", not "English only". `lang.matches`
reads a post's `langs` list (`js/lang.js:80-85`); a pack carries one `lang` string, so the
call passes `{ langs: [pack.lang] }`.
**Done when:** 1. English-only reader on forage.fyi: 真剣な人たち is not listed and the
line counts it.
2. `npm run workflows` (`feed-index`).
**Validation:** narrow.

### Phase 13: "Jumpstart" becomes "starter pack" (one pull request, five phases)

Each sub-phase is one *form* and is done when the old form has zero hits in
non-historical files. Each touches more than three files; the size rule's exception is
claimed on the ground that a form is an atomic unit (a half-renamed form does not run).
Pass 2 should attack that claim first.

- **13a — the index format.** Table `jumpstarts` → `starterPacks`; `counts.*`;
  `inputs.*Queries`; the queries-file key; `INDEX_VERSION` 1 → 2 with a refusal that names
  the version; validator and guard wording. Write-set: `js/feed-index.js`,
  `js/feed-index-store.js`, `js/ui/lens-views.js` (the five `.jumpstarts.length` reads),
  `scripts/lib/harvest.mjs`, `scripts/harvest-feeds.mjs`, `data/feed-index.json`,
  `data/feed-index-meta.json`, `data/feed-queries.json`,
  `e2e/harness/fixtures/feed-index.json` + its meta, `.github/workflows/feed-index.yml`,
  the six `test/` files and two `e2e/` files that name the table, `docs/FEED-INDEX.md`,
  `docs/adr/0005-feed-index.md`, the lexicon description, `sw.js` `CACHE`.
  **Wiring test:** `test/feed-index-file.test.js` grading the committed file, and a new
  case: a version-1 file is refused with "version 1". **BLOCKER found in Pass 2 and
  fixed here:** `unpublish` (`js/index-pds.js:120-135`) reuses a cached index without
  validating it, deletes the record on the reader's account, and only then calls
  `setOwn`, which validates and throws (`js/index-prefs.js:60-67`). After the version
  bump every cached account index is version 1, so choosing "Forage's" or "On this
  browser only" (`js/ui/lens-views.js:3386`, `:3425`) would delete the saved record and
  then fail to keep the file — on a screen whose comment promises "nothing is lost". 13a
  therefore: validates before `removeIndexRecord` and refuses in words; offers an
  explicit "Remove the old-format index from my account"; and adds
  `test/index-pds.test.js` cases with a version-1 cached index (record untouched on
  refusal; removed only by the explicit action). **What the holder of an old index
  sees:** saved on the account → "your index is version 1 — regenerate it" each load,
  Forage's list shown; pasted on the device → today it vanishes with no words
  (`js/index-prefs.js:44-48`), so 13a makes that path report the same sentence once.
  **Harvest, read in full in Pass 2:** the previous file is a bare `JSON.parse`
  (`scripts/harvest-feeds.mjs:132-133`, `:206`), so an old-shaped file is a TypeError and
  exit 1 with nothing written — loud, acceptable. The queries key is read with `|| []`
  (`:131`): a half-renamed key would silently drop the 64 themed queries, so 13a makes a
  missing key an error and `test/harvest.test.js` pins it. **Risk:** the data file is rewritten
  by renaming its key, not by harvesting (a harvest also changes content and would hide
  the rename in the diff). `scripts/harvest-feeds.mjs` was not readable by the
  investigator; Pass 2 reads how it loads the previous file.
- **13b — routes.** `/jumpstarts` → `/starter-packs`; `/j/…` → `/sp/…` (names per Q5).
  Write-set: `js/main.js`, `js/ui/lens-views.js` (two builders, six literals),
  `js/ui/nav.js`, `e2e/follow-all.workflow.mjs`, `e2e/own-index-pds.workflow.mjs`,
  `scripts/mock-snaps.mjs`. **Wiring test:** `test/routes.test.js` gains: the new routes
  dispatch; the old ones reach not-found.
- **13c — code names.** Store and lens methods, view exports, internal names, the rail and
  nav ids, the provenance string, the three script/test file names. Also the e2e
  helper `mineOnJumpstarts` and the snapshot ids in `scripts/mock-snaps.mjs:653-695`
  (decided by agent: the ids are renamed for new captures; the committed PNGs under
  `plans/mocks/snaps/` keep their names, being history). `e2e/follow-all-live.workflow.mjs`
  and `e2e/nav.workflow.mjs` are in this write-set. Write-set:
  `js/feed-index-store.js`, `js/substrates/lens.js`, `js/ui/lens-views.js`, `js/main.js`,
  `js/ui/nav.js`, `js/follow-all.js`, the scripts, their tests, `sw.js` if a file name in
  `SHELL` changes. **Wiring test:** the existing suites, unchanged in behaviour.
- **13d — what a reader sees and what a journey selects.** About 35 strings, 16 `data-`
  attributes, `ledger/divergence.js`, `AGENTS.md:229-230`. The gloss sentence and
  `JUMPSTART_GLOSS` are deleted, not renamed. **Wiring test:** the journeys' text and
  selector assertions.
- **13e — the record.** `docs/NAMING.md` § Jumpstart superseded; `TODO.md` open items;
  `CHANGELOG.md` entry for PR D, which says plainly that old links and old index files
  stop working. **Done when (whole phase):**
  1. **Behavioral:** no page, address or message says "jumpstart"; `/jumpstarts` is
     not-found; the weekly harvest's next run commits a version-2 file.
  2. **Verification:** `git grep -i jumpstart -- js sw.js data scripts test e2e ledger
     .github docs AGENTS.md | grep -v -e plan-feed-index-and-jumpstarts -e
     plan-jumpstart-follow-all` returns only `docs/NAMING.md`, the ADR's note, and the
     one harvested description in `data/feed-index.json`; all four gates. (**BLOCKER
     found in Pass 2:** as first written this could never pass — 22 non-historical files
     cite the two past plans by file name, which this plan does not rename, among them
     `data/feed-providers.json:2`.)
  **Validation:** broad — after landing: browse page, one pack, follow-all, the account
  page's index status line, and a manual dispatch of the harvest workflow read back.

**Depends on:** Phases 11, 12; Q5.

### Phase 14: Close-out

Outcome summary; Status; the workspace pull request for `croft-pwa/docs/DESIGN.md:321`
and `signin-copy.sh`; what was deferred; whether the worktree stays for Plan 2; and
Discoveries, each answering "which pass should have caught this?".

## Phase split (Pass 2 — approved by the owner 2026-12-22, Q7)

The size rule is three files a phase; an atomic unit (parts an existing test forces to
move together) counts as one. Pass 1 stretched "unit" past that definition. Legitimate: a
new module with its test, its `sw.js` line and its `DEVICE-LOCAL.md` row. Not legitimate:
"`test/` + `e2e/` for one behaviour", "`lens-views.js` + `main.js`", and Phase 13's forms
beyond what the index validator couples. The phases above keep their goals, reasoning and
risks; for sizing and execution order this table governs.

| # | Was | Does | Write-set |
|---|---|---|---|
| 1 | 1 | No null cursor; failures carry the reason | `lens.js`, `test/lens.test.js`, `e2e/signin` |
| 2a | 2 | Remember-and-take module; landing consults it | `signin-return` unit, `js/main.js` + `lens-views.js` (`landingPath`), `e2e/signin` |
| 2b | 2 | Every sign-in start remembers the page | `lens-views.js`, `e2e/signin`, `AGENTS.md:130-133` |
| 3a | 3 | Trending links are two-part and resolve cold | `lens.js`, `lens-views.js`, `e2e/bluesky-view` |
| 3b | 3 | Last board is always reopenable | `last-board.js` + test, `lens-views.js`, `test/lens-intake` |
| 4a | 4 | The card signs in with no handle; its second button opens the sheet at the handle | `lens-views.js`, `e2e/signin` + `e2e/guest-surface`, `e2e/auth-sheet` |
| 4b | 4 | Release notes and tap floor for PR A | `CHANGELOG.md`, `e2e/mobile-fit`, `sw.js` |
| 5 | 5 | More: busy, end, Retry, prominent | `lens-views.js`, `css/app.css`, `e2e/more` (new) |
| 6a | 6 | The page-size preference exists | `page-size` unit, `js/ui/views.js`, `e2e/more` |
| 6b | 6 | The control shows the number | `lens-views.js`, `AGENTS.md`, `e2e/mobile-fit` |
| 7a | 7 | The buffer; a feed board adds exactly N | `board-buffer` unit, `lens-views.js`, `e2e/more` |
| 7b | 7 | A mix adds exactly N | `lens-views.js`, `test/lens-mix` + `test/mix-deal`, `e2e/more` |
| 8a | 8 | Cache records carry their ring; a mix keeps what it loaded | `board-cache.js` + test, `lens-views.js`, `e2e/more` |
| 8b | 8 | One page ahead, single-flight | `lens-views.js`, `e2e/more` + `e2e/feed-position`, `CHANGELOG.md` + `sw.js` |
| 9a | 9 | A ring change refetches what it filters | `main.js` + `lens-views.js` (callers of `syncRingScope`), `e2e/ring-change` (new) |
| 9b | 9 | It says what it did, and when it could not | `lens-views.js`, `main.js`, `e2e/ring-change` |
| 9c | 9 | A board names its ring; the feed named like a stop shows its maker | `lens-views.js`, `js/ui/nav.js`, `e2e/mobile-fit` + `e2e/nav` |
| 10 | 10 | The counter leaves the screen | `reel.js` + `css/app.css`, `test/reel.test.js`, `e2e/view-modes` |
| 11 | 11 | The foot is Trending | `rail.js` + test, `lens-views.js`, `e2e/guest-surface` + `e2e/bluesky-view` |
| 12 | 12 | Browse honours languages; PR C's notes | `lens-views.js`, `e2e/feed-index`, `CHANGELOG.md` + `sw.js` |
| 13a | 13a | The index format, version 2, and the delete-before-validate fix | one coupled unit (validator, store, harvest, data, fixtures, workflow, their tests, `CACHE`) plus `index-pds.js` + test |
| 13a′ | 13a | The format's documents | `docs/FEED-INDEX.md`, ADR note + `LEXICON-REGISTER.md`, lexicon description twins |
| 13b | 13b | Routes | `main.js`, `lens-views.js` + `nav.js`, `test/routes` + two journeys |
| 13c-1 | 13c | Store and lens method family | `feed-index-store.js`, `lens.js`, their tests |
| 13c-2 | 13c | View exports and internal names | `lens-views.js`, `main.js`, `follow-all.js` |
| 13c-3 | 13c | Script and test file names, snapshot ids | the three files, `mock-snaps.mjs`, `sw.js` if listed |
| 13d-1 | 13d | What a reader reads | `lens-views.js`, `nav.js`, `ledger/divergence.js` |
| 13d-2 | 13d | What a journey selects | `lens-views.js`, the journeys that select them |
| 13e | 13d, 13e | The record | `docs/NAMING.md`, `AGENTS.md:229-230` + `TODO.md`, `CHANGELOG.md` |
| 14 | 14 | Close-out | — |

13a's coupled unit is large by nature: a half-renamed table fails the validator, so it
cannot be split and stay green. Every other row is three files or fewer. `sw.js` `CACHE`
is bumped once per pull request, in the row that ends each group.

## Open Questions

For the owner, walked one per message before this pass closes:

- **Q1 — ANSWERED 2026-12-22 (owner: "A").** The starter-pack panel is removed
  everywhere, wide screens included. Phase 11 proceeds as written.
- **Q2 — ANSWERED 2026-12-22 (owner: "A").** A trending topic's address carries the
  creator's id as given (`/f/@did:plc:…/<id>`). Resolving a readable name is a possible
  follow-up, not this plan.
- **Q3 — ANSWERED 2026-12-22 (owner: "A").** A drawer feed row whose title equals a
  ring stop's pill word carries its maker ("Mutuals · bsky.app"). No other feed row
  changes; the ring's words stay (Plan 3 owns them). Phase 9 adds the case to
  `test/nav-view-pill.test.js` or the nav journey.
- **Q4 — ANSWERED 2026-12-22 (owner: "A").** The card, verbatim: heading **Sign in**;
  sentence "You sign in on your atmo provider's own page — your password never touches
  Forage. Unlocks your saved feeds, Following, and search."; buttons **Sign in with
  Bluesky** (primary, goes straight to bsky.social) and **Another provider** (opens the
  host sheet). No handle field, no "OAuth". The button keeps the audit's exemption
  (`signin-copy.sh:52-56`), whose premise is now true; the heading stops using the
  retired phrasing. Journeys that wait for the text "Sign in with Bluesky"
  (`e2e/signin.workflow.mjs:194`, `:507`) now match the button, not the heading — Phase 4
  checks each still waits for what it means to.
- **Q5 — ANSWERED 2026-12-22 (owner: "A").** `/starter-packs` (list) and
  `/sp/<handle>/<id>` (one pack), with `/follow` and `/unfollow` kept as endings. `/s/`
  stays free; `/p` is a thread and was never available. Phase 13b proceeds as written.
- **Q6 — ANSWERED 2026-12-22 (owner: "A").** The counter's numbers stay on the reel as
  hidden attributes; nothing is shown and no diagnostics panel is built. This corrects
  the intake's decision 8, which sent them to the developer bar: that bar is
  sandbox-only and cannot take a line. A visible diagnostics line is a possible addition
  in Plan 2, beside the type filter's "N so far" sentence.

- **Q7 — ANSWERED 2026-12-22 (owner: "A").** The split in § Phase split is approved and
  governs sizing and execution order.
- **Q8 — ANSWERED 2026-12-22 (owner: "B").** All four pull requests are merged once their
  checks are green, PR D included, without asking each time. The owner chose this over
  "the rename waits for his word", knowing PR D breaks shared links and old-format
  indexes on merge. Still stop and bring it to him when a check fails for a real reason
  or the plan's own conditions are not met (PR D's Wednesday-to-Monday window; a failed
  post-merge check on forage.fyi). The committed rule (`AGENTS.md:283`,
  `COORDINATION.md:552`) still says "ask before merging"; updating it was offered, not
  asked for, and is not part of this plan.
- **Q9 — ANSWERED 2026-12-22 (owner: "A").** No approval step. For the sign-in card, the
  More control, the ring's name on a board with the drawer's "Mutuals · bsky.app", and
  the rail without its starter-pack panel, the building session captures Current beside
  Proposed from the engine, prints the full paths in the pull request and in its final
  report, and merges on green. He looks after release; a wrong look is a revert or a
  follow-up. No frame is "approved" in `MOCKS.md`'s sense and none is recorded as such.
- **Q10 — ANSWERED 2026-12-22 (owner: "A").** The card's **Another provider** opens the
  host sheet with its other-provider panel already revealed (invite-only rows and the
  handle field, focus in the field) and the sheet's own "Another provider" button hidden.
  Opened from anywhere else the sheet is unchanged. Step 4a: `openAuthSheet({ other: true
  })`; `e2e/auth-sheet.workflow.mjs` gains the case (panel open, button hidden, focus in
  `[data-host-other-handle]`, focus returns to the card's button on close) and keeps its
  existing cases for the default opening. Selectors use the `data-` attributes, never the
  shared words.

Decided by agent:
- (Pass 2) An old-format index on an account is refused in words and removed only by an
  explicit action, because the alternative deletes first and fails after.
- (Pass 2) The exact count is promised in rows on Default/New and in Clip/Gram; under
  Hot/Top the control has no number, because those sorts reorder everything held.
- (Pass 2) The reel's bar keeps the origin clause and drops the numbers.
- (Pass 2) The cache record carries its ring from Phase 8, not Phase 9, so PR B is whole.
- (Pass 2) The two-part route returns its board key, so trending boards keep Back-restore.
- (Pass 2) `ledger/divergence.js` is renamed; snapshot PNGs keep their names.
- The return path rides `sessionStorage`, not OAuth `state`, because it depends on nothing
  in the vendored client (subject to D2).
- A failed More stays on screen with Retry, because a 3-second toast is how a failure went
  unseen.
- The index version goes to 2, because "version 1" is a clearer refusal than a missing
  table.
- The data file is renamed in place, not re-harvested, because a harvest would bury the
  rename in content changes.
- Four pull requests, because landing is releasing.
- Phases 6 and 7 never land apart, because 6 alone prints a number the board does not
  honour.
- `maxFetches` is 4 and the return path expires after 15 minutes: starting values, tuned
  by their tests.

## Review Log

### Pass 1: Gap-analysis step — 2026-12-22

Not a fresh context: this session wrote the intake, walked its decisions, and drafted
this plan.

Reverse search terms, in this repo plus `croft-pwa/js`, `croft-pwa/docs`,
`CroftC/.claude`: `forage.signinreturn` 0, `forage.pagesize` 0, `signin-return` 0,
`page-size` 1 (forage: the intake's own prose, harmless), `starter-packs` 0, `'/sp/` 0, `starterPacks` 7 files (the
network's API field), `starterpack` 27 files (network ids), `cursor=null` 0, `data-more`
0, `jumpstart` 57 files / 552 lines. Base: `origin/main` `a11eae5`.

**Found:**
- The "foot of a board" is the side rail; removing the panel changes the wide layout (Q1).
- The developer bar cannot take the counter (Q6).
- A device that stored only the removed rail panel would silently lose its rail (Phase 11
  risk, tested).
- A device that already stored a `trend-` last board stays broken after the fix unless the
  landing rule ignores it (Phase 3).
- The weekly harvest commits to `main` on Tuesdays and would collide with an open rename
  (Delivery shape).
- A returning reader can meet new code with a cached old index (13a bumps `CACHE` in the
  same commit).
- The reel auto-clicks the More button; a new control must keep that path (Phase 5 risk).
- `e2e/feed-position` pins one fetch per navigation; working ahead makes it two (Phase 8).
- The sign-in card change makes two documents outside this repo stale (Documentation
  Impact).
- Mix boards refetch on any redraw — not in the intake; added to Phase 8.
**Neighbours:** no open pull requests on `CroftCommunity/forage`; no unmerged remote
branch but this one; no other worktree on forage; claims present are for arecipe and
croft-stack only (checked 2026-12-22). The shared checkout's local `main` is at `c6405b3`,
one harvest behind `origin/main`.
**Value domains:** `forage.rail` values `'off'`, `'on'`, `{panels:[…]}` — Phase 11 handles
all three. `forage.view` / `forage.viewdefault` include `clip`; untouched here, Plan 2
removes it.
**Concurrency:** no changes — sequential confirmed; `js/ui/lens-views.js` is in twelve
write-sets.
**Hedges left as questions, not run:** D1 and D2 (need a session and a phone). The mix
mid-board insertion and "More in Clip returned to the top" are read from code and marked
so.
**Not verified by this session:** every "agent-read" line in § Verified Assumptions; two
files an investigator could not open (`scripts/harvest-feeds.mjs` in full,
`js/substrates/lens.js:141-999`).
**Confirmed:** the `cursor=null` chain (opened and run); the public-API probe; `CACHE` at
v89; the harvest schedule from `git log`.

### Pass 2: Independent review — 2026-12-22

Not a fresh context: run in the session that wrote the plan. Reviewers: three
`general-purpose` agents, model `fable` passed explicitly, one per lens, read-only. Raw
totals: A 1 blocker / 7 revise / 6 confirmed; B 0 / 10 / 12; C 1 / 11 / 11.

**Found (merged), each re-checked by this session against the file unless marked:**
- BLOCKER (A): the version bump turns `unpublish` into delete-then-fail. Read
  `js/index-pds.js:120-135`, `js/index-prefs.js:60-67`. Fixed in 13a.
- BLOCKER (C): 13's closing grep could never pass — 22 files cite past plans by name
  (`git grep -l`, re-run: 22). Fixed in the done-when.
- REVISE (A): the landing rule runs before `take()`. Read `js/main.js:180-190`,
  `js/ui/lens-views.js:352-372`. Phase 2 now decides the destination in one place.
- REVISE (A, C): the dead last board is any bare id, not only `trend-`. Read `:1280-1286`.
  Phase 3 widened; `js/last-board.js` added to its write-set.
- REVISE (C): the two-part route loses Back-restore and re-resolves per redraw (not
  re-opened; taken from the reviewer's citation of `:1282`, `:1291`). Phase 3.
- REVISE (C): "showable" is more than language. Read `:868-872`, `js/ui/reel.js:52-60`.
  Phase 7 scoped.
- REVISE (A): the ahead-fetch had no owner across redraws, and PR B broke ring changes on
  a mix until PR C. Read `:1601-1604` (mix key has no scope). Phase 8.
- REVISE (C): two more callers leave boards stale; the toast would fire for the exemption
  switch. Read `js/ring-scope.js:44-48` (`timeline` is not exempt). Phase 9.
- REVISE (C): Phase 10 contradicted itself about the origin line. Read `reel.js:55-59`.
- REVISE (C): the fixture has no Japanese pack; `lang.matches` wants a list. Ran the
  fixture through python; read `js/lang.js:78-86`. Phase 12.
- REVISE (A, C): harvest timing. `gh run list`: six runs, 12:49Z Tuesday to 01:21Z
  Wednesday. Delivery shape.
- REVISE (A, C): harvest's `|| []` and the device index dropped without words. 13a.
- REVISE (B): the three-file rule. § Phase split, pending Q7.
- REVISE (B): merge-on-green is not the committed rule. Read `AGENTS.md:281-284`,
  `COORDINATION.md:545-566`. Q8.
- REVISE (B): captures and `MOCKS.md` P1. Read `MOCKS.md:40-48`. Q9.
- REVISE (B): "Another provider" twice. Read `js/ui/lens-views.js:236-242`. Q10.
- REVISE (B, C): documents missed, in and out of the repo; PR C had no `CACHE` bump; the
  tap-floor gate was named for one phase only; no § Approach. All applied.
- REVISE (C): Phase 1's fixture risk was backwards. Read `e2e/signin.workflow.mjs:184-188`.
- REVISE (C): counts — 16 attributes, not 17; D1 should ask why now. Applied.
**Dropped:** none. One softened: B asked that the merge instruction be written into
`COORDINATION.md` and `AGENTS.md` by pull request; that is the owner's to decide under Q8,
not this plan's to assume.
**Changed:** Status; new § Approach; D1, D2; Phases 1, 2, 3, 7, 8, 9, 10, 12, 13a, 13c
and 13's done-when; Delivery shape (calendar, merging, mocks, tap floor); Documentation
Impact; new § Phase split; Q7–Q10; six agent decisions.
**Confirmed:** the `cursor=null` chain and that no caller needs the null; every other
first-page path omits it; the public-API probe (re-run by C: 200 / 500 / 200 / 200); a DID
in the creator position resolves without a lookup and the router matches it; no open
redirect (`history.replaceState` refuses another origin); a query string survives the
return; old code meeting the new index heals on the next load; a reverted PR still forces
a re-cache; a mix re-deal does insert mid-board (18 of 24 in common after a refill);
removing the card's handle field agrees with the design pattern and the 2026-08-27 owner
decision; the Q4 wording trips no audit; the lexicon edit is allowed (the schemas are
unpublished); no neighbour holds forage.
**Not checked by anyone:** the vendored OAuth client; D1 and D2; the e2e suite was not
run; `js/devbar.js` beyond the first investigator's reading.

## Execution Log

(empty)

## Next pass

Paste for a fresh session:

`/phase-plan pass3 /Users/cpettet/git/chasemp/CroftC/worktrees/video-review/forage/plans/2026-12-22-plan-video-fixes-and-tidying.md`

- **Base:** `origin/main` `a11eae5`; re-check with `git -C <worktree> fetch && git log
  --oneline -1 origin/main`. A Tuesday harvest moves it.
- **Branch / worktree:** `claude/video-review`,
  `/Users/cpettet/git/chasemp/CroftC/worktrees/video-review/forage`.
- **Pass file:** `skills/phase-plan/pass3.md`.
- **Locked:** the intake's ten decisions; Q1–Q6; four pull requests.
- **Open:** D1, D2. Q1–Q10 are answered.
- **Commit OK:** plan-file commits on this branch; no code before Pass 3.
- **Who builds it (owner, 2026-12-22):** "lets set ourselves up to run the implementation
  of the plan w/ opus to save on credits when ready". Planning passes finish in the
  authoring session; execution runs in a new session on Opus (`claude-opus-5-6`), started
  in this worktree. Its subagents run on Opus too (the workspace rule is "same model as
  the session"). The execution paste is written at the end of Pass 3.
- **Risk targets, in order:** (1) 13a's coupled unit — is every file in it truly forced
  by the validator, and is the delete-before-validate fix tested through the account
  page, not only the module; (2) Phases 7–8 — each wiring test must fail today for the
  stated reason, and the single-flight rule needs a journey that can fail; (3) Phase 2's
  "no request for the landing board" assertion; (4) whether every sub-phase in § Phase
  split leaves all four gates green on its own.
- **Deliverable:** quality gates applied per sub-phase (test-first order, a test that can
  fail, validation matched to risk). **Done when:** the Review Log has `Pass 3: Quality
  Gates` and Phase 0 is ready to run.
