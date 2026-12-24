# Forage gets a publish step, and ships as a bundle

**Status:** READY 2026-12-23, after two independent reviews (§ Review Log). Phases 1 to 6 are done: forage.fyi
has served the bundle since 2026-12-24 06:28 (UTC-6). Phase 7 is left (§ Execution Log).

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
3. **The browser journeys run against `dist/`**, and until the switch against the source too, because the
   source is what readers have.
4. **A publish job on `main`**, after every check, writes the `dist/` that was tested to `gh-pages`.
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
| E2 | Every browser journey against the bundle | 49 of 51 pass, in 1 min 50 s when run in three parts. The test server still handed out source files to the nine journeys that import one; without that they fail |
| E3 | The two that failed | `skins` blocks `/js/main.js` by name. `feed-position` imports `/js/board-cache.js` and got a second, empty copy of it |
| E4 | An installed copy of today's app meets the bundle | **A blank page that never recovers**, in Chromium. See below |
| E5 | The same with the worker's list fetched past the browser's cache | Updates cleanly, and works offline and on a deep link |
| E6 (review) | Reopened before the short cache expires | 86 old scripts stored under the new version's name: it looks healthy and is the old app |
| E7 (review) | Pages pointed back at `main`, while GitHub's own cache still hands out the bundle's page | Blank on every later open, in Chromium, WebKit and Firefox, with `reload` alone. Clean when the worker also checks the page |
| E8 (review) | The worker keeps the outgoing version's files on the device | An open tab still finds the sign-in client after an update, with nothing kept on the server |
| E9 (review) | An install that fails | The old version keeps working, and all three browsers try again on the next open |

**E4 is the danger in this plan.** Pages tells browsers to keep every file for 10 minutes. When the
new worker installs, `cache.addAll` takes `/` from that 10-minute cache, so it stores **today's page**
beside the **new files**. That page asks for `/js/main.js`, which is not in the new list and no longer
on the server. The worker answers every navigation from its stored page and never looks for another,
so the app stays blank until the next publish. It hits whoever opened Forage in the ten minutes
before the update, which is anyone using it.

## Reasoning

**The worker is fixed first, on its own, on today's site**, because the way back runs on that worker too.
Five rules, the same in today's `sw.js` and in the built one:

1. Every file is fetched with `cache: 'reload'`, past the browser's 10-minute cache.
2. **It refuses a page that is not its own.** GitHub's cache can hand out an old page for up to 10 minutes and
   ignores `reload` (seen: `x-cache: HIT, age: 487`). So the page is fetched first and checked before anything
   is stored: today it must name `/js/main.js`; the built worker compares a hash of the whole page. The
   response that was checked is the one stored. A mismatch fails the install (E9) and deletes its cache.
3. **It keeps the version before it, on the device.** An open tab whose worker is replaced asks for files the new
   version does not have, such as the sign-in client. They are answered from the previous version's cache.
   This holds for someone who returns after two months, which no waiting period on the server does.
4. The page is looked up only in the worker's own cache. `caches.match('/')` searches all of them, oldest first.
5. It leaves `/sw.js` and `/version.json` alone. Today it stores them, so the version line in Settings can say
   "current" when it is not.

`js/version.js` then reads the newest `forage-v` cache and not the first. An install empties a cache of its own
name before it starts, so the newest one is always the one in charge.

**Replaced files also stay on the server for 7 days**, for readers with no worker and for GitHub's caches
that change over at different moments. One rule, for old bundles and for today's addresses alike. The publish
script clears everything it is not given, and git does not say when a file was replaced, so
`published.json` on `gh-pages` records it. Source maps are not published: they are three quarters of the size.

**`main`'s own `sw.js` stays a complete worker, kept by hand, until phase 7.** Its list, its version and
`test/shell.test.js` stay as they are, or there is no way back. The built worker is a separate file.

**The version is a fingerprint of the listed files and the worker's own code, not the commit.** A merge that changes only a
plan then changes nothing for readers. With the commit in it, every merge would make every reader
fetch the whole list again, about 575 KB compressed. The commit goes in `version.json`, which the worker does not store, so "what is
deployed" still has an answer. The name keeps its `forage-v` start, because the Settings line that
compares versions, in copies already installed, looks for it, and for the exact text `const CACHE = '…'`. So
the built worker is not minified.

**Journeys that reach into the app's modules get a build with doors.** Nine import a source file to read or
change the app's state. Against a bundle they would get a second copy. So the build can also write
`dist-doors/`, the same build with seven modules as extra entries; esbuild shares one copy between entries
(proved in review). It is not the published build: 26 files against 10. Only those nine use it, by asking.
Without it `/js/…` is a 404 and the journey fails.

**Some of the nine can pass while testing nothing, today.** With the imported function replaced by one that does
nothing, `board-actions`, `mock-refresh`, `more`, `ring-change` and one check in `feed-position` still passed: each
says "nothing changed after a redraw" and never shows that a redraw happened. Each must first prove it.

**An older merge must not publish over a newer one.** Publish jobs run in the order they start waiting, so a merge
with slower checks could put the site back, and so could re-running an old job. Before publishing, the job reads
the commit in the published `version.json` and stops if its own commit is an ancestor of it.

**Two merges must not cancel each other.** `ci.yml` cancels an older run on the same branch, which was right while
nothing was published. It will cancel only pull request runs.

**The weekly feed index must start the publish itself.** Its job commits to `main` with GitHub's own
token, and such a commit starts no workflow. Today Pages publishes it anyway; after the switch it
would sit on `main` unpublished, with nothing red. GitHub makes one exception, a workflow started by
hand, so the job starts `ci` with `gh workflow run`, only when it committed something. Its push also gets a
rebase and a retry: the run of 2026-12-23 lost its push because `main` had moved. This changes ADR-0005's reasoning, which gets a dated note.

**The browser journeys are split in three on CI.** They take 10 min 21 s of a 15 minute limit, and a
publish would wait for all of it. Each part gets its own machine.

**A bad bundle is undone by publishing an earlier one.** A manual workflow takes a `gh-pages` commit and publishes
its files again. This is the everyday way back, before and after phase 7.

**The copied library goes last.** Once `js/` imports `croft-pwa/tally` by name, the source no longer
runs in a browser by itself, so pointing Pages back at `main` stops being a way out. The bundle
should have proved itself for a few days first.

**Rejected:** loading modules by an import map (still 100 files, and it needs an inline script);
TypeScript (D1); esbuild's own test server (the harness's server copies Pages' 404 behaviour).

## Not in this plan

Each has a row in the roadmap (S2b) and a line in `TODO.md`, both written in phase 1. S2 is not called finished
without them.

- **A content security policy.** It is S2-sized by itself: 217 places set a `style` attribute, sign-in
  must reach any server a reader names, and video uses a worker made from a blob. D1 counted fingerprinted
  scripts among the gains of bundling; that gain arrives with the policy.
- **Lint and a type check** (D1 accepted a loose one: 208 errors in 22 files). It edits files another
  session is working in.
- **Previews.** See Open Questions.

**One exception to "a failing check cannot publish":** the secrets and dependency scan is its own workflow, as in
croft-pwa and croft.ing, so a new advisory about an untouched package does not stop a fix from going out.

## Phases

Each lands by itself, and until phase 6 forage.fyi keeps serving `main`. Other sessions change `sw.js`, `js/` and `e2e/`
several times a day, so each phase is small and announced before it merges.

### Phase 1: The worker's five rules, on today's site
**Changes:** `sw.js`; `js/version.js`; `e2e/update.workflow.mjs`; `CHANGELOG.md`; the follow-up rows. After forage #112.
**Test first:** a server with two folders behind one address, Pages' cache headers, and a switch that keeps
handing out an old copy of one file, as GitHub's cache does. Every case asserts **which start file is
running**, not only that the page is not blank: reopened at once; after the short cache expires; an old page from
GitHub's cache, then a fresh one; an install that fails half way; an open tab that asks for a file it had
not loaded; the version line. They fail on today's `sw.js`.
**Done when:** live, and an installed copy of v101 in a browser profile updates to it.

**Found while building:**
- The files are fetched eight at a time and read to the end. All of them at once ran Chromium out of resources, and
  `fetch` answers before a file's contents have arrived.
- **Today's worker can do that too.** Each open refreshes about 150 files in the background; reloading faster than they
  arrive piled up some 1,350 requests, after which the browser refused all of them. `main` failed that way in a quick
  repro. Now one refresh per file at a time. The built worker needs no refresh: its files never change.
- On the unbundled site a refused update can leave the old page with some newer files, because of that same refresh.
  The app runs. It ends with the bundle.
- Two of my explanations were wrong before the test was: Playwright's `waitForFunction` takes an async function's promise
  for a yes, so the first "all fail" proved nothing. The tests were rerun, and 12 mutations of the worker are each caught.

### Phase 2: The nine journeys prove their premise
**Changes:** the five journeys named above, on today's unbundled app.
**Done when:** each fails with its imported function replaced by one that does nothing.

### Phase 3: The build
**Changes:** `build.mjs`, `build/` (bundle, page, worker, version); `package.json` (`build`; esbuild pinned as in
crofting_site; croft-pwa re-pinned to `1edb8e8`, whose package carries the publish script and whose library is
identical, with `VENDORED.json` synced); `.gitignore`; tests in a folder `npm test` does not run, with their own
command and CI job, because `npm test` runs with nothing installed there and in the feed index job.
**Published, and nothing else:** the bundle, `licenses.txt` (the notices minifying drops), `index.html` and `404.html` (identical), `css/`, `skins/`, `icons/`, `assets/`, the
video player, the feed index files, `lexicons/`, `client-metadata.json` byte for byte (the app's identity for
sign-in), `manifest.webmanifest`, `tally-registry.json`, `sw.js`, `version.json`, `LICENSE`, `CNAME`, `.nojekyll`. Stylesheets keep their
names. 
**Tests:** every listed file exists, none twice, and every file the bundle can ask for is listed except the video
player; the front page's pictures are listed (moved from `test/hero.test.js`); the version changes with a listed
file or the worker's code and not with a plan; `parseShellVersion` reads the built `sw.js`; the real sign-in client
loads from the bundle; the published list is exact.
**Done when:** building twice gives the same bytes. `npm run preview` still serves the source; `npm run preview:built` the bundle.

### Phase 4: The journeys run on both
**Changes:** `e2e/harness/serve.mjs` and `scenario.mjs` (`doors`, `built`), `test/harness-serve.test.js`; `e2e/run.mjs` (a part of the
list, and a check that the parts add up to all of it); the nine journeys and `skins`; `ci.yml` (build once, hand it
on; source and bundle, three parts each).
**Tests:** `update.workflow.mjs` also goes from source to bundle, from bundle to bundle, back to an earlier bundle, and
**back to `main`'s worker with GitHub's cache still holding the bundle's page**; in Chromium and WebKit, which CI now
installs. Offline is tested by stopping the server (Playwright's offline switch crashes WebKit here).
**Done when:** everything passes on CI against both. The source runs end with phase 7.

**As built:** the update tests for the bundle came with phase 3, since a worker without them is not tested. The journeys
that bring their own versions of the site run in a CI job of their own, `updates`, once per browser. The link to the
source on the About page waits for phase 6, when the served files stop being the source.

### Phase 5: Publishing, not yet served
**Changes:** `ci.yml` (the publish job: needs every other job, `main` only, one at a time, none cancelled, publishes the
tested files; pull requests alone are cancelled); `tools/keep-published.mjs` (7 days, `published.json`, and a branch that
does not exist yet); the check against an older merge; `rollback.yml`; `feed-index.yml`.
**Proof, by croft.ing's method:** on a throwaway branch that is briefly allowed to publish, a failing journey leaves the
job skipped and `gh-pages` unmoved. A pull request alone proves nothing, because it never publishes. Then: the
first publish matches a local build file by file; an older commit is refused; a rollback and the next publish work;
one manual feed index run ends in a publish.
**Done when:** `gh-pages` holds the build while forage.fyi still serves `main`.

### Phase 6: The switch (owner), and the words that change with it
**Asked first**, with the list of addresses that stop working (`plans/`, `test/`, `docs/` and the like). Today's
addresses are published with every build until then; removing that step from `ci.yml` starts their 7 days.
**With it:** a link to the source on the About page, because what is served no longer is it (AGPL-3.0); `README.md` (no build step), `AGENTS.md` 11b (a merge is the release), `docs/HOSTING.md`, whose recipe for a stuck
certificate would otherwise point Pages back at `main`.
**Check, with sharing off:** the pages, a deep link, `sw.js`, `client-metadata.json` byte for byte, the domain and
certificate; a browser profile that had the app installed before the switch. The owner opens Forage on their phone,
twice, and signs in.
**Way back:** first, an earlier bundle. Failing that, Pages back at `main`: installed copies update cleanly (phase 4), but a
reader with no worker who holds a bundle's page sees a blank one for up to 10 minutes.

### Phase 7: The copied library and the hand-kept list go
After a few days, in a quiet window, under a claim. First croft-pwa exports `resolvePds` and `PLC_DIRECTORY`, which
`js/substrates/pds-posts.js` uses and the package does not offer by name. Then `js/` imports the package; `vendor/pds-walker/`,
`vendor:sync`, the hand-kept `sw.js` and their tests go; the unit job and `feed-index.yml` install packages;
`scripts/mock-snaps.mjs` builds what it captures. ADR-0005's note; CroftC `SHARED-CODE.md`, `VERSIONING.md`, `CI-PATTERN.md`; the roadmap.

## Edge cases

| Case | What happens |
|---|---|
| Someone returns after two months | they see the old app once, and its files are still on the device (rule 3); the next open is new |
| A publish fails halfway | `gh-pages` changes in one push or not at all |
| Two merges close together | both run; publishes wait for each other, and an older one never replaces a newer |
| A reader with no worker opens a page held for 10 minutes | it asks for files that are kept 7 days |
| A deep link before the worker is installed | `404.html`, as today |
| `?nosw` | works as today |

## Open Questions

1. **Previews (owner).** A copy of each pull request at `forage.fyi/pr-preview/…`. Recommended: no. The copy
   would share the address, so also the sign-in and saved data, of the real site, and Forage's worker
   and links assume the root. `npm run preview` stays. A separate address could be a later plan.
2. **The switch (owner)**, asked in phase 6.

Decided here, open to being overruled: updates keep arriving silently on the next open, as today.
croft-pwa's own pages ask first; changing that is a design question, not part of publishing.

## Review Log

Two independent reviews, 2026-12-23, both with their own experiments. All findings are taken except as noted.

**Updates, publishing and rollback (15 findings).** The way back could leave installed copies blank (E7); an older merge
could publish over a newer; the retention rule could not be built and missed the readers who need it (now rule 3
and `published.json`); the version must cover the worker's code; a changed page with an unchanged start file was
never replaced (now a hash of the page); the version line was already wrong; no everyday rollback; E6. Not taken:
hashing every file to copy unchanged ones from the previous version, an optimisation for later.

**Build, tests and scope (23 findings).** Nothing would have tested what readers get between phases; the old cancel rule;
the pin without the publish script; the import without a name; jobs that install nothing; the proof that could
not fail; five journeys that test nothing; documents wrong from the moment of the switch; what was put off had no
home. Not taken: making the security scan stop a publish (stated above as an exception).

## Execution Log

**2026-12-24, phases 5 and 6** (pull requests #118 and #119; the owner approved the switch).

- **A failing check cannot publish.** On a throwaway branch allowed to publish, a journey failing on purpose left
  `deploy` skipped and no `gh-pages` (run 51511458586). Without it the same branch published what a local build
  makes, file by file (run 51512936491).
- **The weekly feed index ends in a publish**: started by hand, it committed `2bd9bd3` and that commit was published.
- **Setting the Pages source does not start a build.** The site served `main` for 7 more minutes, until
  `gh api -X POST repos/CroftCommunity/forage/pages/builds`.
- **Live, sharing off:** 231 files equal to `gh-pages`; a saved v102 copy went to the bundle and then to the next one;
  no page errors and no usage request in Chromium and WebKit. One supervised visit: two reports, both 200, nothing dropped.
- **Found on the way:** the `skins` journey refused a version name that starts with a letter, 6 builds in 16.
- **A real rollback and the next publish** (owner-approved, 13:01 to 13:15): `rollback.yml` put the version before #119 live
  in 70 seconds (run 51648859622), and an installed copy followed it. The next publish was stopped by a failing journey
  (run 51649122724) and went through on a second try. **Way back in a hurry: the rollback runs no journeys, the return
  to `main` runs all of them.**
- **That failure was a defect in the app, not in the test**: `view-modes` had failed the same way once that morning. A guest's
  reel could play its first video after the session was known and before the redraw. Fixed, with a journey that holds that moment open.

**Not done yet:**

- **The refusal of an older commit** is proven in `tools/publish-gate.mjs` only, not by two real merges.
- **The owner's phone:** open Forage twice, and sign in.
- **Phase 7**, after a few quiet days.
