// The divergence ledger (BSM §7, Appendix B). One list, three kinds:
//   frontier  — a path deliberately deferred; renders as a dashed chip and at
//               #/frontiers (invariant 7: deferring and registering are one commit)
//   proposal  — behavior one tier wants that the contract doesn't bless yet
//   tolerance — a named, bounded way two substrates/engine-variants may differ
//               and still pass conformance (invariant 9)
// The conformance harness refuses any observable difference not covered by an
// ACTIVE tolerance here. Adding an entry is a reviewed, committed act — that
// is the point: drift is either refused or documented, never silent.

export const LEDGER = [
  // ---- frontiers (js/frontier.js folded in, 2026-08-24) ----
  { id: 'DL-001', kind: 'frontier', capability: 'posting', label: 'Media upload',
    description: 'Post format tab is present but locked. Storage budget decision deferred; text and link posts only in v1.' },
  { id: 'DL-002', kind: 'frontier', capability: 'search', label: 'Search facets',
    description: 'Beyond the type filter (post/comment). Field, author, date facets require the scaled side.' },
  { id: 'DL-003', kind: 'frontier', capability: 'feeds', label: 'Custom multi-Field feeds',
    description: 'Build spec §13 deferred this. Saved feed compositions arrive with the api substrate.' },
  { id: 'DL-004', kind: 'frontier', capability: 'moderation', label: 'Metamoderation-style steward review',
    description: 'Deferred in build spec §10.4. Community review of steward actions needs the scaled side.' },
  { id: 'DL-005', kind: 'frontier', capability: 'moderation', label: 'Vote-ring detection',
    description: 'Build spec §11 out-of-scope list. Requires the scaled side.' },
  { id: 'DL-006', kind: 'frontier', capability: 'moderation', label: 'IP reputation',
    description: 'Build spec §11 out-of-scope list. Requires the scaled side.' },
  { id: 'DL-007', kind: 'frontier', capability: 'moderation', label: 'ML spam filtering',
    description: 'Build spec §11 out-of-scope list. Requires the scaled side.' },
  { id: 'DL-028', kind: 'frontier', capability: 'skins', label: 'Structural skinning (row density)', status: 'resolved',
    description: 'RESOLVED 2026-08-26 without granting skins layout power. A skin now declares prefersDensity and picks from the two densities the app already ships (card | compact), so it cannot express anything a reader cannot reach from the dial on the same board, and an explicit reader choice always wins. The original deferral asked what a skin must never be able to hide; this route never has to answer it, because the skin chooses from a menu the app controls. Structural rows with real columns remain unbuilt and unasked-for.' },

  // ---- proposals ----
  { id: 'DL-009', kind: 'proposal', capability: 'posting',
    description: 'Deleted-post title retention differs by tier: memory keeps the original title on the tombstone ("[deleted]" body, real title); the scoped tier CLEARS the title from the wire record (content really leaves the repo). No scenario observes a deleted post\'s title yet — when one does, pick a side and promote this to a tolerance or unify.',
    reason: 'Privacy leans toward clearing; continuity leans toward keeping. Deferred until a scenario cares.',
    date: '2026-08-25', status: 'open' },

  // ---- the wide lens (phase 6): tolerances + frontiers, chips in js/ui/lens-views.js ----
  { id: 'DL-010', kind: 'tolerance', capability: 'feed-ranking', tier: 'wide',
    description: 'Lens feed ORDER is the feed generator\'s own ranking, not our hot/top/best; membership (which posts appear) is the generator\'s too.',
    reason: 'The lens renders the owner\'s existing experience; re-ranking it would misrepresent the source.',
    tolerance: 'shape-contract only (no order comparison against memory)',
    date: '2026-08-25', status: 'active' },
  { id: 'DL-011', kind: 'tolerance', capability: 'voting', tier: 'wide',
    description: 'RETIRED 2026-08-27 (plan 2026-08-27-1). Was: lens scores are likes-only — ups = likeCount, downs = 0; bury counts do not exist on the network and controversial ranking is undefined at this tier.',
    reason: 'Bluesky has no downvote; pretending otherwise would fabricate data.',
    tolerance: 'score fields present, downs pinned 0',
    retired: 'The DIVERGENCE this excused no longer exists: the memory sandbox dropped downvotes too (owner, 2026-08-27), so both populations now agree that a vote is a boost or nothing. A tolerance is a standing permission for two tiers to disagree; when they stop disagreeing it is not satisfied, it is unnecessary. Kept as a record rather than deleted — the ledger is a history, and this row is the reason `downs` used to exist in shapes that no longer carry it.',
    date: '2026-08-25', retiredDate: '2026-08-27', status: 'retired' },
  { id: 'DL-012', kind: 'tolerance', capability: 'fields', tier: 'wide',
    description: 'Lens Field membership is the saved-feeds preference (pinned/saved feeds and lists), not a roster; memberCount is undefined.',
    reason: 'Fields = Feeds at this tier by design.',
    tolerance: 'field shape without roster-derived counts',
    date: '2026-08-25', status: 'active' },
  { id: 'DL-013', kind: 'frontier', capability: 'voting', tier: 'wide', label: 'Boost = like (write)',
    description: 'SHIPPED 2026-08-25 (plan 2026-08-25-1, 3c): boosting a lens post creates a real app.bsky.feed.like via the OAuth session; unboost deletes it by exact rkey. The invariant scan names this pair as the lens\' ONLY writes. (The sentence "bury remains without an analogue" was true until 2026-08-27 and is now stale in the other direction: there is no bury to lack an analogue for.)',
    date: '2026-08-25', status: 'shipped' },
  { id: 'DL-014', kind: 'frontier', capability: 'search', tier: 'wide', label: 'Guest lens search',
    description: 'searchPosts is 403 unauthenticated (probe-verified twice); guest search renders as a chip, sessions get real search.' },
  { id: 'DL-015', kind: 'frontier', capability: 'saving', tier: 'wide', label: 'Lens saves',
    description: 'Bookmarks are not public API surface; lens saved=false with a chip on the lens home.' },

  // ---- tolerances ----
  { id: 'DL-008', kind: 'tolerance', capability: 'feed-ranking',
    appliesTo: { probe: 'feedIds' },
    description: 'Feed ORDER may differ between ranking-engine variants or substrates; MEMBERSHIP may not.',
    reason: 'Ranking formulas are declared variant-swappable (engines are pure and pluggable); which posts are visible is policy and must agree exactly.',
    tolerance: 'set-equality',
    date: '2026-08-24', status: 'active' },

  { id: 'DL-018', kind: 'proposal', capability: 'commenting', tier: 'wide',
    description: 'Quote-respond as a first-class schema event: the wide tier renders quotes as thread continuation (3e) but the memory/BBS contract has replies only. The BBS idiom (quote-to-reply) wants this as a schema event; until then it is wide-tier-only rendering.',
    reason: 'Invariant 8 — behavior present at one tier carries a proposal before it renders. Decide when the BBS mode (phase 5) or a scenario cares.',
    date: '2026-08-25', status: 'open' },

  { id: 'DL-019', kind: 'tolerance', capability: 'moderation', tier: 'wide',
    description: 'The wide tier\'s moderation posture is ACCOUNT-derived (getPreferences + graph endpoints — muted words, label filters, adult toggle, mutes, blocks), while the memory tier\'s is EVENT-derived (local mod events). Same masking semantics, different source of authority; Forage stores no wide-tier moderation state (piggy-back principle, D10).',
    reason: 'A word muted on bsky.app must be muted here with no Forage UI — one posture, owned by the account.',
    tolerance: 'masking outcomes only; the authority source is not compared',
    date: '2026-08-25', status: 'active' },

  { id: 'DL-020', kind: 'proposal', capability: 'feeds', tier: 'wide',
    description: 'The trending rail rides app.bsky.unspecced.getTrendingTopics — an API Bluesky may break without notice (D8). The rail degrades to absent-with-words; each topic resolves to a feed generator (a /f/-kind stream, not a third kind).',
    reason: 'Invariant 8 — wide-only behavior, registered. Watch for the endpoint stabilizing or vanishing.',
    date: '2026-08-25', status: 'open' },
  { id: 'DL-021', kind: 'tolerance', capability: 'search', tier: 'wide',
    description: '/h/ hashtag boards are session-gated at the wide tier (searchPosts is 403 unauthenticated, probe-verified) while memory-mode /h/ is open to all seats (a local selector).',
    reason: 'The network gates search; the sandbox has no reason to.',
    tolerance: 'access gating only; board shapes match',
    date: '2026-08-25', status: 'active' },
  { id: 'DL-022', kind: 'frontier', capability: 'feeds', tier: 'wide', label: 'List-backed Fields',
    description: 'A Bluesky list (app.bsky.graph.list) is a member-curated board — philosophically a hand-curated ring. Deferred: needs its own probe (getListFeed shapes) and a unit.',
    date: '2026-08-25', status: 'open' },
  { id: 'DL-023', kind: 'frontier', capability: 'feeds', tier: 'wide', label: 'Starter packs',
    description: 'Bundles of feeds + people — a Field collection. Deferred until list-backed Fields exist.',
    date: '2026-08-25', status: 'open' },

  { id: 'DL-024', kind: 'frontier', capability: 'moderation', tier: 'wide', label: 'Manage moderation FROM forage',
    description: 'The Moderation panel is read-only by design (mirror + edit-on-bsky.app links, the lens tenet). Managing the posture from forage via putPreferences — round-trip proven at D10 — is this frontier.',
    date: '2026-08-25', status: 'open' },

  { id: 'DL-025', kind: 'frontier', capability: 'feeds', tier: 'wide', label: 'Feeds are not targetable; hashtags are',
    description: 'VERIFIED 2026-08-26 three ways: the app.bsky.feed.generator lexicon carries no criteria field (did, displayName, description, descriptionFacets, avatar, acceptsInteractions, labels, contentMode, createdAt — acceptsInteractions is feedback signals, contentMode is video-vs-text); describeFeedGenerator returns only a service DID + feed URIs + policy links; and the third-party builders (skyfeed.me/.xyz, graze.social, blueskyfeedcreator) publish NO definition records in their creators\' public repos — configs stay server-side. A feed is a black box behind getFeedSkeleton. CONSEQUENCE: /h/ hashtags are targetable BY CONSTRUCTION (write #x, you are in the #x stream) while /f/ feeds are not — the only inclusion instructions live in the human description prose, which is why the feed card renders it whole. Any future compose-to-feed affordance can only parse that prose heuristically and must be labeled a guess.',
    date: '2026-08-26', status: 'open' },

  { id: 'DL-026', kind: 'tolerance', capability: 'feeds', tier: 'wide', label: 'Content language is Forage-local, because the account has none',
    description: 'VERIFIED 2026-08-26 against the official lexicons and a live probe. (a) app.bsky.feed.post.langs EXISTS — array, maxLength 3, items format "language" — so a post SELF-DECLARES its language; a getPosts probe returned record.langs=["en"]. (b) app.bsky.feed.searchPosts accepts a `lang` parameter ("Filter to posts in the given language... server may override language detection"), so search-backed boards could filter server-side. (c) app.bsky.actor.defs contains NO language preference: the complete def list is adultContentPref, contentLabelPref, savedFeedsPref, savedFeedsPrefV2, personalDetailsPref, declaredAgePref, feedViewPref, threadViewPref, interestsPref, mutedWordsPref, hiddenPostsPref, labelersPref, bskyAppStatePref, postInteractionSettingsPref, verificationPrefs — and the string "lang" appears nowhere in the file. CONSEQUENCE: the official app\'s "content languages" setting is app-local, not account state. Forage can neither read nor honour it, so Forage\'s language preference is its own, device-local, and the profile panel says so. Divergence from the mirror-the-account principle, accepted because the account has nothing to mirror. CONFIRMED POSITIVELY 2026-08-26 in the official client (bluesky-social/social-app, which drives bsky.app): `contentLanguages` lives in src/state/persisted/schema.ts — the client\'s own persisted state, not account state — so this entry no longer rests on the absence of a lexicon def. That file also settles two details we had guessed right (tags are \'BCP-47 2-letter language codes without region\', and postLanguage defaults to deviceLanguageCodes[0]) and names two places forage differs ON PURPOSE: the official client defaults contentLanguages to the device languages (forage defaults to NO filter — narrowing what you see unasked is the opposite of the point) and falls back to \'en\' when the device says nothing (forage says nothing rather than claim a language it does not know). Not built here: social-app\'s per-post language selector (postLanguage + postLanguageHistory in the composer). Revisit if atproto adds a language pref.',
    date: '2026-08-26', status: 'open' },

  { id: 'DL-027', kind: 'frontier', capability: 'compose', tier: 'wide', label: 'Composing is text-only, and mentions are not resolved',
    description: '3w publishes app.bsky.feed.post records with byte-indexed facets for #hashtags and bare http(s) links, both limits enforced from the lexicon (300 graphemes AND 3000 utf-8 bytes — a family emoji is 1 grapheme and 25 bytes, so the byte cap is reachable under the character cap). Images SHIPPED in phase 3 (2026-08-26): up to 4, alt text required (the server refuses a missing one and would silently accept a blank one), size gated client-side because uploadBlob returns 200 for an oversized blob and only createRecord refuses it, aspectRatio derived from the preview so a reader\'s feed does not jump as each image loads. NOT built: video/gallery embeds, external link cards; @mention facets (they need a resolveHandle per mention, and a mention that silently renders as plain text is worse than none, so they are left unfaceted and the composer says nothing about them); self-labels (content warnings); quote-posting from the composer; EDITING a post (that is putRecord, which the lens still does not do — the only way to change a post is to delete it and write another, which is what the network itself does). Deleting your own post SHIPPED in phase 2 (2026-08-26), guarded by a parsed-uri ownership check so a delete can never address another repo. A post appears on the writer\'s Bluesky account immediately but may lag in a hashtag board, because those ride search indexing — the composer does not refetch the board and does not pretend the post is there.',
    date: '2026-08-26', status: 'open' },

  { id: 'DL-037', kind: 'tolerance', capability: 'feeds', tier: 'mock', label: 'A sandbox feed is governed; a Bluesky feed is not',
    description: 'Both populations now call the place posts live a FEED (rename 2026-08-26, owner-directed: the sandbox term was "Field"). The rename went through the data contract, not just the labels — event types (field.created → feed.created), payload keys (fieldId → feedId), and the lexicon id (fyi.forage.field → fyi.forage.feed). Pre-1.0, so no migration layer: a log written before the rename cannot be folded, and store.legacyLog() detects it and refuses rather than folding it into an empty world, because the reducer has no default branch and silence would look identical to a first visit. Records already written to the live PDS under fyi.forage.field are orphaned by design. THE DIVERGENCE THE WORD NOW HIDES: a sandbox feed has membership, stewards and a public audit log; a Bluesky feed has none of those and cannot be posted into at all (DL-025). One word, two governance models — accepted because the shape is genuinely the same and the governance difference is stated wherever it matters. Phase 5 restores membership to a feed in the private BBS. Also renamed to avoid the collision this created: the ranked-listing selector and view (sel.feed/feedView) became sel.board/boardView, matching the vocabulary the lens already used.',
    date: '2026-08-26', status: 'open' },

  // ---- the ring dial (plan 2026-08-25-1, 3b) ----
  { id: 'DL-016', kind: 'frontier', capability: 'feeds', tier: 'wide', label: 'Ring beyond the cap',
    description: 'mutuals+1 draws the first 25 members (D6-measured cap; latency is not the bound — board noise is). The chip reports the TRUE member count; drawing the full ring (sampling, rotation, or paging members) is this frontier.',
    date: '2026-08-25', status: 'open' },
  // ---- feed discovery: sorts, windows, liveness (plan 2026-08-26-1) ----
  { id: 'DL-035', kind: 'tolerance', capability: 'moderation', tier: 'wide', label: 'A logged-out visitor gets a strict label floor, because there is no account to mirror',
    description: 'Signed in, moderation is the ACCOUNT\'s: Forage mirrors adultContentPref and contentLabelPref and adds no switch of its own (the piggy-back principle, D10) — including the account\'s choice to turn things ON. Logged out there is nothing to mirror, so instead of a permissive default a guest gets a fixed floor that hides unconditionally: porn, sexual, nudity, sexual-figurative, graphic-media, gore, self-harm, torture, corpse, !hide, !takedown, !warn. Modelled on bluebird\'s label floor (CroftC/bluebird/src/feed/labels.ts) and carrying its three rules: HIDE rather than blur-with-reveal (a tap-to-reveal control is a decoy door — it presents the material as one gesture away while pretending to withhold it), honour negated labels as retractions, and read the AUTHOR\'s labels as well as the item\'s. Applies to posts and to feed generators alike.',
    reason: 'The honest answer to "what would this visitor have chosen" is the safe thing, not everything.',
    tolerance: 'guest-tier visibility is narrower than any signed-in tier; not compared against memory',
    date: '2026-08-26', status: 'active' },
  { id: 'DL-036', kind: 'tolerance', capability: 'moderation', tier: 'wide', label: 'Muted content is ABSENT, never present-with-a-label',
    description: 'A muted word or muted account removes the post from boards, search and threads entirely — the same disappearance a blocked author already got. Forage previously rendered a placeholder row reading "[muted — matches your muted words]", which defeated the mute twice: the row still cost the reader a line of attention, and it announced exactly what was being withheld. Muting is CLIENT-SIDE RENDERING GUIDANCE — the account said "do not show me this" — and the only rendering that honours it is nothing at all. In a thread the node disappears with its subtree, exactly as a blocked author\'s already does. Divergence from bsky.app, which shows an expandable muted placeholder in threads.',
    reason: 'Owner, 2026-08-26: "it should just be absent — it\'s client side rendering guidance and we are confusing it in that case."',
    tolerance: 'muted items absent rather than masked; thread reply counts differ from bsky.app by the muted subtree',
    date: '2026-08-26', status: 'active' },
  { id: 'DL-031', kind: 'tolerance', capability: 'feeds', tier: 'wide', label: 'Discovery ordering is Forage-local',
    description: 'The AppView\'s popular-feeds order is an opaque internal score (its cursor is a bare integer, and the list is NOT sorted by likeCount — probed 2026-08-26). Forage renders that order untouched as "Popular" and computes every other sort itself over the loaded corpus. It can do so honestly because the browse corpus is BOUNDED: 117 feeds, 2 requests, 0.62s, then cursor:null. A search query is the opposite — a real index over the whole generator population — so the sorts DISABLE on search and the server\'s relevance order stands.',
    reason: 'Re-deriving a ranking we did not compute would misrepresent it; sorting a slice of an unbounded index would present itself as a ranking of everything that matched.',
    tolerance: 'discovery list order is not compared against memory',
    date: '2026-08-26', status: 'active' },
  { id: 'DL-032', kind: 'tolerance', capability: 'feed-ranking', tier: 'wide', label: '"Top" means two different things by board kind',
    description: 'On a /h/ hashtag board, Top is a SERVER ranking over the whole corpus: app.bsky.feed.searchPosts takes sort=top plus since/until (probe-verified with a session 2026-08-26), so "Top · this week" ranks every post that matched. On a /f/ generator board there is no such lever — getFeedSkeleton takes only limit and cursor (DL-010) — so Top is a local sort over what we could page in. The two surfaces therefore answer the same control differently, and each says which it did: the /h/ board names Bluesky as the ranker (and that its "top" weighs engagement, not likes alone — a probe returned 152, 113, 1478, 122, 168 likes in that order), while the /f/ board keeps the "sorted within the loaded posts" caveat.',
    reason: 'One of the two surfaces can do better than DL-010 and it would be dishonest to hold it back — but equally dishonest to let the /f/ board imply it did the same thing.',
    tolerance: 'board order compared per board kind, never across',
    date: '2026-08-26', status: 'active' },
  { id: 'DL-034', kind: 'tolerance', capability: 'feeds', tier: 'wide', label: 'Adoption signals come from a second read host',
    description: 'The share count and starter-pack count on a feed card come from constellation.microcosm.blue, an atproto-wide backlink index — NOT from the AppView, which exposes neither (ADR-004, amending ADR-002 for this narrow case). Bounded by construction: counts on feed generators only, never an intake path; degrade to ABSENT rather than to zero, so a host that is down removes the line instead of claiming nobody shared the feed; no viewer identity is ever sent, because the read goes through the plain transport and never the session. Windows are decoded from the backlink rkeys themselves (TIDs carry a microsecond timestamp), so a window costs no extra request.',
    reason: 'The question has no other answer: joining is private (DL-033) and no app.bsky endpoint counts quotes-of-a-feed or pack inclusions.',
    tolerance: 'adoption fields absent at every tier but wide, and absent at wide when the host does not answer',
    date: '2026-08-26', status: 'active' },
  { id: 'DL-033', kind: 'frontier', capability: 'feeds', tier: 'wide', label: 'Feed adoption is unmeasurable',
    description: 'There is no public "how many people use this feed" anywhere. Joining a feed writes savedFeedsPrefV2, which is per-actor PRIVATE, and the network-wide backlink index confirms app.bsky.feed.save holds ZERO records (constellation.microcosm.blue, 2026-08-26). likeCount — and the 7d/30d windows Forage counts off getLikes — is the only public adoption signal that exists, and it is a proxy. Sibling of DL-025: what a feed is cannot be read off the network, and neither can who uses it.',
    date: '2026-08-26', status: 'open' },
  { id: 'DL-017', kind: 'frontier', capability: 'feeds', tier: 'wide', label: 'Ring criteria beyond the follow graph',
    description: 'Rings are follow-graph-shaped (mutuals, mutuals+1). Criteria like interaction density, lists, or shared-feed affinity are deferred until a ring proves too coarse.',
    date: '2026-08-25', status: 'open' },
  { id: 'DL-038', kind: 'tolerance', capability: 'routing', tier: 'wide', label: 'Sharing INTO Forage is a Bluesky-population door, and only Android has one',
    description: 'The installed PWA registers a W3C Web Share Target (manifest.webmanifest -> GET /share), so a post shared from the Bluesky app — or Blacksky, or any social-app-family client, since the path shape is matched and the host is not — opens as a Forage thread. It exists in the Bluesky population ALONE: a bsky.app link has no meaning in the memory sandbox, so /share gates with words there like every other cross-population route. Two boundaries ride with it and neither is ours to close. (1) The target only registers for an INSTALLED PWA (MDN, share_target: "Your PWA can only act as a web share target if it has been installed"). (2) It does not exist on iOS at all: mdn/browser-compat-data records share_target as Chrome Android 76, Chrome 89, Opera Android 63, mirrored by Edge and Samsung Internet, and FALSE for Safari, Safari iOS, Firefox and Firefox Android. There is no polyfill — a web app cannot enter the iOS share sheet by any route — so an iPhone reader keeps copy-and-paste, and the README says so rather than letting them conclude their install is broken.',
    reason: 'A door that only one population and one platform can open is a real divergence, not a bug to fix: the missing halves are a browser feature Apple has not shipped and a population where the payload is meaningless.',
    tolerance: 'route present in the bluesky population only; no memory-tier analogue is expected or compared',
    date: '2026-09-04', status: 'active' },

  // ---- the feed index (plan 2026-09-08-plan-feed-index-and-jumpstarts) ----
  { id: 'DL-039', kind: 'tolerance', capability: 'feeds', tier: 'wide', label: 'Discovery in the Bluesky population starts from a prepopulated index the forager can replace',
    description: 'Browse feeds is the AppView\'s popular list (117) UNION a file that ships with the app (data/feed-index.json: ~1,500 feeds and ~1,300 starter packs, built weekly by CI and committed to main). Every row says whose it is. The memory population has no analogue: its feeds are the scenario library\'s. The index is an editorial act, so it is the forager\'s to dump — add theirs over ours, replace ours, or off (Advanced → Discovery index) — through the same validator. Device-local today; the PDS record is the named follow-up (TODO.md).',
    reason: 'Owner, 2026-09-08: prepopulated discovery must be user-manageable — "the only way this stays equitable … and independence from a central authority".',
    tolerance: 'the Bluesky browse corpus is larger than the AppView lists and includes rows the AppView never returns; not compared against memory',
    date: '2026-09-09', status: 'active' },
  { id: 'DL-040', kind: 'tolerance', capability: 'moderation', tier: 'wide', label: 'An index row\'s labels are a hint; the live view\'s labels are the authority, and the two can disagree',
    description: 'The index carries the labels a feed or starter pack had at harvest time (0.5% of feeds carry any on the network; adult feeds visibly exceed that). The app applies posture to the hint on first paint, then AGAIN to the live view when a row hydrates or a starter pack opens — a row the file showed can disappear once its live labels arrive, and a row the file hid stays hidden even if the network has since dropped the label (it is not hydrated). The age of the file is shown on every count line so the disagreement has a visible cause.',
    reason: 'A week-old hint that saves a round-trip is worth having; pretending it is current is not.',
    tolerance: 'a row may vanish on hydration; a file-hidden row is not re-checked live until the next harvest',
    date: '2026-09-09', status: 'active' },
  { id: 'DL-041', kind: 'tolerance', capability: 'feeds', tier: 'wide', label: 'A board can be shown as a reel — clip (videos) or gram (pictures) — in the Bluesky population only',
    description: 'The View pill under the ring pill (js/view-mode.js, js/ui/reel.js) shows the SAME posts a board would show as rows, narrowed to the ones carrying the mode\'s media, one per screen, with the post\'s own compact row and actions under each frame. The ring, the language filter, the window sort and the moderation posture apply first, exactly as for rows. The memory population\'s seeded posts carry no media embeds, so its boards have no reel yet: the pill is drawn (it is one preference, device-local, like density) and a sandbox board in clip or gram mode is an honest empty reel with the way back.',
    reason: 'Owner, 2026-09-16, on the clips mock: a mode of viewing, video-centred or image-centred, usable at any ring scale, chosen under the ring slider.',
    tolerance: 'the memory board renders rows whatever the view mode; the reel is Bluesky-only until the sandbox carries media',
    date: '2026-09-17', status: 'active' },
];

export const frontiers = () => LEDGER.filter((e) => e.kind === 'frontier');
export const tolerances = () => LEDGER.filter((e) => e.kind === 'tolerance' && e.status === 'active');

// The named tolerance comparators. 'set-equality': order-insensitive equality
// over arrays of ids; anything else must be added HERE, in the same commit as
// the ledger entry that names it.
export const COMPARATORS = {
  'set-equality': (a, b) =>
    Array.isArray(a) && Array.isArray(b) &&
    a.length === b.length && [...a].sort().every((v, i) => v === [...b].sort()[i]),
};
