# Usage counts in Forage (tally, roadmap M9)

**Status:** COMPLETE 2026-12-23. Phase 0 is forage #103, phases 1 to 3 #104, phase 4 #106.
The receiver learned the 100 names first (croft-stack #79, converged 2026-12-22). The owner
approved the `/about` words 2026-12-23. One supervised visit: two reports, both 200, 16 names
added, none dropped. Two visits with sharing off, one per engine: no request, totals unchanged.
Not seen by the agent: Forage on the overview page, which needs the owner's sign-in. Two
independent reviews were folded in before the build (§ What the reviews changed).

Parent: discovery `alpha/plans/2026-11-29-plan-usage-measurement-roadmap.md` (M9; R23, R24, R29,
R30). Contract: croft-pwa `docs/TALLY-CONTRACT.md`, version 3. Worked example: fun
`plans/2026-12-22-plan-usage-counts.md`.

## Problem Statement

The owner cannot tell which parts of Forage are used: whether anyone opens a mix, whether Clip
view earns its place, how long a board takes to appear. "Difficult to know where to prioritize
without understanding ANY usage patters", he said, with the limit in the same sentence:
"quantification and telemetry, never identifying or private data". Readers must be shown exactly
what is sent and be able to turn it off. The memory sandbox promises "Nothing leaves this
device", and that stays true.

## Approach

Alice opens a hashtag board, opens a thread from it and likes a reply. Her browser adds one to
"a hashtag board was opened", "a thread was opened", "went from a hashtag board to a thread" and
"something was liked". Not which hashtag, thread or reply. She opens Usage data from the
navigation, reads those lines and the exact next report, and can turn sharing off.

1. Move the vendored library to the commit fun pins (Phase 0).
2. Declare the counters and publish the list; count screens and moves.
3. Count the ten actions and the two Forage timings.
4. Add the Usage data page.
5. Teach the receiver the names, then turn sending on, with the wording, in one change.

## Reasoning

**One hook counts screens.** Forage changes screens without a page load, and `render()` in
`js/main.js` also runs on every store change. So the hook runs at the end of every render and
decides for itself. It remembers the history entry it counted last and counts when the entry
showing is a different one. A redraw, a second press on the current link and an address tidied by
`replacePath` all keep the entry, so none counts again; Back returns to another entry, so it does.
Three rules go with it:
- An entry with no id is ignored: an old `#/` link followed in an open page renders once before it
  is stamped.
- A screen that is still being worked out (`/share` finding its post, `/` waiting for the session)
  does not use the entry up.
- A page restored whole by the browser runs no render, so a `pageshow` listener counts it.

**Entry ids must not repeat.** They restart at `e1` on each load, while the browser keeps the old
entry's id. Reload a page and press a link: both are `e1`, and the new screen would be missed. The
ids gain a random part per load, which also mends the place memory that keys on them.

**How a screen was reached** decides whether a move counts:

| Reached by | The library is told | A move? |
|---|---|---|
| the first screen of a load | what the browser says (`browserArrival`) | only from a Forage page |
| a link or a redirect inside Forage | a navigation from the same site | yes, if declared |
| Back, Forward, or a page restored whole | `back_forward` | no |
| a screen that is not counted | the arrival, with no page name | no, and the page before it is forgotten |

**`/` waits for the session.** A returning reader is drawn the directory for a moment, then
moved to their board on the same entry. Counting at first draw would record a trending view for
each such visit. The hook holds `/` until the promise from `ensureAuthBoot()` settles, and runs
again then, because no later render is certain. The visible identity is not a usable signal: a
returning reader looks like a guest twice while the session loads. *Accepted:* if the session
check never answers, that `/` is never counted.

**The screen comes from the address pattern, never the address.** `screenOf(path)` returns one of
sixteen names or null, matching in the route table's own order, so `/f/x/settings` is not taken
for a board. Not counted: a page that does not exist, `/mode`, `/frontiers`, the follow and
unfollow confirmation pages, `/share` itself, the sandbox-only addresses, which say they live
elsewhere, and everything in the sandbox. The library's
local event list shows a page label; Forage gives it the screen's name, so no handle, hashtag or
post address is stored.

**Actions are counted where they succeed.** Every write goes through one object, the lens, made
by `createLens`. A thin wrapper counts after the write resolves, so a refused like counts
nothing. Its rules: like, repost and follow count, undoing them does not; saving counts,
unsaving does not; publishing counts only as a reply (`replyTo` present), so a post or a quote is
not counted, because R29 does not list them. Follow all counts once when the whole batch
succeeds, and says so itself with an option: a batch of one looks the same as a single follow.

**The other four actions** are counted at the reader's own press: Clip and Gram in
`viewMode.set` (not a default the reader set earlier), a skin in `skins.setSkin` when it differs
from the current one, and a shared link when `/share` resolves to an address. A redraw while the
post is being looked up starts a second lookup, so only the view still on the page counts.

**Board shown and thread shown** run from arrival to the first posts on screen. "Board" is a feed,
a mix or a hashtag. For the first screen of a load it is from the start of the load. One function
records it, once per arrival, and only if the view is still on the page and holds at least one
row, reel frame or thread head. A board painted from memory paints before the hook runs, so the
view leaves a note that the hook reads. Nothing is recorded if the page was hidden in between, or
for an error, an empty state, or a later repaint (More, sort, widen, ring).

**A long visit sends as it goes.** The library sends when a page opens or is returned to. A
reader may stay in Forage for an hour without either, so the hook also asks for a send at each
new screen. The library keeps its own five-minute limit.

**The sandbox counts and sends nothing, and it is asked each time.** The choice of view is read
from storage at every use, so choosing the sandbox in one tab changes an open tab in another, with
no page load. Every count, every send and the transport itself ask whether this is the Bluesky
view. In the sandbox the transport makes no request and keeps what is waiting. The Usage data page
belongs to the Bluesky view: its Send button would break the sandbox's promise.

**No build step.** Forage serves its source, so there is no build setting for the receiver's
address. It is a constant, used only when the page runs at `https://forage.fyi`. Everywhere else
keeps its counts under a separate storage name, writes reports to the console and says "logged".
There is no publish job to hold a merge back, so the receiver learns the names first, always.

**Phases 1 to 3 are live before anything is sent.** Without a receiver the library marks a logged
count as sent, so under the permanent storage name the page would later say "sent" of counts that
never left. Until phase 4 the published site counts under the separate name too. The sharing
choice uses the permanent name from the start, so a reader who turns it off early stays off.

**The page shows the exact next report.** The panel is drawn before the hook counts the visit to
it, and a late timing can arrive after. So the page redraws the panel after the hook, after a send
settles, and after a timing.

**Counting never breaks a page.** Every call is wrapped: a failure is one console warning.

*Rejected:* counting inside each view (a view runs again on every redraw); counting clicks (a
press that fails would count); one counter per hashtag or feed (content in a counter name).

### The counters: 100 wire names of 512

| Kind | Names | Wire names |
|---|---|---|
| Screens | `page_` trending, board, mix, hashtag, thread, person, me, feeds, mixes, mix_editor, starter_packs, starter_pack, hashtags, reply, about, usage | 16 |
| Actions | `feature_` liked, reposted, saved, replied, followed, followed_starter_pack, clip_view, gram_view, opened_shared_link, changed_skin | 10 |
| Timings | `time_` load, fcp, lcp, board, thread; seven ranges each | 35 |
| Moves | trending to board; board, mix and hashtag to thread | 4 |
| Once a day | place, browser, engine, system, device | 35 |

### Wording that must change with sending (the owner approves it in that pull request)

`/about`, shown in both views, says "Forage v1 runs entirely in your browser on an in-memory event
log, with no backend yet. There is no login", which is already untrue of the Bluesky view, and ends
"Everything it does is local to your browser — nothing is sent anywhere." That one means the dev
bar, but a reader can take it to mean Forage. The Usage data page
itself uses croft-pwa's two approved sentences from the package.

## Verified Assumptions

Read at `2eb2f24`, 2026-12-22.

| # | Claim | How |
|---|---|---|
| V1 | Every pds-walker file is byte-identical between the two pins | `git diff --stat` after `vendor:sync`: only new files under `tally/` and the manifest |
| V2 | `replacePath` keeps the entry's id, and the first entry is stamped before the first render. A new id is unique only within one load | `js/router.js`; reload then press a link: both `e1` |
| V3 | Switching population reloads the page that switched, and no other tab | `js/ui/mode-view.js` `swap`; `js/mode.js` `active` reads storage each time |
| V4 | The lens is made in four places in `js/ui/lens-views.js` (lines 93, 410, 1277, 2830) | grep `lens = createLens` |
| V5 | Single follow and follow-all from a pack's list both end in `lens.follow` or `lens.followAll` | `followButton`; `starterPackFollowPage` |
| V6 | `--border` exists in Forage; `--font-mono` does not, and the panel falls back | `css/tokens.css`; `panel.css` |
| V8 | The lens methods use `this`, so the wrapper copies the object and overrides; it never detaches a method. No other module writes to the network | `js/substrates/lens.js` `followAll`; `components.js`, `reel.js`, `stage.js` read |
| V7 | The test server runs at localhost, so no browser journey can reach the receiver | `e2e/harness/serve.mjs`; the network fence in `scenario.mjs` |

## Phases

### Phase 0: The pin
Its own pull request: `package.json`, the lockfile, `vendor/pds-walker/**`, `sw.js`.
**Done when:** unit, conformance and the whole browser suite pass on the new pin.

### Phase 1: The list, screens and moves
**Changes:** `js/usage/registry.js`, `js/usage/screens.js`, `js/usage/app.js`; the hook in
`js/main.js`; unique entry ids in `js/router.js`; `tally-registry.json`; `sw.js`;
`docs/DEVICE-LOCAL.md` in prose (its test reads only `forage.` keys).
**Tests:** the list is exactly 100 names and the committed file equals the module; every route in
`js/main.js` is named or listed as not counted; `screenOf` on real addresses; a redraw, a second
press and a replaced address count nothing; Back counts a screen and no move; reload then a link
counts both; board, `/mode`, thread is no move; `/` is held until the session check ends; a
counter that throws breaks no render; in the sandbox, with counts already waiting, no request on
load, on return to view, or after a swap in another tab; the stored data contains no handle, hashtag or post address.
**Validation:** the declared gate, plus a new journey `e2e/usage.workflow.mjs`.

### Phase 2: Actions and timings
**Changes:** `js/usage/actions.js` (the wrapper); one line at each of the four places a lens is
made; `followAll`'s option; `js/view-mode.js`, `js/skins.js`, `lensShareView`; the paint of each
board and of a thread; `sw.js`.
**Tests:** each write counts once on success and not on failure or undo; a post and a quote count
nothing; follow all counts once and a partial failure nothing; every other method of the lens
passes through unchanged; a timing is recorded once, and not when hidden, empty or failed; a
shared link is counted once across redraws; a journey likes, saves,
replies and follows, and finds each at 1.

### Phase 3: The Usage data page
**Changes:** `/usage` (Bluesky view), linked from the navigation and from `/me`; the panel's
stylesheet, in `index.html`, `404.html` and `sw.js`.
**Tests:** the journey opens a board, a thread, likes a post, and finds each at 1 on the page; the
same journey in the sandbox finds no stored count; the report shown equals the next one made; an
early "off" survives into phase 4; accessibility and 320px width under every skin.

### Phase 4: Sending
1. The receiver learns the names: croft-stack `tally/deploy/registries/forage.json`; the dry run
   goes to the owner, then the converge.
2. The address, the permanent storage name, the `/about` wording, README and AGENTS lines,
   CHANGELOG and a new cache name, in one pull request. Tested: only `https://forage.fyi` gets the
   receiver; the old phrases are gone.
3. One supervised visit with sharing on: two hundreds, nothing dropped. Then a visit with sharing
   off: no request.
**Done when:** those hold and `overview` lists forage.

## Risks

1. **Another session is editing Forage.** Told on 2026-12-22. Phases 1 to 3 land as one pull
   request, since none sends anything and each would take a cache name of its own; phase 4 is
   separate.
2. **Double counting on redraw.** The hook's whole job; tested on real redraws in the browser.
3. **The service worker serves the old code once after a deploy.** Old code counts nothing or an
   earlier list, which the receiver already knows. Safe because the receiver learns first.

## What the reviews changed (2026-12-22)

Two independent reviews, one for correctness against the code and one for honesty and
completeness. Found by both: entry ids repeat after a reload, and "not counted before" would have
missed Back. By one: the sandbox could send from another open tab; logged counts would later read
as sent; the panel was drawn before the visit was counted; uncounted screens must forget the page
before them; the visible identity is the wrong signal for `/`; a paint can record a timing twice,
early or for a page already left; a shared link could count two or three times; the second untrue
sentence on `/about`. The list of 100 names and the safety of what is stored were found sound.
