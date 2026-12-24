# Plan 3: the ring on the board, filtering every board

date: 2026-12-24
**Status:** Pass 1 done. Next: independent review.
repo: `CroftCommunity/forage` · base: `main` @ `2bd9bd3` · branch: `claude/ring-redesign`
intake: `plans/2026-12-22-plan-video-review-changes.md` (F18; § The ring (Plan 3))
drawing: `plans/mocks/ring-directions.html` v1, direction A

## Problem Statement

A reader sets the ring to Follows, opens Discover, and nothing changes: feeds and hashtags ignore
the ring unless a switch on the account page is found. The control is in the drawer, so on a phone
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

## Approach

Alice's ring is on Follows and she opens Discover. The page arrives whole. The board draws the posts
her follows wrote, passed on, quoted or answered, and says "Follows · 3 of the 9 topics here". She
taps World and the other six are there at once, because they were loaded all along.

1. **A board's ring is applied when the board is drawn**, as its type and language are. A shaped page
   keeps every post that blocks, mutes and labels allow, and each says who shared it. Threads and
   search are still filtered as they are shaped.
2. **One rule, in `js/rings.js`:** a post is in the ring when the ring has its author, or somebody who
   reposted it. A topic is on the board when any post of it is.
3. **The bar and the line** replace the drawer's control and the word in the toolbar.
4. **The exemption goes**: its switch, its stored key and its code.
5. **A post reached from a board opens**: the thread asks the same rule, so a shared post is not met
   with "Outside your ring".

## Reasoning

- **Drawn, not fetched, because of the count.** "3 of the 9" needs the nine. The posts the ring hides
  are thrown away while the page is shaped today, and a bare number of them would be wrong: posts are
  not topics, and language and type narrow what is left. It also makes a tap instant after the first
  read of the follow list, where today every change asks the network for the board again.
- **More keeps its promise.** `boardBuffer.fill` already counts only posts that can be shown and stops
  after four pages with "Found N — look further?". The ring joins that test.
- **A reply counts like a quote, in Forum.** The owner's rule for Forum is that replies and quotes fold
  under the original. Without this, "3 of the 9 topics" could read "2 of the 1": two follows answering
  one stranger would be two topics under Follows and one under World. In Chirp a reply is its own row,
  as now.
- **Rejected: keep the exemption switch, turned the other way.** The owner said every board, there is no
  backwards compatibility before 1.0, and two settings for one question is what hid this for months.
- **Rejected: a bar that sticks while scrolling.** It would cost a row of every screen on a phone.
- **Gram on Photo or Video stays people-sourced under a ring**, now on feeds as well, since that is what
  D1 (a) says for a board the ring reaches. Its own line ("From 11 people you follow") stands instead of
  the count, which would compare two different things.
- **A profile follows the same rule.** Opening a stranger's page at Follows already shows no posts, and
  says "Nothing here yet", which is untrue. It will say "none of the 30 posts here" with Show World
  beside it. Leaving profiles whole would be an exemption the owner has not made.

## Verified Assumptions

Read on the base commit, 2026-12-24.

- Every board's posts pass through `shapeLensFeed` (feeds, mixes, the people reel, hashtags, profiles).
  `shapeLensPost` alone serves threads, top replies and the hashtag finder's search.
- `outsideRing` tests `post.author.did` and nothing else. `feedItemMeta` keeps the reposter's handle and
  drops the account id, which the envelope has (`reason.by.did`).
- `originalOf` drops an original the ring hides, so a quote of a stranger is the quoter's own topic.
- `lens.mix` deals one copy of a post that two sources hold, and the view drops a later page's copy of one
  it has. Either can discard the copy that says who reposted it.
- A board's cached record is keyed by the posture, ring included (`filteredBy`), so a change of ring
  refetches the board. The same stamp guards replies opened under a topic, where the ring still matters.
- A thread whose top is outside the ring draws "Outside your ring" (`hiddenReason: 'scope'`), and "Show top
  replies" uses the same test (`topReplies`).
- The follow list is read once per session and kept (`ringCache`); a failed read is not kept. At sign-in a
  failure is swallowed (`syncRingScope().catch(() => {})`) and the board is unfiltered with the control
  still on Follows.
- `refreshControl` counts new posts without asking whether the board would show them.
- The journeys that name the ring: `ring-change`, `ring-universe`, `more`, `view-modes`, `guest-surface`,
  `nav`, `mobile-fit`, `share-target`, `beta-pds-walker`; units `lens-ring-filter`, `lens-originals`,
  `ring-scope`, `nav-view-pill`, `beta`, `view-mode`, `lens`.
- **Not measured:** how much of Discover a real reader's follows account for. It needs a signed-in account
  with a real follow list. Risk: a feed can look bare at Mutuals. The line says how many there are, and
  World is one tap.

## Documentation Impact

- `docs/DEVICE-LOCAL.md`: `forage.ringexempt` goes; three rows point at it. Phase 3.
- `CHANGELOG.md`: one entry. Phase 5. `TODO.md`: nothing open names the ring's exemption (searched "ring").
- `plans/2026-12-22-plan-video-review-changes.md`: status of Plan 3. Phase 5.
- `CroftC/.claude/MOCKS.md`: a row for the new mock, by its own pull request. Phase 5.
- Comments that state the exemption or the drawer control: `js/ring-scope.js`, `js/rings.js`,
  `js/substrates/lens.js`, `js/ui/nav.js`, `css/app.css`, each in the phase that makes it untrue.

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

### Phase 1: The ring is asked when a board is drawn

- [ ] `js/rings.js`: `inRing(post, members, { except })`: true at World; else the author, or a sharer who is not
  muted or blocked, is a member.
- [ ] `js/substrates/lens.js`: `shapeLensFeed` shapes without the ring; a repost carries `sharedBy: [did]`;
  originals are judged by everything but the ring. `mix` gives every copy of a post all its sharers.
  The exemption leaves `withRing`, `outsideRing` and `applyScope`.
- [ ] `js/ui/lens-views.js`: `renderBoard`, `showsOnBoard` and the refresh count ask the rule; `filteredBy` carries
  the ring for threads only; a later page's dropped copy hands over its sharers; `reelScopeFor` loses the
  exemption.

**Call chain:** a tap on the control → `ringScope.setScope` → `applyRing` (`js/main.js`) → `render` → the board from its
record → `renderBoard` → `inRing`.
**Tests first:** units: a repost by a member shows and by a non-member does not; a muted sharer does not count; author
in, author out, World, an empty ring; a shaped page keeps the stranger's post; two sources, one of them the repost, in
either order. Journey `ring-change`: Discover at Follows shows the follows' posts, a stranger's post one of them
reposted, and a stranger's topic one of them quoted; back at World everything returns and `getFeed` was asked once.
**Wiring test:** `ring-change`. **Validation:** moderate: units, journeys, a look in a browser.
**Done when:** Follows on Discover draws only what follows wrote, shared, quoted or answered, with no second fetch.

### Phase 2: The bar and the line

- [ ] `js/ui/lens-views.js`: one `boardRing` used by the feed board, mix, hashtag and profile: the bar above the name, the
  line above the posts. Words: "Follows · 3 of the 9 topics here"; "none of the 9 topics here"; "all 9"; posts, not
  topics, outside Forum. **Show World** sets World. No line at World or over a ring's people in Gram.
- [ ] While the follow list is being read: "Finding the people you follow…". When it cannot be read: "Could not read
  who you follow, so this shows everyone", with **Try again**; the same at sign-in, where today it is silent.
- [ ] `js/ui/nav.js`: the drawer's control goes. `js/main.js`: "Showing: Follows" goes, since the board now says it; the
  failure message stays. `css/app.css`: the bar fills the column on a phone and is 44px high.

**Tests first:** units for the words at 0, 1, some, all, and singular. Journeys: the line and Show World; the two
states above with a slow and a failing `getFollows`; signed out only World is live; no sideways scroll at 320, 360 and
390; the accessibility sweep. **Wiring test:** `ring-change`, `guest-surface`, `nav`, `mobile-fit`.
**Done when:** on a phone the ring is changed, read and undone without opening the drawer.

### Phase 3: The exemption's switch goes

- [ ] `js/ring-scope.js`, the account page in `js/ui/lens-views.js`, `docs/DEVICE-LOCAL.md`: the switch, its key and its
  row. The page's words say the control is on the board.

**Tests first:** `ring-scope` units; a device holding `forage.ringexempt = '1'` still gets a filtered Discover.
**Wiring test:** `ring-universe` (the account page's ring settings).
**Done when:** no setting makes a board ignore the ring.

### Phase 4: A post reached from a board opens

- [ ] `js/substrates/lens.js`: the lens remembers, for the session, who shared, quoted or answered a post it put on a
  board; `thread` and `topReplies` let the top of a thread in by the same rule under the ring in force.

**Tests first:** units: a stranger's post a follow reposted opens at Follows, and not at Mutuals when the follow is not
one; a muted sharer opens nothing; a pasted link to a stranger's post still says "Outside your ring"
(`share-target` holds this). Journey: tap a reposted post on Discover at Follows and read its replies; Show top replies
works under a quoted original.
**Risk:** the memory ends with the page, so a reload of that thread says "Outside your ring", with the control that
opens it. **Done when:** every topic a ring puts on a board can be opened from it.

### Phase 5: Mock, approval, landing

- [ ] `plans/mocks/ring.html` v1 from `scripts/mock-snaps.mjs`, Current beside Proposed, phone and desktop: Discover at
  World, Follows and Mutuals with none; a repost and a quote; a mix; a hashtag; a profile outside the ring; signed out;
  the two states of the follow list. The population is the topics fixture with a follow list.
- [ ] The owner approves. Then changelog, `CACHE`, gates, merge, live check with sharing off, MOCKS row, clean up.

## Open Questions

None blocks the build. Decided by agent, for the owner to override on the mock:

1. A reply by somebody in the ring puts its topic on a Forum board, as a quote does.
2. A profile follows the ring and says so, rather than being left whole.
3. The "ignore my ring" switch is removed, not turned the other way.
4. The control leaves the drawer. Pages without a board do not have it.
5. "Showing: Follows" no longer pops up.

## Review Log

### Pass 1: Gap-analysis step — 2026-12-24
Reverse search: `ringexempt`, `exemptsFeeds`, `EXEMPT_KINDS`, `exemptKinds`, `data-ring-pill`, `data-board-ring`,
`ringscope`, `hiddenReason`, `navring`, over js, css, skins, test, e2e, scripts, docs. 60 or so hits, all in the files
named above and in `scripts/mock-snaps.mjs`.
**Found:** the mix discards the copy that names the sharer; a shared post would open on "Outside your ring"; the
sign-in failure is silent; the refresh count would announce posts the ring hides; two topics could be counted against one.
**Neighbours:** harness and Pages work by the usage-measurement session. No other open plan touches the ring.
**Concurrency:** no changes, map confirmed.
