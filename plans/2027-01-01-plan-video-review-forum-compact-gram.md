# Plan: what three phone recordings asked for (2026-12-30): Forum as Reddit, compact as old Reddit, a shorter board head, Gram full screen

date: 2027-01-01
**Status:** Pass 1 drafted, gap-analysed and its seven questions decided 2027-01-01 (owner:
"Accept all", § Decisions made). Nothing executed. Next: Pass 2 in a fresh session.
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
be told. That stretch is read from frames only. S2 1:03 to 1:32 was recovered by transcribing
a 35 s cut alone: "let's look at the right heart comment repost send and save. You should just
go ahead and do that." Machine transcription garbles names: "Graham" is Gram, "old credit" is
old Reddit, "chirp or michael vlogging" is Chirp or microblogging.

The reference apps (reddit.com, old.reddit.com, a photo-and-reel app, fun.croft.ing) are
directions, not looks to copy, as the last round established.

### Narrated

| # | Finding | Evidence | Where it lives |
|---|---|---|---|
| G1 | **Remove the note "Forum now groups posts into topics. The old layout is Chirp."** "This thing, we don't need that. We don't need backward compatible stuff for now." | S1 0:15 to 0:22 | `topicsNote()`, `js/ui/lens-views.js:1433-1445`; key `forage.note.topics` |
| G2 | **Forum shows top-level threads only, as Reddit does.** He does not mind *Show top replies*, "but I do want to reinforce that basically we should only be seeing kind of top level threads." Signed in again at S3: "we have comments here. This is really meant to be more of a Reddit-style screen." The frames show what he means: under Colibri's topic, Protobase's quote and three replies drawn inline (S1 0:25 to 0:29; S3 1:35 to 1:42), where reddit.com (S1 0:34 to 0:41) shows a title, the media and counts, and nothing said about it. | S1 0:22 to 0:49; S3 0:44 to 0:58, 1:18 to 1:42 | `topicNode()` draws `responses` inline, `js/ui/lens-views.js:1367-1377`; `topicsOf()` makes them, `js/topics.js:12-39` |
| G3 | **What Forum and Chirp are.** "Forum is topic based. Threads are organized around a particular subject and people respond and discuss. And Chirp is much more author-based. It's like a stream from a particular author. So it's the same info just remixed." A definition, not a change: Chirp already draws a row per post (`AGENTS.md:179`). | S1 0:49 to 1:16; S3 0:58 to 1:08 | `AGENTS.md:179`, `js/view-mode.js` |
| G4 | **Compact should look like old Reddit, made for a phone; today it "really doesn't seem to do much right now at all."** The frames agree: switching Card to Compact on `/m/home` changes nothing visible (S1 1:21 to 1:22, 1:31 to 1:34). old.reddit.com (S1 1:23 to 1:29; S3 0:32 to 0:40): a line of title, a small picture at the left, a line of meta, votes in a narrow column. | S1 1:16 to 1:36; S3 0:27 to 0:44 | Compact keeps the full picture by an owner decision, feed-row v1 (2026-08-30), `js/ui/lens-views.js:1478-1483`; it only tightens padding and byline, `css/app.css:286-287, 450-454, 889-896` |
| G5 | **Size off the board, into settings, which a reader signed out can reach.** S1: "I don't think we'd need the size thing here anywhere… We should pick a default." S3: "I don't think this size needs to be here, probably just put it in the settings menu assuming we can get to it." | S1 1:36 to 1:57; S3 0:04 to 0:27 | `cardSizeDial()`, `js/card-size.js:49-55`, drawn at `js/ui/lens-views.js:1021` and `js/ui/views.js:101` |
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
- *Show top replies* under a topic (S1 0:26 to 0:34).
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
  don't need the size thing anywhere… pick a default" and "put it in the settings menu". A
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
  the dial is drawn in two toolbars (`js/ui/lens-views.js:1021`, `js/ui/views.js:101`).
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
- Unverified, carried to Phase 0: the head's height in pixels per state (D1), O1 to O5 (D2),
  how full screen behaves in Chrome on his phone (D3), how many topics carry inline responses
  on a typical board (D4), and what Bluesky's own client calls and draws for save (D5).

## Documentation Impact

- `AGENTS.md:179` (the three modes) and `:198-206` (topics; the note's key): Phases 1 and 4.
- `docs/DEVICE-LOCAL.md`: `forage.note.topics` leaves (Phase 1); `forage.cardsize`'s row says
  where it is now set (Phase 3).
- `scripts/mock-snaps.mjs`: the note's key (Phase 1).
- `CHANGELOG.md`: one entry per pull request, in the branch that lands it.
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
`npm run workflows`. Each pull request bumps `CACHE` in `sw.js` and lists new files there.
Rollback is a revert of the merge commit.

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

Wiring tests are browser journeys (`e2e/*.workflow.mjs`), run with `npm run workflows`.

### Phase 0: Discovery

**Goal:** Turn the frame readings into measured facts before anything is built.
- [ ] **D1: How tall is the board's head, piece by piece?**
  - **Probe:** Playwright against the local build at 360×800 (his phone is 720×1606 at DPR 2),
    on `/f/whats-hot` signed out and signed in (harness session), `/m/home`, a hashtag board;
    record each piece's height and where the first post starts.
  - **Success:** a table of pixel heights per piece per state, in this plan.
  - **Disposition:** `keep-as-fixture` (the numbers feed the Phase 5 mock).
- [ ] **D2: Do O1 to O5 reproduce?**
  - **Probe:** each on the live site in a phone-sized browser, and O1/O4 with the signed-in
    harness; read the code path each implicates.
  - **Success:** each marked reproduced (with a cause located) or not.
  - **Disposition:** `throwaway`.
- [ ] **D3: What does `requestFullscreen()` do in Chrome on Android from inside the app?**
  - **Probe:** a throwaway page on a branch preview with one button calling it on the reel's
    element; the owner opens it on his phone (Chrome, and the installed app).
  - **Success:** what leaves the screen, what stays, how it exits, whether scroll-snap and
    video still work.
  - **Disposition:** `throwaway`.
- [ ] **D4: How many topics carry inline responses?**
  - **Probe:** run `topicsOf` over Discover, `/m/home` and Following in the harness's live read
    (or the captured fixtures): count topics, topics with responses, responses.
  - **Success:** the counts, so D-Q1's effect is known before it ships.
  - **Disposition:** `throwaway`.
- [ ] **D5: What does Bluesky's client call save, and how does it draw it?**
  - **Probe:** per AGENTS.md 12, `gh api search/code?q=bookmark+repo:bluesky-social/social-app`,
    then read the post controls file; cite file:line.
  - **Success:** the label and icon social-app uses, recorded as match or diverge.
  - **Disposition:** `throwaway`.
**Done when:** every D-item has an answer in Verified Assumptions, and any that changes a later
phase is written into it.

### Phase 1: The topics note goes (G1)

**Goal:** Forum draws no note.
**Changes:**
- [ ] `js/ui/lens-views.js`: remove `topicsNote()`, its call and `NOTE_KEY`.
- [ ] `css/app.css`: remove `.topics-note`.
- [ ] `e2e/topics.workflow.mjs`: the claim "the note appears, goes and stays gone" becomes "no
  note is drawn" (RED first against today's build).
- [ ] `AGENTS.md:206`, `docs/DEVICE-LOCAL.md`, `scripts/mock-snaps.mjs`: the key leaves.
**Call chain:** `renderBoard` (Forum) → topics list, with no note before it.
**Wiring test:** `e2e/topics.workflow.mjs`: a Forum board in a fresh profile has no
`[data-topics-note]`.
**Depends on:** nothing.
**Write-set:** `js/ui/lens-views.js`, `css/app.css`, `e2e/topics.workflow.mjs` (docs lines ride
as the atomic unit with the key's removal).
**Risks:** a stored `forage.note.topics=1` is left on devices; harmless, never read.
**Done when:** (1) a new reader's Forum board starts with the first topic; (2) `npm run
workflows` passes with the changed claim.
**Validation:** narrow.

### Phase 2: Save on Gram's rail (G9)

**Goal:** Gram's column reads heart/like, comment, repost, send, save, top to bottom.
**Changes:**
- [ ] `js/ui/lens-views.js`: with `inGram`, the row's actions carry a Save toggle calling the
  same handler the ⋯ menu's Save calls (`:2637`); share keeps its place and is named Send in
  Gram if D5 agrees; the like stays ▲ (D-Q5). The ⋯ menu keeps Save too.
- [ ] `css/app.css`: the rail's sixth slot.
- [ ] `e2e/gram.workflow.mjs`: Save on the rail bookmarks the post (harness records
  `createBookmark`), a second tap removes it, and the state shows.
**Call chain:** reel frame → `lensRow(p, 'compact', { inGram: true })` → rail Save → bookmark
handler → `lens.bookmark` → `app.bsky.bookmark.createBookmark`.
**Wiring test:** the journey above.
**Depends on:** D5. (D-Q5 decided: ▲ stays.)
**Write-set:** `js/ui/lens-views.js`, `css/app.css`, `e2e/gram.workflow.mjs`.
**Risks:** a guest has no bookmarks: the button opens the sign-in sheet, as the like does.
**Done when:** (1) a signed-in reader saves a post from Gram without opening a menu; (2) the
journey passes.
**Validation:** moderate; run it on a phone-sized build.

### Phase 3: Size in settings, and settings findable (G5, G6)

**Goal:** the board shows no Size dial; `/me` has it, signed in or out; the drawer leads there
in both states under one name.
**Changes:**
- [ ] `js/ui/lens-views.js:1021`, `js/ui/views.js:101`: drop `cardSizeDial` from both toolbars;
  `/me`'s appearance section draws it.
- [ ] `js/ui/nav.js:78`: the row shows in both states, named "Settings" (D-Q6); `/me`'s
  heading says Settings too.
- [ ] `AGENTS.md` (the `/me` surface line, "and Preferences"; the masthead paragraph's "a guest's
  Preferences is a row in the drawer"): say Settings, and that the row shows in both states.
- [ ] `e2e/density.workflow.mjs`, `e2e/bluesky-view.workflow.mjs`: the dial is found on `/me`;
  `e2e/nav.workflow.mjs`, `test/nav-view-pill.test.js`: the row's label and presence.
**Call chain:** drawer row → `/me` → `lensProfileView` → `cardSizeDial` → `apply()` → every board.
**Wiring test:** `e2e/density.workflow.mjs`: set Size 1 on `/me`, open a board, the stage cap is
the notch's.
**Depends on:** nothing open (D-Q2: default 4; D-Q6: "Settings", both states).
**Write-set:** `js/ui/lens-views.js` + `js/ui/views.js` (one toolbar pair), `js/ui/nav.js`, the
two journeys. Four files with tests: split into 3a (toolbar and `/me`, density journey) and 3b
(drawer row, nav tests) at execution if the count holds.
**Risks:** readers who set Size lose the dial where they used it; the choice stays stored.
**Done when:** (1) a guest finds Size from the drawer in two taps; (2) journeys pass.
**Validation:** moderate.

### Phase 4: Forum shows top-level threads (G2)

**Goal:** a Forum board is a list of topics; what was said about each is a count and a tap away.
**Changes:**
- [ ] `js/ui/lens-views.js` `topicNode`: the on-board responses are not drawn inline (D-Q1);
  the topic row's reply count and *Show top replies* stay, and a topic that is on the board
  only because of a response says why in one line (today's "reposted by" / "replying to"
  rules, `kindContext`).
- [ ] `e2e/topics.workflow.mjs`: "every loaded post appears once" becomes "every loaded post is
  reachable from its topic"; the owner's S1 case (Colibri with Protobase's quote) draws one row.
- [ ] `AGENTS.md:198-206`, `README.md` view modes: what a topic shows.
**Call chain:** `renderBoard` → `topicsOf` → `topicNode` → `lensRow` (topic only) →
`topicReplies` on a tap.
**Wiring test:** `e2e/topics.workflow.mjs` as changed.
**Depends on:** D4 (D-Q1 decided).
**Write-set:** `js/ui/lens-views.js`, `e2e/topics.workflow.mjs`, `AGENTS.md` (README rides with it).
**Risks:** the ring counts topics a response put there; hiding the response must not hide the
reason the topic is on a Follows board. More counts posts by their original (last plan, Phase 5):
unchanged, re-checked.
**Done when:** (1) on his S1 board, Colibri's topic is one row with "Show top replies · 6";
(2) journeys pass.
**Validation:** broad: captures in the default, phpBB compact and Reddit skins.

### Phase 5: Mock: compact as old Reddit, and a shorter board head (G4, G7)

**Goal:** frames the owner approves before either is built.
**Changes:**
- [ ] `plans/mocks/compact-and-head.html`: Current beside Proposed, captured from the engine
  (the repo's mock convention, `CroftC/.claude/MOCKS.md`), at 360 px, Forum and Chirp, signed
  out and in, default and phpBB skins. Compact: a topic is one block of a line or two of text,
  a thumbnail at the left, a meta line (author, age, replies, likes). The head: D1's pieces
  re-laid, with the target that the first post starts in the top third.
- [ ] A `MOCKS.md` row (other repo).
**Depends on:** Phase 4, D1 (D-Q3 decided: thumbnail).
**Write-set:** the mock file, its capture script if one is needed.
**Done when:** the owner approves a version; his words go into this plan.
**Validation:** owner review.

### Phase 6: Compact as the approved frames (G4)

**Goal:** Compact draws what Phase 5 approved, in Forum and Chirp.
**Changes:** `js/ui/lens-views.js` (`lensRow` compact branch), `css/app.css`,
`e2e/density.workflow.mjs` (compact is a thumbnail row; its height bound is re-measured).
**Call chain:** density dial → `setDensity` → `renderBoard` → `lensRow(p, 'compact')`.
**Wiring test:** `e2e/density.workflow.mjs`: on a board with a picture post, Compact draws the
picture at thumbnail size at the row's left, and the row is under the approved height.
**Depends on:** Phase 5 approval.
**Write-set:** the three files named.
**Risks:** the phpBB skin prefers compact (DL-028), so its readers' boards change by default.
**Done when:** captures match the approved frames; journeys pass.
**Validation:** broad, all skins.

### Phase 7: The board head as the approved frames (G7)

**Goal:** the first post starts where the mock put it.
**Changes:** `js/ui/lens-views.js` (`boardToolbar`, the feed card, the ring bar), `css/app.css`,
`e2e/mobile-fit.workflow.mjs` (a bound on where the first post starts at 360×800).
**Wiring test:** `e2e/mobile-fit.workflow.mjs`.
**Depends on:** Phase 5 approval, Phase 3 (Size gone already).
**Write-set:** the three files named.
**Risks:** the ring bar and line are fresh (#123) and praised; keep their behaviour, move only
their room. `e2e/ring-change.workflow.mjs` must still pass unchanged.
**Done when:** the bound holds in every D1 state; journeys pass.
**Validation:** broad.

### Phase 8: Gram full screen (G8)

**Goal:** a control on the reel that takes it full screen where the browser allows, and
otherwise hides Forage's own bars.
**Changes:** `js/ui/reel.js` (the control in `tools`), `js/ui/lens-views.js` (mounts it; exits on
leaving Gram), `css/app.css` (the reel's full-screen state), `e2e/gram.workflow.mjs`.
**Call chain:** reel bar → Full screen → `reelNode.requestFullscreen()` if present, else
`data-immersive` on the root → CSS hides the top bar and board head.
**Wiring test:** `e2e/gram.workflow.mjs`: the control calls `requestFullscreen` where the page
has it; with it stubbed away, the top bar is hidden and the frames fill the viewport.
**Depends on:** D3 (D-Q4 decided).
**Write-set:** four files: split into 8a (`reel.js` + the journey) and 8b (the mount and CSS).
**Risks:** on iPad, swiping down exits (BCD note); on every platform, a fullscreen exit must
restore the bars. Not observed live until D3.
**Done when:** on his phone, Gram fills the screen and Back leaves it.
**Validation:** broad, on the device.

### Phase 9: Comments in a sheet (G10)

**Goal:** in Gram, the comment button opens the thread in a sheet over the reel; closing it
leaves the reader on the same frame.
**Changes:** `js/ui/lens-views.js` (the sheet mounts the thread view the page uses), `css/app.css`,
`e2e/gram.workflow.mjs`. A capture of the sheet for the owner before landing.
**Call chain:** rail comment → sheet → thread view → close → same frame.
**Wiring test:** `e2e/gram.workflow.mjs`: open comments, the URL does not change to `/p?uri=`,
the thread's posts are in the sheet, closing returns focus to the frame that opened it.
**Depends on:** Phase 8 (the sheet must work full screen too).
**Write-set:** the three files named.
**Risks:** Back on Android should close the sheet, not leave the board: the sheet pushes a
history entry. This also covers O2 for the comment path.
**Done when:** (1) a reader reads and closes comments without leaving Gram; (2) journeys pass.
**Validation:** broad, on the device.

### Phase 10: What the frames showed (O1 to O5)

**Goal:** each O-item D2 confirmed is fixed behind a failing journey; the rest are closed here
with what D2 found. Filled in from D2; O5 is not planned unless D2 shows the tap was not on the
link.

### Phase 11: Close-out

Outcome, Status, deferred work, the intake pointer, and Discoveries with "which pass should
have caught this?".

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

## Execution Log

(empty)

## Next pass

- **Paste:** `/phase-plan pass 2 /home/user/forage/plans/2027-01-01-plan-video-review-forum-compact-gram.md`
- **Base:** `origin/main` @ `2008bb5`; re-check with `git fetch origin main && git rev-parse --short origin/main`.
- **Branch:** `claude/focused-fermat-10nsu4`, no worktree.
- **Pass file:** `skills/phase-plan/pass2.md` from the `chasemp/coding-agents` checkout.
- **Locked:** the findings and their evidence; D-Q1 to D-Q7; Phase 0 before any build; mocks before Phases 6 and 7.
- **Open:** none; Q1 to Q7 decided (§ Decisions made). Phase 0's D-items are the next unknowns.
- **Commit OK:** none given yet.
- **Risk targets for Pass 2:** Phase 4's interaction with the ring's counts; Phase 8's
  platform seam; whether Phase 9's history entry fights the reel's own scroll restore (O2).
- **Next deliverable:** Pass 2's three-lens review folded in; **done when** every BLOCKER is
  resolved or walked.
