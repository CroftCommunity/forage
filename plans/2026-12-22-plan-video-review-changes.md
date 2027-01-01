# Plan: what six phone recordings asked for — sign-in, modes, More, naming

date: 2026-12-22
**Status:** INTAKE — decisions walked 2026-12-22 (ten, § Decisions made). This file is the
shared record three plans cite: the findings (F1–F18), the evidence, and the owner's
decisions. It is not itself executed. Plan 1 (fixes and tidying,
`plans/2026-12-22-plan-video-fixes-and-tidying.md`) and Plan 2 (formats and types,
`plans/2026-12-23-plan-formats-and-types.md`) are DONE, 2026-12-23. Plan 3 (the ring, F18) is
not written.
repo: `CroftCommunity/forage`
next round: `plans/2027-01-01-plan-video-review-forum-compact-gram.md` (three recordings of 2026-12-30; G1 to G11, O1 to O5; done 2027-01-01).
baseline: `main` @ `a11eae5`
branch: `claude/video-review`

## Problem Statement

The owner used forage.fyi on his phone for ten minutes on 2026-12-22 and recorded the
screen while talking (six recordings, 18 s to 3 min, 9 min in all, plus one screenshot).
He was on the released site, light and dark, signed out and signed in as
`chase523.bsky.social`.

Three kinds of thing came out of it:

- **Things that are broken.** He signs in from the Trending page and lands on "Unknown
  feed". He opens Following and gets "Lens fetch failed … HTTP 400". He taps More and
  nothing visibly happens.
- **Things that are named or shaped wrong.** "Forum" mode shows a quote-post as its own
  row, which is what a microblog does; he expects a forum to show the original as the
  topic and everything said about it underneath. "Jumpstart" has to be explained every
  time. "Clip" is a filter that finds almost nothing.
- **Things he wants designed.** Gram should look like a picture-and-video app (full-bleed
  media, words and buttons laid over it). The ring chooser (Mutuals · Follows · World)
  is a good idea whose display and behaviour he does not yet like.

## Evidence

The recordings are in the shared checkout at `forage/debug/Photos-1-001/` (untracked).
Each was unpacked with vid2claude into a bundle — narration with timestamps, plus
screenshots — at `forage/debug/bundles/<recording>/` (untracked; 460 frames, 145 MB, so
not committed). Frame citations below are `R<n> mm:ss`, the recording's own clock, which
is burned into every frame's status bar.

| # | Recording | Length | What it covers |
|---|---|---|---|
| R1 | `screen-20261222-092401` | 0:18 | Sign in from Trending → "Unknown feed" |
| R2 | `screen-20261222-092538` | 0:54 | Drawer and ring chooser; what Forum mode should be |
| R3 | `screen-20261222-092846` | 1:37 | Sign out; the bottom sign-in panel; "Chirp" |
| R4 | `screen-20261222-093046` | 1:32 | Gram mode against a reference app |
| R5 | `screen-20261222-093433` | 3:06 | Drop Clip; More; the loaded-posts counter; failing feeds; the ring |
| R6 | `screen-20261222-093856` | 1:49 | More again; jumpstarts; trending at the bottom |

Two stretches of narration were lost by the transcriber and are **not** recovered:
R5 about 0:58–1:05 (the start of the sentence that ends "…for a very Reddit-like
experience"), and nothing else of substance. R6's last sentence was recovered by
transcribing that stretch alone. Where a quote below matters, the words are the owner's
as transcribed; machine transcription garbles names ("clip mode… gram mode").

## What the recordings ask for

### Broken

| # | Finding | Evidence | First place to look |
|---|---|---|---|
| F1 | **Sign-in from Trending returns to "Unknown feed".** Top-right Sign in on `/trending`, authorize at bsky.social, land on `/f/trend-dfcf36…` with "This link is missing the feed's creator". He never opened that feed in the recording. | R1 0:00–0:16 | Where sign-in returns to (`js/last-board.js`, the OAuth return in `js/auth/`). Unverified guess: it restores the last board visited rather than the page he left. |
| F2 | **A trending feed's link does not survive a reload.** `/f/trend-<id>` only resolves while the page that listed it is in memory. F1 lands on one; so would a shared link or a refresh. | R1 0:13; R2 0:00–0:17 | `js/ui/lens-views.js:3876` (the `trend-` slug), `:1273` (the empty state) |
| F3 | **Following fails: "Lens fetch failed — app.bsky.feed.getTimeline failed HTTP 400".** "That's been happening." | R5 2:04–2:10 | The Following board's fetch; capture the 400's body before naming a cause |
| F4 | **Mutuals fails with HTTP 502** on `/f/@bsky.app/m…`. | R5 2:16–2:58 | Same; a 502 is upstream, so first learn whether it is ours to fix or ours to explain |
| F5 | **More gives no sign it was tapped, and loads uneven amounts.** One tap: nothing for seconds, then content. "I just don't understand when it loads 10 and when it loads 50, and then they loaded everything, there's no more." In Clip mode a tap on More put him back at the top of Home. | R6 0:00–0:12, ~1:25–1:40; R5 0:17–0:25 | The board's More handler; `js/ui/reel.js` for the Clip case |
| F6 | **Gram shows a black box with the alt text over it** for some picture posts (MTG Price Watch; a later post with no picture at all in view). | R4 0:23–0:30; R5 0:00 | `js/ui/reel.js`, `js/pictures.js`. Not narrated — seen in the frames, so confirm it is a defect before planning it |

### Named or shaped wrong

| # | Finding | Evidence |
|---|---|---|
| F7 | **Forum mode should thread like a forum.** Today a quote-post is its own row with the original boxed inside it. He wants the original to be the topic and quotes, reposts and replies to "flow into the one forum kind of thread" — what **open the original** already shows. "I think that it should be much more like Reddit, where you wouldn't even see this post as its own post." | R2 0:17–0:50; R5 1:00–1:17 |
| F8 | **Today's row layout gets its own mode, called "Chirp".** "The way it looks now effectively is like a microblog… maybe we just call that chirp mode. It's the same data, just different flows, presentations." | R3 0:59–1:30; R5 1:17–1:30 |
| F9 | **Remove Clip.** "I think I just want to get rid of clips and make it just gram mode." Clip was meant to be short-video-app-like, "but we don't have the same types of videos… so it's not much of a useful filter." | R5 0:00–0:06, 1:46–1:57 |
| F10 | **Rename "jumpstart" back to "starter pack".** "It's just too confusing if we have to explain it. Let's just go back to starter pack branding." Reverses `docs/NAMING.md` § Jumpstart (2026-09-04); touches the `/jumpstarts` and `/j/…` routes and the feed index. | R6 0:34–0:46 |
| F11 | **Popular jumpstarts is "always the same ones", and not English-only.** His content language is English; the list shows 真剣な人たち. | R6 0:46–1:00; every board's foot |
| F12 | **Take the jumpstarts panel off the bottom of every board; keep Trending there.** "I do like the trending at the bottom… I think we should remove the jumpstarts from the bottom. It's kind of the default bottom as well." | R6 1:00–1:45 |
| F13 | **The bottom "Sign in with Bluesky" panel demands a handle first.** Tapping it empty gives "Enter your handle". The top-right button asks for nothing and goes to Bluesky's own page, where his password manager fills everything in. Keep the panel; make its Bluesky button behave like the top-right one. A handle is only needed for another provider. | R3 0:12–0:52 |
| F14 | **"34 clips of 587 loaded posts" reads as debug output.** "I don't think we need to see that in normal mode." | R5 0:26–0:35 |
| F15 | **More should be centred and more prominent; not infinite scroll; how many posts load should be a preference on the account page.** | R6 0:15–0:34 |

### To design

| # | Finding | Evidence |
|---|---|---|
| F16 | **Gram should look like a picture-and-video app**: media fills the screen, author, caption and actions are laid over it. Today it is a card with the words under the picture. It should include video. | R4 0:00–1:31 (the last 15 s show the reference app) |
| F17 | **Telling pictures from video.** Maybe "Gram" and "Gram video"; maybe a mix that is video-only, decided "at the mixes layer". He is not sure. | R4 0:43–1:00; R5 1:30–1:41 |
| F18 | **The ring chooser.** He likes "the little chooser bar for the rings" but "the interface as it is just isn't quite working", and "I don't love how the ring is displayed and changed here, or even what it does necessarily yet." What he means it to be: "how much of the world would I be looking to… intake" — everything, or only what relates to his follows, or only mutuals. | R2 0:05–0:17; R5 2:10–2:50 |

### Working as he wants (do not regress)

- Trending at the foot of a board, and choosing a topic from it (R6 1:00–1:15).
- Switching mode per board from the top bar (R6 1:07–1:15: "I do like the ability to do that").
- **open the original** and the thread it opens (R2 0:34–0:50).
- The top-right Sign in → Bluesky's page → authorize (R1, R3).

## Approach

Rough, and in the order the risk suggests rather than the order he spoke:

1. **Decision walk first.** F7–F12 and F15–F18 are decisions before they are code; several
   reverse things written down (the three-mode set in `js/view-mode.js`, the Jumpstart
   naming). Walk them one at a time (§ below) and record each where it is kept.
2. **Phase A — the broken things (F1–F6).** Independent of every decision. Each starts with
   a reproduction on the released site and the captured failure, then a failing test.
   F3 and F4 need the response body before anyone names a cause.
3. **Phase B — small and decided-by-then (F10–F15).** Renames, removals, the counter, the
   sign-in panel, More's placement and feedback, the page-size preference. F13 changes a
   sign-in surface, which is a workspace pattern (`croft-pwa/docs/DESIGN.md`), so it is
   read against that doc before it is built.
4. **Phase C — the mode set (F8, F9).** Add Chirp as the name for today's rows; retire
   Clip. Mostly naming and a migration of the stored default.
5. **Phase D — Forum as topics (F7).** The largest piece: a board in Forum mode groups
   posts by the post they are about. Needs a mock (Current beside Proposed, captured from
   the engine — `MOCKS.md`) and a decision on what a repost with no comment is.
6. **Phase E — Gram (F16, F17), then the ring (F18).** Both mock-first. The ring has the
   least-specified ask, so it goes last and may fall out into its own plan.

Whether this stays one plan or splits (A+B+C as one, D, E, the ring each their own) is a
Pass 1 question. A and B could ship this week; D and E cannot.

## Reasoning

- **Broken before reshaped**, because F1 and F3 are what a new visitor hits in the first
  minute (sign in, open Following) and neither waits on a decision.
- **Chirp before Forum-as-topics**, because renaming today's layout frees the word "Forum"
  to mean the new thing; doing it the other way round ships a Forum mode that changes
  under people with no way back to the rows they had.
- **Mocks before D and E**, because every one of F7, F16 and F18 was described by pointing
  at another product. A pointed-at product is a direction, not a spec; the mock is where
  "like that" becomes a frame he can approve. The reference app's layout is a pattern to
  learn from, not a look to copy.
- **The ring last**, because he said twice that he does not yet know what he wants from it.
- **Nothing here is measured yet.** Every "first place to look" is a reading of the code
  from a grep, not a traced cause. F1's and F6's explanations in particular are guesses.

## Decisions the owner had to make

Walked one per message 2026-12-22; the answers are in § Decisions made.

1. **The mode set.** Forum (topics) · Chirp (today's rows) · Gram — and is Clip removed
   outright or folded into Gram?
2. **What Forum mode groups.** Quotes and replies under the original, certainly. A bare
   repost: a response, a bump, or nothing?
3. **What the default mode is** once Forum changes meaning — the new Forum, or Chirp (what
   everyone has today under the name Forum)?
4. **Pictures and video in Gram** — one mode with both, two modes, or a filter on the mix.
5. **Starter pack rename** — the word only, or the routes too (`/jumpstarts`, `/j/…`), and
   do old links keep working?
6. **The foot of a board** — Trending only, or Trending plus something else where
   jumpstarts were?
7. **More** — a fixed page size he can change on the account page; what the default is.
8. **The loaded-posts counter** — gone, or kept behind the dev bar.
9. **The ring** — what he wants it to do, before how it looks. Likely its own session.
10. **One plan or several.**

## Decisions made (the walk, 2026-12-22)

1. **The mode set — Forum · Chirp · Gram; Clip removed outright.** (Owner: "A".) Chirp is
   today's row layout renamed. Forum becomes the topic view (decision 2). A saved default
   of Clip moves to Gram. The rename to Chirp ships at the same moment as the new Forum,
   so no mode changes meaning under a reader.

2. **What Forum groups — replies and quotes fold under the original; a bare repost is
   counted, like a heart, and is never a row or a response.** (Owner: "a bare repost to my
   mind is basically the equivalent of a 'like/heart' so let's count it… I think mostly
   A".) He asked how lineage is kept when someone comments on a bare repost. Answer given,
   **to verify in Pass 1 against the published `app.bsky.feed.post` definition**: a repost
   is not a post, a reply attaches to the original, and which repost the replier saw is
   recorded nowhere — so no "meta repost" type is needed. Lineage is real for quotes: a
   quote is a response under the topic and replies to the quote nest under it. That nested
   shape is what the mock draws. Engineering choice, his to override: a quote whose
   original is not in the feed shows the topic from the embedded copy first; fetching the
   original is decided after measuring how common that is.

3. **The default mode — the new Forum (topics).** (Owner: "A".) The stored default keeps
   the name `forum`, so a device that never chose lands in topics. First visit after the
   change shows a one-line dismissible note: Forum now groups posts into topics; the old
   layout is Chirp.

4. **Pictures and video — FORMAT and TYPE are separate.** (Owner: "we could separate
   format (forum, chirp, gram) and type (photo, video, text) and basically make the same
   filtering possible across all".) Format is the top-bar chooser. Type is one filter —
   All · Text · Photo · Video — on every board in every format, in the board's control
   row, device-side, nothing stored on the mix. Defaults set by the session, his to
   override, to be shown in the mock: a text post in Gram is a full-screen text card; a
   link-preview post with no picture is Text; a GIF is Video; a post with both shows under
   both. The filter sees loaded posts only, and says so. A type filter saved on a mix is a
   possible follow-up, not this plan.

5. **Starter pack rename — everything, no backwards compatibility.** (Owner: "C, no
   backwards compat here needed".) Labels, routes, code names and the index file's fields
   all say starter pack. `/jumpstarts` and `/j/…` do not forward; an index in the old
   field shape is not read (Forage's own is regenerated in the same change; a pasted,
   self-hosted or account-saved index must be regenerated). The lexicon files do not carry
   the word (checked 2026-12-22). 57 tracked files use it. Session default, his to
   override: past plans, changelog history and the ledger are left as written.
   `docs/NAMING.md` § Jumpstart is superseded and says so.
   **Corrected 2026-12-22 (Plan 1, Pass 2):** "the ledger left as written" does not cover
   `ledger/divergence.js`, which is runtime code shown at `/frontiers`; it is renamed.

6. **The foot of a board — Trending only.** (Owner: "A".) The starter-pack panel leaves
   every board; starter packs stay reachable from the drawer's browse link. The browse
   page's list is fixed as its own item (honours content languages; not the identical
   eight every time). Noted for later, not this plan: show starter packs at the foot only
   to an account that follows almost nobody.

7. **More — a fixed count chosen on the account page (10 · 25 · 50, default 25), and it
   works ahead.** (Owner: "A nd fine but it should be prefetching and working ahead I
   think".) A tap always adds that many, or fewer only when the board has run out; the
   button is centred, full-width, labelled with the count, shows loading at once, and
   says when there is no more. First load stays a separate number for now. Working ahead,
   bounds set by the session and his to override: one page ahead, fetched after each page
   is shown; not at all when the reader's device asks to save data. With a type filter on,
   the count means matching posts; the search for them is bounded and shows progress. The
   uneven-amounts explanation (up to 30 per source across 15 sources, then filtered) is
   a reading of `js/substrates/lens.js`, **not yet traced** — Phase A traces it.

8. **The loaded-posts counter — gone from the normal view.** (Owner: "A".) No line over
   the media. When a type filter matches fewer than a screenful, one plain sentence under
   the posts says how many were found and that More looks further. The raw numbers move
   to the developer bar (`js/devbar.js`).
   **Corrected 2026-12-22 (Plan 1, Q6, owner: "A"):** the developer bar is sandbox-only
   and cannot take a line, so the numbers stay on the reel as hidden attributes instead.

9. **The ring — small fixes here; the redesign is its own plan.** (Owner: "A".) Here:
   tapping a stop visibly reloads the board and confirms the ring; a board shows which
   ring is on without opening the drawer; the ring stop "Mutuals" and the feed "Mutuals"
   stop sharing a name in the same drawer. Seen in the frames, not narrated: in R5 he
   tapped all three stops on a board that had already failed, and nothing changed. What
   the ring is for gets its own session, starting from drawn alternatives.

10. **Three plans.** (Owner: "A".) Plan 1 — fixes and tidying: F1–F5, F10–F15, the three
    ring fixes; no mocks; the starter pack rename is its own phase and its own pull
    request. Plan 2 — formats and types: F6–F9, F16, F17 and the type filter; mock first.
    Plan 3 — the ring's redesign (F18); opens with drawn alternatives. Each cites this
    file rather than repeating it.

### The ring (Plan 3), walked from 2026-12-23

**Status: done.** `plans/2026-12-24-plan-ring-on-the-board.md`, landed 2026-12-24 as #123.

Drawn directions: `plans/mocks/ring-directions.html`.

- **3a. What it filters — every board, feeds and hashtags included.** (Owner: "Agree on ring
  filter outcomes", to the recommended yes.) This reverses the 2026-09-03 default, under
  which feeds and hashtags are exempt (`exemptsFeeds()` in `js/ring-scope.js`), so that
  Mutuals on Discover changes nothing. World stays the default ring, so a reader who has
  never moved it sees no change.
- **3b. A stranger's post counts when someone in the ring shares it.** (Owner: "And A".) A
  repost shows the post, marked "reposted by" that person; a quote makes the stranger's post
  the topic in Forum, with the quote under it. The sharer has to be in the ring that is on: at
  Mutuals, a mutual. Blocks, mutes, muted words and labels still apply. Until now
  `outsideRing` (`js/substrates/lens.js`) asked only who wrote the post, so a repost was
  hidden and a quote was listed as the quoter's own topic.
- **3c. How it looks: drawing A, the bar on the board.** (Owner: "A".) Mutuals / Follows /
  World sits above the board's name; a line above the posts says what the ring did ("Follows ·
  3 of the 9 topics here") with **Show World** beside it.

### Decided by the session, for the owner to override

- A quote whose original is not in the feed shows the topic from the embedded copy;
  fetching the original waits on a measurement (decision 2).
- Type-filter classification: link-preview with no picture is Text; a GIF is Video; a post
  with both pictures and video shows under both; a text post in Gram is a full-screen text
  card (decision 4).
- The type filter sits in the board's control row, is device-side, and is not saved on a
  mix (decision 4).
- The rename leaves past plans, changelog history and the ledger as written (decision 5).
- Working ahead is one page, and off when the device asks to save data (decision 7).
- The Chirp rename ships in the same release as the new Forum (decision 1).
- F6 (the black box with alt text in Gram) goes to Plan 2, since Gram is rebuilt there;
  if it turns out to be a one-line defect it moves to Plan 1.

## Not in this plan

- vid2claude's own changes (a terminal path, slow frame capture, narration dropped after a
  silence). They live in `chasemp/vid2claude`; this plan only consumed the tool.
