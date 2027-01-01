# Agent Instructions: Forage

## Identity (workspace architecture)

**Scope:** The social forum (forage.fyi, /f/ convention, behavior-scale build; events per `docs/adr/`).
**Not this repo:** generic atproto auth (workspace prior art — DECISIONS.md). Forage
runs the vendored official `@atproto/oauth-client-browser`; loopback OAuth against the
real auth server is live-verified. Identity is MULTI-HOST and the front door says so:
`js/auth/hosts.js` is the registry (posture probed, not inferred), the sheet routes to a
server in a chosen intent (`prompt=create` verified end to end), and any other atproto
host is reachable by handle. Forage has no accounts of its own.
**Provides:** the forage site. **Consumes:** AppView pulls (ADR 0002).
Card + altitudes: `CroftC/.claude/ARCHITECTURE.md`.

Forage is a behavior-scale build (method: `discovery/alpha/thinking/behavior-scale/`
in the workspace). One behavioral contract, substrates per capability, scope as the
tier dial. This page is the law agents execute against; it is deliberately short.

Sources of truth, in order: `js/schema.js`, `scenarios/`, `js/config/routing.js`,
`ledger/divergence.js`. For the lens specifically, two more own their own
meaning: `js/rings.js` defines what a RUNG is (cumulative unions ordered by real
containment — the shipped rings did not nest, and `test/rings.test.js` keeps the
counterexample runnable), and `lexicons/fyi.forage.*` defines what a record IS,
including `tagsub`. Hashtag subscriptions are **two disjoint sets**: local
(`js/tagsubs.js`, this device, never leaves it — a destination, not a waiting
room) and published (`fyi.forage.tagsub` records, the repo is the truth, every
Forage client sees the same set). `js/tagsubs-pds.js` owns the boundary, and PDS
Save *moves* a tag rather than copying it — which is why a row's status is one
unambiguous word and why there are no tombstones to reconcile. Why each of our
own types exists: `docs/LEXICON-REGISTER.md`. **A lexicon is a convention, not an
enforcement** — measured 2026-08-29 (W17 P4): a real PDS accepted a
`fyi.forage.tagsub` with neither required field, 200. So records are validated on
the way IN, by `js/lexicon.js` against the schema, and a constraint a lexicon
declares but the validator ignores fails `test/lexicon-validate.test.js`. Modes are named routing tables (`MODES` there) with a
store-side lifecycle: network modes are RAM-only and `forage.state` is written by
the memory mode alone (`test/store-modes.test.js` is the teeth). When these disagree
with any document **including this one**, they win; fix the document.

## Invariants

1. All mutations MUST flow through the actions adapter. No component writes state
   or calls a backend directly.
2. Policy (visibility, blocking, gating) MUST live in selectors, NEVER in
   components.
3. Reducers and scenarios MUST NOT call `Date.now()` or any randomness. Time and
   randomness are inputs resolved at dispatch or replay.
4. Substrate selection (and therefore a build's tier) MUST happen only in the
   routing config.
5. Every mutation type MUST exist in the shared schema before any implementation
   uses it.
6. Every new mutation MUST land with at least one scenario exercising it.
6b. Every unit shipping user-visible behavior MUST add or extend a workflow
    journey (`e2e/`) in the same unit; a unit with no workflow surface says so
    explicitly in its plan entry. (Browser-level sibling of invariant 6.)
7. Deferring a path and registering its frontier MUST be the same commit.
8. Behavior present only at one tier MUST carry a proposal (or frontier) entry
   before it renders.
9. Conformance MUST pass (or differences be ledgered as tolerances) before a
   capability change merges on either side.
10. Results from a tier below the intended production scale MUST NEVER be cited as
    evidence for performance, concurrency, capacity, or any scale claim. The mock
    answers "does it behave and feel right," never "does it hold up."
11. When documentation and behavior disagree, behavior (schema plus scenario suite)
    wins and the documentation is corrected. Prose is never the source of truth.
11b. **Usage counts carry no content, and the receiver learns a name first.** A counter is a
    declared name in `js/usage/registry.js`: never a board, hashtag, post or handle, and nothing
    in the sandbox. A new name goes to croft-stack `tally/deploy/registries/forage.json` and is
    live there BEFORE it merges here, because a merge is the release once its checks pass and the receiver drops a
    name it does not know in silence. A new route says which screen it is, or `null`, in
    `js/usage/screens.js` (a test fails until it does). Plan: `plans/2026-12-22-plan-usage-counts.md`.
12. **For anything about Bluesky, there are TWO sources of truth and they answer
    different questions.** The official *lexicons*
    (`bluesky-social/atproto/lexicons/…`) say what is **legal** — required fields,
    limits, shapes. The official *client*
    (**`bluesky-social/social-app`** — verified to be what drives bsky.app:
    `homepage: https://bsky.app`, MIT, actively maintained) says what the network
    **actually does** — defaults, conventions, what other clients will expect. Ask
    the lexicon before writing a record; ask the client before deciding how a field
    should behave. Every wrong assumption this repo has shipped lived in the gap
    between them: the lexicon does not mention content languages at all, and only
    social-app's `src/state/persisted/schema.ts` shows they are app-local (DL-026),
    that tags are 2-letter with the region stripped, and that a post's language
    defaults to the device's. Where we differ from the client, **differ on purpose
    and write down why** — forage does not default content languages to the device
    (we never narrow what you see unasked) and does not fall back to `'en'` (we say
    nothing rather than claim a language we do not know).
    Read it with:
    `gh api search/code?q=<term>+repo:bluesky-social/social-app` then
    `gh api repos/bluesky-social/social-app/contents/<path> --jq .content | base64 -d`.
    Cite file:line, and record match-or-diverge. Workspace-level entry:
    `CroftC/.claude/DECISIONS.md` § Prior-art router.

## Procedures

### Adding a user-visible function

1. Define the event(s) and payloads in the schema.
2. Write or extend the reducer; state derives, nothing is hand-maintained.
3. Expose reads as selectors, with policy enforced there.
4. Add the action through the adapter; wire the UI with all four states (skeleton,
   empty, error, gated).
5. Author a scenario touching the new mutation, with seat-level assertions.
6. Run conformance if any affected capability is on `api` or `hybrid`.
7. Run the acceptance checklist items for the affected screens.

### Changing an engine (ranking, recommendations, limits)

1. Implement the change as a variant alongside the current version.
2. Run both variants over the scenario library; record the output diff.
3. If the diff violates a contractual assertion, either revise or ledger a
   tolerance with reason.
4. Promote the variant; keep the diff record with the change.

### Scaling a capability (moving it up the continuum)

1. Implement the API against the schema for that capability's events and selectors.
2. Flip the routing config to `hybrid`.
3. Run conformance on every scenario touching the capability; ledger tolerances
   explicitly.
4. Flip to `api`. Keep the memory implementation; it is still the substrate for the
   mock and small tiers.
5. Add the capability's scenarios to the backend CI as fixtures.

### Escalation

On schema conflicts, tolerance ambiguity, or any case where the procedure
underdetermines the choice: STOP, surface the question, and log it as an ADR rather
than inventing an answer. An invented convention that ships is drift with a head
start.

## Surfaces (Bluesky population)

Clean paths (3n) — no `#` fragments; `404.html` mirrors `index.html` for Pages
deep links and the service worker upgrades them to 200s. One route namespace,
resolved by the active presentation mode (`js/mode.js`):
`/` **the landing rule, not a page** — a logged-out reader falls through to the
directory; a returning one is `replaceState`d onto the board they left; a first
sign-in lands on `/m/home` (`js/last-board.js`; plan 2026-09-08 D5 — it was
`/r/fol`, then `/f/following` when the rungs retired). A completed sign-in is not a visit
to `/`: it goes back to the page Sign in was pressed on (`js/signin-return.js`, one
trip, 15 minutes; `landingPath()` decides both), and only one started from `/` lands by
the rule ·
`/trending` the directory itself, which needs its own address precisely BECAUSE
`/` redirects away from it · `/m/:slug` a **mix** — one board dealt from several
of your subscriptions, weighted per row (`js/mixes.js`, `js/mix-deal.js`,
`lens.mix()`; plan 2026-09-08); `/mixes` your mixes and New mix; `/mixes/:slug`
one mix's rows — a switch and a three-notch weight per subscription, and a field that adds a
hashtag by name (it JOINS the tag and switches it on: `addHashtag`, `js/mixes-pds.js`). The RING reaches every
board (owner, 2026-12-23): a page keeps what it hides and `renderBoard` asks `lens.inRing` as it draws, so
a change of ring asks the network nothing; threads are still shaped under it. Rungs are not addresses (`/r/:rung` retired 2026-09-03) ·
`/f/@creator/:rkey` feed board (the SHAREABLE form) ·
`/f/:slug` the same board in-session · `/h/:tag` hashtag board · `/hashtags`
browse hashtags · `/p?uri=` thread · `/reply?uri=` the reply page, which hands its reader back (Send or Cancel steps Back to the
page Reply was pressed on, `router.cameFrom()`; reached by address, the thread takes its place, `goInstead`) ·
`/u/:handle` profile · `/me` your session,
accounts, moderation mirror **and Settings** (called Preferences until 2027-01-01; E144 — `/settings` redirects
here in the lens; the memory population keeps its own) · `/usage` everything Forage has
counted on this device, exactly what is sent to the usage receiver, and the switch for sharing it · `/feeds` discovery ·
`/mode` · `/frontiers` (the divergence ledger, rendered). Cross-population
routes gate with words.

**Navigation is a left nav, not a masthead** (plan 2026-08-26-4 V4). Every board
is a row with exactly one job — the two-half strip it replaced died of a control
that was a tab AND a menu opener, so switching always opened a menu. On a phone
the nav is a drawer, which costs no vertical space until opened. The masthead
carries a hamburger, the skin toggle and ONE account control — **signed out that control is
the sign-in door**, a 44px *Sign in* straight to the authorize screen with no stand-in for
nobody, and Settings is a row in the drawer, signed in too since 2027-01-01 (owner 2026-09-25: on the phones the
stand-in was the 44px that wrapped a guest's bar to two rows at 320) — signed in a 44px avatar —
the account's own picture, initials underneath as the not-yet-loaded state (plan
2026-08-29 post-and-thread, decision 8) — because the bar fits a single row at
320px only just.

**More is one control under every feed board and mix** (plan 2026-12-22): `data-more-state`
is `idle`, `busy`, `failed` (the reason and Retry, never a toast) or `end` (*That's
everything*). Its number is the reader's *Posts per page* on `/me` (`js/page-size.js`: 10,
25 or 50), and there is none under Hot or Top or on a people reel, where a tap cannot
promise a count of posts.

**A board has three VIEW MODES** (plans 2026-09-14-plan-clips, 2026-12-23-plan-formats-and-types):
*Forum* (topics), *Chirp* (a row for every post, which was Forum until 2026-12-23) and *Gram* (one post per screen, its words and buttons laid over the picture, the
video, or the words themselves) — `js/view-mode.js`; a stored `clip`, the mode that went on
2026-12-23, reads as `gram`. **Which posts** is the TYPE FILTER's business (`js/type-filter.js`:
all, text, photo or video, beside the sort and over Gram's frames; a GIF is video, a link card is
text), for the visit, on this device, never on a mix, and it never asks the network. Keys `forage.viewdefault` (Settings › Default view, forum unless chosen — what a visit
opens in) and `forage.view` (sessionStorage, the visit's own choice), a `<select>` in the masthead — a kind, one at a time, so a dropdown and
not the ring's gradient pill (D7, owner 2026-09-21) — the reel
`js/ui/reel.js` mounted by `renderBoard` AFTER the ring, the posture, the language filter
and the sort, so a frame is a row by another layout and never a row the forum would not
show; each frame carries the post's own compact row, laid over it, with Save brought out of ⋯ onto its
column (plan 2027-01-01; the same `toggleSave` the menu calls), so the writes table below is untouched.
**Full screen** (plan 2027-01-01): a button in the reel's bar puts `data-immersive` on the root (the masthead
leaves) and asks `requestFullscreen()` of the PAGE, never the reel, which is rebuilt on every repaint; Safari
on iPhone has no such API and keeps only the first half. The browser's exit, another address, or any view
but Gram ends it (`leaveFullScreen`); it is never stored. For a moment after it changes, `holdReelFrame` keeps the reel on the
frame the reader was on through every resize (Chrome on a Pixel re-snapped to the frame before). **Sound**, once turned on, stays on
for every video the reel plays (`reelSound`, the page's life, never stored); a browser that refuses it plays silent. **A frame's comments open in a sheet** (`openThreadSheet`: the
thread page's own view in a top-layer `<dialog>`, the address unchanged, one history entry that main.js's popstate
closes BEFORE it would render, so the reel keeps its frame; not a usage screen). The code says `view` because `js/mode.js` already means the population (D8). At a people
stop on Following or a mix, Gram on Photo or Video is the scope's PEOPLE (on All and Text, and always on
a feed or a hashtag, it is the board's own posts through the ring): `lens.reel(type, scope)` fans out over
the members with `getAuthorFeed?filter=posts_with_video|posts_with_media` (a READ — no new
write), eight a wave, the next wave only when the reader reaches the end (`js/reel-plan.js`;
someone whose page held none is asked once more; the device remembers who answered, by type,
`js/media-posters.js`). A video in Gram has no browser controls (its words lie over them): a tap
or its two buttons pause it and turn its sound on. Autoplay is muted, in
view only, never a labeled frame, never before the session has settled (`js/clip-autoplay.js`).
**In Forum a TOPIC is what posts are about** (`js/topics.js`, pure): a quote stands under the post it
quotes and a reply under its parent when that is loaded, else under the top of its thread. The original
is the copy that came attached (`post.original`, `originalOf` in `js/substrates/lens.js`), judged by the
reader's blocks, mutes, labels and hides: one they hide is no topic, and its quote card says it is
hidden. A topic is in the ring when any post of it is (`ringTopics`), and only the ring's responses are kept. **A board draws each topic as ONE row**
(plan 2027-01-01, owner 2026-12-30: "top level threads", as reddit.com): what the board holds about it waits behind its opener
with the network's best replies, and a topic whose own post the board does not hold names who brought it above it
(`topicWhy`: "⤴ @a quoted this"). Forum is topic based and Chirp author based, "the same info just remixed". A quoted copy does not say what the reader did to it, so a signed-in page asks once
(`getPosts`, `withReaderState`; at most 1.5 s), and where that did not answer (`stateKnown: false`) the first
write reads the post before it writes. Replies wait for a tap (`lens.topReplies`, one request) and stay
open until the page goes or the rules change; the board's own responses come first and ask nothing. The type filter
and More judge a post by its original, and in Forum More and the news count count topics new to the board, not posts.
Chirp is not in the usage counts.
**With the Beta switch on the reel's content comes from the DATA SERVERS** (Phase 6, owner
2026-09-25): `createLens({ postsSource })` → `js/substrates/pds-posts.js` (`listRecords` over
`app.bsky.feed.post` on each member's PDS, translated by the pure `js/pds-posts.js` — every
URL derived from the record's blob cids, the patterns pinned by its test), counts and labels
hydrated from the AppView (`getPosts`) and said unknown when it is down. Reads only.

**Everything in the nav is a BOARD**, and boards differ only in where the posts
come from: a feed generator, a hashtag, your own graph, or a MIX of those (the
Mixes section sits above Feeds; Home is the mix of everything you subscribed to). There
is no views-vs-feeds axis — `CURATED[0]` is `{slug:'whats-hot', title:'Discover'}`,
one object, so "Discover" is a feed with a good name rather than a category. One MODAL surface rides the
signed-out lens: the host sheet (`<dialog>`, opened from the sidebar sign-in card), which
is absent — not hidden — signed in. A feed link must carry its
CREATOR to survive being pasted: an rkey has no DID, and nothing resolves one
without a repo (3v). Human aliases still route.

Two generations of link stay alive on purpose, because both were shared before
the current scheme existed: `#/…` fragments bridge to their clean path at boot
AND live (`hashchange`), and the `/lens/…` prefix redirects to its unprefixed
equivalent. Neither is a route to write new links against; both exist so old
ones do not rot. An OAuth fragment response (`code` + `state`) is never mistaken
for a route — that bridge explicitly refuses it, which is what stops it eating a
sign-in callback.

Browser-only state has a register too: `docs/DEVICE-LOCAL.md`, one row per storage key
with its account half (record / planned / cache / device / undecided), harvested from the
code by `test/device-local-register.test.js` — a new `'forage.…'` key without a row fails.

The lens writes, and `test/invariants.test.js` counts every one of them —
adding another means arguing for it there first:

| Write | What | Since |
|---|---|---|
| `createRecord` → `app.bsky.feed.like` | boost | DL-013 |
| `deleteRecord` → `app.bsky.feed.like` | unboost | DL-013 |
| `createRecord` → `app.bsky.feed.post` | publish a post or reply | 3w |
| `deleteRecord` → `app.bsky.feed.post` | delete your OWN post or reply | phase 2 |
| `uploadBlob` | image bytes into your repo, referenced by the post | phase 3 |
| `putPreferences` (savedFeedsPrefV2) | join / leave a feed | 3j |
| `putPreferences` (savedFeedsPrefV2) | favorite / unfavorite (pin) | 3s |
| `createRecord` → `fyi.forage.tagsub` | save a hashtag subscription to your repo | P5 |
| `deleteRecord` → `fyi.forage.tagsub` | remove one from your repo | P5 |
| `app.bsky.bookmark.createBookmark` / `deleteBookmark` (procedures) | Save / Unsave — Bluesky's private, server-side bookmark; no record | post-and-thread 4a |
| `app.bsky.graph.muteActor` / `unmuteActor` (procedures) | Mute / unmute an account | post-and-thread 4a |
| `app.bsky.graph.muteThread` / `unmuteThread` (procedures) | Mute / unmute a thread | post-and-thread 4a |
| `createRecord` → `app.bsky.graph.block` | Block an account (a record — the blocked account can see it) | post-and-thread 4a |
| `deleteRecord` → `app.bsky.graph.block` | Unblock | post-and-thread 4a |
| `createRecord` → `app.bsky.feed.repost` | Repost (O6) | post-and-thread 4a |
| `deleteRecord` → `app.bsky.feed.repost` | Un-repost | post-and-thread 4a |
| `putRecord` → `fyi.forage.mix` | save a mix to your repo, or edit one already there — the ONE put the lens makes; the record's key is the mix's slug, so a second save is the same record | mixes-on-the-pds |
| `deleteRecord` → `fyi.forage.mix` | remove a mix from your repo (it comes back to the device) | mixes-on-the-pds |
| `uploadBlob` | your own discovery index file into your repo, as JSON, under the one 2,000,000-byte ceiling checked BEFORE the upload; the returned blob object used verbatim | own-index-on-the-pds |
| `putRecord` → `fyi.forage.feedindex` | keep where your discovery index comes from on your account — the file as a blob, or an https link, plus add/replace — at the key `self`, so keeping it twice or switching file ↔ link is one record | own-index-on-the-pds |
| `deleteRecord` → `fyi.forage.feedindex` | bring it back to this browser (read fresh first, never from the cache; stored here BEFORE it is deleted there), or take a version 1 file off the account when asked in so many words | own-index-on-the-pds |
| `applyWrites` `#create` → `app.bsky.graph.follow` | **Follow all** on a starter pack — up to 50 follow records per call, each carrying `via` (the starter pack), skipping you / already following / blocked / muted / posture-hidden, every skip counted on the page; the ONE bulk write, and the one `applyWrites` caller — a single row's Follow on the same page is this call with one op | jumpstart-follow-all |
| `applyWrites` `#delete` → `app.bsky.graph.follow` | **Unfollow all** — the mirror; the list is the unit: every member you follow, whenever you followed them, from uris the live list's viewer state names | jumpstart-follow-all |

The eighth and ninth are the first records **Forage defined for itself** that
reach a repo. That step is argued for in `docs/LEXICON-REGISTER.md`, which every
`fyi.forage.*` type now needs an entry in: what it holds, why it is ours, and
what was checked in the ecosystem first (`test/lexicons.test.js` enforces all
three). A `fyi.forage.*` type that duplicates an official lexicon is a fork of
the network wearing a namespace.

`applyWrites` is a new KIND of write (2026-09-14): one call, fifty records, so it is pinned
tighter — exactly one caller shared by both directions, `#create`/`#delete` only, every
create's value built by the pure `js/follow-all.js`, a failed chunk stops the run (a 429 is
the account's write budget; retrying spends it faster) and "Try the rest" re-reads the list
rather than remembering anything. Besides the mix's put, no `putRecord` anywhere: the lens creates and deletes, and never edits a
record — changing a post means deleting it and writing another, which is what
the network itself does. **Every write addresses `session.did` and nothing
else**, and the post delete additionally parses the at-uri and refuses one
outside your repo; `test/invariants.test.js` asserts both, per occurrence. Joining and favoriting are DIFFERENT states — saved is your list,
pinned is the top row of tabs — and conflating them rearranged the official
app's tab bar for anyone who joined a feed here (3s).

## Verification

Every task ends with:

1. `npm test` — the whole gate (characterization, purity, invariant scans; CI runs
   the identical command).
2. `npm run conformance` — replays the scenario library on two substrates and
   compares observables (86 today). Live; not optional.
2a. `npm run reference-gate` — the lexicon validator cross-checked against
   `@atproto/lexicon` (LEXICONS.md rule 4). Separate from `npm test` on purpose: it is
   the only check needing a devDependency, and the unit gate installs nothing.
2b. `npm run workflows` — the workflow corpus (`e2e/*.workflow.mjs`): the app as
   a running system in a real browser, shim-backed and hermetic; LIVE=1/DOCKER=1
   unlock the credentialed/daemon-bound journeys locally.
2c. `npm run build-gate` and `npm run workflows:built` — forage.fyi serves a bundle (`build.mjs`, `build/`,
   docs/HOSTING.md). The same journeys run on it. A journey that imports one of the app's files (`import('/js/…')`) says `doors: true` in
   its `scenario()`, and a new such file goes in `DOORS` (`build/site.mjs`). `PART=1/3` runs a third.
3. The acceptance checklist items for affected screens. In the MEMORY population
   that means seat by seat via the dev-bar persona switcher (seat-level and
   observable: "switch to seat `newbie.moss`; Create feed is gated with the
   probation message"). The Bluesky population has no seats — it has one real
   account — so its equivalent is the signed-out / restoring / signed-in triad,
   and anything that writes is checked against a test account, never the owner's.
4. A report of results, including tolerated differences with ledger ids.

## Escalation

STOP and write an ADR to `docs/adr/` (NNNN-slug.md, registered in `CroftC/.claude/DECISIONS.md`) when: schema conflict, tolerance ambiguity,
procedure underdetermines the choice. Never invent a convention.

## Concurrent sessions (workspace norm)

Multiple agent sessions share the `CroftC/` workspace. Do multi-turn work in a dedicated
worktree — `git -C forage worktree add ../worktrees/<feature>/forage -b claude/<feature>` — never in
this checkout (stage by path, never `git add -A`; loose files in a shared checkout get swept into
unrelated commits). Commit on a `claude/*` branch, push and open the PR without asking; ask
before merging (`CroftC/.claude/COORDINATION.md`). Contested surfaces here — claim in `CroftC/.coordination/claims/` before
touching: **landing on `main`** (it is published at forage.fyi once every check has passed). Full protocol
and the reasons behind it: `CroftC/.claude/COORDINATION.md`.
