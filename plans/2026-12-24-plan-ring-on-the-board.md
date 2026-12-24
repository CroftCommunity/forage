# Plan 3: the ring on the board, filtering every board

date: 2026-12-24
**Status:** DONE. The owner approved mock v2 on 2026-12-24; landed the same day as #123 and live (`b1f2336`).
repo: `CroftCommunity/forage` · base: `main` @ `2bd9bd3` · branch: `claude/ring-redesign`
intake: `plans/2026-12-22-plan-video-review-changes.md` (F18; § The ring (Plan 3))
drawing: `plans/mocks/ring-directions.html` v1, direction A

## Problem Statement

A reader sets the ring to Follows, opens Discover, and nothing changes: feeds ignore the ring unless
a switch on the account page is found. Hashtag boards are filtered, and do not say so. The control is in the drawer, so on a phone
the board does not say a ring exists. Where the ring does work, it hides a post that somebody the
reader follows passed on, because it asks only who wrote it. The owner wants "a view of content…
how much of the world would I be looking to intake".

## Decided (owner; his words are in the intake)

1. The ring filters every board, feeds and hashtags included.
2. A post somebody in the ring shared counts: a repost shows it, marked "reposted by"; a quote makes
   it the topic in Forum, with the quote under it. At Mutuals the sharer must be a mutual. Blocks,
   mutes, muted words and labels still apply.
3. Drawing A: Mutuals / Follows / World sits above the board's name, and a line above the posts says
   "Follows · 3 of the 9 topics here", with **Show World** beside it.
4. Standing from before: World is the default and is always offered; signed out the control is drawn
   with only World live (2026-09-03); a thread has a control of its own for that thread alone; replies
   from outside the ring show under a post from inside it (2026-09-04); in Gram on Photo or Video, a
   ring's people are the source (2026-09-14, D1 (a)).

**Earlier decisions this reverses**, named so the owner can weigh them on the mock:

- 2026-09-04: "if I go directly to a feed I'm looking to see that feed unedited" (now decision 1).
- 2026-09-04: the one hole in the ring opens threads, "never posts, and never a board" (now decision 2).
- 2026-09-03: the control sits "in the left side bar at the top" (now decision 3).
- 2026-12-22, intake 9: a change of ring pops up "Showing: Follows". The line now says it.
- 2026-09-03: the ring never announces what it hid. The line counts it.

## Approach

Alice's ring is on Follows and she opens Discover. The page arrives whole. The board draws the posts
her follows wrote, passed on, quoted or answered, and says "Follows · 3 of the 9 topics here". She
taps World and the other six are there at once, because they were loaded all along.

1. **A board's ring is asked when the board is drawn**, as its type and language are. A shaped page
   keeps every post that blocks, mutes and labels allow. Threads are still filtered as they are shaped.
2. **One rule:** a post is in the ring when the ring has its author or somebody who reposted it. The lens
   remembers who reposted what from every page it reads, so it does not matter which copy of a post
   a mix, a refresh or a page of More kept. A muted or blocked sharer does not count.
3. **Forum groups first, then asks.** Topics are made from everything loaded; a topic stays when a post of
   it is in the ring, and strangers' responses under it are left out. So N is never above M.
4. **The bar and the line** replace the drawer's control and the word in the toolbar. A change of ring
   redraws the board that is there. It does not rebuild the page, so nothing is fetched and the
   keyboard stays where it was.
5. **The ring has a state**: ready, reading or failed. The board says which.
6. **The exemption goes**: its switch, its stored key and its code.
7. **A post reached from a board opens**: a thread asks the same rule of its top, and its repliers and
   quoters count.

## Reasoning

- **Drawn, not fetched, because of the count.** "3 of the 9" needs the nine. The posts the ring hides
  are thrown away while the page is shaped today, and a bare number of them would be wrong: posts are
  not topics, and language and type narrow what is left. It also makes a tap instant after the first
  read of the follow list, where today every change asks the network for the board again.
- **More keeps its promise.** `boardBuffer.fill` already counts only posts that can be shown and stops
  after four pages with "Found N — look further?". The ring joins that test.
- **A reply counts like a quote, in Forum.** The owner's rule for Forum is that replies and quotes fold
  under the original. In Chirp a reply is its own row, as now.
- **Order: language, type, time window, then ring**, both numbers taken after the window. The hashtag
  statistics, the language count and the type message are given only what the ring lets through.
- **Rejected: keep the exemption switch, turned the other way.** The owner said every board, there is no
  backwards compatibility before 1.0, and two settings for one question is what hid this for months.
- **Rejected: a bar that sticks while scrolling.** It would cost a row of every screen on a phone.
- **Gram on Photo or Video:** a feed or hashtag shows its own posts, through the ring, so Discover stays
  Discover and a stranger's photo a follow reposted is there. Following and mixes keep the people reel
  they have today, with its own line ("From 11 people you follow") instead of the count.
- **While the follow list is being read the board waits** under a line saying so, as it already waits for
  the account's mutes. Showing strangers and then pulling them away is worse. World does not wait.
- **On a tap that fails, the ring goes back** and says why, as today. "Shows everyone" is said only at
  sign-in, when no ring was ever in force.
- **Follows reads only the follow list.** Today it also reads every follower first, page by page.
- **A profile follows the same rule.** Opening a stranger's page at Follows already shows no posts, and
  says "Nothing here yet", which is untrue. It will say "none of the 30 posts here" with Show World
  beside it. Leaving profiles whole would be an exemption the owner has not made.

## Verified Assumptions

Read on the base commit, 2026-12-24, and checked again by the reviewers.

- Every board's posts pass through `shapeLensFeed` (feeds, mixes, the people reel, hashtags, profiles,
  `deepen`), and are drawn by `renderBoard`. `shapeLensPost` alone serves threads, top replies and the hashtag
  finder's search. `js/trending-tags.js` reads feeds and draws none: it stays whole.
- `outsideRing` tests `post.author.did` alone. `reason.by` has the reposter's id and handle on
  `#reasonRepost`; `#reasonPin` has no `by`.
- **Reposts are rare on feeds.** 299 Discover posts read signed out on 2026-12-24 had none, and hashtag results
  never name a reposter. Sharing by repost shows on Following and on mixes that include it; on feeds the ring
  matches authors, quoters and repliers.
- `lens.mix`, `deepen`, the pager and the refresh check each keep one copy of a post, and can drop the one that
  names the reposter.
- `applyScope` writes whatever lands last: a slow Follows then World leaves the filter on under a control that
  says World. Reproduced against `createLens`. Live today on mixes and Following.
- Hashtag and profile views keep no record and fetch on every render.
- `filteredBy` puts the ring in a board's cache key, so a change of ring refetches. Replies opened under a topic
  use the same stamp and still need the ring in it.
- `topicsOf` joins a reply to its parent when that is loaded, else to an original that search results never carry.
- Following somebody does not change the ring until a reload.
- **Not measured:** how much of Discover a real reader's follows account for. Risk: a feed can look bare. The line
  says how many there are, and World is one tap.

## Documentation Impact

- `docs/DEVICE-LOCAL.md`: `forage.ringexempt` goes, three rows point at it; with the key, because a unit test
  compares them. Phase 4. `README.md` (the ring pill in the left nav) and `AGENTS.md` (mixes, Gram's source, what
  judges an original): Phase 3. The usage-measurement branch edits both, so expect conflicts.
- The account page's two ring paragraphs, which say nothing outside the ring is ever shown: Phase 4.
- `CHANGELOG.md` and the intake's Status: Phase 5. `CroftC/.claude/MOCKS.md`: a row, by its own pull request.

## Delivery shape

One pull request, merged with a merge commit once the owner has approved the mock and every check is green.
Gates: `npm test`, `npm run conformance`, `npm run reference-gate`, `npm run workflows`,
`npm run workflows:built`, `npm run build-gate`. No new module, so `SHELL` is unchanged; `CACHE` takes the
next free number at merge. The usage-measurement session is changing the harness and the Pages source
(claim `forage--pages-source.md`): bring main in before the gates, and take a claim for the merge.
Rollback is a revert; the only stored value touched is one that is no longer read.

## Concurrency Map

All phases sequential: each reads what the one before wrote in `js/ui/lens-views.js`.

## Phases

### Phase 1: The rule, and pages that keep everything

- [x] `js/rings.js` `inRing`; `js/topics.js` `ringTopics`: keep a topic with a post in the ring, drop strangers' responses,
  hang a kept response under the nearest one drawn.
- [x] `js/substrates/lens.js`: `shapeLensFeed` without the ring; reposters remembered; `lens.inRing(post)`; `applyScope`
  never overwritten by an older read; Follows reads follows only; a follow or unfollow changes the ring; the exemption
  gone; the hashtag finder unfiltered.
- [x] `js/ui/lens-views.js`: `renderBoard`, More's test, the refresh count and the look-ahead (one page under a ring) ask it.

**Tests first:** author in and out; World; empty ring; shared by a member, a non-member, a muted member; the plain copy
first and the repost first; Follows slow then World; two follows answering one stranger, search-shaped and with a root
that is gone (one topic each time); no follower request for Follows. `lens-mix` and `lens-ring-filter` change with the rule.
**Wiring test:** `ring-change`: Discover at Follows. **Done when:** Follows on Discover draws only what follows wrote,
shared, quoted or answered, and hidden posts reach no count or statistic.

### Phase 2: The bar, the line and the state

- [x] `js/ui/lens-views.js`: `boardRing` on the feed board, mix, hashtag and profile. "Follows · 3 of the 9 topics here",
  "none of the 9", "all 9"; posts outside Forum; **Show World**. No line at World or over a people reel. Reading: "Finding the
  people you follow…". Failed at sign-in: "Could not read who you follow, so this shows everyone", **Try again**.
- [x] `js/main.js`: a change of ring redraws the board there; World does not wait its turn; the pop-up on success goes.
  `js/ui/nav.js`: the drawer's control goes. `css/app.css`: the bar.

**Tests first:** units for the words at 0, 1, some, all. Journeys: the line, Show World and the count after Hide for me;
`getFeed`, `searchPosts` and `getAuthorFeed` not asked again after a tap; slow, failing and retried follow lists; focus
after an arrow key; signed out only World is live; 320, 360 and 390 with four stops and compact rows; the skins and
the accessibility sweep. **Wiring test:** `ring-change`, `guest-surface`, `nav`, `mobile-fit`.
**Done when:** on a phone the ring is changed, read and undone without the drawer.

### Phase 3: A post reached from a board opens

- [x] `js/substrates/lens.js` `thread` and `topReplies`: the top is in when its author, a reposter the lens remembers, or
  anyone in the ring who quoted or answered it is.

**Tests first:** each of those ways in; at Mutuals a follow who is not one opens nothing; a pasted link to a stranger's post
nobody shared still says "Outside your ring" (`share-target`). **Wiring test:** tap a reposted post on Following at Follows and
read its replies. **Risk:** a repost is remembered only by the page that saw it, so a new tab or a reload of that thread says
"Outside your ring", with the control that opens it.

### Phase 4: The switch goes

- [x] `js/ring-scope.js`, the account page, `docs/DEVICE-LOCAL.md`, `tools/build-gate.mjs` (it looks for the key), the capture
  script's two uses. **Test:** `forage.ringexempt = '1'` on a device changes nothing. **Wiring test:** `ring-universe`.

**Outcome, Phases 1 to 4 (2026-12-24).** `npm test` 1299, conformance 86, reference-gate 3, build-gate 19, journeys 53 run and 0 failed
(8 live-only skipped), on the source and on the bundle. 31 hand-run mutants of the rule, the state and the thread, all caught; nine were
not at first and have tests now. Differs from the plan: a guest's board says why the other stops are off, because the drawer's
note went with the control; `topicReplies` treats a topic on a board as in the ring; the line for one hidden topic reads "the one topic
here is hidden".

**After mock v1 (owner, 2026-12-24):** "center it at the top and maybe we could give it a bit more width and integrate the visual UI with
the other control elements". The bar is centred, 560px (was 420), as tall and lettered as the sort control, and the chosen stop has
the brand fill, not clay. `.ringseg` is shared, so a thread's bar and a mix's weight dial changed with it. Mock v2.

### Phase 5: Mock, approval, landing

- [x] `plans/mocks/ring.html` v1 from `scripts/mock-snaps.mjs`, Current beside Proposed, phone and desktop: Discover at World,
  Follows and none; a repost and a quote; a mix; a hashtag; a profile outside the ring; signed out; reading and failed;
  Gram. It opens with the reversals above.
- [x] The owner approves. Then changelog, `CACHE`, gates, merge, live check with sharing off, MOCKS row, clean up.

**Outcome, Phase 5 (2026-12-24).** `CACHE` v105. Merging #121 turned up a fault of this branch: a ring that landed before the posts
drew an empty reel off the page, and Gram then took the reader to be on it already and did not scroll to the first frame. Fixed, with two
journeys. **Live check** (forage.fyi, the test account, tally blocked, nothing written): the bar is centred on every board, 560px on a
desktop; a ring change asked the network for no posts. At Follows the test account kept 0 of 26 topics on Discover, 7 of 7 on
Following, 6 of 29 in Home and 0 of 30 on #foraging. It follows few people; for a reader like that a feed at Follows is empty, and says so.

## Open Questions

None blocks the build. Decided by agent, for the owner to override on the mock:

1. A reply by somebody in the ring puts its topic on a Forum board, as a quote does.
2. A profile follows the ring and says so, rather than being left whole.
3. The "ignore my ring" switch is removed, not turned the other way.
4. The control leaves the drawer, so pages without a board do not have it.
5. Discover in Gram stays Discover, through the ring.
6. Signed out, a line on the board says "Sign in to see only the people you follow."

## Review Log

### Pass 1: Gap-analysis step — 2026-12-24
Reverse search over js, css, skins, test, e2e, scripts, docs for the exemption, the control and the ring's keys. It left out
`tools/`, `README.md` and `AGENTS.md`, which Pass 2 found.
**Found:** the mix discards the copy that names the sharer; a shared post would open on "Outside your ring"; the sign-in
failure is silent; the refresh count would announce hidden posts.

### Pass 2: Independent review — 2026-12-24
Three general-purpose reviewers on opus. A: 2 blockers, 11 to revise. B: 9 to revise. C: 8 to revise.
**Found (merged):** the late read that filters under World; the two states that could never show; "no second fetch" untrue for
hashtags and profiles; N above M; copies lost in four more places; hidden posts in statistics; reversals not named; the account
page's words; three documents and two tests missed; Gram contradicting decision 2; reposts almost absent on feeds.
**Changed:** the lens remembers reposters instead of merging copies; topics are grouped before the ring is asked; the board is
redrawn in place; the ring has a state; Gram on a feed stays the feed.
**Dropped:** none.
**Confirmed:** every board draws through `renderBoard`; More and Back are safe with the ring out of the cache key; no usage name
is affected; no skin names the control.

### Pass 3: Quality Gates — 2026-12-24
Not a fresh context: the author ran it. Deliverable: a ring you can set, read and undo on every board, seen on the mock and then
live. Every phase starts from named failing tests and has a journey through the page. The rule and `ringTopics` get a hand-run
mutation pass before Phase 1 closes. A failed read is logged and shown. **Confirmed ready:** yes.
