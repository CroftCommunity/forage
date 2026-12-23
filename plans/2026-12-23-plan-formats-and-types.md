# Plan 2: formats and types — Forum as topics, Chirp, Gram, and one type filter

date: 2026-12-23
**Status:** DONE 2026-12-23. Landed as #108 (what was broken live), #109 (types, Gram, Clip gone) and #110 (Forum as topics, Chirp, replies). § Outcome.
repo: `CroftCommunity/forage` · base: `main` @ `4767dbd` · branch: `claude/video-review-formats`
intake: `plans/2026-12-22-plan-video-review-changes.md` (F6–F9, F16, F17; decisions 1–4)

## Problem Statement

A board can be shown three ways today and none is what its name promises. *Forum* is a
microblog's rows: when Zicklag quotes Nick The Sick, the reader sees Zicklag's post with
Nick's boxed inside it, where a forum would show Nick's post with Zicklag's comment under it.
*Clip* finds almost nothing. *Gram* leaves out video, puts the words under the picture, and
draws a black box for every picture whose author wrote alt text (F6).

## Decided already (owner, 2026-12-22; the intake has his words)

1. The formats are Forum (topics), Chirp (today's rows) and Gram. Clip is removed; a saved
   default of Clip becomes Gram. Clip stays until this plan ships (owner, 2026-12-23).
2. In Forum, quotes and replies go under the original. A bare repost is counted like a heart.
3. Forum is the default. The first visit after the change shows one dismissible line saying so.
4. Type is separate from format: All, Text, Photo, Video, on every board in every format.
   Chosen on the device, never stored on a mix.
5. With a type on, More counts matching posts and its search is bounded; when few match, one
   sentence says how many and that More looks further (intake 7 and 8).
6. On the mock (owner, 2026-12-23, "Accept all qs recommended"): **replies wait for a tap**;
   **a link card is Text, picture or not**; **"reposted by" stays above a topic** that is on the
   board because of a repost.

## Reasoning

- **Grouping what is loaded does not make a forum by itself.** Measured below: on Discover, 2
  topics in 197 held more than one loaded post. What changes the page is (a) turning a quote
  inside out, which needs only what the feed already sent, and (b) showing replies, which
  needs a request. So replies are part of this plan, and how they arrive is decision 6: on a tap, so a board costs what it costs today.
- **The original comes from the copy attached to the quote or reply.** It carries the author,
  words, media and counts. A quote's copy does **not** carry what the reader did to it (liked,
  reposted, saved, muted), so for a signed-in reader those are read in one `getPosts` a page. It is judged by the reader's mutes, blocks,
  labels and ring like any post; if they hide it, the quote stands as its own topic.
- **Gram reuses the row.** The words and buttons over the picture are the same row the board
  draws, placed differently, so no action is added or lost (the promise `js/ui/reel.js` makes).
- **Clip leaves with the new Gram, before Forum changes.** "Gram, only video" is what replaces
  Clip, so the two belong in one change. The Chirp rename waits for the new Forum (decision 1).
- **In Forum the filter judges the topic**, not each response: a text quote of a video belongs
  under Video, because the video is what the reader came for.
- **Rejected: a separate Gram video format.** Format and type were separated by the owner so
  that "Gram, only video" is one format with one filter.

## Verified Assumptions

- Every feed-shaped board goes through `shapeLensFeed` (`js/substrates/lens.js:763`): feeds,
  mixes, the people reel and hashtags. A hashtag's posts are bare, without the envelope, so a
  reply there has no original attached and is its own topic; a quote still has one.
- `getAuthorFeed` is asked with `posts_with_video` or `posts_with_media`
  (`js/reel-plan.js` FILTER). The data-server path mirrors only those two and throws on any
  other (`js/pds-posts.js:52`). Both **include** some replies (26 of 100 for bsky.app, measured
  2026-12-23), which `js/pds-posts.js` and its test deny. Neither returned a GIF or a link card
  in 249 posts. `posts_no_replies` is mostly reposts (69 of 99).
- An embedded quote (`app.bsky.embed.record#viewRecord`) has no `viewer` field, by the published
  definition. A reply's root and parent arrive as full posts, with it.
- `app.bsky.embed.gallery` is live and `mediaOf` does not know it, so such a post shows no
  picture today.
- **Broken on `4767dbd`, each reproduced in a browser on an exported copy, 2026-12-23:** a reel
  whose active frame is its last asks for page after page with no tap (3,396 requests in 3.5 s
  with instant answers); "Hide for me" on a board says Hidden and leaves the row; a like is
  forgotten on the next repaint, and a second tap writes a second like; a view abandoned while
  loading stops the live reel's observer. By reading: a reel's replies link goes to a page that
  does not exist, because only the rows path corrects it.
- `boardBuffer.fill` stops after 4 fetches and More then says "Found N — look further?"
  (`js/board-buffer.js`, `moreControl`), so decision 5's bounded search exists for
  Default and New. Hot, Top and people reels take one page a tap. The look-ahead that lands
  after a short tap resets the button to "More · 25".
- A board's posts are cached in memory only (`js/board-cache.js`); nothing stored changes shape.
- `filteredBy` keys a cached page by the posture, so an original shaped under old mutes is
  refetched when they change. "Hide for me" is not in that key.

- Public feeds, up to 200 posts each, no account, 2026-12-23 14:14Z:

  | Feed | posts | text | photo | video | GIF | link card with picture | quotes | original also loaded | topics with >1 post |
  |---|---|---|---|---|---|---|---|---|---|
  | Discover | 199 | 23 | 131 | 24 | 0 | 21 | 11 | 1 | 2 of 197 |
  | News | 198 | 1 | 12 | 10 | 0 | 172 | 0 | 0 | 1 of 197 |
  | Blacksky | 200 | 144 | 27 | 2 | 9 | 18 | 77 | 4 | 13 of 179 |
  | Artists: Trending | 200 | 1 | 198 | 0 | 0 | 1 | 7 | 1 | 1 of 199 |

- A timeline-like mix (SAMPLE: newest 200 posts of 60 authors seen on Discover): 33 quotes (5
  originals loaded), 22 replies in the author's own threads, 58 reposts, 175 topics, 10 with
  more than one post. A real Following timeline was not measured.
- Replies: 23 of the first 25 Discover posts had some, median 23. Asking for the first level
  of replies for all 25, six at a time: 0.7 s on a laptop, 1.8 MB of JSON before
  compression, the largest 283 KB. Not measured on a phone.
- F6: on `4767dbd`, in Gram, every fixture picture with alt text has a stage 0 px high. The
  caption wrapper `.stages` (`withAltCaption`, `js/ui/lens-views.js`) has no height for
  `.reel-stage .stage { height: 100% }` to fill.
- Published definitions, read from the network 2026-12-23: a post's `reply` holds `root` and
  `parent` and nothing about a repost; a repost is its own record with a `subject`. So
  decision 2 loses no lineage. A post also has an optional author-chosen `topic` label, which
  is a different thing from our topics; not used here.

## Documentation Impact

- `AGENTS.md:177-190` (the three view modes): phases 2 and 5.
- `docs/DEVICE-LOCAL.md:58-61`: `forage.type` (1); `forage.view`, `forage.viewdefault`,
  `forage.clipautoplay` (2, 5); `forage.media-posters` (3); the note's key (5).
- `README.md:340-342`: phases 2 and 5. `CHANGELOG.md`: one entry per pull request.
- `docs/adr/0006-beta-serves-content-from-data-servers.md`: phase 3 (which posts it serves).
- `plans/2026-12-22-plan-video-review-changes.md` (status) and
  `plans/2026-12-22-plan-video-fixes-and-tidying.md` (its two document PRs landed, D2's
  result): phase 7. `CroftC/.claude/MOCKS.md` (a row for this mock; another repo): phase 7.

## Delivery shape

Three pull requests, each merged with a merge commit when CI
is green, under the `forage--landing-on-main` claim. A merge is a release (Pages).

- **PR 0, phase 0** (`claude/video-review-live-fixes`, from `origin/main`): the live bugs.
- **PR 1, phases 1 to 3** (`claude/video-review-formats`): the type filter, the new Gram, Clip gone.
- **PR 2, phases 4 to 7:** Forum as topics, Chirp, replies on a tap, the closing documents.
  Once it lands, PR 1 cannot be reverted alone.

Each bumps `CACHE` in `sw.js` and lists new files there. Gates before each push: `npm test`,
`npm run conformance`, `npm run reference-gate`, `npm run workflows`. Rollback is a revert of
the merge commit; stored values that a revert would meet (`chirp`, `gram`) are repaired on
read by today's code, which treats an unknown mode as the default.

**Usage counts, another repo.** The receiver (croft-stack `tally/deploy/registries/forage.json`)
must know a name before Forage sends it, and changing it is a production converge owned by the
usage session. So this plan **does not count Chirp**: `js/main.js:331` sends only names the
registry has. Removing a name is safe in the other order, so `feature_clip_view` leaves here in
phase 2. A `TODO.md` row hands the usage session the add (Chirp) and the receiver's removal (Clip).

## Concurrency Map

All phases sequential: each edits `js/ui/lens-views.js`.

## Phases

The prototype (`aa01b14`..`7f3a0eb`) is `throwaway`. Phase 1 opens by restoring `js`, `css` and
`sw.js` to `origin/main` in one commit; the fixture, the capture routes, the mock and this plan
stay. Its code may be consulted; each line comes back only behind a failing test.

Wiring tests are browser journeys (`e2e/*.workflow.mjs`), run with `npm run workflows`, which
always runs them all.

### Phase 0: What is broken on the live site
**Goal:** five bugs a reader meets today are gone, before anything is built on them.
**Changes:** each behind a journey that fails on `4767dbd`.
- [x] A reel stops asking after a tap or an arrival that found nothing new; the next page then
  waits for a press.
- [x] "Hide for me" and deleting your own post take the row off a board and keep it off: hidden
  posts are filtered when a board is drawn, not only when it is fetched.
- [x] A like, and an unlike, stand after a repaint: `lensVote` keeps `myVote` and `likes` too.
- [x] Each row builds its thread link right the first time (`/p?uri=`), in a reel as in rows.
- [x] A view that is no longer on the page neither stops the live reel nor draws.
- [x] Gram never wraps a picture with its alt text, whatever the alt-text setting (F6).
**Call chain:** board → `renderBoard` → `lensRow` / `reel`.
**Wiring test:** `e2e/board-actions.workflow.mjs`: requests counted with one match on an endless board;
hide, then More, and the row stays gone; like, More, unlike gives one like record and one delete;
the replies link opens its thread from a reel on a mix; clip, gram, clip with the first answer
held; a photo with alt text fills its frame with the setting off and on.
**Write-set:** `js/ui/lens-views.js`, `js/ui/components.js`, `sw.js`, the journey, `CHANGELOG.md`.
**Done when:** the journey passes and failed before. **Validation:** broad. **PR 0 lands.**

### Phase 1: The type filter
**Goal:** any board shows only Text, Photo or Video.
**Changes:**
- [x] `test/type-filter.test.js` first: images are photo; video and gif are video; link card with
  and without a picture, quote-only and bare text are text; an unknown stored value reads as all;
  `set` refuses an unknown id; storage that throws reads as all.
- [x] A gallery embed is shaped as pictures, in `js/substrates/lens.js` and `js/pds-posts.js`.
- [x] `js/type-filter.js`: the ids, `active`, `set`, `typeOf`, `matches`, the `<select>`.
- [x] `js/ui/lens-views.js`: the select in `boardToolbar`; `renderBoard` filters after language;
  `showsOnBoard` counts matching posts. A type change repaints and does not refetch, on a
  hashtag board too (its toolbar callback queries again today).
- [x] After a tap that stopped short, "Found 3 — look further?" outlasts the look-ahead.
- [x] The sentence under the posts when fewer than 8 match: "3 video posts in the 30 loaded so
  far. More looks further." Without More (hashtag, profile, or at the end) the second half goes.
- [x] `css/app.css`: at 480 px and under, the select stands with sort and refresh on line one.
**Call chain:** route → `feedBoardView`/mix/hashtag/profile → `boardToolbar` + `renderBoard`.
**Wiring test:** `e2e/types.workflow.mjs`: pick Video, only the fixture's video posts remain (compared
as a set of ids); More adds 25 matching; one fetch count before and after a type change on a
hashtag board; the sentence, with and without More; the choice survives opening a post and Back.
**Write-set:** the files above, `sw.js`, `docs/DEVICE-LOCAL.md`, `e2e/types.workflow.mjs`.
**Risks:** `renderBoard`'s "nothing falls within" sentence must not blame the timeframe for an
empty type.
**Done when:** picking Video on a feed, a mix, a hashtag and a profile leaves only videos, and
the journey passes. **Validation:** moderate; captures at 390 and 1280.

### Phase 2: Gram over the picture, and Clip gone
**Goal:** one post fills the screen, whatever its type; Clip no longer exists.
**Changes:**
- [x] `test/view-mode.test.js`, `test/reel.test.js` first: modes are forum, gram; a stored `clip`
  (default or this visit) reads as `gram`; Gram frames every post except a masked one.
- [x] `js/view-mode.js`, `js/ui/reel.js`, `js/ui/lens-views.js`: the stage, words as a frame, the
  row laid over it, the type select over the frame. The forced alt caption goes (F6; reverses
  the clips plan's D10); the ALT badge stays.
- [x] Video in Gram plays muted when the switch allows. Native controls do not show under the
  words: a tap on the picture pauses and resumes, and two 44 px buttons (Pause, Sound) do the
  same for a keyboard. Pressing play yourself starts with sound, as on a row.
- [x] Changing the type goes back to the first frame.
- [x] Every string that names Clip: `js/ui/views.js:763-790`, `js/view-mode.js:107`,
  `js/ui/reel.js:62-63`, and ledger DL-041. `feature_clip_view` leaves the registry,
  `tally-registry.json` and their test (99 names).
- [x] Gram (photo, video, words) joins `e2e/a11y-skins.workflow.mjs` and
  `e2e/mobile-fit.workflow.mjs` (320, 360, 390 px; 44 px targets).
- [x] The mock gains v3: Pause and Sound are not in the approved frames, so the owner sees them,
  captured from the build, before PR 1 lands.
**Call chain:** masthead select → `viewMode.set` → `renderBoard` → `reel` → `lensRow`.
**Wiring test:** `e2e/view-modes.workflow.mjs` rewritten: a photo with alt text has a stage as
tall as its frame (0 px on `4767dbd`); a video plays muted and only when on screen; a labeled
frame stays veiled and still; words, link and quote frames show their text unclipped at 320×568;
like, reply, share and ⋯ each work from the frame; a device with a saved `clip` opens in Gram.
**Write-set:** the files above, `css/app.css`, `AGENTS.md`, `README.md`, `docs/DEVICE-LOCAL.md`,
`e2e/more.workflow.mjs`, `e2e/usage.workflow.mjs`, `scripts/mock-snaps.mjs` (its Clip routes).
**Risks:** white text over a light picture: the gradient must keep 4.5:1, measured over a white
fixture. Skins restyle rows: check phpBB and Reddit as well as the default.
**Done when:** the approved Gram frames, with v3's buttons, are what the build draws, and the
journeys pass. **Validation:** broad; captures in three skins, both sizes.

### Phase 3: Gram for a ring's people
**Goal:** at Mutuals or Follows, Gram with Photo or Video asks the people themselves, as Gram
and Clip do today; with All or Text it shows the board's own posts, as Forum and Chirp do.
**Why not ask people for everything:** `posts_no_replies` is mostly reposts the ring then drops,
and the data servers' answer has no link cards or quotes. The board already has those posts.
**Changes:**
- [x] `test/lens-reel.test.js`, `test/media-posters.test.js`, `test/pds-posts.test.js` first (the
  first two change with phase 2, since they name Clip).
- [x] `lens.reel(type, scope)`: photo asks `posts_with_media`, video `posts_with_video`, each
  narrowed by `matches`. A person whose page held nothing of the type is asked once more, not
  dropped. The register of who answered is kept by type; old lists are ignored.
- [x] The data-server page returns a cursor for the last post it kept (today it can skip the rest
  of a hundred), and includes replies, as the network's own filter does.
- [x] The board key carries the type; a type change that switches source builds the view again.
**Call chain:** `reelScopeFor` → `reelPage` → `lens.reel` → `getAuthorFeed` or the data servers.
**Wiring test:** `e2e/view-modes.workflow.mjs`: Photo and Video carry their filter, All and Text make
no author requests; Photo to Video at Follows never shows the last type's frames; the same with
the beta on. `test/pds-posts.test.js`: two pages cover every record once.
**Write-set:** `js/reel-plan.js`, `js/substrates/lens.js`, `js/substrates/pds-posts.js`,
`js/pds-posts.js`, `js/media-posters.js`, `js/ui/lens-views.js`, their tests, ADR 0006, `AGENTS.md`,
`README.md:340-346`, `docs/DEVICE-LOCAL.md`, `CHANGELOG.md`.
**Risks:** the Video filter here will not find GIFs; the changelog says so.
**Done when:** the journey passes for all four types. **Validation:** broad; one signed-in live
read with the test account, usage sharing off. **Then PR 1 lands.**

### Phase 4: What a post is about
**Goal:** each quote and reply carries its original, and posts group into topics.
**Changes:**
- [x] `test/topics.test.js` first: the owner's case (original not loaded); two quotes of one
  original; an original that is also loaded, before and after its quote; a quote of a quote; a
  reply whose parent is loaded, and is not; two posts quoting each other; a post seen twice.
  Every post comes out exactly once: compared as a set, over generated boards.
- [x] `test/lens-substrate` cases first: an original muted, blocked, labeled hide, hidden by the
  reader, outside the ring, deleted or detached gives none, and the post is its own topic.
- [x] A quote's original gets the reader's own state from one `getPosts` a page, signed in only. If
  that fails or takes over 1.5 s the page is shown without it, and the first like, repost or save
  on that original reads the post before it writes.
- [x] A reposted reply keeps its parent (`feedItemMeta` drops it today).
- [x] The quote card of a muted, blocked or hidden person says so instead of quoting them.
- [x] `js/topics.js` (pure) and `originalOf` in `js/substrates/lens.js`. Topic order: Default, where
  its first post stood; New, its newest loaded post; Hot and Top, the topic's own post, by its
  own date.
**Call chain:** `shapeLensFeed` → `original` → `topicsOf`, drawn in phase 5. Phases 4 and 5 are
one commit range and never land apart, since phase 4 alone has no reader.
**Wiring test:** phase 5's. **Write-set:** those files and tests, `sw.js`.
**Done when:** `node --test` on both passes and a mutation run on `js/topics.js` leaves only
survivors named as equivalent. **Validation:** narrow, plus mutation testing.

### Phase 5: Forum as topics, and Chirp
**Goal:** Forum draws topics; Chirp draws today's rows; both names change at once.
**Changes:**
- [x] `test/view-mode.test.js`: forum, chirp, gram.
- [x] `js/ui/lens-views.js`: `topicNode`. A response shows its own picture, and shows its quote
  card unless the quote is the post it stands under. "Replying to" shows only when the parent is
  not the post above; "reposted by" always shows. Indent stops at the third level.
- [x] The strings that say Forum is rows: `js/ui/views.js:789`, `js/view-mode.js`,
  `js/ui/reel.js:63`, DL-041.
- [x] A repaint holds the row the reader is on, so a response landing under a topic above does not
  move the page.
- [x] An original in a language the reader filters out still shows, as a quote card does today.
- [x] A type keeps a topic when its original matches; More counts a post by its original.
- [x] The note, once per device, in Forum: "Forum now groups posts into topics. The old layout is
  Chirp." with a Dismiss button. `forage.note.topics` remembers it.
- [x] `js/main.js:331` sends only names the usage registry has.
**Call chain:** `renderBoard` → `topicsOf` → `topicNode` → `lensRow`.
**Wiring test:** `e2e/topics.workflow.mjs`: the owner's case; a quote inside a reply still shows; every
loaded post appears once; Video keeps a video topic with its text quote; liking the topic and a
response each hit the right post; an original already liked shows it, and a tap unlikes it, also
when `getPosts` failed; the reader's row does not move on More; "Hide for me" on an original leaves its quote as its own topic;
Chirp's rows equal the rows `4767dbd` drew for the fixture; the note appears, goes and stays gone.
**Write-set:** the files above, `css/app.css`, `AGENTS.md`, `README.md`, `docs/DEVICE-LOCAL.md`, the
accessibility and phone-fit journeys, and those that count rows: `mock-board`, `render-matrix`,
`phone-feed-edge`, `view-modes` (seen failing on the prototype), others as the full run shows.
**Risks:** Forum is the default, so every journey that opens a board meets topics. A failing
journey is read one at a time: its claim moves to Chirp only when it is about rows.
**Done when:** the approved Forum frames are what the build draws; all journeys pass.
**Validation:** broad; captures in the default, phpBB compact and Reddit skins, both sizes.

### Phase 6: Replies on a tap
**Goal:** "Show top replies · 270" opens the three best-liked replies in place.
**Changes:**
- [x] `test/lens-thread` cases first for `lens.topReplies(uri)`: best-liked first, at most three,
  hidden ones left out, one request; the ring opens as it does on a thread (`opensThreads`).
- [x] The button (Loading, then "See all 270 replies ›"; on failure the reason and Try again).
  Replies already on the board are not repeated. When nothing is left to show it says so and
  still links to the thread; a deleted post says it is gone and offers no retry.
- [x] Opened replies survive a repaint (More, a like, a sort) and a return from a thread, and are
  dropped when the mutes, blocks or ring change.
**Call chain:** `topicNode` button → `lens.topReplies` → `getPostThread` depth 1.
**Wiring test:** `e2e/topics.workflow.mjs`: no thread request before the tap and one after; opened
replies still there after More and after Back, and one opens its own thread; a failure offers Try again and recovers.
**Write-set:** `js/substrates/lens.js`, `js/ui/lens-views.js`, `css/app.css`, tests, `CHANGELOG.md`.
**Done when:** the journey passes. **Validation:** broad; a live read of one Discover topic
without an account, usage sharing off. **Then PR 2 lands.**

### Phase 7: Close-out
The forage documents land inside PR 2. Outcome summary, status here and in the two 2026-12-22 plans, the usage hand-off row, the
`MOCKS.md` row (a CroftC pull request), the worktree and branches removed, and for each surprise: which pass should have
caught it.

## Open Questions

None are the owner's. Answered 2026-12-23: replies on a tap; link cards are Text; "reposted by"
stays.

**Decided by agent, for the owner to override:**
- A GIF is Video. A post is typed by its own media, not by what it quotes, except in Forum, where
  the topic decides. (The intake's "a post with both shows under both" cannot arise: a Bluesky
  post carries one kind of media.)
- A reply stands under its parent when that is loaded, else under the top of its thread.
- On a phone the control row is two lines, as in the mock.
- On a person's page, Forum shows what they answered or quoted above their words.
- Gram has no seek bar; opening the post does.
- At Mutuals or Follows, Gram with All shows the board's posts; Photo and Video ask the people.
- Phase 0 is new work the review found; it goes first because the bugs are live.
- Chirp is not counted in the usage totals until the usage session's next change.

## Review Log

### Pass 1: Drafted — 2026-12-23
Probes, prototype and mock; three decisions walked and answered the same day.

### Pass 1: Gap-analysis step — 2026-12-23
Reverse search terms: `view-mode`, `clip-autoplay`, `media-posters`, `reel-plan`, `lens.reel`,
`renderBoard(`, `pagedBoard(`, `showsOnBoard`, `moreControl(`, `'clip'`, `'gram'`, `Clip`, in `js test
e2e scripts docs AGENTS.md README.md sw.js`; `feature_clip_view` in croft-stack. Base:
`origin/main` `4767dbd`.
**Found:** the data-server path throws on a third filter; a hashtag board queries again on any
toolbar change; two boards have no More, so the sentence cannot promise it; a reply that also
quotes lost its quote in the prototype; opened replies would vanish on a repaint; the README
names Clip; counting Chirp needs another repo's deploy.
**Concurrency:** no changes; map confirmed. No open pull requests; `usage-measurement` holds
a docs branch only.
**Changed:** two pull requests instead of three, with Clip leaving in the first; Chirp uncounted.
**Confirmed:** decision 2 against the published definitions; the bounded search exists.

### Pass 2: Independent review — 2026-12-23
Reviewers: three general-purpose agents, model opus, one per lens. Raw totals (blocker / revise /
confirmed): A 2/10/6, B 0/9/6, C 2/7/8.
**Found (merged):** an embedded quote lacks the reader's own state (A, C; the published
definition read again); a reel asks without end (A; reproduced); hide, like and reel-observer
bugs on `main` (A; reproduced); reel thread links (A; read); the alt-text setting keeps the black
box (B, C; read); the data servers lose cards, quotes and three quarters of a dense page (B, C;
read); replies are in the media filters (C); gallery embeds (C); strings, the ledger, the Clip
counter, mock frames, accessibility and phone-fit coverage (B; read); topic order, scroll
position, the reply ring rule (A); the close-out had no way to land (B).
**Dropped:** the note's words for a first-time visitor (A): the owner chose them.
**Changed:** phase 0 added; phase 3 rewritten smaller, which removes the third filter and with it
C's second blocker except for the dense page, fixed there; phases 1, 2, 4, 5 and 6 extended.
**Confirmed:** rollback, storage, cache keys, all boards through `shapeLensFeed`, usage guard.

### Pass 3: Quality Gates — 2026-12-23
Not a fresh context: the session that wrote the plan ran it. Deliverable: three landed pull
requests, observed on forage.fyi. Base `4767dbd`.
**TDD ordering:** each phase opens with its tests; phase 4 has no reader alone and lands with 5.
**Tests that can fail:** phase 0's each fail on `4767dbd`; requests are counted, ids compared as
sets; the already-liked original replaces "liking hits the right post", which a broken build
passed. **Observability:** failed reads keep the repo's `console.warn('forage: …')` form.
**Validation calibration:** captures in three skins for 2 and 5; live reads for 3 and 6.
**Concurrency honesty:** map confirmed; sequential. **Documentation:** each in its phase.
**Confirmed ready:** yes.

## Execution Log

### Phase 0 — 2026-12-23
Landed as #108 (`5dcd7f2`), live as `forage-v97` at 9:41 AM (UTC-6). Seven claims in
`e2e/board-actions.workflow.mjs`, each watched failing on `4767dbd` first.

### Phases 1 to 3 — 2026-12-23
Built from main's code, tests first; the prototype's product code was set aside (`e67bbae`).
Mock v3 shows the built Gram. Differences from the plan:
- **Found and fixed on the way.** When none of the first people asked had a photo, the board said
  "This source returned no posts" and hid More, with most of the ring still unasked. The dots under
  a set of pictures were 44 px white discs on every phone row, because the touch floor was painted.
- **Added to the frame:** the name of a link, a line for a quoted post, a shade behind the buttons
  (white numbers over a white picture measured under 4.5:1 without it).
- **YouTube's player is taken away with its frame**; it cannot be told to pause.
- **A data server's cursor** was probed before it was relied on: Bluesky's is the last key sent.
  Where a server's is not, the whole page is handed over, so nothing is skipped either way.
- The accessibility sweep runs its populations side by side (76 s to 31 s with Gram added).
- **Live, signed in, this branch served locally, receiver blocked, no writes:** Discover gave 27
  frames of four kinds; each type changed with no request; a video played muted and paused. At
  Follows, Photo and Video asked the 4 people with their filter and All asked nobody; with the beta
  on, both were read from data servers with no author-feed request, and no post came twice.

PR 1 landed as #109 (`e61931c`), live as `forage-v98` at 11:02 AM (UTC-6), after the owner saw mock v3.

### Phases 4 to 6 — 2026-12-23
Tests first. `js/topics.js`: 45 mutations, 43 caught; the two left change nothing (a tie between two
writes in the same millisecond, and an early return). Mock v4 shows the built Forum. Differences:
- **A like on one copy of a post is carried to its other copies** (`copiesAgree`). The plan did not
  see that a page fetched ahead can hold a copy from before the like.
- **Muted and hidden share one sentence on a quote card**, "hidden by your settings", so the card
  does not say which; a block keeps its own.
- **A reply with no thread attached** (a hashtag board's) stands under its parent when that is loaded.
- When the board already holds every reply a topic has, the link to the thread stands alone.
- `phone-feed-edge` found that a phone's even action row did not reach a row inside a topic. Fixed in
  the shared rule, and that journey now runs in Forum and in Chirp. Four row claims moved to Chirp.
- Holding the reader's row on More was removed in a copy to see its check fail: 514 px off.
- **Live, test account, receiver blocked, no writes:** Discover, 27 topics from one page, 2 with
  responses; Home, 28 topics from 37 rows shown, 4 with responses. No post came twice. One tap, one request.

## Outcome

Every decision of the owner's on formats and types is on forage.fyi with #110. Not done here, on purpose: counting that
Chirp was chosen (`TODO.md` § Small, another repo's deploy first). Plan 3, the ring, is not written.

**Surprises, and the pass that should have caught each:**
- A ring whose first few people have no photo said the source was empty: gap analysis, by asking what
  a board says when a wave is empty and more people are left.
- The dots under pictures were 44 px discs, live: no pass; the accessibility rule was checked for the
  size of the target and never for the look. `gram.workflow.mjs` now measures both.
- A page fetched ahead holds copies from before a like: independent review, which looked at embedded
  copies and not at when a copy was fetched.
- A phone rule written for rows directly in a card missed rows in a topic: known kind of risk; the
  journey the plan named caught it.

**Landing, 2026-12-23.** Main moved during CI (#111, a hashtag by name in a mix, which took v99), so this is
`forage-v100`. Three test faults were found on the way, none in the site: the skin sweep ran four browsers
at once and one page stalled on the CI runner (cause not proven, back to three); `mock-refresh` pressed a
row that was off the screen, so on a busy machine the place it came back to was the top, on main as
often as here; `mock-thread` measured a button between two redraws.

## Next pass

Execution. Plan: this file. Worktree: `/Users/cpettet/git/chasemp/CroftC/worktrees/video-review/forage`.
Phase 0 on `claude/video-review-live-fixes` from `origin/main`; then this branch, rebased. Commit OK:
local commits, pushes and pull requests; merges when CI is green. The owner sees mock v3 before
PR 1 lands.
