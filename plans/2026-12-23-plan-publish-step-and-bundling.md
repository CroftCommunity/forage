# Forage gets a publish step, and ships as a bundle

**Status:** DRAFT 2026-12-23. Not reviewed yet; nothing is built.

Parent: discovery `alpha/plans/2026-12-22-plan-croft-pwa-standards-three-sites.md`, milestone S2
(decision D1, owner: "let's do 7d for now"). Worked example: crofting_site
`plans/2026-12-23-plan-site-build.md`.

## Problem Statement

A merge to `main` is live at forage.fyi within minutes, whatever the checks say. GitHub Pages serves
the repo's files as they are, and the browser journeys take ten minutes to finish. A merge that
breaks sign-in is in readers' hands before the journey that would have caught it has run.

Three more costs of serving the source:

- A first visit fetches about 100 script files, 432 KB compressed.
- The offline list in `sw.js` is kept by hand, and so is its version. A module left out breaks the
  app offline; a duplicate once stopped the worker installing for two releases.
- croft-pwa's library is copied into `vendor/`, because a browser cannot load a package by name.

## Approach

Alice merges a change to the reply box. The checks run on `main`. Only when all of them pass does a
job build the app into a handful of files and publish them. Bob, who has Forage on his phone, opens
it: he gets the version he had, at once, while the new one is fetched. The next time he opens it he
has Alice's change. That is what happens today too, except that a failed check now stops it.

1. **The source stays as it is**: plain JavaScript, no framework, unit tests that import the files.
2. **A build** (`npm run build`, esbuild) writes `dist/`: the app as about ten files whose names carry
   a fingerprint, the stylesheets, the static files, and a `sw.js` whose list and version it works out.
3. **The browser journeys run against `dist/`**, the files that will be published.
4. **A publish job on `main`**, after every check, writes `dist/` to `gh-pages` with croft-pwa's script.
5. **GitHub Pages is switched to `gh-pages`**, only with the owner's yes.

```
 merge to main ─► unit, conformance, lexicon check ─┐
                  build ─► browser journeys, 3 parts ├─ all pass ─► gh-pages ─► forage.fyi
 weekly feed index ─► commits to main ─► starts ci ─┘
```

## What an experiment showed (2026-12-23, scratch copy of `8aa43fd`)

| # | Tried | Result |
|---|---|---|
| E1 | Bundle `js/main.js` with esbuild 0.28.2, splitting on | 129 files in, 10 out, 220 KB compressed. The sign-in client (59 KB) stays its own file, fetched when needed |
| E2 | Every browser journey against the bundle | 49 of 51 pass unchanged, in 1 min 50 s when run in three parts |
| E3 | The two that failed | `skins` blocks `/js/main.js` by name. `feed-position` imports `/js/board-cache.js` and got a second, empty copy of it |
| E4 | An installed copy of today's app meets the bundle | **A blank page that never recovers**, in Chromium. See below |
| E5 | The same with the worker's list fetched past the browser's cache | Updates cleanly, and works offline and on a deep link |

**E4 is the danger in this plan.** Pages tells browsers to keep every file for 10 minutes. When the
new worker installs, `cache.addAll` takes `/` from that 10-minute cache, so it stores **today's page**
beside the **new files**. That page asks for `/js/main.js`, which is not in the new list and no longer
on the server. The worker answers every navigation from its stored page and never looks for another,
so the app stays blank until the next publish. It hits whoever opened Forage in the ten minutes
before the update, which is anyone using it.

## Reasoning

**The worker is fixed first, on its own, on today's site.** `cache: 'reload'` on every entry of the
list. It is a small bug today (a new version can start with files ten minutes old) and a blank app
after the change. Landing it first also makes the way back safe: if Pages is pointed at `main` again,
that worker must not make the same mistake in the other direction.

**The new worker also refuses a page that is not its own.** While installing, it checks that the page
it fetched names the build's own start file. If not, the install fails, the version already on the
device keeps working, and the browser tries again later. A cache on GitHub's side could still hand
out an old page, and `reload` cannot see that.

**Today's addresses stay for 30 days.** A tab left open across the switch holds the old app in memory,
and its worker is replaced under it. When that tab then needs a file it had not loaded, such as the
sign-in client, it asks for the old address (E5: it fails without them, works with them). So the
publish includes the old `js/`, `vendor/`, `scenarios/`, `ledger/` and `data/seed.js` as they were on the
day, from a named commit. A dated `TODO.md` line removes them.

**Bundled files stay published for 14 days after they are replaced**, for the same reason: Forage merges
several times a day, so keeping only the previous publish (croft.ing's rule) is not enough.

**The version is a fingerprint of what is in the list, not the commit.** A merge that changes only a
plan then changes nothing for readers. With the commit in it, every merge would make every reader
fetch 700 KB again. The commit goes in `version.json`, which the worker does not store, so "what is
deployed" still has an answer. The name keeps its `forage-v` start, because the Settings line that
compares versions, in copies already installed, looks for it.

**Journeys that reach into the app's modules get a build with doors.** Ten of them import a source file
to read or change the app's state. Against a bundle they would get a second copy: E3 failed loudly,
but `feed-position`'s store check **passed while testing nothing**. So the build can also write
`dist-doors/`, the same build with those modules as extra entries; esbuild shares one copy between
entries. Only those ten use it, by asking for it. The other 41 run against the exact published files.
A journey that asks for `/js/…` without it gets a 404 and fails.

**The weekly feed index must start the publish itself.** Its job commits to `main` with GitHub's own
token, and such a commit starts no workflow. Today Pages publishes it anyway; after the switch it
would sit on `main` unpublished, with nothing red. GitHub makes one exception, a workflow started by
hand, so the job starts `ci` with `gh workflow run`. This changes ADR-0005's reasoning, which gets a dated note.

**The browser journeys are split in three on CI.** They take 10 min 21 s of a 15 minute limit, and a
publish would wait for all of it. Each part gets its own machine.

**The copied library goes last.** Once `js/` imports `croft-pwa/tally` by name, the source no longer
runs in a browser by itself, so pointing Pages back at `main` stops being a way out. The bundle
should have proved itself for a few days first.

**Rejected:** loading modules by an import map (still 100 files, and it needs an inline script);
TypeScript (D1); esbuild's own test server (the harness's server copies Pages' 404 behaviour).

## Not in this plan

- **A content security policy.** It is S2-sized by itself: 217 places set a `style` attribute, sign-in
  must reach any server a reader names, and video uses a worker made from a blob. Next plan.
- **Lint and a type check** (D1 accepted a loose one: 208 errors in 22 files). It edits files another
  session is working in. Next plan.
- **Previews.** See Open Questions.

## Phases

### Phase 1: The worker stops trusting the 10-minute cache
**Changes:** `sw.js` (`reload`, new version); a new journey, `e2e/update.workflow.mjs`; `CHANGELOG.md`.
**Test first:** one server, two folders, `cache-control: max-age` as Pages sends it. Load the old folder until
its worker is in charge, swap, reload, wait until the short cache has expired, reload: the page must be
the new one. It fails on today's `sw.js`.
**Done when:** live, and the served `sw.js` is the new one.

### Phase 2: The build
**Changes:** `build.mjs`, `build/` (bundle, page, worker list, version), `package.json` (`build`; esbuild pinned as in
crofting_site); unit tests; `scripts/preview.mjs` serves `dist/`.
**The build:** `index.html` and `404.html` stay identical; stylesheets and skins keep their names in this
phase, because the page's first script builds a skin's address itself; `client-metadata.json` is copied byte
for byte (it is the app's identity for sign-in); `CNAME` and `.nojekyll` are included.
**Tests:** every listed file exists and none is listed twice; every file the bundle can ask for is listed,
except the video player; the version changes when a listed file does and not when a plan does; the
sign-in metadata equals the source; nothing from `plans/`, `test/` or `e2e/` is in `dist/`.
**Done when:** `npm run build` twice gives the same bytes.

### Phase 3: The journeys run on what will be published
**Changes:** `e2e/harness/serve.mjs`, `e2e/harness/scenario.mjs` (`doors`), `e2e/run.mjs` (a part of the list), the ten
journeys and `skins`; `ci.yml` (build, three parts).
**Tests:** `update.workflow.mjs` also goes from the last unbundled version to `dist/`, in Chromium and
WebKit, and from one build to the next; a tab left open across both; offline by stopping the server
(Playwright's own offline switch crashes WebKit here).
**Done when:** all journeys pass on CI, and each `doors` journey still fails when its rule is broken.

### Phase 4: Publishing, not yet served
**Changes:** `ci.yml` (the publish job: needs every other job, `main` only, one writer at a time with `queue: max`);
`tools/keep-published.mjs` (30 days and 14 days); `feed-index.yml` (starts `ci`; `actions: write` on that job).
**Proof:** a draft pull request with a failing journey does not publish; a failing one on a manual run
does not either; the first publish fills `gh-pages`, compared file by file with a local build; one manual
run of the feed index ends in a publish.
**Done when:** `gh-pages` holds the build while forage.fyi still serves `main`.

### Phase 5: The switch (owner)
**Asked first.** Pages source from `main` to `gh-pages`.
**Check, with sharing off:** the pages, a deep link, `sw.js`, `client-metadata.json` byte for byte, the domain and
certificate; a browser profile that had today's app installed before the switch updates cleanly; the
list of addresses that stop working (`plans/`, `test/`, `docs/` and the like) is written down. The owner opens Forage
on their phone, twice, and signs in.
**Way back:** point Pages at `main`. Phase 1 makes that safe for installed copies, and the reverse
update is one of phase 3's tests.

### Phase 6: The copied library goes, and the words follow
After a few days. `js/` imports `croft-pwa/tally` and `croft-pwa/pds-walker`; `vendor/pds-walker/`, `vendor:sync` and its
checks go; the unit job installs packages. `README.md` (no build step), `AGENTS.md`, `docs/HOSTING.md`, ADR-0005's
note; CroftC `SHARED-CODE.md`, `VERSIONING.md`, `CI-PATTERN.md`, `DEPLOYED.md`'s source for Forage; the roadmap.

## Edge cases

| Case | What happens |
|---|---|
| Someone returns after two months | their old worker shows the old app, fetches the new `sw.js`, and the next open is new; no old address is needed |
| A publish fails halfway | `gh-pages` changes in one push or not at all |
| Two merges close together | both run; publishes wait for each other, none is dropped |
| A reader with no worker opens a page held for 10 minutes | it asks for files that are kept 14 days |
| A deep link before the worker is installed | `404.html`, as today |
| `?nosw` | works as today |

## Open Questions

1. **Previews (owner).** A copy of each pull request at `forage.fyi/pr-preview/…`. Recommended: no. The copy
   would share the address, so also the sign-in and saved data, of the real site, and Forage's worker
   and links assume the root. `npm run preview` stays. A separate address could be a later plan.
2. **The switch (owner)**, asked in phase 5.

Decided here, open to being overruled: updates keep arriving silently on the next open, as today.
croft-pwa's own pages ask first; changing that is a design question, not part of publishing.

## Review Log

Not reviewed yet.
