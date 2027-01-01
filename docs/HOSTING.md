# Hosting, domain & brand ops — forage.fyi

date: 2026-08-24 (as-built after the graze→forage cutover;
provenance: `plans/2026-08-21-1-plan-rename-graze-to-forage.md` + its Execution log)

## Serving model

GitHub Pages serves the **`gh-pages` branch**, which only CI writes. A merge to `main` runs every job of `ci.yml`;
when all have passed, `deploy` publishes the bundle the browser journeys ran on (`npm run build`). A failing check
publishes nothing. The secrets and dependency scans are a workflow of their own and do not stop a publish.

What is live: `curl -s https://forage.fyi/version.json` names the version and the commit of `main` it was built from.

- **Published:** the bundle (`app/`), the page, styles, skins, pictures, the feed index, the video player, `lexicons/`,
  `client-metadata.json` (its address is the app's identity for sign-in: never move it), and the files
  `build/site.mjs` lists. Nothing else in the repo is.
- **Files a build replaces stay for 7 days.** `published.json` on `gh-pages` says since when.
- **An older merge that finishes after a newer one does not publish.**
- **Going back:** `git log origin/gh-pages`, then
  `gh workflow run rollback.yml -f to=<full sha of the version you want>`. The next merge publishes over it, so
  fix or revert on `main` too. Installed copies update to the earlier version like to any other.
- **If the bundle itself is the problem:** Pages can serve `main` again, whose files still run unbuilt (until phase 7 of
  `plans/2026-12-23-plan-publish-step-and-bundling.md`):
  `gh api -X PUT repos/CroftCommunity/forage/pages -F 'source[branch]=main' -F 'source[path]=/'`. A reader without the
  app installed who holds a page of the bundle then sees a blank one for up to 10 minutes.
- **The weekly feed index** (`feed-index.yml`) commits to `main` and starts `ci.yml` itself: a push by a workflow starts no other.

The `CNAME` file is copied into the build; change the custom domain there, not only in the Pages settings, or the next
publish puts the old one back.

- Custom domain: **forage.fyi**, HTTPS enforced (http and www 301 to the https apex).
- Certificate: Let's Encrypt via GitHub, covers **apex + www**, auto-renews.
- Config check: `gh api repos/CroftCommunity/forage/pages`
- DNS diagnosis: `gh api repos/CroftCommunity/forage/pages/health` — the `alt_domain`
  block is the www verdict. This endpoint is what finally explains a stuck cert.

## Domain (Porkbun)

**forage.fyi** — purchased 2026-08-21, **premium tier**: ~$16.90/yr renewal in
perpetuity (never drops to base .fyi pricing). **Keep auto-renew on** — lapsed premium
dictionary words are drop-caught within hours. Registrar DNS (Porkbun, Cloudflare-backed
nameservers):

| Type | Host | Answer |
|---|---|---|
| A ×4 | apex | `185.199.108.153` `.109.153` `.110.153` `.111.153` |
| AAAA ×4 | apex | `2606:50c0:8000::153` … `:8003::153` |
| CNAME | `www` | `croftcommunity.github.io` |

## The two cert lessons (hard-won 2026-08-23/24 — do not re-learn)

1. **The `www` record is required, not optional.** GitHub provisions ONE cert covering
   apex + www. With no `www` record, issuance sticks at `approved` forever and the
   Pages UI shows `InvalidDNSError` for www.
2. **`www` must CNAME to `croftcommunity.github.io` — never to the apex.** The
   www→apex mirror (used by arecipe.app) serves fine but fails GitHub's checker
   (`is_cname_to_github_user_domain: false`, detected as "proxied"), which loops the
   cert at `dns_changed` indefinitely and silently disables `https_enforced`.
   (arecipe.app likely has this latent issue today.)

Recovery for a genuinely stuck cert: remove and re-add the custom domain. Via API,
`PUT {"cname": null}` may not work — `DELETE /repos/.../pages` removes the WHOLE Pages
site; recreate with `POST /pages {"source":{"branch":"gh-pages","path":"/"}}` then
`PUT -f cname=forage.fyi`. This is safe (the site rebuilds from gh-pages) and doubles as a
clean provisioning reset.

**Verifying DNS from a dev machine:** beware interfering resolvers (OpenDNS intercepts
new domains with 146.112.x.x block pages). Trust only the authoritative NS
(`dig @maceio.ns.porkbun.com …`) or a pinned-IP probe
(`curl --resolve forage.fyi:443:185.199.108.153 https://forage.fyi`).

## graze.ing (the predecessor domain)

**Retired dark 2026-08-24** (owner decision, no redirect): all DNS records removed,
registration kept. Renew-or-lapse is an open owner decision at renewal time
(discovery ROADMAP_TODO E122). Do not point anything at it.

## Clean paths on Pages (no rewrite rules)

Forage uses real paths (`/h/gardening`, `/f/@creator/rkey`), and GitHub Pages has no
rewrite configuration. Two things make that work, and both must stay true:

- **`404.html` is a byte-identical copy of `index.html`** — Pages serves it for any
  unknown path, so a deep link boots the app. `test/shell.test.js` asserts the two
  files stay identical; if you edit one, copy it to the other.
- **The service worker answers navigations from the cached shell**, which turns those
  deep links into real `200`s once it is installed, and makes them work offline.

**Known caveat:** a visitor's (or a crawler's) *first* hit on a deep link, before the
worker is installed, gets Pages' **404 status** with the correct body. Search engines
may treat that as a missing page. The only real fixes are a host with rewrite rules or
prerendering — neither is done; decide if and when discoverability matters.

Every asset reference must be **absolute**. A route-relative `./icons/x.png` resolves
against `/f/` on a deep link and 404s; `test/invariants.test.js` scans for them.

## Service worker & deploys

The published worker is generated (`build/worker.js`): its list is every file the app needs, and its version is a
fingerprint of those files and its own code. So a merge that changes only a plan is not a new version for anyone.

**`sw.js` in the source is kept by hand** until phase 7, for the way back to `main`: a new module goes in `SHELL`, and
a change to runtime files bumps `CACHE` (`forage-vN`).

**Updates** (both workers; tests: `e2e/update.workflow.mjs`, `e2e/update-built.workflow.mjs`). The new version is fetched while the old one runs, and
the next open is new.

- **A version is stored whole or not at all.** Every file is fetched past the browser's 10-minute cache and
  checked before anything is stored. If one is missing, the install fails, the version on the device keeps
  working, and the browser tries again on the next open.
- **The page must be this version's.** GitHub's own cache can hand out the previous page for up to 10 minutes
  after a publish, and ignores a request for a fresh one. The worker checks the page before it stores anything.
- **The version before is kept on the device**, for a tab that is still running it. So Settings, and anyone
  looking at the caches, sees two; the newest is the one in charge.
- **A version's own files are never refreshed in the background.** Refreshing them wrote the next version's files into
  the running version's cache one at a time, so after a publish one version's page ran the next one's start file
  (the hand-kept worker, until 2027-01-01; `build/worker.js` never did). A version changes whole, by its install.
- What is not in the list, such as the feed index, is stored when first used and refreshed for next time.
- `/sw.js` and `/version.json` are never answered from a cache.

**Two rules about `SHELL`, both learned the hard way (v20/v21, 2026-08-26):**

1. **Every runtime module must be listed**, and `test/shell.test.js` fails the build
   if one is missing. Adding a module means adding it to `SHELL` *and* bumping `CACHE`.
2. **No duplicate URLs.** `Cache.addAll()`, which the worker used until v102, rejects the entire install if two entries
   resolve to the same URL — and `'/'` and `'./'` are the same URL. When this happened,
   the worker **never installed**, silently: `caches.open()` had already created the
   cache, so a cache existed with nothing in it, there was no offline shell, and deep
   links kept returning 404 status for two releases. Nothing in the console said so.
   The version readout in Settings is what surfaced it ("no cached shell on this
   device"), and `test/shell.test.js` now resolves every entry and fails on collisions.

Verifying a deploy actually took: `version.json` names your commit, and Settings → the version row says
*current* on the second open.

## Brand assets

- In-repo, web-ready: `icons/` (favicon-32, 192/512, maskable-512 with real paper
  margins, apple-touch-180), `assets/logo-wordmark.jpg` (hero), `assets/banner-forum.jpg`
  (About page + og:image), `assets/rook_banner_web.jpg` (spare wide banner).
- **Originals** (5MB/2.9MB/2.2MB, byte-verified): discovery repo,
  `alpha/seeds/forage-brand/` — never re-add them here.
- Palette: warmed toward the illustration in the 2026-08 brand pass — tokens and the
  AA-validated pairs live in `css/tokens.css` (both dark selectors must stay in sync).
- Social card: og/twitter meta in `index.html`, absolute URLs required.
