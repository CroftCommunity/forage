# Plan 1: fixes and tidying from the 2026-12-22 recordings

date: 2026-12-22
**Status:** DONE 2026-12-23 (§ Execution Log). All three passes done; D1
resolved; Q1–Q10 answered. PR A (steps 1–4b) SHIPPED (`4b2f061`), PR B (5–8b) SHIPPED (`06df284`), PR C (9a–12) SHIPPED (`6dfefd9`), PR D (13a–13e) SHIPPED (`2eb2f24`). Close-out written (Phase 14). The owner checked signing in (D2): it lands on the Home mix, and that stays. The two document pull requests landed: croft-pwa #52, CroftC #98.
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
- **Observed live, signed in (D1, 2026-12-22):** `getTimeline` 200 without the cursor and
  **400** with `cursor=null`; the Mutuals generator 200 without and **502** with. Table
  and bodies under Phase 0.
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

- [x] **D1: Is `cursor=null` the cause of the owner's 400 and 502?** — **RESOLVED in
  Pass 3, 2026-12-22 11:35 (UTC-6).** Signed in as the standing test account
  (`test_user1`, claim `testbed--ngvalidation` taken and released), through its own PDS,
  read-only:

  | Request | Status | Body |
  |---|---|---|
  | `getTimeline?limit=30` | 200 | 29 items |
  | `getTimeline?limit=30&cursor=null` | **400** | `{"error":"InvalidRequest","message":"Invalid request"}` |
  | `getFeed` Mutuals, `limit=30` | 200 | 0 items |
  | `getFeed` Mutuals, `limit=30&cursor=null` | **502** | `{"error":"InternalServerError","message":"Upstream server responded with a 500 error"}` |

  These are the two statuses he saw. One cause; Step 1 fixes both. **Disposition:**
  `keep-as-fixture` — Step 1 writes the two bodies above into `test/fixtures/atproto/`
  as the failure fixtures its tests use. **Not answered:** why it surfaced on 2026-12-22
  when the null has been sent since 2026-09-21 (`8263d15`). Nothing in the repo can say
  whether the server began refusing it or nobody opened Following; carried as a note,
  not a blocker, because the fix does not depend on it.
- [ ] **D2: Does `sessionStorage` survive the round trip on his phone?** — **Reframed in
  Pass 3 (decided by agent): not a gate.** It needs the owner's phone and a build that
  does not exist yet. Step 2a's journey proves the mechanism in a real browser across a
  cross-origin navigation; the phone is the post-release check for PR A (§ Delivery
  shape). If the phone loses the note, sign-in falls back to today's landing rule —
  no worse than now — and a follow-up carries the path in the OAuth `state` instead.
  The original probe, kept for that follow-up:
  - **Probe:** on the Samsung (`TESTBED.md`), a local build that writes a marker to
    `sessionStorage` before the redirect and reads it on return, once through the
    top-right button with a saved password and once typing it.
  - **Success criteria:** the marker is present on return both times. Repeat in the
    installed app (home-screen icon), which can open the provider's page differently. If not, Phase 2
    carries the path in the OAuth `state` instead and gains a step to verify the vendored
    client's round trip.
  - **Disposition:** `throwaway`.

**Done when:** D1 is answered (it is); D2 is observed on the Samsung after PR A lands and
recorded in the Execution Log.

### Phase 1: A first page is asked for without a cursor, and a failure says why — ✅ SHIPPED (`4b2f061`)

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
**Depends on:** D1 (resolved).
**Write-set:** the three files above, plus the two failure fixtures from D1.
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

### Phase 2: Signing in returns you to the page you left — ✅ SHIPPED (`4b2f061`)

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
**Depends on:** nothing (D2 is a post-release check).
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

### Phase 3: A trending topic's address works after a reload — ✅ SHIPPED (`4b2f061`)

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

### Phase 4: The sign-in card signs in — ✅ SHIPPED (`4b2f061`)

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

### Phase 5: More shows that it heard you, and when it has no more — ✅ SHIPPED (`06df284`)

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

### Phase 6: How many posts More adds is yours to choose — ✅ SHIPPED (`06df284`)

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

### Phase 7: More adds exactly that many — ✅ SHIPPED (`06df284`)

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

### Phase 8: The next page is already there; a mix keeps what it loaded — ✅ SHIPPED (`06df284`)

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

### Phase 9: A ring change reaches the screen — ✅ SHIPPED (`6dfefd9`)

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

### Phase 10: The loaded-posts line leaves the screen — ✅ SHIPPED (`6dfefd9`)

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

### Phase 11: The foot of a board is Trending — ✅ SHIPPED (`6dfefd9`)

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

### Phase 12: The starter-pack browse page honours your languages — ✅ SHIPPED (`6dfefd9`)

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

### Phase 13: "Jumpstart" becomes "starter pack" (one pull request, five phases) — ✅ SHIPPED (`2eb2f24`)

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

**Outcome (2026-12-22).** The thirty steps shipped in four pull requests, #99 to #102, each
checked on forage.fyi signed out and as the test account. A first page loads, a sign-in
returns to its page, a topic's address survives a reload, More says what it does and adds
what it says, a ring change reaches the board, and "jumpstart" is "starter pack". Added on
the owner's word: Forage names itself to Bluesky and Constellation by the site, with no
personal contact (ADR-004 point 3).

**Still open:**

- D2, the owner's phone: sign in from Trending on the Samsung, in the browser and from the
  home-screen icon, and say whether it came back to Trending.
- The documents in croft-pwa and CroftC (§ Documentation Impact), one pull request each.
- Four small items in `TODO.md` § Small: the harvest's push, `mock-refresh` R10, the brief
  "Unknown feed", the `mix-deal.js` header.

**The worktree stays** for Plan 2 (formats and types), which builds on step 7's buffer.

**Decided by agent, for the owner to override:** Following is registered at session start; a
saved list as the last board lands on Home; a mix source that fails sits out that tap; the
setting is named "Posts per page"; a signed-in board waits about one round trip for the
account's mutes; the ring's name shows only where the ring narrows, and at 390px costs a
second row of about 52px; bringing an index back stores it here before deleting it there.

**Discoveries, and which pass should have caught each:**

- A signed-in cold board showed posts by muted accounts (8a, closed in 9a). Pass 1: it
  traced what the first page asks for, not when the mutes arrive relative to it.
- `unpublish` could also lose the file when the browser refused to store it (13a). Pass 3:
  its spec named one way to lose the file, not every step that can fail before the delete.
- Two existing checks would have gone blind: `signin` on saved feeds (3b) and `feed-position`
  on More (6b). Pass 3: ask of each reworded control which test finds it by its old words.
- The closing grep's expected result was too narrow, since tests that refuse the old forms
  name them (13e). Pass 3, by running the grep's logic over the tests it was adding.
- A personal contact went out in two headers. No pass of this plan; a pass that lists what a
  touched script sends to other services would have found the first, and one search of the
  whole repo the second. The second was missed when the first was raised.
- The harvest's push fails if `main` moves in its forty minutes. Pass 2: the concurrency
  review kept pull requests off the harvest's day, but not the harvest off other sessions.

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

## Step specs (Pass 3)

One row per step of § Phase split. Each step is built in this order: write the named
test, run it and **see it fail for the stated reason**, write the least code that passes
it, run `npm test` and the named journey alone, commit. The runner (`e2e/run.mjs`) has no
filter and globs every journey, so one journey is run as
`node -e "import('./e2e/<name>.workflow.mjs').then(m => m.run())"` (verified in Pass 3 on
`signin`); the full `npm run workflows` runs before each push. "Fails today
because" is the claim the red run checks; if the test fails for another reason, or
passes, stop and correct the plan before writing code.

| Step | Test written first — the behaviours and their edges | Fails today because |
|---|---|---|
| 1 | Unit (`test/lens.test.js`): `get()` with `{cursor: null}`, `{cursor: undefined}` and no cursor all produce a URL with no `cursor`; `{cursor: ''}` is sent as empty (a real value); `{cursor: 'abc'}` is sent. A 400 with the D1 body throws a message containing `HTTP 400` and `Invalid request`; a 502 with a non-JSON body throws with the status alone and does not throw a parse error. Journey (`signin`): the first Following request URL has no `cursor=`. | the URL ends `&cursor=null`; the message has no reason |
| 2a | Unit (`test/signin-return.test.js`): `remember('/trending')` then `take()` returns it once and `null` after; `/p?uri=at%3A…` round-trips with its query; `//evil.example`, `https://evil.example/x`, `javascript:…`, and `/\\evil` are refused by `remember` and never returned by `take`; a value 14 min 59 s old is returned, 15 min 1 s is not (injected clock); storage that throws reads as nothing. Journey (`signin`): a callback at `/#state=…&code=…` with `/trending` remembered ends on `/trending` **and the shim recorded no request for the landing board**; with nothing remembered it ends on `/m/home`. | the callback hard-codes `/`; no module exists |
| 2b | Journey (`signin`): from `/trending`, from a thread (`/p?uri=…`) and from `/u/<handle>`, each of the three start points (masthead button, the card's button, add-account on `/me`) leaves the page's path in storage before the fake manager is called. | nothing is stored before leaving |
| 3a | Unit (`test/lens-intake.test.js`): `trending()` yields `{did, rkey}` for a feed link and neither for a non-feed link. Journey (`bluesky-view`): a topic's `href` is `/f/@did:plc:…/<id>`; a **fresh page load** of that address shows the board's posts; Back from it restores at once with no `getFeedGenerator` request. | the href is `/f/trend-<id>`; a cold load shows "Unknown feed" |
| 3b | Unit (`test/last-board.test.js`): stored `@creator/id` → `/f/@creator/id`; stored `m/home` → `/m/home`; stored `trend-abc` → no memory; a stored bare id absent from the registry → no memory; a stored curated slug (`whats-hot`) still resolves; signed out → always no memory. Unit (`lens-intake`) or journey: a signed-in visit to a two-part feed stores `@creator/id`; a guest's visit stores nothing. | a qualified feed stores its bare id; guests write the key |
| 4a | Journey (`signin`): the card has no `input`; clicking its primary button with nothing typed records `{handle: 'https://bsky.social', options: null}`. Journey (`auth-sheet`): the card's second button opens the sheet with the other-provider panel visible, `[data-host-other]` hidden and focus in `[data-host-other-handle]`; closing returns focus to the card's button; opened from the hero the sheet is as today. Journey (`guest-surface`): heading text is exactly "Sign in". | the click toasts "Enter your handle"; the sheet opens at its front |
| 4b | Journey (`mobile-fit`): both card buttons are at least 44px tall and sit on one row at 320px wide. | the card is not in that journey's list |
| 5 | Journey (`more`, new): on a feed board with a delayed second page, the control is busy and unclickable **before** the response and shows the rows after; after the last page it reads "That's everything" and is not a button; a failed page shows the reason and a Retry that then succeeds; a double tap makes one request. Same four on a mix board. `view-modes` still passes its last-frame case (the reel asks for more through the control's function). | no busy state, no end text, a toast for failure |
| 6a | Unit (`test/page-size.test.js`): default 25; `set(10|25|50)` persists; `set(30)`, `set('25')`, `set(0)` throw by name; stored garbage reads as 25 with one warning naming the raw value; private mode reads 25. Journey (`more`): choosing 10 on `/me` writes `forage.pagesize`. | no module, no row |
| 6b | Journey (`more`): the control reads "More · 10" after 6a's choice and "More · 25" by default; under Hot or Top it reads "More" with no number. Journey (`mobile-fit`): the three-way row clears 44px and fits 320px. | the label is "More" |
| 7a | Unit (`test/board-buffer.test.js`): asked for 25 from pages of 30 of which 10 are showable → three fetches, 25 returned, 5 surplus kept; the next ask of 25 uses the 5 first; cursor exhausted at 18 showable → returns 18 and `ended`; four fetches with 7 found → returns 7 and `stoppedShort`, not `ended`; a fetch that throws leaves the buffer and cursor as they were; the predicate is called once per post. Journey (`more`): with 20 of every 30 posts language-hidden, each tap adds exactly 25 rows. | a tap adds 10 |
| 7b | Unit (`test/lens-mix.test.js`): the per-source fetch stays 12 (the existing pin, restated as the fetch size, not the page size). Unit (`test/mix-deal.test.js`): rows already shown keep their positions after a refill; additions follow them. Journey (`more`): a mix with one exhausted source still adds 25; rows above the fold do not move when More is tapped. | a refill re-deals and can insert above; the count varies |
| 8a | Unit (`test/board-cache.test.js`): a record remembers the ring it was fetched under; `remember` from a fetch started under another ring is discarded; `dropWhere` removes matching keys and leaves others. Journey (`more`): on a mix, More then a format switch keeps the added rows; a ring change refetches; a late response from the old ring is not shown. | a mix refetches page one on any redraw; keys carry no ring |
| 8b | Journey (`more`): after the first page is shown and idle, the shim has recorded exactly one further request; a tap then adds rows with **no** new request; a tap while that request is in flight makes no second one; three redraws in a row schedule no extra request; with `navigator.connection.saveData = true` no request happens before the tap; with `navigator.connection` undefined it does; a failed ahead-fetch shows nothing until tapped, then Retry. `feed-position` P0 restated: one first-page request and at most one cursor-carrying request per navigation. | nothing fetches ahead |
| 9a | Journey (`ring-change`, new): on a loaded Following board, choosing Follows in the drawer changes the row set to the fixture's follows-only set (compared as a **set of post ids**, not a count); a feed board whose kind is ring-exempt is **not** refetched; signing in applies the stored ring to an already-open board. | rows are identical before and after |
| 9b | Journey (`ring-change`): the toast reads "Showing: Follows" on a stop change and nothing on toggling "feeds ignore my ring"; when the follows request fails, the toast gives the reason, the pill returns to its previous stop and the stored scope is the previous one; on a phone-width viewport the drawer closes after a successful change. | no toast; a failure is a console line and the pill stays moved |
| 9c | Journey (`nav`): with a saved feed titled "Mutuals" by `bsky.app`, its drawer row reads "Mutuals · bsky.app"; a feed titled "Blacksky" is unchanged. Journey (`ring-change`): a board's control row names the ring when it is Follows or Mutuals and shows nothing at World. `mobile-fit`: the control row still fits 320px with the name present. | no maker on the row; no ring name on a board |
| 10 | Unit (`test/reel.test.js`): the bar has no text when there is no origin; with a people-scope origin it reads "From 11 people you follow"; with a failed origin it reads the failure words; `data-reel-frames` and `data-reel-loaded` carry the two numbers; the empty reel's text no longer says "Load More below". Journey (`view-modes`): no element matches `/loaded posts/`. | the bar reads "N clips of M loaded posts" |
| 11 | Unit (`test/rail.test.js`): panels are `signin`, `trending`; stored `{"panels":["jumpstarts"]}` reads as the default, stored `{"panels":["jumpstarts","trending"]}` reads as `["trending"]`, stored `"off"` stays off, stored `{"panels":[]}` stays empty. Journeys: guest order `['sign-in','Trending']`, signed-in `['Trending']`, at phone and wide widths. | the list has three panels |
| 12 | Journey (`feed-index`): with English only, "Brasil no Bluesky" is absent and a line reads "1 pack hidden by your content languages"; with Portuguese added it is present and the line is gone; a pack with no `lang` is always present; with no languages chosen nothing is hidden. | every pack is listed |
| 13a | Unit (`test/feed-index.test.js`): a version-2 object with `starterPacks` validates; a version-1 object is refused with a message containing "version 1"; a version-2 object with the old table name is refused naming `starterPacks`. Unit (`test/harvest.test.js`): a queries file without the key is an error; output is version 2. Unit (`test/index-pds.test.js`): with a version-1 cached index, `unpublish` refuses **and `removeIndexRecord` was not called**; the explicit removal calls it once and stores nothing. `test/feed-index-file.test.js` grades the committed file. Journey (`own-index-pds`): the account page shows "your index is version 1" and the removal action; choosing "Forage's" leaves the record in place. | version is 1; `unpublish` deletes then throws |
| 13a′ | No behaviour. Check: `git grep -n '"v": 1\|"jumpstarts"' -- docs lexicons js/lexicons.js` returns only the ADR's dated note. | — |
| 13b | Unit (`test/routes.test.js`): `/starter-packs`, `/sp/a.test/3x`, `…/follow`, `…/unfollow` dispatch to their views; `/jumpstarts` and `/j/a.test/3x` reach not-found. Journeys follow the new paths. | the old routes dispatch |
| 13c | No behaviour change: the existing suites pass with the new names; `git grep` for each old identifier returns nothing outside history. | — |
| 13d | Journeys assert the new words where they asserted the old; `git grep -i jumpstart -- js` returns only citations of past plans. | — |
| 13e | The plan's closing grep (Phase 13, done-when 2). | — |

**Mutation testing** (the workspace expects it on logic that branches). Before the pull
request that contains each, run Stryker over the new pure modules and triage every
survivor as equivalent or a real gap in the Execution Log: `js/signin-return.js` (PR A),
`js/page-size.js` and `js/board-buffer.js` (PR B), the changed parts of `js/rail.js` and
`js/last-board.js` (PR A, C). Command: `npx stryker run --mutate <file>` (the repo's
`stryker.config.json` runs `npm test` as its runner). Commit the green state first.

**What a reader or a debugger can see afterwards** (the repo's pattern is words on the
page for the reader and `console.warn('forage: …')` for the developer):
- A failed fetch carries the server's reason on the page (Step 1).
- A refused return path, an ahead-fetch that failed, and a ring walk that failed each
  warn once to the console with the value or reason (Steps 2a, 8b, 9b).
- `data-reel-frames` / `data-reel-loaded` on the reel; `data-more-state` on the More
  control (`idle`, `busy`, `end`, `failed`) so a journey and a person can read its state.

## How this plan is executed

- **Who and where (owner, 2026-12-22):** a new session on Opus (`claude-opus-5-6`),
  started in `/Users/cpettet/git/chasemp/CroftC/worktrees/video-review/forage`. Any
  subagent it starts is passed the same model explicitly.
- **Read first:** this file end to end, then the intake it cites, then
  `skills/phase-plan/execute.md`, `AGENTS.md`, and `CroftC/.claude/COORDINATION.md`.
- **Order:** the rows of § Phase split, top to bottom. One step, one commit, subject
  `scope: sentence` (`CroftC/.claude/CHANGELOGS.md`), an Execution Log line per step
  with what the red run showed.
- **Do not re-decide:** the intake's ten decisions and Q1–Q10 are the owner's. If code
  contradicts the plan, stop, write what was found in the Execution Log, and ask.
- **Gates:** `npm test` after every step; all four gates before every push, named in the
  output (`npm test`, `npm run conformance`, `npm run reference-gate`,
  `npm run workflows`). Node from `.nvmrc` via fnm. `npm ci` has been run in the worktree.
- **Pull requests:** four (A: steps 1–4b; B: 5–8b; C: 9a–12; D: 13a–13e). Rebase on
  `origin/main`, push, open, merge with a merge commit once checks are green, without
  asking (Q8). Take the claim `forage--landing-on-main` in
  `CroftC/.coordination/claims/` around each merge. PR D only Wednesday to Monday.
- **After each merge:** wait for Pages, then check the changed behaviour on forage.fyi
  signed out and signed in as the standing test account (claim `testbed--ngvalidation`;
  never the owner's account; turn usage sharing off first if the site offers it). Record
  the result in the Execution Log. A failed live check is a stop.
- **Captures (Q9):** for steps 4a, 5, 9c and 11, capture Current beside Proposed from the
  running app, save under `plans/mocks/snaps/video-fixes/`, and print each file's full
  path in the pull request and the final report. No approval is sought.
- **Stop and ask when:** a red run fails for a reason other than the one named; a gate
  fails for a real reason twice; a step needs a file outside its write-set; anything
  would touch another repo (the croft-pwa and CroftC document updates are listed in
  § Documentation Impact and are done as their own pull requests at close-out).
- **For the owner after PR A lands:** sign in from Trending on the Samsung, in the
  browser and from the home-screen icon, and say whether you came back to Trending (D2).


## Open Questions

For the owner — all ten are answered; each was walked one per message:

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

### Pass 3: Quality Gates — 2026-12-22

Not a fresh context: run in the session that wrote and reviewed the plan.

Deliverable: a signed-in reader of forage.fyi can sign in from any page and come back to
it, open Following, page any board by a number they chose, see a ring change take
effect, and never meet the word "jumpstart" — observed on the live site after each of
four pull requests, by the standing test account and then the owner's phone.
Spot-check: base still `a11eae5` (`git log -1 origin/main`); nothing landed since Pass 2;
the worktree's four gates run green today (below).
**TDD ordering:**
- New § Step specs: every step of the approved split has a test written first, with the
  behaviours and their edges named, and the reason it fails today.
- Every behavioural step's test goes through the entry point (a journey that loads a
  route), not only the module. The three no-behaviour steps (13a′, 13c, 13d) are checked
  by the existing suites plus a grep, and say so.
**Tests that can fail:**
- Boundaries named where code branches: the return path's refusals and its expiry at
  14:59 / 15:01; the page size's three legal values and three illegal ones; the buffer at
  surplus, exhaustion and stop-short; the rail's four stored shapes; the last board's six
  stored shapes; the null / undefined / empty / real cursor.
- Sets, not counts, where identity matters (Step 9a compares post ids).
- Failure fixtures are the bodies observed in D1, not invented ones.
- The delete-before-validate fix is tested by asserting the delete was **not** called.
- Validation commands dry-run now, in the worktree, after `npm ci`: `npm test` 1,091
  pass; `npm run conformance` 86 pass, 0 fail (it prints a `localStorage is not defined`
  trace from `js/storage.js:12` and still passes — pre-existing, not this plan's);
  `npm run reference-gate` 3 pass; `npm run workflows` 51 found, 0 failed, 2 skipped as
  live-only, 117 s. The single-journey form was run on `signin`: passes.
- Mutation testing named for the new pure modules, before the pull request that holds
  each.
**Observability:**
- Words on the page for the reader, one `console.warn('forage: …')` for the developer,
  and state attributes on the More control and the reel (§ Step specs, last block).
**Debugging readiness:**
- One step, one commit, one Execution Log line with what the red run showed; four pull
  requests, each followed by a live check that is a stop if it fails; a revert of any
  merge commit restores the previous release.
**Validation calibration:**
- Steps that change what a reader sees: journey plus a live check after the merge.
  Pure modules: unit tests plus mutation testing. The rename: broad — live check of four
  pages and a hand-dispatched harvest read back, done only when observed.
- Nothing in this plan writes to an external system except the harvest's own commit,
  which is the workflow's existing behaviour; its first run on the new format is the
  observation that closes 13a.
**Concurrency honesty:**
- Map confirmed; sequential plan. `js/ui/lens-views.js` is in most steps' write-sets.
  No parallel candidate worth the merge risk.
**Discovery:**
- D1 resolved during this pass with the test account: 400 and 502 reproduced with
  `cursor=null`, 200 without. Disposition kept: the bodies become Step 1's fixtures.
- D2 reframed from a gate to a post-release check on the owner's phone, with its
  fallback stated. Decided by agent; listed for override.
**Coherence:**
- Hedges resolved: the single-journey command (was "once known"); D1.
- Superseded text replaced in place: Phase 1 and 2's dependencies; the Verified
  Assumptions line that said "not observed live".
- A dropped `## Open Questions` heading (this pass's own edit) restored.
- The fourteen phases keep their goals, reasoning and risks; § Phase split gives the
  thirty steps and their write-sets; § Step specs gives each step's test. A reader needs
  all three, and § How this plan is executed says in what order.
**Documentation impact:**
- Every listed document has a step: `DEVICE-LOCAL.md` in 2a and 6a (inside the module
  units); `AGENTS.md:130-133` in 2b; `AGENTS.md` § Surfaces in 6b; `CHANGELOG.md` in 4b,
  8b, 12, 13e; the format's documents in 13a′; `NAMING.md`, `TODO.md`,
  `AGENTS.md:229-230` in 13e; the rail comment in 11. The croft-pwa and CroftC documents
  are close-out pull requests (Phase 14), because they are other repos.
**Confirmed ready:** yes. No BLOCKING or PHASE-GATED item is open. ADVISORY: why the
failure surfaced on 2026-12-22 is unknown; D2 is checked on the phone after PR A.

## Execution Log

Started 2026-12-22 12:47 PM (UTC-6), Opus, in the worktree. Base re-checked: `origin/main`
still `a11eae5`; no open pull request; no claim on forage. Baseline: `npm test` 1,091 pass.

| Step | Commit | What the red run showed | Notes |
|---|---|---|---|
| 1 | `lens: a first page names no cursor, and a refused read carries the server's reason` | Unit: `has('cursor')` true for a null; the message ended at `HTTP 400`. Journey: the board's request was `getTimeline?limit=30&cursor=null`. | The journey assertion first passed for the wrong reason: Home's mix asks for the same timeline (`limit=12`, no cursor) before the click, so it now names the board's own `limit=30` request. The `signin` fixture did not need re-keying: the keyed page is the second page, which is what its comment always said. A page-level case was added for the forced failure. |
| 2a | `sign-in: a completed callback returns to the page it was started from` | Unit: no module. Journey: the callback ended on `/f/whats-hot` (the stored last board), not `/trending`. | Two details the plan did not state. (1) The note is applied only on a page load that arrived as a callback **and** has a session: before that the address still holds the one-time code, and an abandoned add-account must not redirect a later visit to `/` (journey case added). (2) `main.js` asks `landingPath()` instead of calling `take()` itself, so there is one decision. Leaving from `/` stores nothing. |
| 2b | `sign-in: every way of starting one writes down the page being left` | Journey: the note was `null` when the manager was called from `/trending`. | The card now goes through `beginSignIn` instead of calling the manager itself, so there is one place that writes the note. Checked from `/trending`, a thread and `/u/<handle>` (masthead and card), and add-account on `/me`. |
| 3a | `trending: a topic's address carries its creator, so it opens after a reload` | Unit: `did`/`rkey` undefined. Journey: the href was `/f/trend-meadow1`. | A resolved two-part address becomes an ordinary registered board, drawn in the same turn with its key. The first draft failed its own journey: the Trending panel on the same page registered the feed while the cold address was still resolving, so who-made-it was asked twice. Resolving is now shared by every waiting draw. "Hidden by your moderation settings" is never remembered. Also fixed a timing fault in 2b's journey (`/u/<handle>` needs the service worker in the harness); `signin` then ran 8 of 8. |
| 3b | `last board: only a board that can be opened again is remembered` | Unit: `trend-dfcf36` was returned as the landing. Journey: `gardentalk` was stored, not its creator-qualified address. | **Decided by agent, to override:** Following has no creator to put in an address and was registered only when the saved feeds loaded, so the plan's rule alone would have sent a reader who left on Following to Home. It is now registered as soon as there is a session. A saved *list* still lands on Home (no address opens one cold). `signin`'s check that saved feeds register themselves used Following and would have gone blind; it uses a saved list now. |
| 4a | `sign-in card: one press, no handle; Another provider opens at the handle` | `guest-surface`: the old heading and words. `auth-sheet`: the sheet opened at its front, focus not in the field. `signin`: nothing signed in, because the button waited for a handle. | The sheet's own cases now open it from the hero, which still opens it at the front. |
| 4b | `release: PR A's notes, the card on the narrow-screen gate, the 4a captures` | The card was not on `mobile-fit`'s list, so nothing was red to begin with; the check is proven by breaking the layout in a copy (see the mutation row). | `CACHE` is `forage-v90`. Captures: `plans/mocks/snaps/video-fixes/signin-card*.png`, main `17177df` beside the branch at `6763d96`. |
| PR A, mutation | `last board: a remembered mix is tested apart from Home; one redundant check goes` | Stryker, first run 104 of 123 caught; after the fixes 103 of 113. | **Real gaps, closed:** the remembered-mix test used `m/home`, which is also the fallback, so it could not fail; the address pattern's ends were untested; an address the URL parser cannot read was untested. The blank check in `landingBoard` had become redundant and is gone. **Left, 10:** 7 in `last-board.js` lines this PR did not write (`lastBoard()`'s own blank check, now also covered by the landing rule; the unsubscribe function); 2 equivalent (an empty `catch` returns `undefined`, read the same as `false` or `null`); the storage key's text, which `docs/DEVICE-LOCAL.md`'s test pins and this run did not include. The repo's Stryker config fails its dry run in the sandbox, as recorded in the 2026-09-14 jumpstart plan, so the runner was the two modules' own test files. **By hand, 4 of 4 caught:** the server's reason dropped from the message; saved feeds not registered; a guest's board stored; the card's buttons stacked. |
| PR A, gates | (no code change) | First full `npm run workflows`: 1 of 51 failed, `mock-refresh` R10, "was 400, got 0". | **A timing fault in the test, on main before this branch.** Ten copies at a time it failed 15 of 40 here and 7 of 40 on untouched main. The test scrolls to 400 and clicks the *first* row, which is then above the screen, so Playwright scrolls to 0 to reach it; if a frame is drawn before the click, the app rightly records 0. A log at the moment of the click showed 0 in the failing runs, and clicking a row already in view passed 60 of 60. **Not fixed here:** the file is in no step's write-set. The fix is that one click, offered to the owner. |
| PR A, landed | #99, merged as `4b2f061`, 2026-12-22 1:19 PM (UTC-6) | CI green on all five checks. | **Live on forage.fyi, `forage-v90`, all passed.** Signed out: a topic's two-part address survives a reload; no last board kept; the card asks for no handle; *Another provider* opens at the handle. Signed in as the standing test account: the card goes to bsky.social; sign-in came back to `/trending`; Following drew 29 rows from `?limit=30`; `/` returned to `/f/following`. **Seen, not fixed, in no step:** a cold load of `/f/following` says "Unknown feed" for under half a second while the session is restored. Older than this PR (Following used to be registered later still). **Waiting on the owner (D2):** sign in from Trending on the Samsung, in the browser and from the home-screen icon. |
| 5 | `more: a tap is answered at once, the end is said, and a failure stays with Retry` | Journey (`more`, new): no control with a state. | Found on the way: when a source of a mix fails on More, `lens.mix` drops its cursor, so the new end message would have said "everything" about posts it failed to fetch. **Decided by agent, to override:** the source keeps its place and the next tap asks it again; when no source answers, that is a failed page. The busy button is `aria-disabled`, not `disabled`, so a keyboard reader's focus stays on it. |
| 6a | `page size: how many posts More adds is a setting, 25 unless chosen` | Unit: module not found. Journey: no row on the account page. | The row is named "Posts per page" (agent's words, to override). This commit also carries step 5's captures, `more-*.png`, main `4b2f061` beside the branch at `1235090`. |
| 6b | `more: the control says how many a tap adds, where that can be promised` | Journey: "More", not "More · 25". | A people reel has no number either: it pages by waves of people. `feed-position` finds the button by the exact word "More" and skips quietly when it is not there, so that check is blind until 8b, whose write-set holds the file. |
| 7a | `more: a feed board adds exactly the number it names` | Unit: module not found. Journey: a tap added 10 rows, not 25. | A post is judged when it is handed over, not when it arrives, so what is kept answers to the filter in force when it is used. Hidden posts travel with their neighbours, so "N posts hidden by your content languages" stays true. If only hidden posts are left, that tap is the last one. |
| 7b | `more: a mix adds exactly the number too, below what is already there` | Journey: a tap added fewer than 25 (38 on the board, not 48), not 25. The unit case proves its own premise first: dealing the whole set again does move shown rows. | Each refill is dealt by itself and follows. **Decided by agent, to override:** a source that fails sits out the rest of that tap, so one broken source does not throw away what the others sent; the info line keeps naming a source until it answers. `js/mix-deal.js`'s header still says a re-deal keeps the prefix, which is only true while no source has run dry; the file is outside this write-set. |
| 8a | `mix: what More loaded outlives a redraw, and not the ring it was fetched under` | Unit: all six (no ring, no `dropWhere`, kept posts not counted). Journey: 23 rows after a change of view, not 48. | The stamp is the lens's posture object, which is replaced when the ring moves **and** when the account's mutes and blocks arrive; a stamp of the ring's name alone would have let a mix keep a page fetched before the mutes. Following a link to a mix still asks again, as before. **Found, on `main` today, for step 9:** a signed-in cold load of a feed board shows posts by accounts the reader has muted. The page is fetched before the mutes arrive, kept, and never re-shaped (probe: muted account's post on screen, mutes read once, feed read once, on main and here). Step 9's cache drop at sign-in must also fire when `loadPosture` lands. |
| 8b | `more: the next page is fetched before it is asked for` | Journey: no request before the tap (0, not 1). `feed-position` P5 found no button once it looked for the control's state instead of its old words: its board had no second page, so the check had been skipping. It has one now. | The fetch belongs to the board's key, not to the view, so a redraw joins it. The older `more` cases, which are about waiting and failing, are read as a reader saving data: with a page already there a wait cannot be seen. A failure nobody asked for is not reported. A walk back in time replaces the cursor, and a page fetched for the old one is dropped. `CACHE` v91. |
| B, mutation | `tests: …, found by mutation` (two commits) | — | Stryker on `page-size.js`, `board-buffer.js` and, though the plan does not name it, `board-cache.js` (8b rests on how it clears a finished fetch): 130 of 167 caught at first. Real gaps, now tested: kept posts with no further page would have asked for page one again; a last page with something still to show was flushed early; eviction order; a flight that never cleared. After: 161 of 167. The rest are a private-mode branch that returns the same default, and fallbacks for an entry with no source or slug, which no caller passes. One more, two feeds sharing a record, was closed after that run. Six hand mutations of the paging in `lens-views.js`: four caught; one gap closed (a late page kept after a walk back in time); one equivalent (a page kept under a ring the reader left is never read). |
| PR B, gates | (no code change) | All four pass on `d7fa6b4`: `npm test` 1,132; `conformance` 86/0; `reference-gate` 3/3; `workflows` 52 found, 0 failed. | — |
| PR B, landed | #100, merged as `06df284`, 2026-12-22 (UTC-6) | CI green on all five checks. | **Live on forage.fyi, `forage-v91`, checked by 1:56 PM (UTC-6), all passed.** Discover signed out; Following and the Home mix as the test account: the button reads *More · 25*, one page is fetched ahead, a press adds exactly 25 in under 50 ms, no post twice; *10* in Settings makes it 10. The first run of my own check reported repeats: it read the first link in a row, which on a reply is the post replied to. The server had sent none twice. Also seen: the mix asked for its first page twice on a cold load, closed in 9a. |
| 9a | `ring: a change reaches the board on screen, and so do the account's mutes` | Journey: the strangers' posts stay on Following after choosing Follows; a muted account's post is on a feed opened cold. | A feed board's record now carries what filtered it, as a mix's did, compared by content and not by object, so an account with nothing to hide pays no extra request. That made 8a's `dropWhere` pointless; it is removed. **Decided by agent, to override:** on a device that knows an account, a board waits for the account's mutes, blocks and label settings before its first page is asked for (about one round trip). The alternative showed muted posts for a moment and then asked for everything twice, sixteen requests on a people reel. A guest does not wait, and settings that fail to load do not hold the board. `main.js` needed no change: its listeners already redraw. |
| 9b | `ring: a change says what it did, and goes back when it could not` | Journey: no toast at all after a stop change. | Changes are applied one after another, each reading the stop in force when its turn comes: before, a slow walk for a stop already left could land on top of the newer one. The failure words come from the server's answer. |
| 9c | `ring: a board names its ring, and a feed named like a stop names its maker` | Three journeys: the drawer row reads "Mutuals"; no ring name on a board, at any width. | **Decided by agent, to override:** the name shows only where the ring is really narrowing. A feed opened by name, which the ring leaves whole by default, does not say *Follows*; nor does a board while the ring is still being read. Profiles and hashtags follow the same rule. |
| 10 | `reel: the loaded-posts counter leaves the picture` | Unit: three (the counter's words, no attributes, "Load More"). Journey: no `data-reel-frames`. | With no origin the bar is not drawn at all, so no dark band crosses the picture. "Load More below" now reads "Ask for more below". |
| 11 | `rail: the foot of a board is Trending` | Unit: two (three panels; a stored `["jumpstarts"]` left the rail empty). Journeys: "Popular jumpstarts" between the card and Trending, signed out and in. | The Settings row for the panel goes with it, since those rows are drawn from the same list. `scripts/mock-snaps.mjs` loses its `rail-panels` snapshot: the plan's Phase 11 names it, the step's row did not. |
| 12 | `starter packs: the browse page honours your languages` | Journey: "Brasil no Bluesky" listed for an English-only reader. | The count covers what the search and curator menus left, so a search that would not have found a pack does not claim to hide it. `CACHE` v92. |
| C, captures and mutation | `rail: a corrupt value is reported once; captures for 9c and 11` | — | Captures under `plans/mocks/snaps/video-fixes/`: `ring-board`, `ring-drawer`, `board-foot`, each phone and desktop, Current (`06df284`) beside Proposed. **Seen in them, for the owner:** at 390px the ring's name pushes *Size* and refresh onto a second row, about 52px, while a ring is narrowing; beside the title it would cost nothing. Built where the plan puts it. Stryker on `js/rail.js`: 58 of 83 caught, the changed read fully covered; the survivors were older. The one-time warning is now tested; the rest are label words and a private-mode branch with the same answer. |
| C, hand mutations | `tests: two quick ring taps, and a device new to the account` | — | Six on the ring's wiring in `lens-views.js` and `main.js`: four caught at once, two gaps closed (the mutes reaching a board opened before the device knew the account; a slow ring change landing after a quick one). All six caught now. |
| PR C, gates | (no code change) | All four pass on `6b34a86`: `npm test` 1,134; `conformance` 86/0; `reference-gate` 3/3; `workflows` 53 found, 0 failed. | — |
| PR C, landed | #101, merged as `6dfefd9`, 2026-12-22 (UTC-6) | CI green on all five checks. | **Live on forage.fyi, `forage-v92`, checked at 2:30 PM (UTC-6), all passed.** Signed out: the side is *Sign in* and *Trending*; English only hides 78 starter packs, 真剣な人たち among them, and says so; Gram shows no counter. As the test account: a cold Following asks for its first page once; *Mutuals* empties the board (the account has none on it) and names itself; *World* brings the 29 posts back. |
| 13a | this commit | **Red, for the named reasons:** the version was 1; the new table was *missing or not a list*; with a version 1 copy in the cache `unpublish` deleted the record (`nothing was deleted` failed); `queryLists` read a file under the old key as no queries. The journey failed on the missing removal button. **Green:** `npm test` all pass; journeys own-index-pds, feed-index, follow-all, nav. | Two things past the spec's words, same promise ("nothing is lost"). (1) `unpublish` now stores the file on the device **before** the account gives it up, because a browser that will not hold the file (quota) lost it the same way; a removal the account refuses puts the device back as it was. (2) `removeOld` reads the file again first and refuses if it is no longer version 1. A pasted old file is named once in the status line, in place of *No file of yours is stored*, and *Forget my file* clears it. The data file's diff is two lines. **Found, not changed:** `scripts/harvest-feeds.mjs:35` sends the owner's email address in its `User-Agent`; it predates this plan. The harvest was not run from here, and the plan's manual dispatch waits for the owner's word on that line. |
| 13a′ | this commit | No behaviour. The spec's grep returns only the ADR's dated note; `test/lexicons.test.js` holds the lexicon and its twin equal. | The three paths `docs/FEED-INDEX.md` names change with the routes, in 13b. |
| 13b | this commit | **Red:** no route matched `/starter-packs`; three journeys on the new paths failed. **Green:** `npm test` 1,146; journeys follow-all, own-index-pds, feed-index, nav, mobile-fit. The old addresses reach not-found. | — |
| 13c | this commit | No behaviour change: `npm test` 1,146; journeys follow-all, own-index-pds, feed-index, nav, mock-refresh, mobile-fit. The grep for each old identifier returns only `JUMPSTART_GLOSS`, which 13d deletes, and quotations. | `test/rail.test.js` keeps `'jumpstarts'`: it is a value stored on a reader's browser. The live-proof scripts are renamed; `CroftC/.claude/TESTBED.md` cites the old path (another repo, so step 14). |
| 13d | this commit | **Red:** the status line still said *3 jumpstarts*; two journeys waited for the new selectors. New assertions on the browse, pack and confirm pages and the index settings: no text says "jumpstart". **Green:** `npm test` 1,146; journeys follow-all, own-index-pds, feed-index, nav, mobile-fit. `git grep -i jumpstart -- js` returns only citations of the two past plans. | The follow page's line lost its gloss with the constant. Two comments quoted the owner using the old word; the quotations are cut short, and `docs/NAMING.md` keeps the full one. |
| 13e | this commit | The closing grep returns `docs/NAMING.md`, the ADR, the one harvested description, and what this row lists. | **The grep's expected result was too narrow:** the tests that refuse the old forms must name them (`test/feed-index`, `harvest`, `index-pds`, `index-prefs`, `rail`, `routes`, three journeys), and four lines cite the follow-all plan by its short name. The changelog says old links and old index files stop working. |
| D, mutation | (tests only) | Stryker on `index-pds.js`, `index-prefs.js` and the changed lines of `feed-index.js`: 412 of 457 caught before one more test. No survivor is in the new functions (`oldVersionOf`, `oldOwn`, `undoPoint`, `removeOld`). | Two real gaps on reworded lines closed: a malformed edge, and the table named in a bad row. The other survivors are older lines: messages' joiners, a corrupt stored value, and guards whose removal gives the same answer. |
| D, harvest name | this commit | **Red:** the real script, run with `fetch` replaced, sent a header holding an address (a made-up one: the owner's was taken out of the line before the run). **Green:** it sends the site's address and nothing else. | Not a step of the plan: found in 13a, and the owner said yes on 2026-12-22. `scripts/harvest-feeds.mjs` is in 13a's write-set. The manual dispatch follows once this is on main. |
| D, Constellation name | this commit | **Red:** the intake test, now asking for the exact header, got one holding an address (made up, as in the row above). **Green:** the site's address and nothing else. | Not a step of the plan, and `js/substrates/lens.js` and ADR-004 were changed on the owner's yes of 2026-12-22. ADR-004 point 3 had specified the owner's contact; it now says the site's address, and why. |
| D, landing | `2eb2f24` | Gates on `316dbd6`: `npm test` 1,148; conformance; reference-gate; the 53 journeys, four at a time (45 passed, 8 live-only skipped); CI ran `npm run workflows` itself, green. Main is identical to the tested commit. **Live on `forage-v93`, all passed:** guest: `/starter-packs`, a pack at `/sp/…`, `/jumpstarts` and `/j/…` not found; test account: the follow-all page (nothing pressed), the index status line, the index settings. | Landed on Tuesday, not Wednesday, on the owner's word: the week's harvest had already run. The one "Jumpstart" left on the browse page is a curator's own description. The old-format button was not seen live, since the test account keeps no old index; its journey covers it. |
| D, harvest | run 51220764378, dispatched 7:41 PM (UTC-6) on `2eb2f24` | The harvest reads the renamed keys: exit 0, 1,764 feeds, 1,365 starter packs, 3,396 requests, no retries, under the new header; its guard and `npm test` (1,148) passed on the regenerated file. | **The job is red all the same:** #103, another session's, landed while it ran, and the push was refused. Nothing reached `main`. Not run again: the gain was three feeds over the same day's index. The push step's gap is in `TODO.md` § Small. |

## Next pass

Execution. Start a new session on Opus in the worktree and paste one line:

```
cd /Users/cpettet/git/chasemp/CroftC/worktrees/video-review/forage && claude --model claude-opus-5-6
```

```
Execute the plan at /Users/cpettet/git/chasemp/CroftC/worktrees/video-review/forage/plans/2026-12-22-plan-video-fixes-and-tidying.md. First read /Users/cpettet/git/chasemp/coding-agents/skills/phase-plan.md and /Users/cpettet/git/chasemp/coding-agents/skills/phase-plan/execute.md whole, then the plan end to end and the intake it cites. Start at step 1 and follow the plan's "How this plan is executed" section.
```

(The paste is plain words, not `/phase-plan …`: no `phase-plan` slash command is
installed for this identity — checked 2026-12-22 — so every pass in this plan was run by
reading the skill's files directly, and the builder does the same.)

- **Base:** `origin/main` `a11eae5`; re-check with `git fetch && git log --oneline -1
  origin/main`, and rebase if a Tuesday harvest moved it.
- **Branch / worktree:** `claude/video-review`,
  `/Users/cpettet/git/chasemp/CroftC/worktrees/video-review/forage`. The branch already
  holds the two plan files; the first pull request carries them with steps 1–4b.
- **Pass file:** `skills/phase-plan/execute.md` (read it whole first).
- **Model (owner, 2026-12-22):** "lets set ourselves up to run the implementation of the
  plan w/ opus to save on credits when ready". Opus for the session and for any subagent.
- **Locked:** the intake's ten decisions; Q1–Q10; the thirty-step split; four pull
  requests merged on green; captures for the record.
- **Open:** none blocking. D2 is the owner's phone check after PR A.
- **Commit OK (owner, via Q8 and the workspace rule):** commit each step on this branch,
  push, open and merge the four pull requests on green without asking. Not covered:
  anything in another repo; anything the plan does not name.
- **Risk targets for the builder, in order:** (1) step 13a — the one large unit, and the
  delete-before-validate fix must be proven through the account page; (2) steps 7a–8b —
  see every red run fail for the named reason before writing the buffer; (3) step 2a's
  "no request for the landing board"; (4) step 1 changes which fixture answers the first
  page in `signin`, so expect to restate assertions there.
- **Deliverable:** four merged pull requests, each observed on forage.fyi. **Done when:**
  the Execution Log has a line per step and per live check, and Phase 14 is written.
