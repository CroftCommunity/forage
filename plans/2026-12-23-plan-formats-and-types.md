# Plan 2: formats and types — Forum as topics, Chirp, Gram, and one type filter

date: 2026-12-23
**Status:** PASS 1 DRAFTED; the mock (`plans/mocks/formats.html` v1) is waiting on the owner.
Phases are not final until its open decisions are answered; the gap-analysis step follows.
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

## Reasoning

- **Grouping what is loaded does not make a forum by itself.** Measured below: on Discover, 2
  topics in 197 held more than one loaded post. What changes the page is (a) turning a quote
  inside out, which needs only what the feed already sent, and (b) showing replies, which
  needs a request. So replies are part of this plan, and how they arrive is open question O1.
- **The original comes from the copy attached to the quote or reply**, not from a fetch. It
  carries the author, words, media and counts. It is judged by the reader's mutes, blocks,
  labels and ring like any post; if they hide it, the quote stands as its own topic.
- **Gram reuses the row.** The words and buttons over the picture are the same row the board
  draws, placed differently, so no action is added or lost (the promise `js/ui/reel.js` makes).
- **Rejected: a separate Gram video format.** Format and type were separated by the owner so
  that "Gram, only video" is one format with one filter.

## Verified Assumptions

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

- `AGENTS.md:177-190` (the three view modes), `docs/DEVICE-LOCAL.md:58-61` (`forage.view`,
  `forage.viewdefault`, `forage.clipautoplay`, `forage.media-posters`; new `forage.type`),
  `docs/adr/0006-beta-serves-content-from-data-servers.md` (names Clip), `CHANGELOG.md`,
  `CroftC/.claude/MOCKS.md` (a row for this mock; another repo).
- Files the change touches, by search for the view keys and names: `js/main.js`,
  `js/media-posters.js`, `js/reel-plan.js`, `js/substrates/lens.js`, `js/ui/lens-views.js`,
  `js/ui/reel.js`, `js/ui/views.js`, `js/usage/registry.js`, `js/view-mode.js`,
  `js/clip-autoplay.js`, `sw.js`, `scripts/mock-snaps.mjs`, their tests, and the journeys
  `view-modes`, `tagsub`, `usage`.

## Delivery shape

Three pull requests, merged with a merge commit when CI is green: types; Gram; then
Forum and Chirp together with Clip's removal, so no name changes meaning alone. Gates: `npm test`,
`npm run conformance`, `npm run reference-gate`, `npm run workflows`.
**Another repo:** `js/usage/registry.js:48-49` counts `feature_clip_view` and
`feature_gram_view`, and the usage receiver (croft-stack) holds its own copy of the list. A
Chirp count is refused there until that copy changes and is deployed. The usage-counting
session owns that repo's work today; coordinate before phase 5.

## Concurrency Map

All phases sequential: each edits `js/ui/lens-views.js`.

## Phases (draft; each is test-first and gets its full fields after the mock is approved)

The prototype on this branch (`aa01b14`..`7f3a0eb`) is `throwaway`: it exists for the
captures, breaks existing tests on purpose, and is not merged.

1. **The type filter.** `js/type-filter.js`, the control in the board's row and over Gram,
   More counts matching posts, and one sentence when few match. In Forum a topic matches when
   its original does (the prototype asks each post, which is wrong for a text quote of a video).
2. **Gram over the picture.** Full screen, the row laid over it, every type included, words as
   large text. F6 ends here: the caption goes, the ALT badge stays.
3. **Gram for a ring's people** (`lens.reel`) asks for all their posts, or the type chosen.
4. **Originals.** `shapeLensFeed` hands each quote and reply its original; `js/topics.js`.
5. **Forum as topics, Chirp, Clip gone.** The default, the saved Clip choice, the one-line
   note, the usage names.
6. **Replies on a topic** as O1 decides.
7. **Close-out.**

## Open Questions

- **O1 (BLOCKING phase 6): do replies wait for a tap or show already?** Mock § 2.
  Recommended: a tap.
- **O2 (PHASE-GATED, 1): is a link card with a picture Text or Photo?** The intake settled
  only cards with no picture (Text). Recommended: Text; on News, 172 of 198 posts are such
  cards and Photo would mean nothing.
- **O3 (PHASE-GATED, 5): a repost of a post nobody else brought.** The original is the topic;
  does "reposted by moss" still show above it as the reason it is there? Recommended: yes.

Decided by agent, for the owner to override: a GIF is Video; a reply sits under its parent
when that is loaded, else under the top of its thread; responses indent at most three levels; at phone
width the filter makes the control row two lines; Gram plays video muted, as Clip does now;
Gram shows the first two lines of the words.

## Review Log

- 2026-12-23: Pass 1 drafted, with probes and a prototype. Gap-analysis step not yet run.

## Next pass

Answer O1–O3 on the mock, revise it, finish the phase fields, run the gap-analysis step.
