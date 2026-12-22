# Plan 1: fixes and tidying from the 2026-12-22 recordings

date: 2026-12-22
**Status:** Pass 1 complete 2026-12-22 (written and gap-analysed in the session that also
wrote the intake — not a fresh context). Q1–Q6 answered by the owner. Open: discovery
tasks D1 and D2 (Phase 0). Next: Pass 2, independent review.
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
  nav item id `jumpstarts`; 17 `data-*jumpstart*` attributes; about 35 visible strings;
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
- Outside this repo, by a workspace pull request after Phase 4 lands:
  `croft-pwa/docs/DESIGN.md:321` (forage's row describes the old card) and the comment at
  `CroftC/.claude/bin/signin-copy.sh:52-56`.
- Not changed (owner default, intake decision 5): past `plans/`, `plans/mocks/`, the
  changelog's past entries. `ledger/divergence.js` is runtime, not history, and is renamed.
- Files added: `js/signin-return.js`, `js/page-size.js`, their tests, `e2e/more.workflow.mjs`,
  `e2e/ring-change.workflow.mjs`. Reverse search for each name: zero hits in this repo,
  `croft-pwa/js`, `croft-pwa/docs`, `CroftC/.claude` (2026-12-22), except `page-size`
  (one hit in forage, the intake's own prose) and `starterPacks` (seven files — the
  network's own API field `starterPack`, already in use; no clash with a table name).

## Delivery shape

- **Four pull requests**, merged in order A → B → C → D, each with a merge commit, each
  merged once its checks are green (owner standing instruction, 2026-12-22: a PR is put
  up to be merged). Each is rebased on `origin/main` first.
- **Gates before every push:** `npm test`, `npm run conformance`,
  `npm run reference-gate`, `npm run workflows`. Node from `.nvmrc` via fnm.
- **Landing is releasing** (Pages from `main`). After each merge: load forage.fyi, confirm
  the changed behaviour signed out and signed in as the standing test account
  (`CroftC/.claude/TESTBED.md`), never the owner's. If forage reports usage, sharing is
  turned off for the check.
- **Service worker:** every PR that changes a shipped file bumps `CACHE` in `sw.js` once.
- **Calendar:** PR D must not sit open across a Tuesday 05:23 UTC harvest. If it does:
  rebase, re-apply the table rename to the regenerated data file, re-run the gates.
- **Contested surface:** landing on forage `main` takes a claim file in
  `CroftC/.coordination/claims/` per `COORDINATION.md`.
- **Rollback:** revert the merge commit; Pages redeploys. For PR D a revert restores the
  old format and old data together, because they share the commit.
- **Mocks:** none (intake decision 10). Phase 4 and Phase 5 change how something looks, so
  each attaches Current-beside-Proposed captures to its PR for the owner to see.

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
  - **Disposition:** `keep-as-fixture` — the two failure bodies go into
    `test/fixtures/atproto/` when captured.
- [ ] **D2: Does `sessionStorage` survive the round trip on his phone?**
  - **Probe:** on the Samsung (`TESTBED.md`), a local build that writes a marker to
    `sessionStorage` before the redirect and reads it on return, once through the
    top-right button with a saved password and once typing it.
  - **Success criteria:** the marker is present on return both times. If not, Phase 2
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
**Risks:** a fixture keyed on `…&limit=30&cursor=` (`e2e/signin.workflow.mjs:186`) stops
matching once the param is gone; fix the key in the same phase.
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
tested. A remembered path that itself fails to resolve is Phase 3's subject.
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
      address) and registers under it; `setLastBoard` stores an address that resolves
      cold, for signed-in readers only.
- [ ] `test/lens-intake.test.js` and `e2e/bluesky-view.workflow.mjs` — the topic's href is
      two-part; loading it cold shows the board; a guest's visit writes no last board.
**Call chain:** `/trending` → `trendingRail` → link → `/f/:handle/:rkey` → `lensFeedView`
→ `lens.resolveFeed` → `feedBoardView`.
**Wiring test:** the cold-load journey case — RED today ("Unknown feed").
**Depends on:** Q2.
**Write-set:** the four files above (`test/` + `e2e/` assertions for one behaviour count
as one unit).
**Risks:** `js/last-board.js` `boardPath` assumes a one-segment id; a stored two-part
address must map to the same route (covered in `test/last-board.test.js` if it changes).
A device that already stores `trend-<id>` keeps a dead last board: the landing rule
ignores a stored id beginning `trend-`.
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
- [ ] `e2e/more.workflow.mjs` — the tap after an idle second makes no request; with
      save-data on, no request happens until the tap; on a mix, More then a format switch
      keeps the rows.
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
**Risks:** the people-scope origin line ("from 12 people you follow") shares the element;
it is kept as its own line.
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
- [ ] `e2e/feed-index.workflow.mjs` — with English only, the fixture's Japanese pack is
      hidden and counted.
- [ ] `CHANGELOG.md` — the entry for PR C (Phases 9–12).
**Call chain:** `/jumpstarts` → `lensJumpstartsView` → `lang.matches`.
**Wiring test:** the journey case — RED today.
**Depends on:** none. **Write-set:** as listed.
**Risks:** only 78 of 1,365 packs carry `lang`, so most non-English packs stay visible;
the entry says "packs that declare a language", not "English only".
**Done when:** 1. English-only reader: 真剣な人たち is not listed and the line counts it.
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
  case: a version-1 file is refused with "version 1". **Risk:** the data file is rewritten
  by renaming its key, not by harvesting (a harvest also changes content and would hide
  the rename in the diff). `scripts/harvest-feeds.mjs` was not readable by the
  investigator; Pass 2 reads how it loads the previous file.
- **13b — routes.** `/jumpstarts` → `/starter-packs`; `/j/…` → `/sp/…` (names per Q5).
  Write-set: `js/main.js`, `js/ui/lens-views.js` (two builders, six literals),
  `js/ui/nav.js`, `e2e/follow-all.workflow.mjs`, `e2e/own-index-pds.workflow.mjs`,
  `scripts/mock-snaps.mjs`. **Wiring test:** `test/routes.test.js` gains: the new routes
  dispatch; the old ones reach not-found.
- **13c — code names.** Store and lens methods, view exports, internal names, the rail and
  nav ids, the provenance string, the three script/test file names. Write-set:
  `js/feed-index-store.js`, `js/substrates/lens.js`, `js/ui/lens-views.js`, `js/main.js`,
  `js/ui/nav.js`, `js/follow-all.js`, the scripts, their tests, `sw.js` if a file name in
  `SHELL` changes. **Wiring test:** the existing suites, unchanged in behaviour.
- **13d — what a reader sees and what a journey selects.** About 35 strings, 17 `data-`
  attributes, `ledger/divergence.js`, `AGENTS.md:229-230`. The gloss sentence and
  `JUMPSTART_GLOSS` are deleted, not renamed. **Wiring test:** the journeys' text and
  selector assertions.
- **13e — the record.** `docs/NAMING.md` § Jumpstart superseded; `TODO.md` open items;
  `CHANGELOG.md` entry for PR D, which says plainly that old links and old index files
  stop working. **Done when (whole phase):**
  1. **Behavioral:** no page, address or message says "jumpstart"; `/jumpstarts` is
     not-found; the weekly harvest's next run commits a version-2 file.
  2. **Verification:** `git grep -il jumpstart -- js sw.js data scripts test e2e ledger
     .github docs AGENTS.md` returns only `docs/NAMING.md`, the ADR's note, and the one
     harvested description in `data/feed-index.json`; all four gates.
  **Validation:** broad — after landing: browse page, one pack, follow-all, the account
  page's index status line, and a manual dispatch of the harvest workflow read back.

**Depends on:** Phases 11, 12; Q5.

### Phase 14: Close-out

Outcome summary; Status; the workspace pull request for `croft-pwa/docs/DESIGN.md:321`
and `signin-copy.sh`; what was deferred; whether the worktree stays for Plan 2; and
Discoveries, each answering "which pass should have caught this?".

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

Decided by agent: the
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
  nav item id `jumpstarts`; 17 `data-*jumpstart*` attributes; about 35 visible strings;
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
- Outside this repo, by a workspace pull request after Phase 4 lands:
  `croft-pwa/docs/DESIGN.md:321` (forage's row describes the old card) and the comment at
  `CroftC/.claude/bin/signin-copy.sh:52-56`.
- Not changed (owner default, intake decision 5): past `plans/`, `plans/mocks/`, the
  changelog's past entries. `ledger/divergence.js` is runtime, not history, and is renamed.
- Files added: `js/signin-return.js`, `js/page-size.js`, their tests, `e2e/more.workflow.mjs`,
  `e2e/ring-change.workflow.mjs`. Reverse search for each name: zero hits in this repo,
  `croft-pwa/js`, `croft-pwa/docs`, `CroftC/.claude` (2026-12-22), except `page-size`
  (one hit in forage, the intake's own prose) and `starterPacks` (seven files — the
  network's own API field `starterPack`, already in use; no clash with a table name).

## Delivery shape

- **Four pull requests**, merged in order A → B → C → D, each with a merge commit, each
  merged once its checks are green (owner standing instruction, 2026-12-22: a PR is put
  up to be merged). Each is rebased on `origin/main` first.
- **Gates before every push:** `npm test`, `npm run conformance`,
  `npm run reference-gate`, `npm run workflows`. Node from `.nvmrc` via fnm.
- **Landing is releasing** (Pages from `main`). After each merge: load forage.fyi, confirm
  the changed behaviour signed out and signed in as the standing test account
  (`CroftC/.claude/TESTBED.md`), never the owner's. If forage reports usage, sharing is
  turned off for the check.
- **Service worker:** every PR that changes a shipped file bumps `CACHE` in `sw.js` once.
- **Calendar:** PR D must not sit open across a Tuesday 05:23 UTC harvest. If it does:
  rebase, re-apply the table rename to the regenerated data file, re-run the gates.
- **Contested surface:** landing on forage `main` takes a claim file in
  `CroftC/.coordination/claims/` per `COORDINATION.md`.
- **Rollback:** revert the merge commit; Pages redeploys. For PR D a revert restores the
  old format and old data together, because they share the commit.
- **Mocks:** none (intake decision 10). Phase 4 and Phase 5 change how something looks, so
  each attaches Current-beside-Proposed captures to its PR for the owner to see.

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
  - **Disposition:** `keep-as-fixture` — the two failure bodies go into
    `test/fixtures/atproto/` when captured.
- [ ] **D2: Does `sessionStorage` survive the round trip on his phone?**
  - **Probe:** on the Samsung (`TESTBED.md`), a local build that writes a marker to
    `sessionStorage` before the redirect and reads it on return, once through the
    top-right button with a saved password and once typing it.
  - **Success criteria:** the marker is present on return both times. If not, Phase 2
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
**Risks:** a fixture keyed on `…&limit=30&cursor=` (`e2e/signin.workflow.mjs:186`) stops
matching once the param is gone; fix the key in the same phase.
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
tested. A remembered path that itself fails to resolve is Phase 3's subject.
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
      address) and registers under it; `setLastBoard` stores an address that resolves
      cold, for signed-in readers only.
- [ ] `test/lens-intake.test.js` and `e2e/bluesky-view.workflow.mjs` — the topic's href is
      two-part; loading it cold shows the board; a guest's visit writes no last board.
**Call chain:** `/trending` → `trendingRail` → link → `/f/:handle/:rkey` → `lensFeedView`
→ `lens.resolveFeed` → `feedBoardView`.
**Wiring test:** the cold-load journey case — RED today ("Unknown feed").
**Depends on:** Q2.
**Write-set:** the four files above (`test/` + `e2e/` assertions for one behaviour count
as one unit).
**Risks:** `js/last-board.js` `boardPath` assumes a one-segment id; a stored two-part
address must map to the same route (covered in `test/last-board.test.js` if it changes).
A device that already stores `trend-<id>` keeps a dead last board: the landing rule
ignores a stored id beginning `trend-`.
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
- [ ] `e2e/more.workflow.mjs` — the tap after an idle second makes no request; with
      save-data on, no request happens until the tap; on a mix, More then a format switch
      keeps the rows.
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
**Risks:** the people-scope origin line ("from 12 people you follow") shares the element;
it is kept as its own line.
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
- [ ] `e2e/feed-index.workflow.mjs` — with English only, the fixture's Japanese pack is
      hidden and counted.
- [ ] `CHANGELOG.md` — the entry for PR C (Phases 9–12).
**Call chain:** `/jumpstarts` → `lensJumpstartsView` → `lang.matches`.
**Wiring test:** the journey case — RED today.
**Depends on:** none. **Write-set:** as listed.
**Risks:** only 78 of 1,365 packs carry `lang`, so most non-English packs stay visible;
the entry says "packs that declare a language", not "English only".
**Done when:** 1. English-only reader: 真剣な人たち is not listed and the line counts it.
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
  case: a version-1 file is refused with "version 1". **Risk:** the data file is rewritten
  by renaming its key, not by harvesting (a harvest also changes content and would hide
  the rename in the diff). `scripts/harvest-feeds.mjs` was not readable by the
  investigator; Pass 2 reads how it loads the previous file.
- **13b — routes.** `/jumpstarts` → `/starter-packs`; `/j/…` → `/sp/…` (names per Q5).
  Write-set: `js/main.js`, `js/ui/lens-views.js` (two builders, six literals),
  `js/ui/nav.js`, `e2e/follow-all.workflow.mjs`, `e2e/own-index-pds.workflow.mjs`,
  `scripts/mock-snaps.mjs`. **Wiring test:** `test/routes.test.js` gains: the new routes
  dispatch; the old ones reach not-found.
- **13c — code names.** Store and lens methods, view exports, internal names, the rail and
  nav ids, the provenance string, the three script/test file names. Write-set:
  `js/feed-index-store.js`, `js/substrates/lens.js`, `js/ui/lens-views.js`, `js/main.js`,
  `js/ui/nav.js`, `js/follow-all.js`, the scripts, their tests, `sw.js` if a file name in
  `SHELL` changes. **Wiring test:** the existing suites, unchanged in behaviour.
- **13d — what a reader sees and what a journey selects.** About 35 strings, 17 `data-`
  attributes, `ledger/divergence.js`, `AGENTS.md:229-230`. The gloss sentence and
  `JUMPSTART_GLOSS` are deleted, not renamed. **Wiring test:** the journeys' text and
  selector assertions.
- **13e — the record.** `docs/NAMING.md` § Jumpstart superseded; `TODO.md` open items;
  `CHANGELOG.md` entry for PR D, which says plainly that old links and old index files
  stop working. **Done when (whole phase):**
  1. **Behavioral:** no page, address or message says "jumpstart"; `/jumpstarts` is
     not-found; the weekly harvest's next run commits a version-2 file.
  2. **Verification:** `git grep -il jumpstart -- js sw.js data scripts test e2e ledger
     .github docs AGENTS.md` returns only `docs/NAMING.md`, the ADR's note, and the one
     harvested description in `data/feed-index.json`; all four gates.
  **Validation:** broad — after landing: browse page, one pack, follow-all, the account
  page's index status line, and a manual dispatch of the harvest workflow read back.

**Depends on:** Phases 11, 12; Q5.

### Phase 14: Close-out

Outcome summary; Status; the workspace pull request for `croft-pwa/docs/DESIGN.md:321`
and `signin-copy.sh`; what was deferred; whether the worktree stays for Plan 2; and
Discoveries, each answering "which pass should have caught this?".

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
- **Q6 — ADVISORY.** The counter's numbers cannot go to the developer bar as decided (it
  is a sandbox-only tool). Proposed: keep them as hidden attributes only.

Decided by agent:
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

## Execution Log

(empty)

## Next pass

Paste for a fresh session:

`/phase-plan pass2 /Users/cpettet/git/chasemp/CroftC/worktrees/video-review/forage/plans/2026-12-22-plan-video-fixes-and-tidying.md`

- **Base:** `origin/main` `a11eae5`; re-check with `git -C <worktree> fetch && git log
  --oneline -1 origin/main`. A Tuesday harvest moves it.
- **Branch / worktree:** `claude/video-review`,
  `/Users/cpettet/git/chasemp/CroftC/worktrees/video-review/forage`.
- **Pass file:** `skills/phase-plan/pass2.md`.
- **Locked:** the intake's ten decisions; four pull requests; no mocks.
- **Open:** D1, D2. Q1–Q6 are answered (§ Open Questions).
- **Commit OK:** plan-file commits on this branch; no code before Pass 3.
- **Risk targets, in order:** (1) Phase 13's claim that a form is an atomic unit, and the
  unread harvest script; (2) Phase 7's buffer against the mix's deal and the board cache's
  budget; (3) whether `sessionStorage` is enough for Phase 2; (4) every agent-read line
  nobody re-opened; (5) whether Phase 1's cause is the whole of F3/F4.
- **Deliverable:** three reviewers' findings re-checked and folded in. **Done when:** the
  Review Log has `Pass 2: Independent review` and no BLOCKING item is open.
