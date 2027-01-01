# Plan: what three phone recordings asked for (2026-12-30): Forum as Reddit, compact as old Reddit, a shorter board head, Gram full screen

date: 2027-01-01
**Status:** Passes 1 to 3 done 2027-01-01 in one session at the owner's direction ("run all
passes here… go straight through execution… get this all done and merged"). PR A (phases 0 to 4)
landed as #125 (`182a474`). PR B (phases 5 to 7) landed as #126 (`f4797f5`). PR C (phases 8, 9) is #127. PR D (phases 10,
11) follows it. § Outcome.
repo: `CroftCommunity/forage` · base: `origin/main` @ `2008bb5` · branch: `claude/focused-fermat-10nsu4`
planning workflow: `phase-plan` skill (`chasemp/coding-agents`, `skills/phase-plan.md`), Pass 1.
earlier round: `plans/2026-12-22-plan-video-review-changes.md` (F1 to F18). Findings here are
numbered G1 to G11 and O1 to O5 so the two sets never collide.

## Problem Statement

The owner used forage.fyi on his phone on 2026-12-30 and recorded three stretches of it while
talking (2:00, 1:46 and 2:36). It was the released site after the ring landed (#123,
2026-12-24), light skin, signed in as `chase523.bsky.social` for the first two and signed out,
then signing in, for the third.

What he asked for falls in four groups:

- **Forum is still not Reddit.** A topic still shows the posts the board holds about it under
  it, inline. He wants a board of top-level threads, as reddit.com shows, with the replies
  behind a tap. The note announcing topics should go.
- **Compact does nothing he can see, and Size does not belong on the board.** He expects
  compact to look like old.reddit.com made for a phone. Size should be a setting, and he could
  not find the settings page.
- **The board's head is three quarters of the screen** before the first post.
- **Gram should be full screen**, with the reference app's action column (heart, comment,
  repost, send, save) and comments in a sheet he can close, not a new page.

He also praised one thing: the ring's counts read as he expects ("Good job").

## Evidence

The recordings are on the owner's phone and in this session's uploads. Each was unpacked with
vid2claude (`chasemp/vid2claude`, `npm run process`, model `whisper-small.en`, WASM backend)
into a bundle at `forage/debug/2026-12-30/bundles/<recording>/`: narration with timestamps,
frames, a manifest. `debug/` is untracked (314 frames, 133 MB), as in the last round. Frame
citations are `S<n> m:ss`, the recording's own clock, which is burned into every frame's
status bar.

| # | Recording | Length | Frames · segments | What it covers |
|---|---|---|---|---|
| S1 | `screen-20261230-155637` | 2:00 | 106 · 24 | `/m/home` signed in: the topics note, Forum against reddit.com, Compact against old.reddit.com, Size |
| S2 | `screen-20261230-155856` | 1:46 | 88 · 9 | Gram against fun.croft.ing's full screen and a photo-and-reel app: the action column, the comment sheet |
| S3 | `screen-20261230-160507` | 2:36 | 120 · 21 | `/f/whats-hot` signed out: settings, Compact again, sign in, the board head, the ring |

**Narration lost.** S2 0:00 to 0:40 has no words in the full run, nor in a 46 s cut, nor in
three 15 s cuts at four times the gain (cuts in `debug/2026-12-30/clips/`). Its audio level is
-35 to -37 dB throughout, the same as the narrated stretch after it, so whether he spoke cannot
be told. That stretch is read from frames only. S2 1:03 to 1:32 is in the full run with its
middle missing ("let's look at the right heart comment repost" … "Send and save you should just
go ahead and do that"); a 35 s cut transcribed alone gives it whole: "let's look at the right
heart comment repost send and save. You should just go ahead and do that." Machine transcription garbles names: "Graham" is Gram, "old credit" is
old Reddit, "chirp or michael vlogging" is Chirp or microblogging.

The reference apps (reddit.com, old.reddit.com, a photo-and-reel app, fun.croft.ing) are
directions, not looks to copy, as the last round established.

### Narrated

| # | Finding | Evidence | Where it lives |
|---|---|---|---|
| G1 | **Remove the note "Forum now groups posts into topics. The old layout is Chirp."** "This thing, we don't need that. We don't need backward compatible stuff for now." | S1 0:15 to 0:22 | `topicsNote()`, `js/ui/lens-views.js:1433-1445`; key `forage.note.topics` |
| G2 | **Forum shows top-level threads only, as Reddit does.** He does not mind *Show top replies*, "but I do want to reinforce that basically we should only be seeing kind of top level threads." Signed in again at S3: "we have comments here. This is really meant to be more of a Reddit-style screen." The frames show what he means: under Colibri's topic, Protobase's quote and three replies drawn inline (S1 0:25 to 0:29; S3 1:35 to 1:42), where reddit.com (S1 0:34 to 0:41) shows a title, the media and counts, and nothing said about it. | S1 0:22 to 0:49; S3 0:44 to 0:58, 1:18 to 1:42 | `topicNode()` draws `responses` inline, `js/ui/lens-views.js:1367-1377`; `topicsOf()` makes them, `js/topics.js:12-39` |
| G3 | **What Forum and Chirp are.** Transcribed: "My view of like CHIRP versus form is topic based." Then "Threads are organized around a particular subject and people respond and discuss. And chirp is much more author-based. It's like a stream from a particular author. So it's the same info just remixed." Read: Forum is topic based, Chirp author based. ("Forum is topic based. Threads are organized around a particular subject and people respond and discuss. And Chirp is much more author-based. It's like a stream from a particular author. So it's the same info just remixed." A definition, not a change: Chirp already draws a row per post (`AGENTS.md:179`). | S1 0:49 to 1:16; S3 0:58 to 1:08 | `AGENTS.md:179`, `js/view-mode.js` |
| G4 | **Compact should look like old Reddit, made for a phone; today it "really doesn't seem to do much right now at all."** The frames agree: switching Card to Compact on `/m/home` changes nothing visible (S1 1:21 to 1:22, 1:31 to 1:34). old.reddit.com (S1 1:23 to 1:29; S3 0:32 to 0:40): a line of title, a small picture at the left, a line of meta, votes in a narrow column. | S1 1:16 to 1:36; S3 0:27 to 0:44 | Compact keeps the full picture by an owner decision, feed-row v1 (2026-08-30), `js/ui/lens-views.js:1478-1483`; it only tightens padding and byline, `css/app.css:286-287, 450-454, 889-896` |
| G5 | **Size off the board, into settings, which a reader signed out can reach.** S1: "I don't think we'd need the size thing here anywhere… We should pick a default. It's not user settings which are also available, even if you're not logged in, right?" (it is: § Verified Assumptions). S3: "I don't think this size needs to be here, probably just put it in the settings menu assuming we can get to it." | S1 1:36 to 1:57; S3 0:04 to 0:27 | `cardSizeDial()`, `js/card-size.js:49-55`, drawn at `js/ui/lens-views.js:1021` and `js/ui/views.js:101` |
| G6 | **He could not find settings.** "there's like a settings page still that users can get to… I can't figure out how to get to it." He opened the drawer at S3 0:06 to 0:08, and the drawer lists it, as "Preferences" (frame S3 0006). Signed in, the drawer has no such row: the account button is the door (`js/ui/nav.js:76-78`). | S3 0:04 to 0:14 | `/me` (`lensProfileView`, `js/ui/lens-views.js:4695`), `js/ui/nav.js:78` |
| G7 | **The board's head takes three quarters of the screen.** "we're taking up three quarters of the screen here with this. We haven't even got to content yet." On `/f/whats-hot` signed in, the first post starts about 70 % down the screen (S3 2:08 to 2:28): the ring bar, the title, the feed card (likes, curator, star, Leave, description), sort and type and refresh, density and size, the ring's line. | S3 1:40 to 1:52 | `boardToolbar()`, `js/ui/lens-views.js:1002-1025`; the feed card and ring bar above it |
| G8 | **Gram full screen, like fun.croft.ing's.** "I'd like a way for it to be full screen… Oh look, it's full screen. This is what I'd like it to look like." The frames show fun.croft.ing in the browser's own full screen (Chrome's notice "To exit full screen, drag from the top and touch the back button", S2 0:51 to 0:58), against Gram under the browser bar, Forage's bar and the type chooser. | S2 0:40 to 0:57 | `js/ui/reel.js`; no `requestFullscreen` anywhere in `js/` (grepped) |
| G9 | **Gram's action column: heart, comment, repost, send, save. "You should just go ahead and do that."** The reference app's column (S2 1:16 to 1:34) against Gram's: reply, repost, like (▲), share, ⋯ (S2 0:05). Save already exists, as Bluesky's bookmark, in the ⋯ menu. | S2 1:03 to 1:32 (recovered) | Gram's row is `lensRow(p, 'compact', { inGram: true })`, `js/ui/lens-views.js:1267`; bookmark `js/substrates/lens.js:1947-1951`, `js/ui/lens-views.js:2637` |
| G10 | **Comments open in a sheet over the post that he can close.** "if I open up the comments it opens us a scroll box that I can close… the better." The reference app shrinks the video to the top and slides the comments up under it (S2 1:34 to 1:37). Gram's comment button opens `/p?uri=`, a new page (S2 0:23, 0:44). | S2 1:32 to 1:41 | the row's replies link, `open:` in `lensRow`, `js/ui/lens-views.js:1523` |
| G11 | **The ring works as he wants.** Mutuals "2", Follows "16", World "23… Good job." | S3 2:08 to 2:34 | do not regress |

### Seen in the frames, not narrated

Each is confirmed in Phase 0 before it becomes work.

| # | What the frames show | Evidence |
|---|---|---|
| O1 | Signed in, `/m/home` first paints "Mixes need an account" with a **Sign in** button for about two seconds before the session lands and the mix draws. | S1 0:02 to 0:04 (frames 0004, 0005) |
| O2 | Back from a thread opened in Gram lands on the reel's first frame, not the one he left. | S2 0:23 to 0:36; 0:44 to 0:46 |
| O3 | In Gram, the lower lines of a quote card draw over the byline of the post quoting it ("Protobase" over "Colibri and Protobase are teaming up!"). | S2 0:15 to 0:21 |
| O4 | After sign-in the page passes through the directory ("The Lens", `forage.fyi/`) for about five seconds before the board he left. The return itself now works: F1 is fixed. | S3 1:29 to 1:34 |
| O5 | A tap on a Gram text frame's link card opened the linked site in a new tab. | S2 0:16 to 0:18 |

### Working as he wants (do not regress)

- The ring and its line: "Follows · 16 of the 23 topics here" with **Show World** (S3 2:10 to 2:28).
- Sign-in from a board returns to that board (S3 1:18 to 1:34): F1 fixed.
- *Show top replies* under a topic: "I didn't expect this top replies thing" (S1 0:26), then "Now I don't mind the top replies thing here" (0:34).
- More at the foot, labelled with the count (S2 1:02; S3 2:03).

## Decisions made (owner, 2027-01-01: "Accept all")

The seven questions, answered as recommended. Each is written where the phases use it.

1. **D-Q1. Forum draws a topic and not the responses the board holds about it.** The topic row
   keeps its counts, and *Show top replies* opens more. (Phase 4)
2. **D-Q2. Size moves to settings; its default stays 4.** A reader's stored notch is kept.
   (Phase 3)
3. **D-Q3. feed-row v1 is reversed: in compact a picture becomes a thumbnail at the row's
   left**, old-Reddit style. The mock shows it before it is built. (Phases 5, 6)
4. **D-Q4. Full screen where the browser allows it (Android); on iPhone, Forage's own bars
   leave and Safari's stay.** (Phase 8)
5. **D-Q5. The like stays ▲ in Gram**, one glyph for one action, unless D5 finds Bluesky's
   client doing something that changes the case. (Phase 2)
6. **D-Q6. The page is called "Settings", and the drawer shows its row signed in and signed
   out.** (Phase 3)
7. **D-Q7. One plan, four pull requests.** (§ Delivery shape)

## Reasoning

- **One plan, mock-gated in the middle.** G1, G5, G6 and G9 are small and say what to do; G2
  is a rule change in one function; G4 and G7 are designs he described by pointing at another
  site; G8 and G10 are Gram work with a platform limit. The last round split into three plans;
  this one is smaller, and the phases are ordered so the decided work lands before the
  mock-gated work, each behind its own pull request (§ Delivery shape). If the mocks stall,
  the plan closes after Phase 4 with the rest deferred, which is cheaper than three files.
- **Forum's rule, not its look, first (G2 before G4).** The compact redesign draws a topic row;
  if topics still carry inline responses, the mock would draw a row that G2 then changes.
- **G4 reverses an owner decision.** feed-row v1 (2026-08-30) kept the picture at full size in
  compact because his phone ran the phpBB skin, which prefers compact, and a feed with no
  pictures beside a thread page with them read as broken. An old-Reddit row keeps a picture
  but as a thumbnail. He reversed it (D-Q3); the mock is where he sees the result before it is built.
- **Size moves rather than disappears (D-Q2).** He said both "we
  don't need the size thing here anywhere… pick a default" and "put it in the settings menu". A
  setting keeps the choice for the readers who made it (`forage.cardsize` is stored on their
  devices) and answers both.
- **Full screen has a platform seam (G8).** The browser's Fullscreen API is what fun.croft.ing
  uses. Chrome on Android supports `Element.requestFullscreen()`; Safari on iPhone does not,
  only on iPad (§ Verified Assumptions). So "full screen" on iPhone can only mean Forage's own
  bars leaving the screen, with Safari's bars still there (D-Q4). The installed app is
  `display: standalone` (`manifest.webmanifest:7`), which removes the browser's bar already.
- **Save on the rail adds no write.** The bookmark procedure exists and is counted
  (`js/usage/actions.js:17`); moving its button from the ⋯ menu to the rail changes where it
  is, not what it does. The reel's header promise ("the reel adds no action of its own",
  `js/ui/reel.js:6-10`) still holds, and the usage registry needs no new name (AGENTS.md 11b).
- **The comment sheet reuses the thread page.** A second way to draw a thread would drift from
  the first. The sheet mounts the same thread view in a panel over the reel.
- **Rejected: infinite scroll for Gram.** Not asked, and the last round chose More on purpose
  (intake decision 7).
- **Rejected: grouping Chirp by author (G3).** "Author-based" describes a row per post, which
  Chirp is. Changing Chirp was not asked.

## Verified Assumptions

- **Compact keeps the full picture**, by design: `js/ui/lens-views.js:1478-1483` (feed-row v1
  comment) and `:1530-1533`; the CSS it gets is padding, byline and title size only
  (`css/app.css:286-287, 450-454, 889-896`). Read 2027-01-01.
- **Forum draws responses inline**: `topicNode()` maps `responses` to compact rows under the
  topic (`js/ui/lens-views.js:1367-1377`); `topicsOf()` builds them from the board's own posts,
  asking the network for nothing (`js/topics.js:1-39`). *Show top replies* fetches on a tap
  (`:1386-1426`). Read 2027-01-01.
- **The note** is `topicsNote()` with key `forage.note.topics` (`js/ui/lens-views.js:1433-1445`);
  referenced by `AGENTS.md:206`, `docs/DEVICE-LOCAL.md`, `scripts/mock-snaps.mjs`,
  `css/app.css`, `e2e/topics.workflow.mjs` (grep 2027-01-01).
- **Size** is `forage.cardsize`, notches 1 to 4, default 4, device-local (`js/card-size.js:11-12`);
  the dial is drawn in two toolbars (`js/ui/lens-views.js:1021`, `js/ui/views.js:101`), **and it is
  already on `/me`** as Card size notches `#pref-cardsize` in `settingsView`
  (`js/ui/views.js:685-686, 776`), which `lensProfileView` embeds for guests and signed-in readers
  (`js/ui/lens-views.js:4826-4837`). Corrected in Pass 2; Pass 1 missed it.
- **The sheet, Back and the reel**: an unclaimed popstate calls `render()` (`js/main.js:421`),
  which rebuilds the board and its reel; every store change does too (`:417`); the reel node is
  replaced with `card.replaceChildren(node)` (`js/ui/lens-views.js:1296`). Read 2027-01-01.
- **The action row** is built by `postRow` in `js/ui/components.js:350-368` (replies link, repost
  count, vote, share); repost on a row is a count, never a write.
- **Show top replies** asks `getPostThread` at depth 1 and returns direct replies only, leaving
  out the ones passed as `except` (`js/substrates/lens.js:1776-1790`); quotes come only from the
  thread page's `getQuotes` (`:1793`).
- **Settings** is `/me` for both populations; the drawer row "Preferences" shows only signed
  out (`js/ui/nav.js:76-78`).
- **Bookmarks**: `app.bsky.bookmark.createBookmark` / `deleteBookmark`, `viewer.bookmarked` on
  the way in (`js/substrates/lens.js:260-262, 1947-1951`, "D1-verified" in that comment).
- **Fullscreen API on phones**, from MDN's browser-compat-data (`mdn/browser-compat-data`,
  `api/Element.json`, `main`, fetched 2027-01-01): `requestFullscreen` on `chrome_android`,
  `firefox_android` and `samsunginternet_android` mirrors desktop (supported); `safari_ios`
  is partial from 16.4 (12 prefixed) with the note "Only available on iPad, not on iPhone."
  and "Swiping down exits fullscreen mode". Not observed live on his phone: D3.
- **The manifest** is `"display": "standalone"` (`manifest.webmanifest:7`).
- **No open pull requests**; `origin/main` is `2008bb5` (2027-01-01).
- **D1, the board head at 360×800** (journey harness, source, 2027-01-01; `[top, height]` px):
  feed signed out: masthead 0/61, ring bar 85/46, title 143/31, feed card 186/55, toolbar 247/116
  (two rows), ring line 369/44, first post at 486 (61 %). Feed signed in: feed card 186/138,
  toolbar 330/116, first post 525 (66 %). Mix signed in: toolbar 193/116, first post 414 (52 %).
  On the phone the browser's own bar sits above, which is why the frames read about 70 %.
- **D2, O1**: `lensMixView` returns "Mixes need an account" on `!session` alone
  (`js/ui/lens-views.js:2132`), with no "still restoring" case, though `sessionIdentity()` knows
  one (`:368-372`). Cause located. O2 to O4: read in Phase 10.
- Unverified, carried to Phase 0: the head's height in pixels per state (D1), O1 to O5 (D2),
  how full screen behaves in Chrome on his phone (D3), how many topics carry inline responses
  on a typical board (D4), and what Bluesky's own client calls and draws for save (D5).

## Documentation Impact

- `AGENTS.md:179` (the three modes) and `:198-206` (topics; the note's key): Phases 1 and 4.
- `docs/DEVICE-LOCAL.md`: `forage.note.topics` leaves (Phase 1); `forage.cardsize`'s row says
  where it is now set (Phase 3).
- `scripts/mock-snaps.mjs`: the note's key (Phase 1).
- `CHANGELOG.md`: one entry per pull request, in the branch that lands it.
- `js/ui/reel.js` header (the row is the forum's row; no control of its own): Phases 2 and 8.
- `README.md:253` (card/compact), `:343-346` (Gram), `:344-345` (Forum), `:372-374` (card size):
  Phases 6, 2/8/9, 4, 3.
- `AGENTS.md:154, 166, 183` (Preferences), `:178-197` (Gram), `:198-206` (topics): Phases 3, 8/9, 4.
- `docs/DEVICE-LOCAL.md:60` ("Preferences › Default view"): Phase 3.
- `README.md`, the view modes section: Phase 4 if Forum's description changes.
- `CroftC/.claude/MOCKS.md` (another repo): a row for each mock, Phase 5 and Phase 9.
- `plans/2026-12-22-plan-video-review-changes.md`: a line pointing here: Phase 11.
- "Preferences" as the drawer label: `js/ui/nav.js:78`, `test/nav-view-pill.test.js:36-46`,
  `e2e/nav.workflow.mjs:113` (grep 2027-01-01; most other hits
  are `app.bsky.actor.getPreferences`, which is not this), and `AGENTS.md`'s `/me` and masthead
  lines: Phase 3 (D-Q6 renames it).

## Delivery shape

From the repo's own practice (`AGENTS.md`, the last three plans): a merge to `main` is a
release once its checks pass, under the `forage--landing-on-main` claim, merged with a merge
commit. Gates before each push: `npm test`, `npm run conformance`, `npm run reference-gate`,
`npm run workflows`, `npm run build-gate`, `npm run workflows:built` (AGENTS.md Verification 2c).
The `forage--landing-on-main` claim lives in `CroftC/.coordination/`, which this session cannot
reach; the owner's instruction to merge stands in for it, and the landing checks that no other
pull request is open first. Each pull request bumps `CACHE` in `sw.js` and lists new files there.
Rollback is a revert of the merge commit while it is the last landing; once a later pull request
has landed on top (B builds on A's Phases 3 and 4), the fix is forward, and a revert carries its own
`CACHE` bump.

- **PR A, phases 0 to 4**: probes recorded, the note gone, Save on the rail, Size in settings,
  Forum top-level. No mock.
- **PR B, phases 5 to 7**: the mock (approved before any build), compact, the board head.
- **PR C, phases 8 to 9**: Gram full screen and the comment sheet.
- **PR D, phase 10**: whichever of O1 to O4 Phase 0 confirms. May ride in PR A if small.
- Phase 11 rides in the last one.

Decided by agent (override welcome): four pull requests, because the mock gate would
otherwise hold the decided work back.

## Concurrency Map

All phases sequential: almost every phase edits `js/ui/lens-views.js` and `css/app.css`.

## Phases

Wiring tests are browser journeys (`e2e/*.workflow.mjs`), run with `npm run workflows`. Every phase
opens by changing its journey claim first and watching it fail against the unchanged code (RED),
then changes the code (GREEN). In this container the journeys run with
`PLAYWRIGHT_BROWSERS_PATH` pointing at an alias of the pre-installed Chromium as the pinned revision
(1228 → 1243); that is an environment detail, not a repo change.

**Baseline, 2027-01-01 on `2008bb5`:** `npm test` 1299/1299 pass; `npm run workflows` recorded in
§ Execution Log before Phase 1 (`a11y-skins` timed out waiting for `.masthead` in the first run;
re-run alone before anything is attributed to a change).

### Phase 0: Discovery

**Goal:** Turn the frame readings into measured facts before anything is built.
- [ ] **D1: How tall is the board's head, piece by piece?**
  - **Probe:** Playwright against the local source at 360×800 with the journey harness's
    shimmed responses (`e2e/harness/mock-board.mjs`), on a feed board signed out and signed in,
    and a mix; record each piece's height and where the first post starts.
  - **Success:** a table of pixel heights per piece per state, in § Verified Assumptions.
  - **Disposition:** `keep-as-fixture` (numbers feed Phases 5 and 7).
- [ ] **D2: Do O1 to O4 reproduce?** Each in the harness at phone size, reading the code path it
  implicates. **Success:** reproduced with a cause located, or not. **Disposition:** `throwaway`.
- [x] **D3: Chrome on Android from inside the app.** Not observable from this container and the
  owner asked not to be asked (2027-01-01). Carried as a risk: the build uses feature detection
  and the Fullscreen API's own exit paths; "not observed live".
- [x] **D4: How many topics carry inline responses?** Already measured live on 2026-12-23
  (`plans/2026-12-23-plan-formats-and-types.md:419-420`): Discover 2 of 27 topics, Home 4 of 28.
  So D-Q1 changes few rows per page, but each changed row is one the owner pointed at.
- [x] **D5: Bluesky's client on save.** Lens B read `bluesky-social/social-app`
  `src/components/PostControls/BookmarkButton.tsx:48,51` ("Add to saved posts" / "Remove from
  saved posts", a bookmark icon) and `index.tsx:290-298` (bookmark before share) from a sparse
  clone; the main session could not re-read it (no API access to that repo here). Nothing
  rests on it but the icon: Forage's menu already says Save / Unsave with ☆. **Match:** Save
  sits before Share. **Diverge, on purpose:** the glyph stays ☆, the menu's, so one action has
  one glyph in Forage.
**Done when:** D1 and D2 have answers in § Verified Assumptions, and any that changes a later
phase is written into it.

### Phase 1: The topics note goes (G1)

**Goal:** Forum draws no note.
**Changes:**
- [ ] RED: `e2e/topics.workflow.mjs` claim `note` becomes "a fresh profile's Forum board has no
  `[data-topics-note]`, signed out and signed in" (fails today: the note is drawn).
- [ ] `js/ui/lens-views.js`: remove `topicsNote()`, its call and `NOTE_KEY`; `css/app.css`:
  `.topics-note`.
- [ ] `docs/DEVICE-LOCAL.md:58` row (required: `test/device-local-register.test.js:55-56` fails
  on a stale row), `AGENTS.md:206`, `scripts/mock-snaps.mjs:876`.
**Call chain:** `renderBoard` (Forum) → topics list, no note before it.
**Wiring test:** `e2e/topics.workflow.mjs` `note`.
**Write-set:** `js/ui/lens-views.js` + `css/app.css` (one removal), `e2e/topics.workflow.mjs`,
`docs/DEVICE-LOCAL.md` (+ the two one-line doc edits with it).
**Risks:** a stored `forage.note.topics=1` stays on devices, never read again.
**Done when:** (1) a new reader's Forum board starts with the first topic; (2) `npm test` and
the topics journey pass.
**Validation:** narrow.

### Phase 2: Save on Gram's rail (G9)

**Goal:** Gram's column is comment, repost, like, share, save (today's order, then Save), and
the ⋯ menu and the rail agree on saved state.
**Changes:**
- [ ] RED: `e2e/gram.workflow.mjs` new claim `saves`: signed in, the active frame's rail has a
  Save button (`[data-save]`, `aria-pressed="false"`); a tap sends one `createBookmark` with the
  post's uri and cid and shows pressed; a second tap sends `deleteBookmark`; a double tap while
  the first is in flight sends one request; a refused write (502) leaves it unpressed and says
  why in a toast; the ⋯ menu then reads the same state. Guest: the tap opens the sign-in sheet
  and sends nothing. The existing `pressable` claim (44 px, uncovered, 320×568) covers the new
  button.
- [ ] `js/ui/lens-views.js`: pull the menu's Save closure into `toggleSave(p)` with an in-flight
  guard, the state flipped after the write, and every `[data-save][data-uri=…]` on the page
  updated in place (no rerender: owner, 2026-09-16). The menu calls it too.
- [ ] `js/ui/components.js`: `postRow` takes an optional `saveButton` node appended after share;
  only Gram's row passes one.
- [ ] `css/app.css`: the rail's fifth slot. `js/ui/reel.js` header: the reel's row is the forum's
  row plus Save.
**Call chain:** reel frame → `lensRow(p, 'compact', { inGram: true })` → `postRow` → rail Save →
`toggleSave` → `lens.bookmark` → `app.bsky.bookmark.createBookmark`.
**Wiring test:** `e2e/gram.workflow.mjs` `saves`.
**Write-set:** `js/ui/lens-views.js`, `js/ui/components.js`, `e2e/gram.workflow.mjs`
(`css/app.css` and the `reel.js` comment ride as the rail's atomic unit).
**Risks:** no new write kind (`test/invariants.test.js:127-133` counts procedure names);
counter `bookmark` exists (`js/usage/actions.js:17`).
**Done when:** (1) a signed-in reader saves from Gram without a menu, and the menu agrees;
(2) the journey passes.
**Validation:** moderate.

### Phase 3: Size leaves the board; Settings is one door in both states (G5, G6)

Corrected by Pass 2: Size is already on `/me` (`settingsView`'s Card size notches,
`js/ui/views.js:685-686, 776`, embedded by `lensProfileView` at `js/ui/lens-views.js:4826-4837`),
so nothing moves; the board's dial goes.
**Goal:** no board shows a Size dial; the drawer has a Settings row signed in and signed out;
the page's heading says Settings.
**Changes:**
- [ ] RED: `e2e/density.workflow.mjs:48-51` and `e2e/bluesky-view.workflow.mjs:702-722` stop
  finding `select[data-size]` on a board and set the notch through `#pref-cardsize` on `/me`,
  then assert a board's stage cap follows; `test/nav-view-pill.test.js:40-51`: a signed-in
  reader also gets the row, labelled Settings.
- [ ] `js/ui/lens-views.js:1021`, `js/ui/views.js:101`: drop `cardSizeDial` from both toolbars
  (the memory population keeps its `/settings` notches, so it is not stranded).
- [ ] `js/ui/nav.js:76-78`: the row shows in both states, label "Settings", id stays
  `preferences` (`e2e/avatar-nav.workflow.mjs:183`, `e2e/mode-roundtrip.workflow.mjs:58` use it).
  This reverses the owner's 2026-09-25 "one door is enough" (D-Q6); the comment says so.
- [ ] `js/ui/views.js:808, 816, 894`: "Preferences" → "Settings" (both populations).
- [ ] Docs: `AGENTS.md:154, 166, 183`, `docs/DEVICE-LOCAL.md:60`, `README.md:372-374`.
**Call chain:** drawer row → `/me` → `lensProfileView` → `settingsView` → `#pref-cardsize` →
`cardSize.apply()` → every board's stage cap.
**Wiring test:** `e2e/density.workflow.mjs` (the notch set on `/me` reaches the board).
**Write-set:** 3a: `js/ui/lens-views.js` + `js/ui/views.js` (the toolbar pair), the two
journeys. 3b: `js/ui/nav.js`, `test/nav-view-pill.test.js`, the docs.
**Risks:** a reader used to the board's dial must find it on `/me`; the drawer row now says
where.
**Done when:** (1) a guest and a signed-in reader each reach Card size from the drawer in two
taps; (2) journeys pass.
**Validation:** moderate.

### Phase 4: Forum shows top-level threads (G2)

Corrected by Pass 2. D-Q1 reverses the owner's 2026-12-22 decision 2 ("quotes and replies go
under the original", `plans/2026-12-23-plan-formats-and-types.md:18`) as far as drawing goes:
responses still group under their topic, but they wait behind a tap.
**Goal:** a Forum board is a list of topics. What the board holds about a topic is behind the
topic's opener, with the network's top replies after it; a topic a response brought says so.
**Changes:**
- [ ] RED, `e2e/topics.workflow.mjs`:
  - `insideOut`: NICK's topic draws one row; its opener reads "Show top replies · N" (N from the
    post's count) or, with no replies, "Show 2 responses"; a tap shows the quote and the reply
    under it in the order they stood, with no request for what the board already has.
  - `everyPostOnce` → `everyPostReachable`: every loaded post is a topic row or appears under
    its topic's opener after a tap; none twice.
  - `context`, `videoKeepsItsWords`, `likes` ("the response, not the topic"), `hideATopic`,
    `replies` (`'ofplain'` now comes from the board, first), `moreHolds` (5 late responses land
    behind the opener, whose count reads 5; the reader's row does not move): re-expressed through
    the opener.
  - new `why`: a topic whose own post the board does not hold carries one line naming who
    brought it: "⤷ @a quoted this", "⤷ @a replied", "⤷ @a and 2 others responded".
- [ ] `e2e/ring-change.workflow.mjs` `sharingCounts`: q1 and r1 are behind their topics'
  openers and named on the why line; the Follows line's counts are unchanged.
- [ ] `js/ui/lens-views.js`:
  - `topicNode` draws the topic row, the why line when `!topic.loaded`, and the opener.
  - `topicReplies` gets the held responses with depth and `under`; a tap shows them first, then
    fetched replies not among them; its count says replies when the post has any, responses
    otherwise.
  - `topicWhy(topic)` is new.
  - More and the news count in Forum count topics that are new to the board, not posts
    (`showsOnBoard` at `:1049-1054`, used at `:1131, 1881, 1914`), so "More · 25" adds rows.
- [ ] Words: `README.md:344-345`, the Default view hint in `js/ui/views.js` ("Forum is topics,
  with what was said about each"), `AGENTS.md:198-206` (it is "only the ring's responses are
  drawn" today), G3's definition.
**Call chain:** `renderBoard` → `topicsOf` → `ringTopics` → `topicNode` → `lensRow` (topic) +
`topicWhy` + `topicReplies` (tap) → `lens.topReplies`.
**Wiring test:** `e2e/topics.workflow.mjs` and `e2e/ring-change.workflow.mjs` as changed.
**Write-set:** `js/ui/lens-views.js`, `e2e/topics.workflow.mjs`, `e2e/ring-change.workflow.mjs`
(the words ride as one unit).
**Risks:** the ring counts topics, unchanged; the why line is the reason now that the response
is hidden. `phone-feed-edge` and `render-matrix` count rows: read each failure, move a claim to
Chirp only when it is about rows.
**Done when:** (1) on the S1 shape, Colibri's topic is one row, and a tap shows Protobase's
quote first; (2) journeys pass.
**Validation:** broad: captures in the default, phpBB and Reddit skins.

### Phase 5: Mock: compact as old Reddit, and a shorter board head (G4, G7)

**Goal:** frames of both, Current beside Proposed, captured from the engine
(`plans/mocks/compact-and-head.html`, the repo's convention). The owner waived the approval gate
on 2027-01-01 ("no asking, go straight through"): the mock is made and kept as the record of
what was built, and Phases 6 and 7 build what it draws.
**Design, decided by agent from the references and D1:**
- Compact row (Forum topic rows and Chirp rows; not Gram's row and not the response rows under an
  opener, which keep today's compact): byline line small; text clamped to three lines; a 72 px
  square thumbnail at the row's right when the post has a picture, video poster or link-card
  image; the action row unchanged. The quote card shrinks to one line ("❝ @author: first words…")
  so the quote-embed decision (2026-09-01: the row shows what it quotes) still holds. The row is
  a lens row only: the memory population's `postRow` callers pass no thumbnail and do not change.
  The thumbnail goes right, not left: old Reddit's vote column is what sits left there, and
  Forage's like lives in the action row.
- Board head: the feed card collapses to one line (name, likes, curator, ★ and Leave as icons;
  the description behind a tap); the sort/type/refresh and the density pills share one row; the
  ring bar stays as is (praised, G11). Target from D1: first post in the top 45 % at 360×800,
  signed in on a feed board.
**Write-set:** the mock file and its capture script.
**Done when:** the mock exists with Current and Proposed for each state in D1.

### Phase 6: Compact as the mock (G4)

**Changes:**
- [ ] RED: `e2e/density.workflow.mjs`: on a board with a picture post in Compact, the picture is a
  `.row-thumb` of at most 80 px at the row's right, the text is clamped, and the row is at most
  140 px tall at 390 wide; in Card the picture is full width (unchanged); a quote in Compact is
  one line.
- [ ] `js/ui/lens-views.js` `lensRow` compact branch: `thumbNode(p)` replaces `mediaNode` when
  `view === 'compact' && !inGram && under === undefined`; the quote becomes one line.
- [ ] `css/app.css`: `.postrow.compact` grid with the thumb.
**Call chain:** density dial → `setDensity` → `renderBoard` → `topicNode`/Chirp → `lensRow(p,
'compact')` → `thumbNode`.
**Write-set:** `js/ui/lens-views.js`, `css/app.css`, `e2e/density.workflow.mjs`.
**Risks:** the phpBB skin prefers compact (DL-028), so its readers' boards change by default;
a thumbnail opens the thread (the row's ground does), never a lightbox.
**Done when:** captures match the mock; journeys pass.
**Validation:** broad, all skins.

### Phase 7: The board head as the mock (G7)

**Changes:**
- [ ] RED: `e2e/mobile-fit.workflow.mjs` new claim: at 360×800 on a feed board signed in, the
  first post's top is within 45 % of the viewport height; the ring bar's three stops are still
  44 px and in view.
- [ ] `js/ui/lens-views.js` (the feed card and the toolbar rows), `css/app.css`.
**Write-set:** `js/ui/lens-views.js`, `css/app.css`, `e2e/mobile-fit.workflow.mjs`.
**Risks:** `e2e/ring-change.workflow.mjs` must pass unchanged; Join/Leave and ★ keep their
accessible names.
**Done when:** the bound holds in every D1 state; journeys pass.
**Validation:** broad.

### Phase 8: Gram full screen (G8)

Corrected by Pass 2: a fullscreen element that leaves the document ends full screen, and the reel
node is rebuilt on More, a type change and every store change (`js/ui/lens-views.js:1296`,
`js/main.js:417`). And the masthead's View dropdown is the reel's one way out (`reel.js:12-15`,
D7).
**Goal:** a Full screen control in the reel bar; on it, the page goes full screen where the
browser allows, and in every browser Forage's masthead and board head leave so the frames fill
the screen; an Exit control stays in the reel bar; leaving Gram ends both.
**Changes:**
- [ ] RED, `e2e/gram.workflow.mjs` claim `fullScreen`: the reel bar has a Full screen button; a
  tap sets `data-immersive` on the root, hides `.masthead`, and `document.fullscreenElement` is
  the document element; a More at the last frame leaves both in place; Exit (in the reel bar)
  clears both; with `requestFullscreen` deleted from the prototype (the iPhone case) the tap still
  sets `data-immersive` and Exit still clears it; choosing Forum through Exit then the masthead
  leaves no `data-immersive`; a `fullscreenchange` to none (the browser's own exit) clears it.
- [ ] `js/ui/reel.js`: accepts a `fullscreen` control in the bar; header: the one control of its
  own is Full screen, because in it the masthead is gone.
- [ ] `js/ui/lens-views.js`: no new module: a small `setImmersive(on)` that calls
  `document.documentElement.requestFullscreen?.()` and toggles `data-immersive`, a
  `fullscreenchange` listener, and the board view's `_cleanup` clearing it; never stored.
- [ ] `css/app.css`: `:root[data-immersive] .masthead { display: none }`, the reel fills `100dvh`.
**Call chain:** reel bar → Full screen → `setImmersive(true)` → `requestFullscreen()` +
`data-immersive` → CSS.
**Write-set:** 8a: `js/ui/reel.js`, `e2e/gram.workflow.mjs`. 8b: `js/ui/lens-views.js`,
`css/app.css`.
**Risks:** not observed on a phone (D3). iPad swipe-down exits (BCD): the listener covers it.
Toasts stay visible: `#toasts` is in the document element.
**Done when:** the journey passes; on the owner's phone (after landing), Gram fills the screen.
**Validation:** broad; the device check is the owner's, after release.

### Phase 9: Comments in a sheet (G10)

Corrected by Pass 2: a popstate re-renders the board and drops the reel's place (`js/main.js:421`),
so the sheet's history entry must not reach `render()`; a store-change render would destroy a sheet
mounted in `main`.
**Goal:** in Gram, the comment button and a tap on a frame's words open the thread in a sheet
over the reel; Back or the close button closes it on the same frame.
**Changes:**
- [ ] RED, `e2e/gram.workflow.mjs`: `:52-53` and `:74-75` (today: they go to `/p?uri=`) become:
  the sheet opens, the URL is unchanged, the thread's posts are in it; Back closes it and the
  active frame is the one that opened it; a second Back leaves the board; the close button does
  the same as Back; a link inside the sheet (a post's replies) navigates normally.
- [ ] `js/ui/lens-views.js`: `openThreadSheet(p)` mounts a top-layer `<dialog>` on `body`,
  renders the thread with the thread page's own function, pushes `{ sheet: 1 }`;
  `history.back()` closes it. `js/main.js:421`: the popstate handler asks the sheet first and
  returns without `render()` when it closed one.
- [ ] `css/app.css`: the sheet.
**Call chain:** rail comment / row ground → `openThreadSheet` → thread view → Back → popstate →
sheet closes → same frame.
**Write-set:** `js/ui/lens-views.js`, `js/main.js`, `e2e/gram.workflow.mjs` (`css/app.css` with the
sheet).
**Risks:** usage counts: the sheet is not a screen (the URL stays), and its popstate does not
`render()`, so `js/usage/arrivals.js` records nothing for it; the thread screen is counted only
when the reader leaves Gram for `/p`. Said in the changelog entry.
**Done when:** (1) a reader reads and closes comments without leaving Gram; (2) journeys pass.
**Validation:** broad.

### Phase 10: What the frames showed (O1 to O5)

**Goal:** each O-item D2 confirmed is fixed behind a failing journey; the rest are closed here with
what D2 found. O5 is not planned unless D2 shows the tap was not on the link.

### Phase 11: Close-out

Outcome, Status, deferred work, the intake pointer, and Discoveries with "which pass should have
caught this?".

## Open Questions

All seven were the owner's and are resolved (owner, 2027-01-01: "Accept all"); the answers
are in § Decisions made.

1. Q1 (BLOCKING, Phase 4), what Forum draws under a topic: resolved, **D-Q1**.
2. Q2 (BLOCKING, Phase 3), Size: resolved, **D-Q2**.
3. Q3 (PHASE-GATED, Phase 5), compact's picture: resolved, **D-Q3**.
4. Q4 (PHASE-GATED, Phase 8), iPhone full screen: resolved, **D-Q4**.
5. Q5 (ADVISORY, Phase 2), Gram's like glyph: resolved, **D-Q5**.
6. Q6 (BLOCKING, Phase 3), the page's name and drawer row: resolved, **D-Q6**.
7. Q7 (ADVISORY), one plan or two: resolved, **D-Q7**.

Decided by agent, for override:

- G3 changes no behaviour; it is recorded as the definition in `AGENTS.md` when Phase 4 edits it.
- The comment sheet reuses the thread view rather than drawing a second one.
- Save on the rail uses the existing bookmark handler and counter; no new usage name.
- O5 is not planned unless D2 shows it was not a link tap.
- Four pull requests (§ Delivery shape).

## Review Log

### Pass 1: Drafted — 2027-01-01
From three recordings unpacked with vid2claude; every finding cites frames and, where it
names code, a file:line read this day. Context: the session that processed the recordings.

### Pass 1: Gap-analysis step — 2027-01-01
Reverse search terms: `forage.note.topics` (5 files), `topicsNote|topics-note|data-topics-note`
(3), `cardSizeDial|data-size` (7), `forage.cardsize` (6), `Preferences` (about 60, nearly all
`app.bsky.actor.getPreferences`; the label's four named above), `requestFullscreen` (0),
`topic-said` (2). Where: this repo, all file types but `vendor/`, `build/`, `debug/`.
Base: `origin/main` `2008bb5`. Open pull requests: none. Remote branches: `claude/ring-redesign`
(landed as #123) and the `claude/usage-measurement-*` set (the usage session's); none touch the
files above by name in their plans.
**Found:**
- Phase 3 traced to four files with tests: marked to split at execution.
- Phase 8 traced to four files: split into 8a/8b.
- The ring counts topics that a response put on the board (`ringTopics`, `js/topics.js:44`):
  Phase 4 must keep that reason visible. Added to its Risks.
- The phpBB skin prefers compact (DL-028): Phase 6 changes those readers' default look. Added.
- Fullscreen on iPhone is not available (BCD): G8 cannot be met as asked there; Q4 added.
**Concurrency:** no changes: sequential, all phases share `js/ui/lens-views.js`.
**Changed:** D4 added (how much Q1 hides); D5 added (AGENTS.md 12: ask the client before
deciding how save behaves).
**Confirmed:** Save exists (no schema or lexicon change); no new route, so `js/usage/screens.js`
is untouched; no new counter name (AGENTS.md 11b).

### Pass 1: Questions walked — 2027-01-01
Seven owner questions, answered "Accept all": every recommendation taken as written (§ Decisions
made). Scoped re-check: D-Q6 added two `AGENTS.md` lines to Phase 3's changes and to
Documentation Impact (the `/me` surface line and the masthead paragraph both say "Preferences");
Phase 3's write-set already planned the split. No other answer added work. Decided-by-agent items
stand, none overridden.

### Pass 2: Independent review — 2027-01-01
Reviewers: `general-purpose`, model `opus` passed, one per lens, read-only. Raw totals: A 2 BLOCKER /
7 REVISE / 6 CONFIRMED; B 0 / 7 / 7; C 1 / 8 / many. Context note: run in the session that wrote the
plan, at the owner's direction; the reviewers were fresh.
**Found (merged):**
- Phase 4 could not reach hidden responses: `topReplies` returns replies only and excludes the
  board's own (A1, A4, B3, C1). Re-checked `lens.js:1776-1790`, `lens-views.js:1387-1420`. BLOCKER.
- Phase 4 lost the reason a stranger's topic is on a Follows board; `kindContext` has no quoted-by
  rule (A1, B3, C1). Re-checked `lens-views.js:1347-1355`, `e2e/ring-change.workflow.mjs:84-100`.
- More and the news count are per post, so in Forum "More · 25" could add no row (A5). Re-checked
  `lens-views.js:1049-1054`.
- Phase 8's fullscreen element is rebuilt on repaint, which ends full screen (A2); hiding the
  masthead removes Gram's only exit, the View dropdown (B4). Re-checked `lens-views.js:1296`,
  `main.js:417`, `reel.js:12-15`. BLOCKER.
- Phase 9's history entry re-renders the board (O2's cause) and affects usage arrivals (A3, B6).
  Re-checked `main.js:421`, `js/usage/arrivals.js:25-45`.
- Size is already on `/me` (B1, C2). Re-checked `views.js:685-686, 776`.
- The rename misses headings, docs and tests, and reverses the 2026-09-25 "one door" decision
  (A8, B2, C2). Re-checked `views.js:808,816,894`, `test/nav-view-pill.test.js:40-51`.
- The rail lives in `components.js`; Save's handler is a closure with no in-flight guard; "Send"
  would break the reel's "same row" promise (A7, B5, C3). Re-checked `components.js:350-368`,
  `lens-views.js:2625-2641`.
- Gates miss `build-gate` and `workflows:built` (C9). Re-checked AGENTS.md Verification 2c.
- D4 was already measured (B3). Re-checked `formats-and-types.md:419-420`.
- Quotes tightened against `transcript.md` (C8).
**Dropped:**
- None outright. D5's social-app citation could not be re-read here (403); kept as the reviewer's
  reading, marked so, and nothing rests on it but an icon.
**Changed:**
- Phases 2, 3, 4, 8, 9 rewritten in place (§ Phases); Verified Assumptions, Documentation Impact,
  Delivery shape and Evidence corrected.
- D-Q1 is recorded as reversing decision 2 of 2026-12-22 for drawing; D-Q6 as reversing
  2026-09-25.
**Confirmed:**
- Stored Size survives (applied at boot, `main.js:36`); the leftover note key is harmless; the
  service worker update is atomic (`sw.js:101-126`); Save adds no write kind; DL-028 holds; every
  named journey exists; no open pull requests.

### Pass 3: Quality Gates — 2027-01-01
Deliverable: four landings that make Forum a list of threads, Compact a thumbnail row, the board
head short, Size a setting behind a Settings row, and Gram full screen with Save and a comment sheet,
each observed by its journey. Spot-check: `2008bb5`, the files Pass 2 cited.
**TDD ordering:** every phase now opens with a named RED journey change before code.
**Tests that can fail:** `saves` includes the double tap, the refusal and the guest; `fullScreen`
deletes `requestFullscreen` for the iPhone case and asserts survival across a More; the sheet's
claim asserts the frame index and the second Back; Phase 4's `why` and counts are asserted as text.
**Observability:** Save and fullscreen refusals `console.warn` with the reason, as the menu's Save does.
**Debugging readiness:** one commit per phase; journeys name the claim that failed.
**Validation calibration:** unchanged; the device check for Phase 8 is after release, said so.
**Concurrency honesty:** Map confirmed; sequential plan.
**Discovery:** D3, D4, D5 resolved now; D1 and D2 remain, both read-only, dispositions declared.
**Coherence:** the mock gate is waived by the owner's instruction and recorded in Phase 5; no open
hedges.
**Documentation impact:** each listed doc has a phase item.
**Confirmed ready:** yes.

## Execution Log

### Baseline — 2027-01-01
`2008bb5`: `npm test` 1299/1299; `npm run workflows` 52 ok, 8 live-only skipped, `a11y-skins` failed
in the full run (timeout waiting for `.masthead`) and passed alone (125 s): load in this container,
not a defect. Journeys run with `PLAYWRIGHT_BROWSERS_PATH` aliasing the pre-installed Chromium 1243
as the pinned 1228.

### Phase 0 — 2027-01-01
D1 and D2 (O1) recorded in § Verified Assumptions; D3 to D5 resolved in Pass 3.

### Phase 1 — 2027-01-01, `dedeba1`
RED seen (`note`: "no note, signed out"), then GREEN. Delivered as planned.

### Phase 2 — 2027-01-01, `47872f7`
RED seen (`saves`: no `[data-save]`), then GREEN. Found on the way: the taller rail put its top
label in the shade's faded edge (contrast 3.15 in `readable`); the shade is 470 px now. A class
`save` with no rule failed `test/css-classes.test.js`; dropped.

### Phase 3 — 2027-01-01, `3ef4262`
RED seen in `test/nav-view-pill.test.js`. `cardSizeDial` had no caller left and was removed from
`js/card-size.js` rather than left as dead code. Journeys: density, bluesky-view, nav, avatar-nav,
mode-roundtrip, media-stage, mock-refresh, guest-surface pass.

### Phase 4 — 2027-01-01, `7564b71`
**Deviation, recorded:** the code was written before the journey claims. Compensated: with the
claims changed, `js/ui/lens-views.js` and `css/app.css` were stashed and the claims run against the
old code: `insideOut`, `context`, `moreHolds` and `sharingCounts` failed there as they should;
`everyPostOnce` passed on both, as a guard that nothing goes missing rather than a test of the change.
Found on the way, both fixed in this phase:
- `a11y-skins`: 70 `link-in-text-block` violations across 16 skins on the topics board. Cause: links
  in a post's words were underlined only on hover; axe could not judge the YouTube post while it sat
  below the fold, and with responses behind openers it came into view. Fixed by underlining those
  links, the owner's 2026-08-26 rule for prose links. Proven: the sweep passes with Phase 4 stashed,
  fails with it, passes with the underline.
- `more` `scarce`: its fixture serves the same page for every cursor, so one English post arrived four
  times; More said "Found 4" for one row. Counting topics says "Found 1"; the claim now says so.

### PR A — 2027-01-01, #125, merged `182a474`
Local gates as the PR body says; CI green but `updates (webkit)`, the intermittent `TODO.md` records
(hand-kept `sw.js`, "from the worker of v101, a file that fails to arrive"); one re-run of the failed
job passed. Merged with a merge commit.

### Phase 6 — 2027-01-01, `39cdb04` (+ `e00ec04`)
RED seen (`density` `oldReddit`: "no full picture in a compact row"), then GREEN. The first bound (a
compact row at most 160 px) was arbitrary: the 44 px tap floor and phone padding make 171 px; the claim
is now "under half the card row, at most 180 px". Found on the way: a link with no image would have
lost its card; it keeps it, and a link with an image gets a one-line name. `render-matrix`,
`mock-board` and (found by the phase 7 run, committed apart) `bluesky-view` pinned feed-row v1's
stage-in-compact and were revised to the owner's reversal. Radii use tokens (`test/skins.test.js`).

### Phase 7 — 2027-01-01, `017cdad`
RED seen (`mobile-fit` `headLeavesRoom` with the change stashed: "the first post starts 61 % down").
Target revised from 45 % to 50 % by measurement: reaching 45 % means removing the ring bar or the
title, which the owner praised and uses. Measured after: feed signed in 49 %, signed out 49 %, mix
37 %. The description's toggle is a real one only where it is clamped (axe: `aria-allowed-attr` on a
plain `div` otherwise).

### Phase 5 — 2027-01-01
**Deviation, recorded:** the mock was captured from the build after phases 6 and 7, not drawn before
them, because the owner waived the approval stop. `plans/mocks/compact-and-head.html`, Current
(`182a474`) beside Proposed, four states at 360×800. The `CroftC/.claude/MOCKS.md` row is another
repository this session cannot reach: carried to close-out as deferred.

### PR B — 2027-01-01, #126, merged `f4797f5`, deployed
CI's first run failed `mobile-fit` `headLeavesRoom` at 56 %. First reading, wrong: the moment before the
account settled (the claim now waits for the signed-in state anyway, `9856407`). Second run, still 56 %.
The cause: CI draws in a wider sans (DejaVu); the app ships no font, and the first probe that forced DejaVu
was broken by its own quoting. Forced properly, it reproduced 56 %: the toolbar took a second line. Fixed
in `0e0ea5f` (one line at phone width unless Top's From is there; the selects give up width, the view select
first) and `mobile-fit` now measures a wide font too, RED at 56 % without the fix. In DejaVu the first two
labels truncate by a few letters; with a phone's system font they fit. Both fixes were placed after
`7bb452d` and phases 8 and 9 replayed on top.

### Phase 8 — 2027-01-01, `68ee375`
RED seen (`fullScreen`: no `[data-full-screen]`), then GREEN. Found on the way: exiting full screen is
asynchronous (the claim waits for it); wrapping the type and the button in a `display: contents` span
dropped the bar's spacing, and a block flex row's top margin collapsed through the zero-height bar and
moved the first frame 12 px (`typeTurns`); an `inline-flex` `.reel-tools` fixed both.
Not observed on a phone (D3): Chrome's fullscreen has been exercised only headless here.

### Phase 9 — 2027-01-01, `822d081`
RED seen (`commentSheet`), then GREEN; the two claims that expected `/p?uri=` now expect the sheet.
`usage` passes unchanged: the sheet runs no render, so it is no screen.

### Phase 10 — 2027-01-01, `0bea3d0`
D2 read each O-item's code path. All four RED first, then GREEN:
- O1 (`mixes` `restoringIsNotAGuest`): `sessionIdentity()` returned null before the sign-in module loaded
  although `accountSettling` knew an account; now 'connecting', and the three mix views wait with a skeleton.
- O2 (`gram` `backToTheFrame`): the reel remembers its active frame by address; a Back render lands there.
- O3 (`gram` `wordsUnderTheRow`): the first probes measured nothing (row ignores pointer events; a frame
  shows only 300 characters, so plain words never overflow). The claim uses the owner's shape, words plus
  a quote card, and measures pixels where the byline stands: 106 of 255 through the old translucent shade,
  24 on the new opaque one; the bound is 60.
- O4 (`signin`, mid-flight callback): `/` with callback params returns `signingInView()`, not the directory.
- O5: not planned. The frames show a tap on the link card's own link, which is what the link does.

### After close-out — 2027-01-01, the owner's Pixel
In full screen the reel sat 143 px down (the board's "15 sources" line above it) and its foot, the name and Save,
ran off the screen. `enterFullScreen` scrolled the reel into place, and going full screen resized the page after
that. `fullScreen` had asserted the reel's height, not its place: it now asserts top 0 and foot at the screen's
foot, with the page scrolled to 0, 140 and the end; it failed on the old code (headless showed the offset too).
Fix: in full screen the reel is `position: fixed; inset: 0`, pinned to the screen whatever the page does.
Which pass should have caught it: Pass 3 ("tests that can fail"): a claim that the frames fill the screen should
have said where, not only how tall.

### After close-out — 2027-01-01, Back after replying
The owner, from his phone: after sending a reply in Forum, Back opened the reply box, not the board. Cause: Send
and Cancel called `go(thread)`, which pushed the thread again, so history read board, thread, `/reply`, thread.
Fix, in every case: the reply page steps Back to the page Reply was pressed on (`router.cameFrom()`, recorded per
entry), which is drawn afresh; reached by its address, the thread takes its place (`router.goInstead`). Gram's
comment sheet names its post in its history entry, and Back onto it after a reply reopens the sheet on that
picture. The sandbox's submit, create-feed and signup forms take the same `goInstead`. The share page already
replaced its entry. Held by `e2e/reply-back.workflow.mjs` (Forum send, Chirp send, cancel, Gram's comments, by
address; each RED on the old code) and `forms` (Back from a new post is not `/submit`; RED on the old code).
Which pass should have caught it: none of this plan's; it predates it (feed-row v4, the reply page). Phase 9's
sheet made the Gram case, and its reopen is new.

### After close-out — 2027-01-01, sound and the frame in full screen
The owner, on his Pixel: sound muted itself on each new video, and entering full screen went back one frame.
Sound: each frame's video was mounted muted and the sound button changed that video alone; now the choice holds for
the page's life (`reelSound`) and every video the reel plays follows it, silent if the browser refuses sound
(`gram` `soundCarries`, RED on the old code). The frame: headless Chrome re-snaps correctly when the page grows, so
the Pixel's re-snap to the previous frame could not be reproduced; the claim does what the Pixel did (the page
grows, the reel lands one frame back, a resize) and Forage now holds the frame the reader was on through the layout
changes after full screen changes (`holdReelFrame`; `fullScreenKeepsTheFrame`, RED on the old code). Not observed on
the device until the owner looks. #130's deploy was held by the WebKit updates intermittent on `main`; one re-run.

### After close-out — 2027-01-01, the WebKit updates failure, fixed at its root
The owner asked for a systemic fix once it had held a deploy. `updates (webkit)` had failed three times (2026-12-24;
#125's head; `main` after #130) with "Input: 'B'" after a refused update. Reproduced locally by installing Playwright's
WebKit: on every one of 24 runs the refused update left the page of A running the start file of B. Cause: the hand-kept
`sw.js` refreshed a version's own files in the background (stale-while-revalidate), writing the next version's files into
the running version's cache one by one; the check's allowance ("the page of A, the start file of B") accepted that mix,
and CI's "B" was the same mixing further along. `build/worker.js`, which forage.fyi serves, never refreshed its own files.
Fix: `sw.js` follows the same rule. Tests: today's worker must leave the version on the device whole (RED on the old
worker in WebKit, with the new failure message showing `"forage-vA":"A/B"`); the v101 worker, which devices still run and
which mixes, keeps an explicit allowance; "a second open asks for nothing it has" now runs for the source; "reloaded faster
than files arrive" asserts no refresh of the app's own files at all (it was a pile-up guard whose in-memory dedupe, a trace
showed, does not outlive a worker restart). GREEN in WebKit three times and in the bundle's update journey in WebKit and
Chromium. Not reproduced: CI's all-B outcome itself; a recurrence would now print the caches.

## Outcome

Four pull requests, landed in order: #125 (Forum as threads, Save on Gram's rail, card size in Settings),
#126 (compact as old Reddit, a shorter board head), #127 (Gram full screen, comments in a sheet), and the
last (the four observed fixes and this close-out). Every finding G1 to G11 is delivered except G3, which is
a definition and is recorded in `AGENTS.md`; O1 to O4 fixed, O5 not a defect.

**Deferred, with where it lives:**
- D3: full screen on the owner's phone (Chrome, and the installed app) is not observed; the owner's check
  after release.
- A `CroftC/.claude/MOCKS.md` row for `plans/mocks/compact-and-head.html`: another repository, not reachable
  from this session.
- **Found, pre-existing, not this plan's:** board rows never veil media that carries a warning label
  (`mediaNode` has no label step; the reel's comment "on a row a miss is a blurred thumbnail" describes
  nothing in the code). Phase 6's thumbnails inherit that, no worse. It is a question (should a row veil,
  as the reel does?), so it belongs in the workspace backlog (`discovery/alpha/ROADMAP_TODO.md`), which this
  session cannot reach.
- In a wide sans (DejaVu) the toolbar's first two labels truncate by a few letters at 360 px.

**Discoveries, and which pass should have caught each:**
- Size was already in Settings; Pass 1 read the toolbar and not `settingsView` (Pass 1's grounding step;
  Pass 2 caught it).
- Hidden responses were unreachable, fullscreen would end on every repaint, and the sheet's Back would
  re-render: Pass 1's gap analysis verified that functions existed, not what calls them on a repaint or a
  popstate (Pass 2 lenses A and C caught all three).
- The a11y sweep's contrast failure was latent, not caused: hidden by axe's below-the-fold blindness
  (no pass could have caught it; the sweep's own header already warns what it cannot see).
- CI's 56 %: fonts. Pass 3's "tests that can fail" should have asked what differs between this container
  and CI for a claim measured in pixels; the wide-font case now covers it.
- Phase 4 and Phase 6 each missed a journey that pinned the old behaviour (`more`, `render-matrix`,
  `mock-board`, `bluesky-view`, `board-actions`): the gap-analysis reverse search used names, not behaviours.
  A search for the behaviour's selectors (`.stage` in compact, `a.replies` in a reel) would have found them.

## Next pass

- **Paste:** `/phase-plan execute /home/user/forage/plans/2027-01-01-plan-video-review-forum-compact-gram.md`
- **Base:** `origin/main` @ `2008bb5`; re-check with `git fetch origin main && git rev-parse --short origin/main`.
- **Branch:** `claude/focused-fermat-10nsu4`, no worktree.
- **Pass file:** `skills/phase-plan/execute.md` from the `chasemp/coding-agents` checkout.
- **Commit OK:** the owner's 2027-01-01 instruction covers commits, pushes, pull requests and merges for this plan.
- **Locked:** the findings and their evidence; D-Q1 to D-Q7; Phase 0 before any build; mocks before Phases 6 and 7.
- **Open:** none; Q1 to Q7 decided (§ Decisions made). Phase 0's D-items are the next unknowns.
- **Risk targets for Pass 2:** Phase 4's interaction with the ring's counts; Phase 8's
  platform seam; whether Phase 9's history entry fights the reel's own scroll restore (O2).
- **Next deliverable:** none; the plan is done when its last pull request lands. What remains is § Outcome's
  deferred list.
