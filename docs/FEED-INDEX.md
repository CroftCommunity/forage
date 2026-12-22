# The feed index — the file, its shape, and how to bring your own

**This file is canonical** for `data/feed-index.json`: what it is, what it is not, how it
is built, and how a forager (or a community) replaces it. Plan:
`plans/2026-09-08-plan-feed-index-and-jumpstarts.md`; the pure core is `js/feed-index.js`.

## What it is

A file, built weekly by CI and committed to `main`, that says **what feeds and starter packs
exist and what they are about** — so `/feeds` and `/starter-packs` can show thousands of
things instead of the 117 the AppView lists as popular, search them instantly and offline,
and say which starter pack names which feed. It is served from forage.fyi like every other
file — 1.07 MB raw, ~340 KB on the wire — and the service worker caches it on **first
use**, not at install (`sw.js`: a megabyte on every cache bump would cost every visitor
before discovery is ever opened). After one visit to `/feeds` or `/starter-packs` through an
installed worker it is there offline, and a weekly regenerate is picked up on the next
visit (stale-while-revalidate). One page late on a brand-new install: the worker does not
control the page it was installed from, so that first page's fetch bypasses it and the
cache fills on the next navigation (measured on a phone, 2026-09-14).

**When Bluesky does not answer** — offline, or the AppView down — both pages answer from
the file alone: `/starter-packs` always did; `/feeds` shows the index's rows with *Bluesky did
not answer (why)* in its count line, and search keeps working (fixed 2026-09-14 after a
phone showed *Discovery failed* over a cached index). Only an absent index leaves `/feeds`
with nothing to show. Measured over LTE the same day: the cold download took 145 ms; the
first row on `/feeds` took ~11 s, which is the liveness probes over the Bluesky-listed rows,
not the file; a return visit had the file from the worker's cache in 39 ms.

It is **not** a server. It answers no query and sees no user. Everything live — a feed's
content, its like count, a starter pack's members, whether a feed is still alive — still
comes from the AppView, per request, exactly as before. The file only widens *which
things the app knows to ask about*.

It carries **no counts**. Likes and joins are free at read time and moved on a feed
within fifteen minutes of a run, so a count inside the file would churn the weekly diff
that is the whole review artifact. A **band** (0–4, a decimal magnitude at harvest time)
is the rank hint instead.

## The shape (`"v": 2`)

```json
{"v":2,
"feeds":[
{"uri":"at://did:plc:…/app.bsky.feed.generator/…","name":"…","desc":"≤160 chars","creator":"handle",
 "platform":"skyfeed.me | null","band":2,"tags":["topic:art","lang:pt"],"lang":"pt","labels":["sexual"],"video":true}
],
"starterPacks":[
{"uri":"at://did:plc:…/app.bsky.graph.starterpack/…","name":"…","desc":"…","creator":"handle","members":44,"band":1,"tags":[]}
],
"edges":[
["at://…/app.bsky.graph.starterpack/…","at://…/app.bsky.feed.generator/…"]
],
"providers":[
{"handle":"bsky.app","kind":"official","tags":["official"]}
]
}
```

- Rows are **unique and sorted by `uri`**; `edges` are `[starter pack, feed]` and both ends
  must be rows in the same file; `providers[].kind` is one of `curator | community |
  official | platform`. `lang`, `labels`, `video` are optional. Nothing else is read.
- `js/feed-index.js` → `validateIndex(obj)` is the one validator, on both sides: the
  harvest runs it before writing, the app runs it on the way in. A file that fails is
  **refused with words** — the page shows the live list alone and says which row and why.
- **Version 1 is not read** (2026-12). It had the starter packs under another table name.
  Regenerate the file; or rename that table to `starterPacks` and set `"v": 2` — nothing
  else changed. Forage says which version a file is, shows its own index until then, and
  never takes an old one off an account unless asked to in so many words.
- A `labels` value is a **hint** that saves a round-trip. Only 0.5% of feeds carry any
  label on the network while adult feeds visibly exceed that, so the app's moderation
  posture — the account's own settings, or the guest floor — is the authority, and it
  re-applies once the live view arrives.

`data/feed-index-meta.json` beside it carries `generatedAt`, the counts, and the cost of
the run. It is the only place a timestamp lives; the index itself is byte-stable for the
same corpus.

## How it is built

`npm run harvest` (`scripts/harvest-feeds.mjs`, Node stdlib, no dependencies) reads two
**hand-maintained** inputs and writes the two generated files:

- `data/feed-providers.json` — accounts the harvest expands with `getActorFeeds` (search
  sees only ~66% of what a creator publishes), builder platforms for the record, and
  `pins`: feed at-uris kept regardless of likes.
- `data/feed-queries.json` — the search terms swept against `getPopularFeedGenerators`
  and `searchStarterPacksV2`.

Then: sweep → the AppView's own browse and suggested lists (kept regardless of floor) →
provider expansion → a wildcard walk over starter packs plus themed queries → the feeds only
a starter pack leads to, hydrated → the floors (100 likes, 10 joins; a top-25-per-script
rescue below the floor so a bare floor is not an English filter; 25 feeds per creator so
one machine account cannot ship thousands of rows) → validate → **the guard** → write.

**The guard** refuses to write when the harvest is materially smaller than the committed
file (under 80%) or under an absolute floor (500 feeds, 300 starter packs), and exits 2 —
a run that graded an empty set must not be green. The first real run (2026-09-08) hit
exactly this: a laptop slept mid-walk, the pack corpus came back at 291, nothing was
written. `.github/workflows/feed-index.yml` runs it weekly and commits the result to
`main` only on exit 0.

## Following everyone in a starter pack

The index names starter packs; it carries none of their members (bands only, nothing that
churns weekly). So **Follow everyone in it** on `/sp/<handle>/<rkey>` leads to a confirm page,
`/follow`, that reads the list live from the network and says exactly what will happen: how
many follow records Forage will add to your account, in batches of 50, and who is skipped
and why — you, anyone you already follow, block or mute, and anyone your moderation
settings hide. Every follow it writes names the starter pack it came through (`via`). A batch
that does not go through stops the run; the page says how many landed and *Try the rest*
re-reads the list, so nobody is followed twice. **Unfollow everyone in it** is the mirror
(`/unfollow`): every member of the list you follow, whenever you followed them. Both pages
list every member, each with its own Follow or Unfollow button — flip all, or flip any — and
a skipped member says why instead. A guest reads both pages and the button is the sign-in
door. Plan:
`plans/2026-09-14-plan-jumpstart-follow-all.md`; the writes are counted in `AGENTS.md`.

## Bring your own

The index is an editorial act — whoever writes `feed-providers.json` decides what a
forager finds first. So it is yours to dump. Under **Advanced** on your account page:

- **Add** your file over Forage's (yours wins where a `uri` collides);
- **Replace** Forage's with yours alone;
- **Off** — the live list, nothing prepopulated.

Your file goes through the same validator; a refused one leaves the previous good one in
place and tells you which row and why. Every row on `/feeds` says whose it is.

**Where it is kept** (plan `plans/2026-09-21-plan-own-index-on-the-pds.md`, 2026-09-21).
On this browser by default, like the card size. Signed in, a second dial under the mode
offers two more places, and either one makes the choice follow you to every browser you
sign in on:

- **on your atmo provider account — the file**: the file goes into your repo as a blob
  (JSON, at most 2,000,000 bytes) and one record, `fyi.forage.feedindex` at the key `self`,
  names it along with the mode (add or replace) and a name. A record cannot carry the file
  itself — the reference PDS caps a record write at 150 KiB and the protocol says a
  megabyte belongs in a blob — so the record points and the blob holds. Nothing of
  Forage's index goes into anyone's repo.
- **on your atmo provider account — a link**: the record holds an https link instead.
  Forage fetches it when you keep it and whenever you press *Refresh*, never on its own;
  the host has to allow cross-origin reads, and a link that does not answer is never
  published.

Publishing moves the file out of this browser: the copy here becomes the cache of what your
account holds, and *on this browser only* brings it back (confirmed fresh, never from the
cache) with the mode you had. A new browser reads the record at sign-in, fetches the file it
names, and browse starts from yours. A fetch that fails changes nothing: Forage's index is
shown for that load and the section says why, in the words the PDS gave; the next visit
tries again. *Off* is a choice about one browser and stays on it. Choosing Forage's index
back is one press, which brings your file back here first so nothing is lost. The register
of every browser-only store and its account half is `docs/DEVICE-LOCAL.md`; the lexicon is
`lexicons/fyi.forage.feedindex.json` and its entry in `docs/LEXICON-REGISTER.md`.

To build your own from your own list: `npm run harvest -- --providers my-providers.json
--out my-index.json` (and `--queries` to sweep different terms). The file format, not our
hosting, is the interface — a community can build one and hand it around.
