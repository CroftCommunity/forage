// The wide lens (6b): PURE shapers from bsky AppView views into the exact
// result shapes our selectors emit, so the standing UI renders the owner's
// Bluesky as a forum unchanged. Read-first: every permission that would write
// is false (writes stay on `memory`; boost-as-like is a ledgered frontier).
// Divergences from the memory tier are ledgered: scores are likes-only
// (DL-011), ordering is the feed generator's (DL-010), membership is the
// saved-feeds preference (DL-012).

// Lens surfaces are read-only; the write gates all stay shut (frontier chips,
// never dead buttons — the UI renders these as deferred, invariant 7).
import { buildPost, withTag, IMAGE_LIMITS } from '../compose.js';
import { RUNG_IDS, inRing, scopeFor, scopeMembers } from '../rings.js';
import { FILTER as REEL_FILTER, orderMembers, nextWave, carryOn, encodeCursor, decodeCursor, roundRobin, poolFor } from '../reel-plan.js';
import { matches as typeMatches } from '../type-filter.js';
import { sortItems, mixWeight } from '../engines/rank.js';
import { deal } from '../mix-deal.js';
import { validateRecord } from '../lexicon.js';
import { MIX_DEFS, FEEDINDEX_RECORD } from '../lexicons.js';
import { FEEDINDEX_COLLECTION, FEEDINDEX_RKEY, INDEX_BYTES_MAX, indexUrlProblem } from '../feed-index-record.js';
import { gifOf, parseAlt } from '../gif.js';
import { followRecord, chunk } from '../follow-all.js';

export const LENS_PERMS = Object.freeze({
  viewerId: null, loggedIn: false, admin: false, probation: false,
  isSteward: false, isOwner: false, bannedHere: false, banInfo: null,
  canView: true, canVote: false, canComment: false, canPost: false,
  canReport: false, canCreateFeed: false, canModerate: false,
  canManageFeed: false, canSuspendAccount: false, canCloseFeed: false,
  reportWeight: 0,
});

const NSFW_LABELS = new Set(['porn', 'sexual', 'nudity', 'graphic-media', 'gore']);

// ---- 3f: the account's moderation posture (piggy-back principle, D10) ----
// Forage stores NO moderation state: the posture derives from the account's
// own preferences + graph endpoints and applies IN THE SHAPE LAYER.

const ADULT_LABELS = new Set(['porn', 'sexual', 'nudity', 'sexual-figurative']);

// OQ5 (owner, 2026-08-26): a LOGGED-OUT visitor gets the strictest stance, not
// a permissive default. They have no account to mirror, so the piggy-back
// principle has nothing to piggy-back on — and the honest answer to "what would
// this person have chosen" is "the safe thing", not "everything".
//
// This floor is bluebird's, deliberately: same set, same rules
// (CroftC/bluebird/src/feed/labels.ts, the "label floor"). Its reasoning holds
// here too — we HIDE rather than blur-with-reveal, because a tap-to-reveal
// control is a decoy door: it presents the material as one gesture away while
// pretending to withhold it.
//
// Signed in, this does NOT apply. The account's own settings govern, including
// the choice to turn things ON. Mirroring that is the whole point.
export const GUEST_FLOOR = Object.freeze(new Set([
  // adult / sexual
  'porn', 'sexual', 'nudity', 'sexual-figurative',
  // violence / graphic / self-harm
  'graphic-media', 'gore', 'self-harm', 'torture', 'corpse',
  // system-level moderation actions
  '!hide', '!takedown', '!warn',
]));

export const EMPTY_POSTURE = Object.freeze({
  mutedWords: [], labelPrefs: new Map(), adultEnabled: false,
  mutedDids: new Set(), blockedDids: new Set(), blockUriByDid: new Map(), hideBadges: false,
  hiddenUris: new Set(), // 4b "Hide for me": device-local, never a request
  // OQ5: the guest posture IS the floor. A session replaces this wholesale.
  floor: GUEST_FLOOR,
});

// Pure: the D10 payloads → one posture object. Expired muted words drop at
// build time (the posture is rebuilt per session entry, not long-lived).
export function buildPosture({ preferences = [], mutes = [], blocks = [], listMutes = [], listBlocks = [] } = {}, nowMs) {
  const t = (x) => (x.$type || '').replace('app.bsky.actor.defs#', '');
  const mutedWords = preferences.filter((p) => t(p) === 'mutedWordsPref')
    .flatMap((p) => p.items || [])
    .filter((w) => !w.expiresAt || Date.parse(w.expiresAt) > nowMs);
  const labelPrefs = new Map(preferences.filter((p) => t(p) === 'contentLabelPref')
    .map((p) => [p.label, p.visibility]));
  const adult = preferences.find((p) => t(p) === 'adultContentPref');
  const verifPref = preferences.find((p) => t(p) === 'verificationPrefs');
  return {
    mutedWords, labelPrefs,
    adultEnabled: adult ? !!adult.enabled : false,
    mutedDids: new Set(mutes.map((u) => u.did)),
    blockedDids: new Set(blocks.map((u) => u.did)),
    // Phase 4a: unblock deletes a RECORD, so the menu needs each block's uri —
    // getBlocks carries it as viewer.blocking (D2-verified).
    blockUriByDid: new Map(blocks.filter((u) => u.viewer?.blocking).map((u) => [u.did, u.viewer.blocking])),
    hideBadges: !!verifPref?.hideBadges,
    // OQ5: a signed-in account carries NO floor — its own settings govern.
    floor: null,
    listMuteCount: listMutes.length, listBlockCount: listBlocks.length,
  };
}

// The ring rides ON the posture rather than inside buildPosture, because it is
// not one of the D10 moderation payloads: it is computed from the social graph,
// it changes when the reader moves the pill, and it must be replaceable without
// re-fetching mutes and blocks. Pure — a new posture comes back, the old one is
// untouched.
//
// `members: null` is World: the ring does not narrow. That is NOT "unfiltered"
// — this guard is the last of four, and blocks, mutes, muted words and label
// prefs have all already run by the time it is consulted. An empty Set is a
// third thing again: narrow to nobody, a legitimate (if quiet) ring that paints
// an empty board. js/rings.js owns that distinction and this preserves it
// rather than collapsing the two into a falsy check.
//
// `opensThreads` is the punch-hole (owner, 2026-09-04): on a thread whose root
// is inside the ring, replies and quotes from outside it show. It is carried
// here so a thread override — which rebuilds the ring and nothing else — keeps
// it, and it is consulted by shapeLensThread alone: it opens threads, never
// posts, and never a board.
//
// A BOARD is not filtered here. Its page keeps what the ring would hide, and the board asks
// `lens.inRing` as it draws (plan 2026-12-24-plan-ring-on-the-board).
export function withRing(posture, { members = null, opensThreads = false } = {}) {
  return {
    ...posture,
    ring: {
      members: members == null ? null : new Set(members),
      opensThreads: !!opensThreads,
    },
  };
}

// Last policy in the order, and the weakest: it can only ever remove, and it
// never restores. A posture with no ring, or a ring set to World, does no
// NARROWING of its own — everything the three policies above it hid stays
// hidden.
function outsideRing(post, posture) {
  const members = posture.ring?.members ?? null;
  return members !== null && !members.has(post.author?.did);
}
const unringed = (posture) => (posture.ring ? withRing(posture, { ...posture.ring, members: null }) : posture);

// A muted-word entry hits this post? targets: 'content' (text) and/or 'tag';
// actorTarget 'exclude-following' spares authors the viewer follows.
function mutedWordHits(w, post) {
  if (w.actorTarget === 'exclude-following' && post.author?.viewer?.following) return false;
  const needle = w.value.toLowerCase();
  const tags = (post.record?.tags || []).map((x) => String(x).toLowerCase());
  if ((w.targets || []).includes('tag') && tags.includes(needle)) return true;
  if ((w.targets || []).includes('content') && String(post.record?.text || '').toLowerCase().includes(needle)) return true;
  return false;
}

// Label disposition under the posture: 'hide' | 'warn' | null. Takes anything
// that carries atproto `labels` — a post view OR a feed-generator view; the
// rules are identical by construction, which is the point (4a).
// Effective label values on a thing AND on whoever authored it. Two rules that
// were missing before OQ5:
//   - `neg: true` is a RETRACTION. The labeller took it back; treating it as
//     live is simply wrong, and it was silently over-hiding.
//   - an account can be labeled without its individual posts being labeled, so
//     the author's labels count as much as the post's. A feed generator's
//     creator is the same relationship.
function effectiveLabels(labelled) {
  const own = labelled.labels || [];
  const byAuthor = labelled.author?.labels || labelled.creator?.labels || [];
  return [...own, ...byAuthor].filter((l) => !l.neg).map((l) => l.val);
}

function labelDisposition(labelled, posture) {
  let warn = null;
  for (const val of effectiveLabels(labelled)) {
    // OQ5: the guest floor comes FIRST and admits no reveal.
    if (posture.floor?.has(val)) return { mode: 'hide' };
    if (ADULT_LABELS.has(val) && !posture.adultEnabled) return { mode: 'hide' };
    const v = posture.labelPrefs.get(val);
    if (v === 'hide') return { mode: 'hide' };
    if (v === 'warn') warn = warn ? { mode: 'warn', labels: [...warn.labels, val] } : { mode: 'warn', labels: [val] };
  }
  return warn;
}

// 4a: the feed-facing name for the same rule. A feed generator publishes
// `labels` exactly as a post does, and discovery used to drop them — so an
// account with adult content off still saw adult-labelled feeds. There is no
// Forage-side adult toggle: the account's imported posture decides, and for a
// guest (EMPTY_POSTURE) the answer is off.
export const feedDisposition = (view, posture) => labelDisposition(view, posture);

// ---- 3f: facets are BYTE-indexed (UTF-8), not UTF-16 — decode via bytes ----
// Returns [{text, facet?}] where facet = {type:'link'|'mention'|'tag', value}.
export function facetSegments(text, facets) {
  const bytes = new TextEncoder().encode(text);
  const dec = new TextDecoder();
  const spans = (facets || []).map((f) => {
    const feat = (f.features || [])[0] || {};
    const type = (feat.$type || '').split('#').pop();
    const value = type === 'link' ? feat.uri : type === 'mention' ? feat.did : type === 'tag' ? feat.tag : null;
    return { start: f.index?.byteStart ?? 0, end: f.index?.byteEnd ?? 0, type, value };
  }).filter((sp) => sp.value != null).sort((a, b) => a.start - b.start);
  const out = [];
  let at = 0;
  for (const sp of spans) {
    if (sp.start > at) out.push({ text: dec.decode(bytes.slice(at, sp.start)) });
    out.push({ text: dec.decode(bytes.slice(sp.start, sp.end)), facet: { type: sp.type, value: sp.value } });
    at = sp.end;
  }
  if (at < bytes.length) out.push({ text: dec.decode(bytes.slice(at)) });
  return out.length ? out : [{ text: '' }];
}

// post-text (2026-09-01): the trailing URL the card already IS.
//
// Bluesky's composer writes a shortened display string into the text
// ("www.videogameschronicle.com/news/sony-sa...") and puts the full uri in a
// #link facet, then attaches the same uri as an external embed. Forage renders
// the card WITH its title, description and host, so printing the raw url
// directly above it says the same thing twice — and at 390px that 43-character
// token has to break mid-word to fit. Trim it, and only it:
//
//   - the LAST facet only, and only when it ends the text (bar whitespace) —
//     an author who wrote a sentence around the link keeps their sentence
//   - only when the uri is the card's own (ignoring a trailing slash)
//   - never down to nothing: a url-only post would otherwise render blank
//
// Pure, and byte-honest: facet offsets are UTF-8, so the cut is made on bytes
// and decoded back, never on a UTF-16 index that an emoji would shift.
export function trimCardLink(text, facets, cardUri) {
  if (!text || !cardUri || !(facets || []).length) return { text, facets: facets || [] };
  const same = (a, b) => a.replace(/\/+$/, '') === b.replace(/\/+$/, '');
  const enc = new TextEncoder();
  const bytes = enc.encode(text);
  const last = [...facets].sort((a, b) => (a.index?.byteStart ?? 0) - (b.index?.byteStart ?? 0)).at(-1);
  const feat = (last.features || [])[0] || {};
  if ((feat.$type || '').split('#').pop() !== 'link') return { text, facets };
  if (!feat.uri || !same(feat.uri, cardUri)) return { text, facets };
  const end = last.index?.byteEnd ?? 0;
  // the facet must run to the end of the text — trailing whitespace is allowed
  if (new TextDecoder().decode(bytes.slice(end)).trim() !== '') return { text, facets };
  const kept = new TextDecoder().decode(bytes.slice(0, last.index?.byteStart ?? 0)).replace(/\s+$/, '');
  if (!kept) return { text, facets }; // a url-only post keeps its url
  return { text: kept, facets: facets.filter((f) => f !== last) };
}

const maskedByViewer = (post) =>
  !!(post.author?.viewer?.muted || post.author?.viewer?.blockedBy || post.viewer?.muted);

// Labels, mutes, muted words, and what the reader hid by hand: does any of them keep this
// post from them? The ring is not asked; it says whose board this is.
const isMasked = (post, posture) => labelDisposition(post, posture)?.mode === 'hide' || maskedByViewer(post)
  || posture.mutedDids.has(post.author?.did) || !!posture.hiddenUris?.has(post.uri)
  || posture.mutedWords.some((w) => mutedWordHits(w, post));
// The same for a post that arrives inside another, where a block has to be asked as well.
const withheldBy = (post, posture) => (post.author?.viewer?.blockedBy || posture.blockedDids.has(post.author?.did) ? 'blocked'
  : isMasked(post, posture) ? 'hidden' : null);

// What the network counts on a post, and what the reader did to it.
const stateOf = (post) => ({
  // Was `downs: 0` under DL-011 ("lens scores are likes-only"). That
  // tolerance RETIRED 2026-08-27 when the sandbox dropped downvotes too: the
  // two populations agree now, so there is no divergence to pin a zero for.
  likes: post.likeCount ?? 0,
  myVote: post.viewer?.like ? 1 : 0,
  likeUri: post.viewer?.like ?? null,
  // Phase 4a (plan 2026-08-29 post-and-thread): Save IS Bluesky's private
  // bookmark — viewer.bookmarked on the way in, the createBookmark /
  // deleteBookmark procedures on the way out (D1-verified).
  saved: !!post.viewer?.bookmarked,
  commentCount: post.replyCount ?? 0,
  repostCount: post.repostCount ?? 0,
  quoteCount: post.quoteCount ?? 0, // v12 decision 25: the ⟳ figure is reposts + quotes, bsky.app's
  repostUri: post.viewer?.repost ?? null, // 4a-iii: the unrepost input, like likeUri
  threadMute: !!post.viewer?.threadMuted, // 4b: Mute thread / Unmute thread (named so no "muted" string reaches a shaped board — lens-posture.test pins that)
});

// One bsky post view -> our post shape. `src` names the Feed this lens
// surface renders as: { feedId, feedSlug, feedTitle }.
// board-cards Phase 5a: the embed's `aspectRatio {width,height}` as `{w,h}`, so
// the media stage can size its frame BEFORE the picture loads. Absent, zero, or
// not a number (string widths exist on old records) is null — never NaN, never
// a coerced string — and a null stage sizes from the picture on load instead.
function aspectOf(ar) {
  const w = ar?.width, h = ar?.height;
  if (typeof w !== 'number' || typeof h !== 'number') return null;
  if (!(w > 0) || !(h > 0)) return null;
  return { w, h };
}

// 3i: one embed VIEW -> the media shape every surface renders. Extracted from
// shapeLensPost 2026-09-01 (quote-embed) because a QUOTED post's embed has to
// come out the same door as the quoting post's — the owner's report was a quote
// of a video that rendered as words alone, and a second copy of this ladder is
// how the two would drift. recordWithMedia gives up its media half; the record
// half is quotedOf's business.
function mediaOf(embedView) {
  const e = embedView?.$type === 'app.bsky.embed.recordWithMedia#view' ? embedView.media : embedView;
  if (e?.$type === 'app.bsky.embed.images#view') {
    return { kind: 'images', items: (e.images || []).map((i) => ({ thumb: i.thumb, full: i.fullsize, alt: i.alt || '', aspect: aspectOf(i.aspectRatio) })) };
  }
  // the newer way to post several pictures, with the same parts under other names
  if (e?.$type === 'app.bsky.embed.gallery#view') {
    return { kind: 'images', items: (e.items || []).map((i) => ({ thumb: i.thumbnail, full: i.fullsize, alt: i.alt || '', aspect: aspectOf(i.aspectRatio) })) };
  }
  // v13 decision 30: the playlist is what plays in place (HLS; Safari natively, elsewhere through vendored hls.js)
  if (e?.$type === 'app.bsky.embed.video#view') {
    return { kind: 'video', thumb: e.thumbnail || null, aspect: aspectOf(e.aspectRatio), playlist: e.playlist || null };
  }
  // 4i: `title` rides along because it is the external card's only human name,
  // and the view needs one — an <a> around a decorative thumbnail is otherwise
  // an unnamed link (SERIOUS, live 2026-08-26). Explicitly null when absent,
  // never the uri: distinguishing "no title" from a title that looks like a url
  // is what lets the view name the link honestly instead of inventing one.
  // post-text (2026-09-01): `thumb` is explicitly null when the page had no
  // og:image — the card renders its words without a stage. The guard here used
  // to be `external?.thumb`, so such a post produced no media at all and its
  // link went nowhere (press releases, statements).
  if (e?.$type === 'app.bsky.embed.external#view' && e.external?.uri) {
    // gif-embeds (owner, 2026-09-02): Bluesky's GIF button attaches the
    // animation as an ORDINARY external embed, so this branch has been drawing
    // a frozen JPEG thumbnail with a link out. Ask first whether the uri is
    // really an animation; a GIF is its own kind because it has sources, a
    // loop, a play state and a true aspect ratio that a link card never had.
    //
    // Deciding it HERE is what makes a quoted GIF, a reply GIF and a feed GIF
    // one piece of work — mediaOf is the one door (3i), and the alternative
    // was every view learning Bluesky's "ALT: " description hack for itself.
    const gif = gifOf(e.external.uri);
    if (gif) {
      const { text, authored } = parseAlt(e.external.description);
      return { kind: 'gif', player: gif.kind, thumb: e.external.thumb || null, uri: e.external.uri,
        title: e.external.title || null, aspect: gif.aspect,
        ...(gif.kind === 'video' ? { sources: gif.sources } : { src: gif.src }),
        // the alt is the description with Bluesky's prefix taken off; `authored`
        // separates alt a person wrote from the GIF's own title auto-filled in,
        // which is the duplication the owner reported
        alt: text, altAuthored: authored };
    }
    return { kind: 'external', thumb: e.external.thumb || null, uri: e.external.uri,
      title: e.external.title || null, description: e.external.description || '' }; // v13 decision 31: the card's words
  }
  return undefined;
}

// What an embed QUOTES, whichever wrapper it arrives in. Extracted 2026-09-02
// (self-thread embeds) for the same reason mediaOf was extracted for quote-embed:
// a second copy of this two-line ladder is how the two surfaces drift apart, and
// the hoisted self-thread part needs exactly the same answer the head needs.
const quotedRecord = (emb) => (emb?.$type === 'app.bsky.embed.record#view' ? emb.record
  : emb?.$type === 'app.bsky.embed.recordWithMedia#view' ? emb.record?.record : null);
const quotedIn = (emb, posture) => quotedOf(quotedRecord(emb), posture);
// A quoted post as the post it is: the same view, with its words under another name.
const isQuotedPost = (rec) => rec?.$type === 'app.bsky.embed.record#viewRecord' && !!rec.uri;
const asPostView = (rec) => ({ ...rec, record: rec.value, embed: rec.embeds?.[0] });

// 3e inbound: what a quote post is quoting. quote-embed (owner, 2026-09-01):
// the quoted record arrives HYDRATED — #viewRecord carries `embeds[]`, the same
// #view unions mediaOf already reads — so the quoted post's picture, video or
// link card is ours for free, and dropping it was why a quote of a video read
// as words alone on both surfaces.
//
// The guard is the $type, not the uri. #viewNotFound, #viewBlocked and
// #viewDetached all carry a uri and no words, and so do the non-post embeds (a
// feed generator, a list, a starter pack, a labeler): keying on `uri` drew every
// one of them as a post card reading "[unknown]" over an empty excerpt. A quote
// whose target is gone is a real state and says so in a word; a quote of a feed
// is not a quoted post at all and shapes to nothing.
const QUOTE_GONE = {
  'app.bsky.embed.record#viewNotFound': 'notFound',
  'app.bsky.embed.record#viewBlocked': 'blocked',
  'app.bsky.embed.record#viewDetached': 'detached',
};
function quotedOf(rec, posture) {
  const gone = QUOTE_GONE[rec?.$type];
  if (gone) return { uri: rec.uri, unavailable: gone };
  if (!isQuotedPost(rec)) return undefined;
  // The reader's own rules reach the quoted person too (plan 2026-12-23): the card is the
  // quoter's sentence half finished, so it says something is withheld and not what.
  const withheld = withheldBy(asPostView(rec), posture);
  if (withheld) return { uri: rec.uri, unavailable: withheld };
  // The first embed that yields media wins: `embeds` is a list because a record
  // can carry recordWithMedia, and only one of them is ever the picture.
  const media = (rec.embeds || []).reduce((found, e) => found || mediaOf(e), undefined);
  return {
    uri: rec.uri,
    author: rec.author?.handle || '[unknown]',
    // feed-row v2's rule, for the quoted author too (owner, 2026-09-01, on the
    // quote-embed v1 mock: "the name in the quote box … should be the human
    // readable alias name"): the name they CHOSE, null when blank, so the view
    // falls back to the handle rather than printing nothing. The handle stays
    // beside it — it is the identity; the name is only the label, and a display
    // name is not unique.
    authorName: rec.author?.displayName?.trim() || null,
    excerpt: (rec.value?.text || '').slice(0, 200),
    ...(media ? { media } : {}),
  };
}

export function shapeLensPost(post, src, posture = EMPTY_POSTURE) {
  const record = post.record || {};
  const createdTs = Date.parse(record.createdAt || post.indexedAt);
  const labels = new Set((post.labels || []).map((l) => l.val));
  const external = post.embed?.external;
  const text = record.text || '';
  const base = {
    id: post.uri, feedId: src.feedId, feedSlug: src.feedSlug, feedTitle: src.feedTitle,
    ...(src.feedKind ? { feedKind: src.feedKind } : {}),
    format: external ? 'link' : 'text', tagId: null,
    nsfw: [...labels].some((l) => NSFW_LABELS.has(l)), spoiler: false,
    createdTs, createdSec: Math.floor(createdTs / 1000),
    locked: false, pinned: false, edited: false,
    removed: false, deleted: false, held: false,
    ...stateOf(post),
    cid: post.cid ?? null, // 3c: with likeUri, the boost write pair's inputs
    facets: record.facets || [],
    // 3u: the post's SELF-DECLARED language(s) — app.bsky.feed.post.langs,
    // verified present in the lexicon and live. Optional: a post that said
    // nothing has an empty list, and is never treated as foreign.
    langs: Array.isArray(record.langs) ? record.langs : [],
    verified: posture.hideBadges ? null
      : post.author?.verification?.verifiedStatus === 'valid' ? 'valid'
      : post.author?.verification?.trustedVerifierStatus === 'valid' ? 'trusted' : null,
    // Decision 8 (plan 2026-08-29 post-and-thread): the byline draws the
    // author's PICTURE; null (never undefined) when the account has none, so
    // the component falls back to initials on one check.
    avatar: post.author?.avatar || null,
  };
  // 3f: the posture applies here — policy in the shape layer, never components.
  // OWNER, 2026-08-26: muting makes content ABSENT, never present-with-a-label.
  // The old rendering left a row reading "[muted — matches your muted words]",
  // which defeats the mute twice: the row still costs the reader a line of
  // attention, and it announces exactly what is being withheld. A muted word or
  // a muted account is client-side rendering guidance — "do not show me this" —
  // and the only rendering that honours it is nothing at all. `hidden` is what
  // the boards filter on, which is how blocked authors already disappear.
  if (isMasked(post, posture)) {
    return { ...base, title: '', body: '', url: '', author: null, authorId: null, maskedRemoved: true, hidden: true };
  }
  // blocks -> mutes -> RING -> display (owner, 2026-09-03). Last, so that
  // anything an earlier policy hid stays hidden whatever the ring says.
  //
  // Absent, not badged, for the same reason a mute is: a row reading "outside
  // your ring" would cost the reader a line of attention and announce exactly
  // what was withheld. `hiddenReason` is a machine token for the ONE caller
  // that has to tell the cases apart — a thread reached by direct link whose
  // root your ring hides needs a different empty state from a post that does
  // not exist. It carries no wording; the view owns that.
  if (outsideRing(post, posture)) {
    return { ...base, title: '', body: '', url: '', author: null, authorId: null, hidden: true, hiddenReason: 'scope' };
  }
  // 3e inbound: a quote post carries its quoted original in the embed — the
  // context renders for free (D7); the uri links to the original's thread.
  // 3i: media embeds surface as post.media (card mode renders them; compact
  // and text-only surfaces skip them). recordWithMedia splits into both.
  const emb = post.embed;
  const disp = labelDisposition(post, posture);
  const quoted = quotedIn(emb, posture);
  const media = mediaOf(emb);
  // an image/video-only post titles from its alt text, never renders blank.
  // When even the alt is missing the title is a PLACEHOLDER — a name for
  // surfaces that cannot show the media (compact rows, the thread head) —
  // and the shaper says so, because a surface that renders the media itself
  // shows "[image]" above the actual image otherwise (live 2026-08-28).
  // alt-title (owner, 2026-09-16): an alt-derived title is a stand-in of the
  // same kind — a name for a surface that cannot show the picture, NOT the
  // author's words. bsky.app prints no text for a text-less post (social-app
  // PostFeedItem renders RichText only when `richText.text`) and shows the
  // alt as a corner "ALT" badge plus the full text in the image viewer; the
  // shaper marks `titleFromAlt` so a surface that renders the media drops the
  // stand-in the way it drops "[image]". The picture stands alone, as posted.
  const altTitle = media?.items?.find((i) => i.alt)?.alt;
  const placeholder = !text && !altTitle
    && (media?.kind === 'images' || media?.kind === 'video');
  const displayTitle = text
    || altTitle
    || (media?.kind === 'images' ? '[image]' : media?.kind === 'video' ? '[video]' : text);
  return {
    ...base,
    title: displayTitle, body: text, url: external?.uri || '',
    author: post.author?.handle || '[unknown]', authorId: post.author?.did || null,
    // feed-row v2: the name they chose; null when blank, so a view falls back
    // to the handle instead of printing nothing
    authorName: post.author?.displayName?.trim() || null,
    removedReason: '',
    // 3i: rows never duplicate the title as a preview — bluesky text posts ARE
    // their title (300/300). Thread/comment rendering keeps using body.
    // v13 (E/H): an external post's words are its text, the card is the link — nothing is previewed twice
    preview: '',
    ...(media ? { media } : {}),
    ...(placeholder ? { placeholderTitle: true } : {}),
    ...(!text && altTitle ? { titleFromAlt: true } : {}),
    ...(quoted ? { quoted } : {}),
    ...(disp?.mode === 'warn' ? { warnLabels: disp.labels } : {}),
  };
}

// 3q: how a thread node is drawn. A quote-response is a top-level thread ON
// the post (the OG post stays the container), so it is MARKED as quoted
// material; a reply is not. `walled` keeps its name from 3q, when the mark was
// a left wall outside the avatar column; since feed-row v14 decision 34 the
// mark is the node's own rail painted in the brand ink (css/app.css,
// `.comment.quote > .avcol .line`). The flag still answers one question: is
// this node quoted material?
export function threadNodeStyle(node) {
  // 3r: marked at ANY depth. A quote can itself be quoted, so the mark says the
  // KIND of material, never its position — a cascade of quotes nests marks the
  // way a cascade of replies nests elbows.
  const isQuote = node.kind === 'quote';
  return { kind: isQuote ? 'quote' : 'reply', walled: isQuote };
}

// 3r: how far a quote cascade renders inline before it becomes a link. Each
// level costs a getPostThread + a getQuotes per quote, so this is a real
// budget, not a style choice; past it the node says how many it is hiding.
export const QUOTE_CASCADE_DEPTH = 3;

// 3r: how many quotes per level we expand. Quote counts are long-tailed — the
// first handful carry the conversation, the rest are drive-by reposts.
const CASCADE_BREADTH = 10;

// A board shows a stranger's post when somebody in the ring reposted, quoted or answered it,
// and then its thread opens too. `sharers` reposted it, as far as this lens has seen.
function opensFor(root, quotes, sharers, posture) {
  const members = posture.ring?.members ?? null;
  const counts = (did) => members.has(did) && !posture.mutedDids.has(did) && !posture.blockedDids.has(did);
  const answered = (nodes) => (nodes || []).some((n) => counts(n.post?.author?.did) || answered(n.replies));
  return members !== null && (sharers.some(counts) || (quotes || []).some((q) => counts(q.post?.author?.did)) || answered(root.replies));
}

// The posture for what stands under a thread's head: see shapeLensThread.
const underRoot = (head, posture) => (posture.ring?.opensThreads && !head.hidden ? unringed(posture) : posture);

// One bsky threadViewPost tree -> our thread result shape.
// 3e: replies AND quotes are ONE continuation — a quote is a response the
// actor-centered view scattered onto the quoter's profile; the topic-centered
// view brings it home. Top-level nodes interleave time-ascending with a
// deterministic tie order (createdTs, authorId, id). A quote node carries
// quoteUri so it opens as its own thread. Detached quotes never appear: we
// render exactly what the appview returned, never re-derive.
export function shapeLensThread(threadResponse, src, { quotes, sharers = [], posture = EMPTY_POSTURE } = {}) {
  const root = threadResponse.thread;
  const post = shapeLensPost(root.post, src, opensFor(root, quotes, sharers, posture) ? unringed(posture) : posture);
  // The punch-hole. A root nobody in the ring has touched is hidden above and stays
  // hidden — this opens THREADS, not posts. When the root is in, the ring stands down for everything under it:
  // the same posture with `members: null`, which is World for the ring only.
  // Blocks, mutes, muted words and label floors are untouched, so a muted
  // stranger under a friend is still absent. Nothing to open at World, where
  // the ring already narrows nothing.
  const nodePosture = underRoot(post, posture);
  let total = 0;
  const node = (p, depth, extra = {}) => ({
    id: p.id, postId: post.id, parentId: null,
    createdTs: p.createdTs, createdSec: p.createdSec, edited: false,
    removed: false, deleted: false,
    likes: p.likes, myVote: p.myVote, saved: p.saved, cid: p.cid,
    likeUri: p.likeUri, // the unlike input, as on the head post — dropped here until 2026-08-29
    repostCount: p.repostCount, quoteCount: p.quoteCount ?? 0, repostUri: p.repostUri,
    body: p.body, author: p.author, authorId: p.authorId, authorName: p.authorName ?? null, avatar: p.avatar,
    // post-text (2026-09-01): a reply's own facets. The node shape dropped them,
    // so every link, #tag and @mention in every comment on every thread was
    // inert text — the row had been faceted since feed-row v13 and the thread
    // under it had not. The memory tier passes none and renders as it did.
    facets: p.facets || [],
    // reply-embeds (owner, 2026-09-01, on a wordless reply that quoted a
    // picture post): a reply's EMBED is its content. This shape carried the
    // reply's words alone, so every picture, video, link card and quoted post
    // in every thread was dropped here — before any view could decline to draw
    // it. A reply with words lost its picture; a reply with no words but an
    // embed rendered as a byline over an empty row, which is what the owner
    // saw. Same door as every other surface: mediaOf/quotedOf already ran in
    // shapeLensPost, and this simply stops throwing the answer away.
    ...(p.media ? { media: p.media } : {}),
    ...(p.quoted ? { quoted: p.quoted } : {}),
    ...(p.maskedRemoved ? { maskedRemoved: true, title: p.title } : { removedReason: '' }),
    depth,
    children: [], deferred: 0,
    kind: 'reply',
    ...extra,
  });
  const build = (nodes, depth) => (nodes || []).map((n) => {
    if (!n.post) return null; // blocked / notFound stubs
    if (posture.blockedDids.has(n.post.author?.did)) return null; // never renders
    const p = shapeLensPost(n.post, src, nodePosture);
    // Muted and label-floored nodes vanish here the same way a blocked author
    // already does — subtree included. Keeping a named placeholder in a thread
    // would re-announce what the mute asked us not to show.
    if (p.hidden) return null;
    total += 1;
    return {
      ...node(p, depth),
      children: depth >= 10 ? [] : build(n.replies, depth + 1),
      deferred: depth >= 10 ? (n.replies || []).length : 0,
    };
  }).filter(Boolean);
  // 3i: the poster self-thread (1/3, 2/3, 3/3 — the author replying to their
  // own post in a chain) is the BODY of the post in forum shape, not comments.
  // Only the unbroken same-author chain hoists; replies to hoisted parts
  // re-root as top-level comments; an author reply to someone ELSE stays a
  // comment.
  //
  // Which reply continues the post is NOT "the first one the appview handed
  // us" — getPostThread ranks its replies, so on 2026-09-03 a two-part post
  // could render back to front. The network states the rule and we follow it
  // (atproto packages/bsky/src/data-plane/server/op-thread.ts): "the oldest
  // contiguous line of OP replies from a thread root". Oldest, every step.
  const rootDid = root.post?.author?.did;
  const oldestSelf = (nodes) => (nodes || [])
    .filter((n) => n.post && n.post.author?.did === rootDid)
    .sort((a, b) => (Date.parse(a.post.record?.createdAt || 0) - Date.parse(b.post.record?.createdAt || 0))
      // TID rkeys sort lexically in mint order, which is what the network
      // breaks ties on — two parts posted in the same millisecond is the
      // COMMON case, not a rare one: a composer posts a chain in one batch.
      || String(a.post.uri).localeCompare(String(b.post.uri)))[0];
  const selfThread = [];
  let topLevel = root.replies || [];
  let chain = oldestSelf(topLevel);
  topLevel = topLevel.filter((n) => n !== chain);
  const reRooted = [];
  while (chain) {
    // Through the SHAPER, always. This read straight off the raw appview post,
    // which made the hoist the one path in this function that no shape-layer
    // policy ran on — build() shapes every node and drops on p.hidden, and this
    // did neither. So the head could be scoped out, emptied and correct while
    // the author's own words sat underneath it in the body. Found against the
    // ring on claude/ring-scope (2026-09-03), but the ring is only the first
    // policy narrow enough to make it visible: muted words and label floors
    // leaked through the same hole, which is why this is not a ring special
    // case. The fields come off the shaped post too, so a part gets facet
    // trimming and embed shaping on the same terms as every other path.
    //
    // A hidden part is WITHHELD and the walk goes ON, rather than the chain
    // breaking. Two reasons pulling the same way: parts share an author, so an
    // author-level policy (ring, mute, block) hides all of a chain or none —
    // but a muted WORD lives in one part's text and must take only that part;
    // and other people's replies hang off the chain, and are not the hidden
    // author's to take down with them, exactly as a reply under a blocked
    // author already survives. The owner's rule is that parts 1, 2 and 3 are
    // ONE post, so a withheld paragraph is a hole in it, not an end to it.
    //
    // It is still PUSHED, carrying a flag, and dropped after the numbering
    // below — so the numbers keep telling the truth. A post whose second part
    // is muted shows 1/3 and 3/3, with the gap where the part was; renumbering
    // the survivors to 1/2 and 2/2 would make the mute invisible to the reader
    // who asked for it.
    //
    // A hoisted part is the post's BODY, so it renders like one: its words AND
    // whatever it carried. Until 2026-09-02 this shape was { uri, text, facets }
    // and an author who answered their own post with a picture, a clip, a link
    // card or a GIF had the embed silently dropped — the same drop quote-embed
    // fixed for quoted posts on 2026-09-01, arriving from the other direction.
    // `author` and `id` ride along because mediaNode builds a video's link out
    // of them; without them a hoisted clip linked to undefined/post/undefined.
    // 2026-09-03: and everything a CONTROL needs. A part used to arrive as
    // words alone, so it drew as anonymous body text — no time, no permalink,
    // and nothing that could delete ITSELF. The owner pressed the only Delete
    // on the card and it deleted the post.
    const part = shapeLensPost(chain.post, src, posture);
    selfThread.push({
      uri: chain.post.uri,
      id: chain.post.uri,
      hidden: !!part.hidden,
      author: chain.post.author?.handle || '[unknown]',
      authorId: part.authorId || chain.post.author?.did || '',
      cid: chain.post.cid,
      createdTs: part.createdTs || 0,
      text: part.body || '',
      facets: part.facets || [],
      // Conditional, not a bare key: a part with no embed has no `media` KEY,
      // which test/lens.test.js pins ("media is absent, not null-shaped").
      ...(part.media ? { media: part.media } : {}),
      ...(part.quoted ? { quoted: part.quoted } : {}),
    });
    const kids = chain.replies || [];
    const next = oldestSelf(kids);
    reRooted.push(...kids.filter((n) => n !== next));
    chain = next;
  }
  // The badge the network renders, on our own arithmetic: the root is part 1,
  // so a three-entry chain is a post in four parts. `parts` is 1 when there is
  // no chain at all, and a lone part is not a chain — the same boundary
  // opThread draws ("only threads with OP replies count").
  //
  // Numbered BEFORE the withheld ones are dropped, so the numbers keep telling
  // the truth: a post whose second part is muted shows 1/3 and 3/3, with the
  // gap where the part was. Renumbering the survivors would make the mute
  // invisible, and a reader who muted a word is owed the knowledge that it
  // took something out — not a seamless post that was never written.
  const parts = selfThread.length + 1;
  selfThread.forEach((part, i) => { part.part = i + 2; part.parts = parts; });
  const shownParts = selfThread.filter((part) => !part.hidden);
  shownParts.forEach((part) => { delete part.hidden; });
  const replies = build([...topLevel, ...reRooted], 0);
  // 3r: a quote cascade. A repost-with-comment collects replies of its own and
  // can itself be quoted, so a quote entry is a threadViewPost (post+replies)
  // plus its own quotes, and this walks the whole continuation. One ordering
  // rule the entire way down; a blocked author drops their branch, exactly as
  // a blocked replier already does.
  const order = (a, b) => (a.createdTs - b.createdTs)
    || String(a.authorId).localeCompare(String(b.authorId))
    || String(a.id).localeCompare(String(b.id));
  const buildQuote = (entry, depth) => {
    if (posture.blockedDids.has(entry.post?.author?.did)) return null;
    const p = shapeLensPost(entry.post, src, nodePosture);
    // Same door as build(): a quote the posture hid — muted, label-floored, or
    // outside the ring — is absent, subtree included. Until 2026-09-04 this
    // branch counted and built the node without looking, so an out-of-ring
    // quoter drew as a `[removed]` byline over nothing; on a widely quoted
    // post that was a column of them, and the owner read it as deletions.
    if (p.hidden) return null;
    total += 1;
    const own = (entry.quotes || []);
    const expandable = depth < QUOTE_CASCADE_DEPTH;
    const kids = [
      ...build(entry.replies, depth + 1),
      ...(expandable ? own.map((q) => buildQuote(q, depth + 1)).filter(Boolean) : []),
    ].sort(order);
    return {
      // A quote node's target is ALWAYS the node directly above it — the head
      // post at depth 0, the quote it answers deeper in the cascade — so it
      // carries no quoted card of its own: drawing one would repeat the post
      // the reader is already looking at. Its own media still travels (a quote
      // with a picture of its own is a real shape). `quoted: undefined` is
      // deliberate and not a leftover: node() now sets it for replies, and
      // this is where a quote opts out.
      ...node(p, depth, { kind: 'quote', quoteUri: p.id, quoted: undefined }),
      children: kids,
      deferred: expandable ? 0 : own.length,
    };
  };
  const quoteNodes = (quotes || []).map((q) => buildQuote(q, 0)).filter(Boolean);
  const comments = [...replies, ...quoteNodes].sort(order);
  // Who is ON the thread, before any policy — the thread pill mutes a stop
  // nobody here belongs to (owner, 2026-09-04: "otherwise what's the point?"),
  // and that is a question about the thread, not about what was drawn: a
  // friend you muted is still on it. Off the raw tree, so a hidden branch
  // still counts, and to the same depth the appview returned.
  const authors = new Set();
  const collect = (n) => {
    if (!n?.post) return;
    if (n.post.author?.did) authors.add(n.post.author.did);
    (n.replies || []).forEach(collect);
    (n.quotes || []).forEach(collect);
  };
  collect(root);
  (quotes || []).forEach(collect);
  // The count a head may print. `post.commentCount` is the appview's
  // replyCount, which counts a hoisted part (it IS a reply) and cannot count a
  // re-rooted one — so a head reading it said "1 reply" over a list saying
  // "No replies" (owner, 2026-09-03). This number is the list, by
  // construction: what is counted is what is drawn, mutes and blocks included.
  return { post, perms: LENS_PERMS, sort: 'lens', locked: false, comments, total, authors,
    selfThread: shownParts, parts, replyCount: comments.length, quoteCount: root.post.quoteCount ?? 0 };
}

// The stops with nobody on this thread, in the order given. `membersByStop`
// maps a stop id to its member list — any iterable of dids, as
// scopeMembersFor() hands them out — or null for World, which is never absent:
// it is the ring not narrowing, so everyone is on it. Pure; the view pairs it
// with the reasons it draws.
export function absentStops(authors, membersByStop) {
  const on = new Set(authors);
  return Object.entries(membersByStop)
    .filter(([, members]) => members !== null && ![...members].some((did) => on.has(did)))
    .map(([id]) => id);
}

// Plan 2026-08-28-1: an author-feed/timeline item is an ENVELOPE —
// { post, reply?, reason? } — and reading only item.post is how a reply
// rendered as a post with its conversation unreachable, and a repost rendered
// as a post BY its original author. Pure classification; the view only draws.
// replyTo carries what the envelope already paid for: the parent arrives as a
// full postView (author + text for the context line) or as a
// notFoundPost/blockedPost (uri alone — still enough to link the thread). A
// bare post whose RECORD carries reply refs (search-style wrapping hands us
// {post} only) still classifies, linking by uri alone.
export function feedItemMeta(item) {
  const replyTo = answered(item);
  if ((item.reason?.$type || '').endsWith('#reasonRepost')) {
    return { itemKind: 'repost', repostBy: item.reason.by?.handle || null, ...(replyTo ? { replyTo } : {}) };
  }
  return replyTo ? { itemKind: 'reply', replyTo } : { itemKind: 'post' };
}
function answered(item) {
  const parent = item.reply?.parent;
  if (parent?.uri) {
    const full = !!parent.record; // postView; notFound/blocked carry no record
    return { uri: parent.uri,
      author: full ? (parent.author?.handle || null) : null,
      excerpt: full ? (parent.record.text || '').slice(0, 200) : '' };
  }
  const recParent = item.post?.record?.reply?.parent;
  return recParent?.uri ? { uri: recParent.uri, author: null, excerpt: '' } : null;
}

// What a post is ABOUT, as a post of its own (plan 2026-12-23): the top of the thread it
// answers, or the post it quotes. Both arrive with the feed. The reader's blocks, mutes and
// labels judge it like any post, and one they hide is no topic. A quoted copy
// does not say what the reader did to it, and `stateKnown: false` says so.
function originalOf(item, src, posture) {
  const root = item.reply?.root;
  const quoted = quotedRecord(item.post?.embed);
  const view = root?.record ? root : isQuotedPost(quoted) && quoted.value ? asPostView(quoted) : null;
  if (!view || withheldBy(view, posture)) return null;
  const post = shapeLensPost(view, src, posture);
  if (post.hidden) return null;
  return view === root ? post : { ...post, stateKnown: false };
}

// One bsky feed page -> our feed result shape. The ring is the board's to ask, as it draws.
export function shapeLensFeed(feedResponse, src, { sort = 'lens', timeframe = 'all' } = {}, whole = EMPTY_POSTURE) {
  const posture = unringed(whole);
  const posts = (feedResponse.feed || [])
    .filter((item) => !posture.blockedDids.has(item.post?.author?.did)) // blocked: never renders
    .map((item) => {
      const post = { ...shapeLensPost(item.post, src, posture), ...feedItemMeta(item) };
      const original = post.hidden ? null : originalOf(item, src, posture);
      return original ? { ...post, original } : post;
    })
    .filter((p) => !p.hidden); // label-hidden: dropped from lists
  return {
    scope: `lens:${src.feedSlug}`, sort, timeframe,
    perms: LENS_PERMS,
    posts,
    cursor: feedResponse.cursor,
  };
}

// ---- intake (6c): AppView readers, guest or session (ADR-002) ----

const GUEST_APPVIEW = 'https://public.api.bsky.app';


// 4b: a runaway guard on discovery paging, not a product cap. The corpus
// measured 117 feeds and ended with cursor:null; this only bites if the
// AppView's popular list grows an order of magnitude or stops terminating.
const MAX_DISCOVERY_FEEDS = 1000;

// Pure: follows ∩ followers, in follows order.
export function computeMutuals(follows, followers) {
  const fans = new Set(followers);
  return follows.filter((did) => fans.has(did));
}

// 3i: display names collapse to shareable aliases — but a displayName is
// OWNER-EDITABLE generator metadata (not identity, not unique), so the alias
// is a convenience and the rkey slug stays the durable canonical URL.
export function slugifyFeedName(name) {
  const slug = String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return slug || null;
}

// 3i: window sorts. A generator owns its feed's TRUE ranking (DL-010); what
// we can do honestly client-side is re-sort THE FETCHED WINDOW — the loaded
// pages, nothing more (whole-feed live sorts are the Jetstream v2 frontier,
// E139). Pure; time injected.
const TIMEFRAME_MS = { day: 86400_000, week: 7 * 86400_000, month: 30 * 86400_000, year: 365 * 86400_000 };

export function sortWindow(posts, sort, timeframe, nowMs) {
  if (!['feed', 'new', 'top', 'hot'].includes(sort)) {
    throw new Error(`unknown window sort: ${sort} (known: feed, new, top, hot)`);
  }
  if (sort === 'feed') return posts;
  let window = posts;
  // the window applies to the score-ranked sorts — top, and hot (plan
  // 2026-08-29 post-and-thread, decision 9: engagement over the loaded window)
  if ((sort === 'top' || sort === 'hot') && timeframe !== 'all') {
    const span = TIMEFRAME_MS[timeframe];
    if (!span) throw new Error(`unknown timeframe: ${timeframe} (known: day, week, month, year, all)`);
    const cutoff = nowMs - span;
    window = posts.filter((p) => p.createdTs >= cutoff);
  }
  if (sort === 'hot') {
    // shaped posts carry createdSec; a caller that only has createdTs gets it derived
    const items = window.map((p) => (p.createdSec != null ? p : { ...p, createdSec: Math.floor(p.createdTs / 1000) }));
    return sortItems(items, 'hot', Math.floor(nowMs / 1000));
  }
  // top reads a mix row's weight the way rank.js does; new does not (D1)
  return [...window].sort((a, b) => (sort === 'new'
    ? b.createdTs - a.createdTs
    : b.likes * mixWeight(b) - a.likes * mixWeight(a)));
}

// 4e: /h/ boards ride searchPosts, which takes sort=top|latest plus since/until
// SERVER-SIDE (probe-verified with a session 2026-08-26). So a hashtag board's
// "Top · this week" is a real query over the whole corpus, not a re-sort of the
// page we happened to load — the one place the DL-010 limitation genuinely
// lifts. /f/ generator boards have no equivalent: getFeedSkeleton takes only
// limit and cursor, which is what DL-032 records.
//
// NOTE on honesty: Bluesky's `top` is an engagement-weighted RELEVANCE ranking,
// not a likeCount sort — a probe returned 152, 113, 1478, 122, 168 likes in that
// order. It is "top" in Bluesky's sense, and the UI says whose ranking it is.
export function searchWindow(sort, timeframe, nowMs) {
  if (!['feed', 'new', 'top'].includes(sort)) {
    throw new Error(`unknown window sort: ${sort} (known: feed, new, top)`);
  }
  if (sort !== 'top') return { sort: 'latest' };
  if (timeframe === 'all') return { sort: 'top' };
  const span = TIMEFRAME_MS[timeframe];
  if (!span) throw new Error(`unknown timeframe: ${timeframe} (known: day, week, month, year, all)`);
  return { sort: 'top', since: new Date(nowMs - span).toISOString() };
}

// ---- 4g: adoption signals from Constellation (ADR-004) ----
// The AppView counts likes on a feed and nothing else about how it is USED —
// and DL-033 records why that gap is permanent. Constellation indexes atproto
// backlinks, so it can answer "how many people quoted this feed" and "how many
// starter packs include it": a recommendation in someone's own words, and a
// curator staking their pack on it. Neither exists anywhere in app.bsky.
//
// ADR-004 bounds the dependency: counts on feed generators only (never an
// intake path), degrade-to-ABSENT always, no viewer identity ever, and a
// user-agent that says who we are because the operator asks.
export const CONSTELLATION = 'https://constellation.microcosm.blue';
const CONSTELLATION_UA = 'forage (https://forage.fyi)';
const BACKLINKS = [
  { key: 'quotes', collection: 'app.bsky.feed.post', path: '.embed.record.uri' },
  { key: 'packs', collection: 'app.bsky.graph.starterpack', path: '.feeds[].uri' },
];

// An atproto rkey is a TID: 13 base32-sortable chars, of which the top 53 bits
// (after the leading zero) are MICROSECONDS since the epoch and the low 10 are
// a clock id. So a backlink row carries its own timestamp and the window costs
// no extra request. Cross-checked against getLikes createdAt on the same
// record: 0.15s apart (probe 2026-08-26).
const TID_ALPHABET = '234567abcdefghijklmnopqrstuvwxyz';
export function tidTime(rkey) {
  if (typeof rkey !== 'string' || rkey.length !== 13 || [...rkey].some((c) => !TID_ALPHABET.includes(c))) {
    throw new Error(`not a TID: ${JSON.stringify(rkey)}`);
  }
  let n = 0n;
  for (const c of rkey) n = n * 32n + BigInt(TID_ALPHABET.indexOf(c));
  return new Date(Number(n >> 10n) / 1000);
}

// Pure: windows a page of backlink rows by rkey alone. A row whose rkey will
// not decode is counted in the total and left out of the windows — it is a
// real link with an unreadable clock, not a reason to fail the whole signal.
export function countRecent(rows, nowMs) {
  let d7 = 0; let d30 = 0;
  for (const r of rows) {
    let age;
    try { age = nowMs - tidTime(r.rkey).getTime(); } catch { continue; }
    if (age < WINDOW_MS.d7) d7 += 1;
    if (age < WINDOW_MS.d30) d30 += 1;
  }
  return { d7, d30, total: rows.length };
}

// ---- 4b: sorting and filtering the discovery corpus (T0) ----
// Every dimension here is already in the getPopularFeedGenerators payload, so
// these cost NOTHING extra. They can be honest about the whole corpus because
// browse mode holds all of it: 117 feeds in 2 requests (measured 2026-08-26).
// Pure; no time input needed — indexedAt strings sort lexicographically as
// ISO-8601, which is why they are compared as strings and never parsed.

// 4c: the windows are OURS. There is no time-bucketed aggregate anywhere in
// the API — only the cumulative likeCount — so we count a page of likes here.
// getLikes returns newest-first with both createdAt and indexedAt; indexedAt is
// the AppView's own clock and the two agreed to a median 0.0s in probing, while
// post createdAt values are sometimes in the FUTURE. So: indexedAt.
export const LIKE_PAGE = 100;
const WINDOW_MS = { d7: 7 * 86400_000, d30: 30 * 86400_000 };

const STATE_WAIT_MS = 1500;
const withTimeout = (promise, ms) => Promise.race([promise,
  new Promise((_, rej) => setTimeout(() => rej(new Error(`timed out after ${ms}ms`)), ms))]);

export function likeWindow(likes, nowMs) {
  const ages = likes.map((l) => nowMs - Date.parse(l.indexedAt));
  return {
    d7: ages.filter((a) => a < WINDOW_MS.d7).length,
    d30: ages.filter((a) => a < WINDOW_MS.d30).length,
    // A full page is a FLOOR: the 101st like exists and this page cannot see
    // it. Measured, exactly 1 of 117 popular feeds hits this inside 7 days.
    capped: likes.length >= LIKE_PAGE,
  };
}

// 4d: liveness. `isOnline`/`isValid` is not the signal — across 915
// search-result feeds it was false ZERO times (probed 2026-08-26), including
// for 138 feeds with no likes at all. What getFeed DOES is the signal:
//   live    — its newest post is inside a week
//   stale   — it answers, but with months-old posts
//   empty   — it answers with nothing
//   silent  — it will not answer, and we do NOT know why. Its refusals are not
//             self-describing: the same personalized Bluesky feeds returned 502
//             and 400 across repeated probes, and a deleted feed returns 400
//             too. So this state is an absence of evidence, never a verdict of
//             death — and it is materially rarer with a session, because
//             personalized feeds answer 200 through the PDS proxy.
const STALE_AFTER_MS = 7 * 86400_000;

export function feedLiveness(items, nowMs) {
  if (!items.length) return 'empty';
  const newest = Math.min(...items.map((i) => nowMs - Date.parse(i.post?.indexedAt)));
  return newest > STALE_AFTER_MS ? 'stale' : 'live';
}

// Keeps what is alive AND what has not been probed yet — a feed is never
// hidden on the strength of no evidence.
export function liveFeeds(feeds, states) {
  const kept = feeds.filter((f) => {
    const st = states.get(f.uri);
    return st === undefined || st === 'live';
  });
  const count = (want) => feeds.filter((f) => states.get(f.uri) === want).length;
  return { kept, stale: count('stale'), silent: count('silent'), empty: count('empty') };
}

const FEED_SORTS = {
  // 'popular' is the AppView's own opaque score. We render it untouched rather
  // than re-deriving it — DL-010's principle applied one level up, to the list
  // of feeds instead of the posts inside one.
  popular: null,
  // feed-index Phase 2: an index row not yet hydrated has no count but has a
  // BAND; it sorts at its band's floor (band 2 reads as 100), so the list is
  // sensibly ordered on first paint and reorders as the real counts arrive.
  likes: (a, b) => likesForSort(b) - likesForSort(a),
  new: (a, b) => String(b.indexedAt || '').localeCompare(String(a.indexedAt || '')),
  old: (a, b) => String(a.indexedAt || '').localeCompare(String(b.indexedAt || '')),
  // 4c: measured against a window. A feed with no measurement yet sorts LAST
  // rather than as a zero — "we have not asked" and "nobody liked it" are
  // different facts, and the progressive paint depends on the distinction.
  rising7: null,
  rising30: null,
};
const RISING_KEY = { rising7: 'd7', rising30: 'd30' };
const BAND_FLOOR = [0, 10, 100, 1000, 10000];
const likesForSort = (f) => (f.likeCount === null || f.likeCount === undefined ? (BAND_FLOOR[f.band] ?? 0) : f.likeCount);

export function sortFeeds(feeds, sort, windows) {
  if (!(sort in FEED_SORTS)) {
    throw new Error(`unknown feed sort: ${sort} (known: ${Object.keys(FEED_SORTS).join(', ')})`);
  }
  const key = RISING_KEY[sort];
  if (key) {
    const score = (f) => windows?.get(f.uri)?.[key];
    return [...feeds].sort((a, b) => {
      const x = score(a); const y = score(b);
      if (x === undefined && y === undefined) return 0;
      if (x === undefined) return 1;
      if (y === undefined) return -1;
      return y - x;
    });
  }
  const cmp = FEED_SORTS[sort];
  return cmp ? [...feeds].sort(cmp) : feeds;
}

export function filterFeeds(feeds, { platform, video } = {}) {
  return feeds.filter((f) => (!platform || f.platform === platform) && (!video || f.video));
}

// The builder-platform facet: which services host these feeds, most first.
// Measured over the top 100: skyfeed.me 49, api.graze.social 14, then a long
// tail — a genuinely useful narrowing, not a cosmetic one.
export function platforms(feeds) {
  const counts = new Map();
  for (const f of feeds) if (f.platform) counts.set(f.platform, (counts.get(f.platform) || 0) + 1);
  return [...counts.entries()].map(([host, count]) => ({ host, count })).sort((a, b) => b.count - a.count);
}

// 3j/3s: joining a feed = SAVING it in savedFeedsPrefV2 (the same preferences
// blob the official app uses — piggy-back principle). Pure: the id is derived
// from the uri (deterministic, unique per feed, no randomness).
//
// 3s: joining does NOT pin. Bluesky models saved and pinned separately — saved
// is your list, pinned is the top row of tabs — and forcing pinned:true here
// rearranged that tab bar for anyone who joined a feed from Forage. Favoriting
// is withPinnedFeed, below.
const SAVED_PREF = (p) => (p.$type || '').endsWith('savedFeedsPrefV2');
const feedItem = (uri, pinned) => ({ type: 'feed', value: uri, pinned, id: `forage-${uri.split('/').pop()}` });

const withSavedItems = (preferences, mutate) => {
  const existing = preferences.find(SAVED_PREF);
  const items = mutate(existing?.items ? [...existing.items] : []);
  const next = { $type: 'app.bsky.actor.defs#savedFeedsPrefV2', ...(existing || {}), items };
  return existing ? preferences.map((p) => (SAVED_PREF(p) ? next : p)) : [...preferences, next];
};

export function withSavedFeed(preferences, uri, saved) {
  return withSavedItems(preferences, (items) => {
    const at = items.findIndex((i) => i.value === uri);
    if (saved && at === -1) items.push(feedItem(uri, false));
    if (!saved && at !== -1) items.splice(at, 1); // leaving takes the pin with it
    return items;
  });
}

// 3s: favoriting = pinning. Pinning a feed you never joined joins it too —
// pinned-but-unsaved is not a state the official app has.
export function withPinnedFeed(preferences, uri, pinned) {
  return withSavedItems(preferences, (items) => {
    const at = items.findIndex((i) => i.value === uri);
    if (at === -1) return pinned ? [...items, feedItem(uri, true)] : items;
    items[at] = { ...items[at], pinned };
    return items;
  });
}

// Phase 2: who may delete what. The at-uri is the authority, not the label —
// a shape claiming to be ours while its uri points at another repo is not ours,
// and `null === null` must never resolve into a delete. Pure, so the button and
// the network call ask the same question.
const POST_URI = /^at:\/\/(did:[a-z0-9]+:[^/]+)\/app\.bsky\.feed\.post\/([^/]+)$/;

export function parsePostUri(uri) {
  const m = POST_URI.exec(String(uri || ''));
  return m ? { did: m[1], rkey: m[2] } : null;
}

export function canDelete(post, session) {
  if (!session?.did || !post?.authorId) return false;
  if (post.authorId !== session.did) return false;
  const parsed = parsePostUri(post.id);
  return !!parsed && parsed.did === session.did;
}

// Phase-1 live-proof finding (2026-08-26): during the real smoke run, clicking
// Reply on a freshly-loaded thread did nothing — no composer, no message. The
// session was still restoring and the view re-rendered underneath the click.
// "Not signed in yet" and "not signed in at all" are different situations and
// deserve different words: the first is a wait, the second is an instruction.
// Pure so every session-gated control can share one answer.
export function sessionGateMessage({ signedIn, authState }, action) {
  if (signedIn) return null;
  if (authState === 'unknown' || authState === 'pending') {
    return `Still restoring your session — one moment, then you can ${action}.`;
  }
  return `Sign in to ${action} — it writes to your own Bluesky account.`;
}

// 3v: the canonical, SHAREABLE feed path. A feed's identity is
// at://<did>/app.bsky.feed.generator/<rkey>; an rkey alone is not resolvable
// (rkeys are not unique across creators, and no endpoint resolves one without
// a repo), so a link that omits the creator only works for whoever already had
// the feed in memory — which is exactly the bug found live on forage.fyi.
// No creator, no shareable path: returning the bare form would hand out the
// broken link.
export function feedPath({ creator, rkey, uri } = {}) {
  const handle = String(creator || '').trim().replace(/^@/, '');
  const key = rkey || (uri ? String(uri).split('/').pop() : '');
  if (!handle || !key) return null;
  return `/f/@${handle}/${key}`;
}

// Which shape of /f/ route this is. Two segments means creator-qualified (the
// leading @ is conventional, not load-bearing); one means a bare slug, which
// still works for in-session navigation and every link already shared.
export function parseFeedRoute(params = {}) {
  if (params.rkey) {
    return { kind: 'qualified', handle: String(params.handle || '').replace(/^@/, ''), rkey: params.rkey };
  }
  return { kind: 'slug', slug: params.slug };
}

// 3m: the affordance split (owner-ratified 2026-08-26). /f/ and /h/ share the
// board chrome and differ in ONE place — what each promises about getting in.
// A hashtag is targetable BY CONSTRUCTION (the tag is the membership rule); a
// feed is a program whose criteria are unpublished (DL-025), so we promise
// nothing and render its description verbatim, since that prose is the only
// inclusion instruction that exists anywhere.
// 4h: what a compact `f/…` link calls a registered source — the NAME, falling
// back to the slug. It ended up showing a record key (owner, 2026-08-26)
// because the sidebar reached for `slug` while every other surface used
// `title`.
//
// A name here is a FALLBACK held in the registry, not the truth: the network
// owns these names and changes them. Both hardcoded entries were already wrong
// when this was written — the generator at rkey `whats-hot` reports
// "Discover", and the account at `bsky.app` reports "Bluesky", not the
// "What's Hot" and "Bluesky Team" this repo had been shipping. The rkey and
// the handle stay the route, the href and the title attribute; they are
// identifiers, not labels. e2e/curated-names-live.workflow.mjs (LIVE=1) is what
// notices when a fallback drifts again.
//
// Authors were briefly special-cased to their handle, on the grounds that
// handles are unique and stable where display names are neither. The owner
// overruled it: that argument is about identifiers, and a sidebar is for
// reading. The identifier is still one hover away.
export function sourceLabel(entry) {
  const label = entry && (entry.title || entry.slug);
  if (!label) throw new Error(`sourceLabel needs a source entry with a title or a slug (got ${JSON.stringify(entry)})`);
  return label;
}

export function affordanceFor(stream) {
  if (stream.kind === 'hashtag') {
    return {
      targetable: true,
      headline: 'Anyone can post here.',
      detail: `Include #${stream.key} in your post and it appears in this board.`,
      composeLabel: `Post to #${stream.key}`,
    };
  }
  const info = stream.info || {};
  return {
    targetable: false,
    headline: `Curated by @${info.creator || 'unknown'}.`,
    detail: info.description
      ? info.description
      : 'This feed does not say how it chooses posts. Feeds publish no machine-readable rules — only what their description states.',
    composeLabel: null,
  };
}

// 3p: ONE box above a feed board, not two (dupe observed 2026-08-26). The
// <h1> already names the feed, so the card never restates it; what the card
// adds is the logo, WHO curates it, how many like it, and the feed's own
// description — which is quoted, because it is the feed's words and the only
// inclusion rule that exists anywhere (DL-025). When the feed says nothing we
// substitute our own sentence, and blurbIsOwnWords goes false so the view
// does not put OUR prose in quotation marks.
//
// v11 (owner, 2026-09-01): a feed whose description is written TO an account —
// Discover's "Trending content from your personal network" — is describing a
// result a signed-out reader is not getting, because there is no network of
// theirs to trend over. Quoting it at a guest is the one case where DL-025's
// "render the feed's own words verbatim" states something false, so signed out
// those feeds show no description at all rather than a substituted one: we do
// not know what the generator serves a viewerless request, and inventing a
// sentence about it would trade one false claim for another.
//
// A SET of uris, not a heuristic over the prose. A "does it say 'your'?" rule
// would have caught this string and also caught every feed that merely writes
// in the second person, and the owner's instruction was explicit that this is
// about Discover and not about descriptions in general.
// e2e/curated-names-live.workflow.mjs (LIVE=1) is where a drift in this
// description would surface, the same way it surfaces a drifted name.
export const GUEST_BLIND_BLURBS = new Set([
  'at://did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.generator/whats-hot',
]);

export function feedCardModel(info, { signedIn = true } = {}) {
  const a = affordanceFor({ kind: 'feed', info });
  const blurbHidden = !signedIn && GUEST_BLIND_BLURBS.has(info.uri);
  return {
    avatar: info.avatar || null,
    headline: a.headline,
    // feed-row v7: the curator, and where they live — the card links them out
    creator: info.creator || null,
    // v11 (owner: "is there a human readable version?"): there is, and it is
    // the account's OWN displayName — probed 2026-09-01, bsky.app reports
    // "Bluesky". Not "Bluesky Team", which this repo shipped for a while and
    // the account has never called itself (the same drift sourceLabel records
    // above). The handle stays the link and the hover: a card is for reading,
    // the identifier is one pointer away.
    creatorName: info.creatorName || null,
    creatorUrl: info.creator ? `https://bsky.app/profile/${encodeURIComponent(info.creator)}` : null,
    likeCount: info.likeCount || 0,
    blurb: blurbHidden ? null : a.detail,
    blurbIsOwnWords: Boolean(info.description),
    degraded: info.online === false || info.valid === false,
  };
}

// OQ1: a lens Feed's slug is the feed/list rkey (or the author handle).
const slugForSource = (source) => {
  if (source.kind === 'author') return source.actor;
  if (source.kind === 'timeline') return 'following';
  return source.uri.split('/').pop();
};

// A lens over the AppView. Guest (no session): the unauth-200 surface only.
// With a session — the OAUTH shape { did, handle, fetchHandler } from
// js/auth/session.js — every read flows through the DPoP-bound fetchHandler
// with a RELATIVE /xrpc path (the library owns auth headers, tokens, and
// refresh; the lens builds none of it) and the personal surfaces (feeds,
// search, timeline) open up.
// THE write pair (DL-013): boost = a real Bluesky like.
const LIKE_COLLECTION = 'app.bsky.feed.like';
const FOLLOW_COLLECTION = 'app.bsky.graph.follow';

// 3w: THE publish write. The second kind of record the lens creates, and the
// one that makes Forage a forum rather than a reader. Deliberately narrow:
// our own repo, this one collection, a record built by the pure composer, and
// no deletes — nothing here can remove anything. test/invariants.test.js pins
// the count so a third kind cannot appear unnoticed.
const POST_COLLECTION = 'app.bsky.feed.post';

// P5: THE EIGHTH WRITE, and the first record type Forage defined for itself
// that actually reaches a repo. It is argued for in docs/LEXICON-REGISTER.md
// § fyi.forage.tagsub: across the official lexicons a subscription always
// points at a thing that EXISTS — a record or an identity — and a hashtag is
// neither, it is a query. Deliberately narrow, like the two above it: our own
// repo, this one collection, create and delete only — it edits nothing.
const TAGSUB_COLLECTION = 'fyi.forage.tagsub';
const MIX_COLLECTION = 'fyi.forage.mix';

// Read a response body as text, refusing past `max` bytes — by content-length
// before a byte is read when the server says, and by a counter mid-stream when
// it does not (a wrong link must not pull a gigabyte onto a phone before the
// validator sees the first byte). Plan 2026-09-21 own-index-on-the-pds, § D.
async function readBounded(res, max, what) {
  const declared = Number(res.headers?.get?.('content-length'));
  if (Number.isFinite(declared) && declared > max) throw new Error(`${what} is ${declared} bytes; the ceiling is ${max}`);
  if (res.body?.getReader) {
    const reader = res.body.getReader();
    const chunks = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > max) { await reader.cancel(); throw new Error(`${what} is over ${max} bytes; the ceiling is ${max}`); }
      chunks.push(value);
    }
    const all = new Uint8Array(total);
    let at = 0;
    for (const c of chunks) { all.set(c, at); at += c.byteLength; }
    return new TextDecoder().decode(all);
  }
  const text = await res.text();
  const bytes = new TextEncoder().encode(text).length;
  if (bytes > max) throw new Error(`${what} is ${bytes} bytes; the ceiling is ${max}`);
  return text;
}
const parseIndexText = (text, what) => {
  try { return JSON.parse(text); } catch (e) { throw new Error(`${what} is not JSON: ${e.message}`); }
};
// Phase 4a (plan 2026-08-29 post-and-thread, decision 3): the ⋯ menu's writes.
// A block is a RECORD — public, visible to the blocked account, which is why
// the menu item's copy says so — where a mute is a private procedure.
const BLOCK_COLLECTION = 'app.bsky.graph.block';
// 4a-iii (O6): the ⟳ on a quote is a real repost, the like pair's shape.
const REPOST_COLLECTION = 'app.bsky.feed.repost';

// 4b (O5): "Mute words & tags" writes Bluesky's OWN mutedWordsPref — the store
// the label promises (app.bsky.actor.defs#mutedWord: value + targets, verified
// against the lexicon 2026-08-29). A leading # means a tag mute; a bare word
// mutes text and tags, the official app's default. Pure; read-modify-write so
// nothing else in the blob is disturbed. Returns null when already muted.
export function withMutedWord(preferences, word) {
  const raw = String(word || '').trim();
  const isTag = raw.startsWith('#');
  const value = isTag ? raw.slice(1) : raw;
  if (!value) return null;
  const type = 'app.bsky.actor.defs#mutedWordsPref';
  const existing = preferences.find((p) => p.$type === type);
  if ((existing?.items || []).some((i) => i.value.toLowerCase() === value.toLowerCase())) return null;
  const item = { value, targets: isTag ? ['tag'] : ['content', 'tag'], actorTarget: 'all' };
  if (!existing) return [...preferences, { $type: type, items: [item] }];
  return preferences.map((p) => (p === existing ? { ...p, items: [...(p.items || []), item] } : p));
}

// 4b: the six reasons a person can pick, mapped to the lexicon's reasonType
// (com.atproto.moderation.defs, verified 2026-08-29). Ozone's finer taxonomy is
// deliberately not offered — those are a moderation service's words.
export const REPORT_REASONS = Object.freeze({
  spam: 'com.atproto.moderation.defs#reasonSpam',
  rude: 'com.atproto.moderation.defs#reasonRude',
  violation: 'com.atproto.moderation.defs#reasonViolation',
  misleading: 'com.atproto.moderation.defs#reasonMisleading',
  sexual: 'com.atproto.moderation.defs#reasonSexual',
  other: 'com.atproto.moderation.defs#reasonOther',
});

// graphSource (plan 2026-09-08-plan-beta-pds-walker, P3): the ring-graph seam. When given,
// ringGraph asks it first — `({ did, needsHop }) => graph | null` — and a non-null answer is
// the graph, cached exactly like the AppView one; null falls through to the AppView walk.
// The shape is the same `{ me, follows, followers, hopFollows }`, so rings.js's chain and
// every filter are untouched. A source that can only say who follows BACK supplies those as
// `followers`; mut = follows ∩ followers is unchanged by that (test/lens-rings.test.js).
// postsSource (plan 2026-09-14-plan-clips, Phase 6): the people-scope reel's content seam.
// When given, each member of a wave is asked through it — the data servers — and the
// AppView's author feed is not called; `null` for a member falls through to the AppView
// for that member alone. The lens hydrates counts and labels from the AppView afterwards
// (getPosts) and says `hydrated: false` when it could not.
export function createLens({ session = null, transport = fetch, hiddenUris = new Set(), graphSource = null, postsSource = null } = {}) {
  // hiddenUris rides on the posture so the shape layer applies it like a mute;
  // the caller owns persisting it (a substrate never reaches for localStorage).
  let posture = { ...EMPTY_POSTURE, hiddenUris };
  // The reader's ring, held apart from the posture it is composed onto.
  // loadPosture() replaces the posture wholesale, so a ring folded INTO it
  // would vanish every time the account's mutes refreshed — the reader would
  // silently drop back to World mid-session with no event to explain it.
  // Keeping the spec here means "what the reader chose" and "what their account
  // says" are re-composed rather than one overwriting the other.
  let ringSpec = { members: null, opensThreads: false };
  // Which ring was asked for, which is in force, and why they differ if a read failed.
  let ringNow = { asked: null, applied: null, error: null };
  // Who reposted what, from every page this lens has read: uri → account → handle. A board
  // keeps one copy of a post, and it is often not the copy that says who passed it on.
  const shares = new Map();
  const noteShares = (data) => {
    for (const { post: p, reason } of data.feed || []) {
      if (!(reason?.$type || '').endsWith('#reasonRepost') || !reason.by?.did || !p?.uri || reason.by.viewer?.muted) continue;
      if (!shares.has(p.uri)) shares.set(p.uri, new Map());
      shares.get(p.uri).set(reason.by.did, reason.by.handle || null);
    }
  };
  const sharersOf = (uri) => [...(shares.get(uri)?.keys() ?? [])].filter((did) => !posture.mutedDids.has(did) && !posture.blockedDids.has(did));
  // Every feed page is shaped here, so none goes by without its shares being noted.
  const shapeFeed = (data, src) => { noteShares(data); return shapeLensFeed(data, src, {}, posture); };
  // 3x: rings are expensive — mutuals+1 is one getFollows per mutual, so a
  // full ring is 26+ graph reads before a single post loads, and it was paid
  // again on every visit to the dial. The follow graph changes slowly, so the
  // answer is remembered for the life of this lens (i.e. this session on this
  // device; a sign-out builds a new lens). The PROMISE is cached, not the
  // result, so two callers racing a cold ring share one computation — and a
  // rejected promise is dropped, because a transient 502 must never be
  // remembered as an empty ring.
  const ringCache = new Map();
  // The GRAPH is cached separately from the sets derived from it, because the
  // same walk now answers two questions — the capped board set and the uncapped
  // filter set — and a reader who scopes the site to their follows should not
  // pay for getFollows twice to find that out.
  const graphCache = new Map();
  const kept = (key, read) => {
    const pending = Promise.resolve(read()).catch((e) => { graphCache.delete(key); throw e; }); // a failure is not an answer
    graphCache.set(key, pending);
    return pending;
  };
  // Who the reader followed (true) or left (false) since the list was read. The network can
  // take a while to list a new follow, so the ring does not ask it again.
  const moves = new Map();
  const withMoves = (follows) => [...follows.filter((did) => moves.get(did) !== false), ...[...moves].filter(([did, on]) => on && !follows.includes(did)).map(([did]) => did)];

  async function post(path, body, verb) {
    if (!session) throw new Error(`lens: ${verb} needs a session — sign in first`);
    const res = await session.fetchHandler(`/xrpc/${path}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`lens: ${verb} failed HTTP ${res.status}`);
    return res.json();
  }

  // A write PROCEDURE: a 200 with an empty body is success (bookmarks and
  // mutes answer exactly that — D1/D2-verified), so unlike post() this never
  // parses a body. test/invariants.test.js pins every caller by name.
  async function call(path, body, verb) {
    if (!session) throw new Error(`lens: ${verb} needs a session — sign in first`);
    const res = await session.fetchHandler(`/xrpc/${path}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`lens: ${verb} failed HTTP ${res.status}`);
  }

  // Phase 6: a page from the data servers carries no counts and no labels (a repo cannot
  // know how the network answered a post). Ask the AppView for exactly those, 25 uris a
  // call, and merge; if it does not answer, the page says so (`hydrated: false`) and the
  // frames render with their counts unknown rather than zero.
  async function hydrateFromAppView(data) {
    const views = (data.feed || []).map((it) => it.post).filter((p) => p?.viaPds);
    if (!views.length) { data.hydrated = true; return; }
    try {
      const byUri = new Map();
      for (let i = 0; i < views.length; i += 25) {
        const got = await get('app.bsky.feed.getPosts', { uris: views.slice(i, i + 25).map((p) => p.uri) });
        for (const p of got.posts || []) byUri.set(p.uri, p);
      }
      for (const v of views) {
        const h = byUri.get(v.uri);
        if (!h) continue;
        Object.assign(v, { likeCount: h.likeCount, replyCount: h.replyCount, repostCount: h.repostCount, quoteCount: h.quoteCount, labels: h.labels || [], viewer: h.viewer || {},
          author: { ...v.author, ...(h.author || {}) }, indexedAt: h.indexedAt || v.indexedAt });
      }
      data.hydrated = true;
    } catch { data.hydrated = false; }
  }

  // The server's own reason, for the end of an error message. A gateway's HTML page or
  // an empty body has none to give, and the status already in the message stands alone.
  async function refusal(what, res) {
    const body = await res.json().catch(() => null);
    const words = body?.message || body?.error;
    return Object.assign(new Error(`lens: ${what} failed HTTP ${res.status}${words ? ` — ${words}` : ''}`), { code: body?.error ?? null });
  }

  async function get(path, params = {}) {
    const qs = new URLSearchParams();
    // an array repeats the key (`uris=…&uris=…`), which is how getPosts takes its batch
    // nothing is said by leaving it out: a null serialised as the word `null` is a cursor
    // the server cannot parse (Following 400, Mutuals 502 — observed 2026-12-22)
    for (const [k, v] of Object.entries(params)) { if (v === undefined || v === null) continue; if (Array.isArray(v)) v.forEach((x) => qs.append(k, x)); else qs.set(k, v); }
    const suffix = qs.toString() ? `?${qs}` : '';
    const res = session
      ? await session.fetchHandler(`/xrpc/${path}${suffix}`)
      : await transport(`${GUEST_APPVIEW}/xrpc/${path}${suffix}`, { headers: {} });
    if (!res.ok) throw await refusal(path, res);
    return res.json();
  }

  // A quoted original does not say whether the reader liked, reposted or saved it: ask for
  // all of a page's at once. A page is worth more than that answer, so it is not waited for
  // past STATE_WAIT_MS, and a post still without it reads its own before a write.
  async function withReaderState(pages) {
    const posts = pages.flat();
    const held = new Set(posts.map((p) => p.id));
    const uris = [...new Set(posts.filter((p) => p.original?.stateKnown === false && !held.has(p.original.id)).map((p) => p.original.id))];
    if (!session || !uris.length) return pages;
    const batches = Array.from({ length: Math.ceil(uris.length / 25) }, (_, i) => uris.slice(i * 25, (i + 1) * 25));
    try {
      const answers = await withTimeout(Promise.all(batches.map((b) => get('app.bsky.feed.getPosts', { uris: b }))), STATE_WAIT_MS);
      const known = new Map(answers.flatMap((a) => a.posts || []).map((v) => [v.uri, { ...stateOf(v), stateKnown: true }]));
      return pages.map((page) => page.map((p) => (known.has(p.original?.id) ? { ...p, original: { ...p.original, ...known.get(p.original.id) } } : p)));
    } catch (e) {
      console.warn('forage: could not read what you did to the quoted posts', e);
      return pages;
    }
  }
  const shapePage = async (data, src) => {
    const shaped = shapeFeed(data, src);
    const [posts] = await withReaderState([shaped.posts]);
    return { ...shaped, posts };
  };

  // One RAW page from a source, in feed-page shape ({ feed: [envelope], cursor })
  // whatever the kind — a hashtag's searchPosts answer is wrapped to match.
  // Raw, so a caller can shape it under a src of its own: feed() shapes under
  // the source's kind; mix() shapes every constituent under the mix's.
  async function fetchSource(source, { cursor, limit = 30, sort = 'feed', timeframe = 'all', nowMs = Date.now() } = {}) {
    switch (source.kind) {
      case 'author': return get('app.bsky.feed.getAuthorFeed', { actor: source.actor, limit, cursor });
      case 'list': return get('app.bsky.feed.getListFeed', { list: source.uri, limit, cursor });
      case 'timeline':
        if (!session) throw new Error('lens: the Following timeline needs a session');
        return get('app.bsky.feed.getTimeline', { limit, cursor });
      case 'feed': return get('app.bsky.feed.getFeed', { feed: source.uri, limit, cursor });
      case 'hashtag': {
        if (!session) throw new Error('lens: hashtag streams need a session (search is 403 unauthenticated) — sign in first');
        const win = searchWindow(sort, timeframe, nowMs);
        const data = await get('app.bsky.feed.searchPosts', { q: `#${source.tag}`, tag: source.tag, limit, cursor, ...win });
        return { feed: (data.posts || []).map((p) => ({ post: p })), cursor: data.cursor };
      }
      default: throw new Error(`lens: not a source a mix or a board can fetch: ${JSON.stringify(source)}`);
    }
  }

  // ---- 3a: ring membership (aperture over the social graph) ----

  async function pagedGraph(method, actor) {
    const out = [];
    let cursor;
    do {
      const data = await get(`app.bsky.graph.${method}`, { actor, limit: 100, cursor });
      out.push(...(data[method === 'getFollowers' ? 'followers' : 'follows'] || []).map((u) => u.did));
      cursor = data.cursor;
    } while (cursor);
    return out;
  }

  const srcCtx = (source, title) => {
    const slug = slugForSource(source);
    // feedKind rides along so a view can link a row back to the KIND of board
    // it came from — an author board's rows link `/u/<handle>`, not a feed
    // path nothing resolves (feed-row v1, 2026-08-30: forage.fyi/f/pds.ls)
    return { feedId: `lens:${slug}`, feedSlug: slug, feedTitle: title || slug, feedKind: source.kind };
  };

  // feed-index Phase 2: the ONE discovery shape. A generator view (browse,
  // search, getFeedGenerators, a starter pack's feeds) and an index row (the file
  // that ships with the app) both become this, posture applied here (4a).
  // `source` says whose a row is; an index row has a band and NO count until
  // hydrated — null, never a silent zero (D2).
  const shapeDiscoverFeed = (f, source) => {
    const disp = feedDisposition(f, posture);
    return {
      uri: f.uri, title: f.displayName || f.uri.split('/').pop(), description: f.description || '',
      avatar: f.avatar || null, likeCount: f.likeCount ?? 0, creator: f.creator?.handle || '[unknown]',
      creatorDid: f.creator?.did || null,
      // the service DID is the BUILDER: did:web:skyfeed.me, did:web:api.graze.social…
      platform: String(f.did || '').startsWith('did:web:') ? f.did.slice('did:web:'.length) : null,
      video: f.contentMode === 'app.bsky.feed.defs#contentModeVideo',
      acceptsInteractions: !!f.acceptsInteractions,
      indexedAt: f.indexedAt || null,
      source,
      ...(disp?.mode === 'hide' ? { hidden: true } : {}),
      ...(disp?.mode === 'warn' ? { warnLabels: disp.labels } : {}),
    };
  };
  const shapeIndexFeed = (r, inPacks) => {
    const disp = feedDisposition({ labels: (r.labels || []).map((val) => ({ val })) }, posture);
    return {
      uri: r.uri, title: r.name, description: r.desc || '', avatar: null, likeCount: null,
      creator: r.creator || '[unknown]', creatorDid: null, platform: r.platform ?? null, video: !!r.video,
      acceptsInteractions: false, indexedAt: null,
      source: 'index', band: r.band, tags: r.tags || [], lang: r.lang || null, inPacks,
      ...(disp?.mode === 'hide' ? { hidden: true } : {}),
      ...(disp?.mode === 'warn' ? { warnLabels: disp.labels } : {}),
    };
  };

  return {
    // source: {kind:'feed'|'list', uri} | {kind:'author', actor} | {kind:'timeline'}
    async feed(source, { cursor, title, slug } = {}) {
      const data = await fetchSource(source, { cursor, limit: 30 });
      const src = srcCtx(source, title);
      if (slug) { src.feedSlug = slug; src.feedId = `lens:${slug}`; } // 3i: display slug override
      return { ...await shapePage(data, src), ...src };
    },

    // A MIX (plan 2026-09-08, § C): one request per enabled row, in parallel,
    // each behind a per-source timeout, each for a SMALL page — Phase 0 measured
    // that the count is not the cost, the payload is (277 posts loaded for one
    // screen at N=12 with limit 30). A source that fails or hangs is reported in
    // `failures` with words and the board paints what answered.
    //
    // Every constituent is re-shaped under the MIX's src — feedKind 'mix' — so a
    // row says which board it is on. Rows are what js/mixes.js
    // enabledRows() returns: { id, source, title, weight }. An off row is not
    // handed over at all; a row of weight 0 is dropped here as well.
    //
    // Duplicates: a post in two rows appears once. The deal credits it to the
    // first row that dealt it; its WEIGHT is the heavier row's (D8), because
    // under Top and Hot the weight is a score and the higher one is what the
    // reader asked for.
    async mix(rows, { slug, name, cursors = {}, pageSize = 12, timeoutMs = 8000 } = {}) {
      if (!slug) throw new Error('lens: a mix needs a slug');
      for (const r of rows) {
        if (!['timeline', 'feed', 'list', 'hashtag'].includes(r.source?.kind)) {
          throw new Error(`lens: a mix cannot fetch a ${r.source?.kind || 'kindless'} row (${r.id})`);
        }
      }
      const src = { feedId: `lens:m:${slug}`, feedSlug: `m:${slug}`, feedTitle: name || slug, feedKind: 'mix' };
      // "More" is a cursor map: when one is handed over, only the rows that
      // still have a cursor are asked again — a source that answered without
      // one is exhausted, and asking it again would replay its first page.
      const paging = Object.keys(cursors).length > 0;
      const live = rows.filter((r) => r.weight > 0 && (!paging || cursors[r.id]));
      const sources = await Promise.all(live.map(async (row) => {
        try {
          const data = await withTimeout(fetchSource(row.source, { cursor: cursors[row.id], limit: pageSize, sort: 'new' }), timeoutMs);
          const shaped = shapeFeed(data, src);
          return { id: row.id, title: row.title, weight: row.weight, ok: true, posts: shaped.posts, cursor: data.cursor };
        } catch (e) {
          return { id: row.id, title: row.title, weight: row.weight, ok: false, error: e.message, posts: [] };
        }
      }));
      const read = await withReaderState(sources.map((s) => s.posts));
      sources.forEach((s, i) => { s.posts = read[i]; });
      const heaviest = new Map();
      for (const s of sources) for (const p of s.posts) heaviest.set(p.id, Math.max(heaviest.get(p.id) || 0, s.weight));
      // Stamped ON THE SOURCES, not only on the dealt list: the board keeps the
      // per-source queues and re-deals them after More, and a queue that lost
      // its weights sorted Top unweighted (mixes journey, 2026-09-08).
      for (const s of sources) s.posts = s.posts.map((p) => ({ ...p, mixWeight: heaviest.get(p.id), mixSource: s.id }));
      const queues = sources.map((s) => ({ id: s.id, weight: s.weight, posts: s.posts }));
      const nextCursors = Object.fromEntries(sources.filter((s) => s.ok && s.cursor).map((s) => [s.id, s.cursor]));
      return {
        ...src, scope: `lens:m:${slug}`, sort: 'lens', timeframe: 'all', perms: LENS_PERMS,
        posts: deal(queues), sources, cursors: nextCursors,
        failures: sources.filter((s) => !s.ok).map((s) => ({ id: s.id, title: s.title, error: s.error })),
      };
    },

    // The people-scope REEL (plan 2026-09-14-plan-clips, § B, D1 (a)): at me,
    // mutuals, follows or one hop out, the scope's members are the source
    // list. Each member in the wave is asked for their author feed with the
    // filter of the type the reader chose — the network's own `posts_with_video` / `posts_with_media`
    // — behind the mix's per-source timeout; the answers are shaped under a
    // 'reel' src, narrowed again by
    // the client's type filter (the media filter returns videos too), and dealt
    // round-robin across people so a prolific poster does not own the reel.
    //
    // Feed-shaped on purpose: `posts` and a string `cursor`, so the board's
    // More and repaint need nothing new. The cursor is the wave state
    // (js/reel-plan.js). A member who answered with no frames is asked once more,
    // after everyone else, and then not again on this cursor. `known` (the device's register) is asked first on a cold wave.
    //
    // World is refused: there the board's own posts are the reel.
    async reel(type, scope, { cursor = null, waveSize = 8, timeoutMs = 8000, known = [], title = null } = {}) {
      const filter = REEL_FILTER[type];
      if (!filter) throw new Error(`lens: a ring\u2019s people are not asked for ${type}`);
      if (scope === 'world') throw new Error('lens: at world the board is the reel — nothing to fan out over');
      const { members } = await this.scopeMembersFor(scope);
      // known posters first, THEN the cap: a poster the device has seen answer
      // survives the bound at hop, which is what the register is for
      const pool = poolFor(orderMembers(members, new Set(known)), scope);
      const state = cursor ? decodeCursor(cursor) : { order: pool.order, at: 0, cursors: {}, total: pool.total };
      const wave = nextWave(state, waveSize);
      const src = { feedId: `lens:reel:${scope}`, feedSlug: `reel:${scope}`, feedTitle: title || `Reel · ${scope}`, feedKind: 'reel' };
      const answers = await Promise.all(wave.asks.map(async (ask) => {
        try {
          // Phase 6: the data servers first, when a source is wired; the AppView otherwise
          const fromPds = postsSource ? await withTimeout(postsSource({ did: ask.did, filter, cursor: ask.cursor || null, limit: 25 }), timeoutMs) : null;
          const data = fromPds || await withTimeout(get('app.bsky.feed.getAuthorFeed', { actor: ask.did, filter, limit: 25, ...(ask.cursor ? { cursor: ask.cursor } : {}) }), timeoutMs);
          if (fromPds) await hydrateFromAppView(data);
          const shaped = shapeFeed(data, src);
          const posts = shaped.posts.filter((p) => !p.maskedRemoved && typeMatches(p, type)).map((p) => (fromPds ? { ...p, viaPds: true, countsKnown: !!data.hydrated } : p));
          return { did: ask.did, ok: true, posts, cursor: data.cursor || null, via: fromPds ? 'pds' : 'appview', hydrated: fromPds ? !!data.hydrated : true };
        } catch (e) {
          return { did: ask.did, ok: false, error: e.message, posts: [], cursor: null };
        }
      }));
      const vias = new Set(answers.filter((a) => a.ok).map((a) => a.via));
      const via = vias.size === 0 ? 'appview' : vias.size === 1 ? [...vias][0] : 'mixed';
      const hydrated = answers.filter((a) => a.ok && a.via === 'pds').every((a) => a.hydrated);
      // one frame per person per round, in the order they were asked
      const queues = answers.map((a) => ({ id: a.did, posts: a.posts }));
      const next = carryOn(answers, state.again);
      const more = wave.at < state.order.length || Object.keys(next.cursors).length > 0 || Object.keys(next.again).length > 0;
      return {
        ...src, scope: `lens:reel:${scope}`, sort: 'lens', timeframe: 'all', perms: LENS_PERMS,
        posts: roundRobin(queues),
        cursor: more ? encodeCursor({ order: state.order, at: wave.at, ...next, total: state.total ?? members.length }) : null,
        members: state.total ?? members.length, pool: state.order.length, asked: wave.asks.length,
        via, hydrated,
        posters: answers.filter((a) => a.posts.length).map((a) => a.did),
        failures: answers.filter((a) => !a.ok).map((a) => ({ did: a.did, error: a.error })),
      };
    },

    // 3f: pull the account's whole moderation posture (one round per session
    // entry). Guests keep the permissive default; failures throw with words —
    // the caller decides whether to run unfiltered.
    async loadPosture() {
      if (!session) { posture = { ...EMPTY_POSTURE, hiddenUris }; return posture; }
      const [prefs, mutes, blocks, listMutes, listBlocks] = await Promise.all([
        get('app.bsky.actor.getPreferences'),
        get('app.bsky.graph.getMutes', { limit: 100 }),
        get('app.bsky.graph.getBlocks', { limit: 100 }),
        get('app.bsky.graph.getListMutes', { limit: 100 }),
        get('app.bsky.graph.getListBlocks', { limit: 100 }),
      ]);
      posture = withRing({ ...buildPosture({
        preferences: prefs.preferences, mutes: mutes.mutes, blocks: blocks.blocks,
        listMutes: listMutes.lists, listBlocks: listBlocks.lists,
      }, Date.now()), hiddenUris }, ringSpec);
      return posture;
    },

    // Move the reader's ring. Resolves once the graph walk behind the scope has
    // landed, so a caller can repaint knowing the posture is the new one — the
    // pill is a control whose effect is a re-render, and painting the old board
    // under the new label is the one thing it must not do.
    // The last ring asked for wins: an answer for one the reader has left writes nothing.
    async applyScope(scope, { opensThreads = false } = {}) {
      const asked = { ...ringNow, asked: scope, error: null };
      ringNow = asked;
      try {
        const { members } = await this.scopeMembersFor(scope);
        if (ringNow !== asked) return posture;
        ringNow = { asked: scope, applied: scope, error: null };
        ringSpec = { members, opensThreads };
        posture = withRing(posture, ringSpec);
        return posture;
      } catch (e) {
        if (ringNow === asked) ringNow = { ...asked, applied: asked.applied ?? 'world', error: e.message };
        throw e;
      }
    },
    ringState: () => ({ ...ringNow }),
    // Whether a board may show this post, and who in the ring passed it on when that is the
    // only reason it may.
    inRing: (p) => inRing(p, posture.ring?.members ?? null, sharersOf(p.id)),
    ringSharer(p) {
      const members = posture.ring?.members ?? null;
      if (members === null || members.has(p.authorId)) return null;
      const did = sharersOf(p.id).find((d) => members.has(d));
      return did ? shares.get(p.id).get(did) : null;
    },
    posture: () => posture,
    // 4b "Hide for me": local, immediate, no request. Returns the set so the
    // caller can persist it.
    hide(uri, on) {
      if (on) hiddenUris.add(uri); else hiddenUris.delete(uri);
      return hiddenUris;
    },
    // 4b: Report — a procedure to the account's moderation service, with a
    // strongRef subject. Refuses an unknown reason before any request.
    async report({ uri, cid }, reasonKey, detail = '') {
      const reasonType = REPORT_REASONS[reasonKey];
      if (!reasonType) throw new Error(`lens: not a report reason: ${JSON.stringify(reasonKey)}`);
      await call('com.atproto.moderation.createReport', {
        reasonType, reason: String(detail || ''),
        subject: { $type: 'com.atproto.repo.strongRef', uri, cid },
      }, 'report');
    },

    // 3r: the thread, then its quote cascade. The cascade is opt-in (onCascade)
    // and lands AFTER the first paint — a quote of a quote is worth showing,
    // never worth waiting for. Each level costs requests, so two things bound
    // it: QUOTE_CASCADE_DEPTH, and the counts the appview already gave us —
    // a quote reporting no replies and no quotes is never asked about.
    // ringOverride widens or narrows THIS thread only (owner, 2026-09-03: the
    // thread pill "just overrides the thread"). It composes a local posture and
    // never touches the stored one, which is what makes it transient — leaving
    // the thread drops the argument, so there is no state that can fail to be
    // cleaned up. The reader's moderation rides along
    // unchanged: this replaces the ring and nothing else.
    // The best-liked direct replies to a topic on a board, for one request, seen as its
    // thread shows them. `except` are the ones the board already holds.
    async topReplies(uri, { except = [], n = 3 } = {}) {
      const src = { feedId: 'lens:thread', feedSlug: 'thread', feedTitle: 'Thread' };
      const gone = () => Object.assign(new Error('lens: that post is no longer there'), { gone: true });
      const { thread } = await get('app.bsky.feed.getPostThread', { uri, depth: 1, parentHeight: 0 })
        .catch((e) => { throw e.code === 'NotFound' ? gone() : e; });
      if (!thread?.post) throw gone();
      const rules = underRoot(shapeLensPost(thread.post, src, unringed(posture)), posture); // a topic on a board is in the ring
      return (thread.replies || []).filter((r) => r.post?.record && !withheldBy(r.post, rules) && !except.includes(r.post.uri))
        .map((r) => shapeLensPost(r.post, src, rules)).filter((p) => !p.hidden)
        .sort((a, b) => b.likes - a.likes).slice(0, n);
    },

    async thread(uri, src, { onCascade, ringOverride = null } = {}) {
      const source = src || { feedId: 'lens:thread', feedSlug: 'thread', feedTitle: 'Thread' };
      let [data, quotesRes] = await Promise.all([
        get('app.bsky.feed.getPostThread', { uri, depth: 10 }),
        get('app.bsky.feed.getQuotes', { uri, limit: 50 }).catch(() => null), // degrade, never break the thread
      ]);
      // Phase 13 (plan 2026-08-29 post-and-thread, decision 10): a reply uri
      // used to open as an orphan root. If the fetched head is itself a reply,
      // the page is its ROOT's thread and the reply is the focus — Reddit's
      // shape, one meaning of "the thread". The response's own parent chain is
      // still discarded; the root refetch is the whole thread from the top.
      let focus;
      const rootUri = data.thread?.post?.record?.reply?.root?.uri;
      if (rootUri && rootUri !== uri) {
        console.info(`forage: /p opened on a reply — showing its thread from ${rootUri}`);
        try {
          [data, quotesRes] = await Promise.all([
            get('app.bsky.feed.getPostThread', { uri: rootUri, depth: 10 }),
            get('app.bsky.feed.getQuotes', { uri: rootUri, limit: 50 }).catch(() => null),
          ]);
        } catch (e) {
          throw new Error(`lens: this reply's root (${rootUri}) could not be loaded — ${e.message}`);
        }
        focus = uri;
      }
      const entries = (quotesRes?.posts || []).map((post) => ({ post }));
      // Resolved BEFORE shape(), because the quote cascade calls shape() again
      // as it lands and both paints must be the same thread.
      const shapePosture = ringOverride
        ? withRing(posture, {
            members: (await this.scopeMembersFor(ringOverride)).members,
            opensThreads: !!posture.ring?.opensThreads,
          })
        : posture;
      const sharers = [...sharersOf(data.thread?.post?.uri), ...(focus ? sharersOf(focus) : [])];
      const shape = () => {
        const t = shapeLensThread(data, source, { quotes: entries, sharers, posture: shapePosture });
        return quotesRes === null ? { ...t, quotesFailed: true } : t;
      };

      if (onCascade && entries.length) {
        const expand = async (level, depth) => {
          if (depth >= QUOTE_CASCADE_DEPTH) return;
          const targets = level
            .filter((e) => (e.post.replyCount || 0) > 0 || (e.post.quoteCount || 0) > 0)
            .slice(0, CASCADE_BREADTH);
          if (!targets.length) return;
          await Promise.all(targets.map(async (e) => {
            const qUri = e.post.uri;
            const [th, qs] = await Promise.all([
              (e.post.replyCount || 0) > 0
                ? get('app.bsky.feed.getPostThread', { uri: qUri, depth: 10 }).catch(() => null) : null,
              (e.post.quoteCount || 0) > 0
                ? get('app.bsky.feed.getQuotes', { uri: qUri, limit: 50 }).catch(() => null) : null,
            ]);
            e.replies = th?.thread?.replies || [];
            e.quotes = (qs?.posts || []).map((post) => ({ post }));
          }));
          onCascade(shape()); // paint what landed before going deeper
          await expand(targets.flatMap((e) => e.quotes || []), depth + 1);
        };
        // deliberately un-awaited: the caller already has a thread to draw
        expand(entries, 0).catch(() => {}); // a cascade failure never breaks the thread
      }
      return focus ? { ...shape(), focus } : shape();
    },

    // The lens Feeds list: pinned/saved feeds + lists from preferences,
    // display names resolved through getFeedGenerators. Session-only.
    async feeds() {
      if (!session) throw new Error('lens: Feeds come from your saved feeds — needs a session');
      const prefs = await get('app.bsky.actor.getPreferences');
      const saved = (prefs.preferences || []).find((p) => (p.$type || '').includes('savedFeedsPref'));
      const items = saved?.items || [];
      const feedUris = items.filter((i) => i.type === 'feed').map((i) => i.value);
      const gens = feedUris.length
        ? (await get('app.bsky.feed.getFeedGenerators', Object.fromEntries(feedUris.map((u, i) => [`feeds[${i}]`, u])))).feeds || []
        : [];
      const titleOf = new Map(gens.map((g) => [g.uri, g.displayName]));
      // 4a: the SAME label rule the boards and discovery use. A feed joined
      // before the account turned adult content off still leaves the sidebar —
      // membership is not consent, and there is no Forage-side override.
      const hiddenUris = new Set(gens.filter((g) => feedDisposition(g, posture)?.mode === 'hide').map((g) => g.uri));
      // 3v: the same response already names the creator — keep it, so every
      // link the sidebar draws can be the shareable form.
      const creatorOf = new Map(gens.map((g) => [g.uri, g.creator?.handle || null]));
      const taken = new Set();
      return items.filter((i) => !hiddenUris.has(i.value)).map((i) => {
        const slug = slugForSource(i.type === 'author' ? { kind: 'author', actor: i.value } : i.type === 'timeline' ? { kind: 'timeline' } : { kind: i.type, uri: i.value });
        const title = i.type === 'timeline' ? 'Following' : titleOf.get(i.value) || i.value.split('/').pop();
        // the human alias: first feed with a name keeps it; a collision (or a
        // name that collapses to nothing, or to an existing rkey) gets NO
        // alias — an ambiguous link must never point at the wrong feed
        let humanSlug = slugifyFeedName(title);
        if (humanSlug && (taken.has(humanSlug) || humanSlug === slug)) humanSlug = humanSlug === slug ? humanSlug : null;
        if (humanSlug) taken.add(humanSlug);
        taken.add(slug);
        return { id: i.value, kind: i.type, pinned: !!i.pinned, slug, humanSlug, title,
          creator: creatorOf.get(i.value) || null };
      });
    },
    // Forget the remembered graph and the scopes derived from it — sign-out,
    // account switch, or an explicit refresh. The graph belongs to an account,
    // not to a device.
    forgetRings() { ringCache.clear(); graphCache.clear(); },
    // Follows changed here: every ring is worked out again, and the one in force applied.
    async followsMoved(dids, on) {
      for (const did of dids) moves.set(did, on);
      ringCache.clear();
      // the follow itself is done; a ring that cannot be read again says so on the board
      if (ringSpec.members !== null) await this.applyScope(ringNow.asked, ringSpec).catch(() => {});
    },

    // The members a scope narrows to, for the display filter. Uncapped, and
    // there is no longer a capped variant to distinguish it from: RING_CAP
    // bounded the ring BOARD's one-request-per-member fan-out, and that board
    // was retired with the /r/<rung> routes (2026-09-03). Filtering fans out
    // nothing, so nothing here needs a bound.
    scopeMembersFor(scope) {
      if (scope === 'world') return Promise.resolve({ members: null });
      if (!RUNG_IDS.includes(scope)) {
        return Promise.reject(new Error(`lens: unknown rung: ${scope} (known: ${RUNG_IDS.join(', ')})`));
      }
      if (!session) return Promise.reject(new Error('lens: rings are computed from YOUR graph — needs a session'));
      const key = `scope:${scope}`;
      const cached = ringCache.get(key);
      if (cached) return cached;
      const pending = this.ringGraph(scope)
        .then((graph) => scopeMembers(scope, graph))
        .catch((e) => { ringCache.delete(key); throw e; }); // a failure is not an answer
      ringCache.set(key, pending);
      return pending;
    },

    // The walk itself. Each list is read once and kept, and only the ones the rung needs:
    // Follows does not wait for every follower. The second hop is one read per mutual.
    // A wired source (the data servers) answers for the whole graph at once.
    async ringGraph(scope) {
      const needs = scopeFor(scope).needs;
      const needsHop = needs.includes('hopFollows');
      const me = session.did;
      if (graphSource && needs.length) {
        const key = needsHop ? 'hop' : 'base';
        const supplied = await (graphCache.get(key) ?? graphCache.get('hop') ?? kept(key, () => graphSource({ did: me, needsHop })));
        if (supplied) return { me, follows: withMoves(supplied.follows), followers: supplied.followers, hopFollows: supplied.hopFollows ?? new Map() };
      }
      const [listed, followers] = await Promise.all(['follows', 'followers'].map((name) => (needs.includes(name)
        ? graphCache.get(name) ?? kept(name, () => pagedGraph(name === 'follows' ? 'getFollows' : 'getFollowers', me)) : [])));
      const follows = withMoves(listed);
      const hopFollows = new Map();
      if (needsHop) {
        for (const m of computeMutuals(follows, followers)) hopFollows.set(m, await (graphCache.get(m) ?? kept(m, () => pagedGraph('getFollows', m))));
      }
      return { me, follows, followers, hopFollows };
    },

    // ---- Phase 4a: the ⋯ menu's writes (plan 2026-08-29 post-and-thread) ----
    // Save = Bluesky's private, server-side bookmark. No record, no repo write;
    // getBookmarks is the only reader and it needs auth.
    async bookmark(uri, cid, on) {
      if (on) await call('app.bsky.bookmark.createBookmark', { uri, cid }, 'bookmark');
      else await call('app.bsky.bookmark.deleteBookmark', { uri }, 'unbookmark');
    },
    async muteActor(did, on) {
      if (on) await call('app.bsky.graph.muteActor', { actor: did }, 'mute');
      else await call('app.bsky.graph.unmuteActor', { actor: did }, 'unmute');
    },
    async muteThread(rootUri, on) {
      if (on) await call('app.bsky.graph.muteThread', { root: rootUri }, 'mute thread');
      else await call('app.bsky.graph.unmuteThread', { root: rootUri }, 'unmute thread');
    },
    // A block is a record in MY repo. Refused before any request when the
    // subject is me — the guard holds when block() is called directly, the
    // deletePost pattern.
    async block(did) {
      if (!session) throw new Error('lens: blocking needs a session — sign in first');
      if (did === session.did) throw new Error('lens: you cannot block yourself');
      const data = await post('com.atproto.repo.createRecord', {
        repo: session.did, collection: BLOCK_COLLECTION,
        record: { $type: BLOCK_COLLECTION, subject: did, createdAt: new Date().toISOString() },
      }, 'block');
      return { blockUri: data.uri };
    },
    async unblock(blockUri) {
      if (!session) throw new Error('lens: unblocking needs a session — sign in first');
      const m = /^at:\/\/(did:[^/]+)\/app\.bsky\.graph\.block\/([^/]+)$/.exec(String(blockUri || ''));
      if (!m || m[1] !== session.did) throw new Error('lens: that block record is outside your repo');
      const parsed = { did: m[1], rkey: m[2] };
      await post('com.atproto.repo.deleteRecord', {
        repo: session.did, collection: BLOCK_COLLECTION, rkey: parsed.rkey,
      }, 'unblock');
    },
    // 4a-iii (O6): repost — the like pair's shape on app.bsky.feed.repost.
    async repost(uri, cid) {
      const data = await post('com.atproto.repo.createRecord', {
        repo: session?.did, collection: REPOST_COLLECTION,
        record: { $type: REPOST_COLLECTION, subject: { uri, cid }, createdAt: new Date().toISOString() },
      }, 'repost');
      return { repostUri: data.uri };
    },
    async unrepost(repostUri) {
      const rkey = repostUri.split('/').pop();
      await post('com.atproto.repo.deleteRecord', {
        repo: session?.did, collection: REPOST_COLLECTION, rkey,
      }, 'unrepost');
    },

    // What the reader did to one post, read before a write to a copy that does not say.
    async readerState(uri) {
      const { posts } = await get('app.bsky.feed.getPosts', { uris: [uri] });
      if (!posts?.length) throw new Error('lens: that post is no longer there');
      return { ...stateOf(posts[0]), stateKnown: true };
    },

    // boost: create MY like of the post (D1-pinned shape). Returns the like's
    // at-uri so the UI can unboost without a refetch.
    async like(uri, cid) {
      const data = await post('com.atproto.repo.createRecord', {
        repo: session?.did, collection: LIKE_COLLECTION,
        record: { $type: LIKE_COLLECTION, subject: { uri, cid }, createdAt: new Date().toISOString() },
      }, 'like');
      return { likeUri: data.uri };
    },

    // 3w: publish MY post. The composer decides what a post IS (limits,
    // facets, reply refs) and refuses before anything reaches the network;
    // this only carries it. Returns uri+cid so a reply can thread onto it
    // without a refetch.
    // Phase 3: put the bytes in the repo and get a blob ref back. The size and
    // type checks are HERE, before the upload, because the PDS accepts an
    // oversized blob with a 200 and only refuses when the record references it
    // (probe-verified 2026-08-26) — without this, a person uploads a large
    // photo, waits for it, and then watches the post fail.
    async uploadImage(file) {
      if (!session) throw new Error('lens: uploading needs a session — sign in first');
      const type = file?.type || '';
      if (!type.startsWith('image/')) throw new Error(`that is ${type || 'not a recognised file'} — only images can go in a post`);
      if (file.size > IMAGE_LIMITS.bytes) {
        throw new Error(`that image is ${file.size} bytes and the limit is ${IMAGE_LIMITS.bytes} — pick a smaller one`);
      }
      const res = await session.fetchHandler('/xrpc/com.atproto.repo.uploadBlob', {
        method: 'POST', headers: { 'content-type': type }, body: file,
      });
      if (!res.ok) throw new Error(`lens: upload failed HTTP ${res.status}`);
      const data = await res.json();
      if (!data.blob) throw new Error('lens: the upload returned no blob');
      return data.blob;
    },

    async publish({ text, tag, langs, navLang, images, replyTo, quote } = {}) {
      if (!session) throw new Error('lens: publishing needs a session — sign in first');
      const record = buildPost({ text: tag ? withTag(text, tag) : text, langs, navLang, images, replyTo, quote });
      const data = await post('com.atproto.repo.createRecord', {
        repo: session.did, collection: POST_COLLECTION, record,
      }, 'publish');
      return { uri: data.uri, cid: data.cid, record };
    },

    // Phase 2: remove MY post. Two independent gates, because a delete that can
    // reach another repo is a different capability wearing this one's name:
    // the uri must parse as an app.bsky.feed.post uri, AND its repo must be
    // this session's. Neither is a UI concern — both hold when called directly.
    async deletePost(uri) {
      if (!session) throw new Error('lens: deleting needs a session — sign in first');
      const parsed = parsePostUri(uri);
      if (!parsed) throw new Error(`lens: not a post uri: ${JSON.stringify(uri)}`);
      if (parsed.did !== session.did) throw new Error('lens: that post is not yours — Forage only deletes from your own repo');
      return post('com.atproto.repo.deleteRecord', {
        repo: session.did, collection: POST_COLLECTION, rkey: parsed.rkey,
      }, 'delete post');
    },

    // unboost: delete MY like by its exact rkey.
    async unlike(likeUri) {
      const rkey = likeUri.split('/').pop();
      return post('com.atproto.repo.deleteRecord', {
        repo: session?.did, collection: LIKE_COLLECTION, rkey,
      }, 'unlike');
    },
    // feed-row v7 (owner, 2026-08-31): Follow, on the profile page. One record in
    // MY repo naming the account by did; unfollow deletes it (the like's shape).
    async follow(did) {
      const data = await post('com.atproto.repo.createRecord', {
        repo: session?.did, collection: FOLLOW_COLLECTION,
        record: { $type: FOLLOW_COLLECTION, subject: did, createdAt: new Date().toISOString() },
      }, 'follow');
      await this.followsMoved([did], true);
      return { followUri: data.uri };
    },
    async unfollow(followUri, did) {
      const rkey = followUri.split('/').pop();
      const out = await post('com.atproto.repo.deleteRecord', {
        repo: session?.did, collection: FOLLOW_COLLECTION, rkey,
      }, 'unfollow');
      if (did) await this.followsMoved([did], false);
      return out;
    },

    // Plan 2026-09-14 jumpstart-follow-all: the members of a list, LIVE (the
    // index carries no members), paged at 100 until the AppView stops handing
    // back a cursor — the 150 cap is the official client's, not the lexicon's.
    // The viewer state (only present with a session) is folded into flags the
    // pure core reads, and the posture is applied HERE as `hidden`: the lens
    // is the authority on what Forage shows, so it is the authority on whom
    // Forage will not follow either (D3).
    async listMembers(listUri) {
      const members = [];
      let cursor;
      do {
        const data = await get('app.bsky.graph.getList', { list: listUri, limit: 100, cursor });
        for (const it of data.items || []) {
          const s = it.subject || {};
          const v = s.viewer || {};
          members.push({
            did: s.did || null, handle: s.handle || '', displayName: s.displayName || null, avatar: s.avatar || null,
            followingUri: v.following || null,
            blocked: !!(v.blocking || v.blockedBy),
            muted: !!v.muted,
            hidden: labelDisposition(s, posture)?.mode === 'hide',
          });
        }
        cursor = data.cursor;
      } while (cursor);
      return members;
    },

    // The lens' first BULK write, and a new KIND of write — pinned by
    // test/invariants.test.js as the ONE applyWrites caller. Both directions
    // share it: creates for Follow all, deletes for Unfollow all, ≤ 50 ops a
    // call (the official client's chunk), one commit per call. A chunk lands
    // whole or not at all; a failed chunk STOPS the run (D7 — a 429 means the
    // hour's write budget is spent and retrying spends it faster) and the
    // error says how far it got. The page re-reads the list to try the rest.
    async followWrites(ops, verb, { onChunk, onProgress = () => {} }) {
      if (!session) throw new Error(`lens: ${verb} needs a session — sign in first`);
      const chunks = chunk(ops);
      const total = ops.length;
      let done = 0;
      for (const writes of chunks) {
        let data;
        try {
          data = await post('com.atproto.repo.applyWrites', { repo: session.did, writes }, verb);
        } catch (e) {
          const reason = /HTTP 429/.test(e.message)
            ? 'HTTP 429 — the account\'s write budget for this hour is spent; try again later'
            : e.message.replace(/^lens: [^ ]+( all)? failed /, '');
          const err = new Error(`lens: ${verb} stopped after ${done} of ${total} — ${reason}`);
          err.done = done; err.total = total; err.reason = reason;
          throw err;
        }
        onChunk(writes, data.results || []);
        done += writes.length;
        onProgress(done, total);
      }
    },
    // Follow all: N follow records in MY repo, each saying which starter pack it
    // came through (D2, `via`). Returns did → the uri the PDS minted, so the
    // rows can say Following without a refetch; on failure the same map rides
    // on the error for what DID land.
    async followAll(dids, { via, now = new Date().toISOString(), onProgress } = {}) {
      const followed = new Map();
      const ops = dids.map((did) => ({
        $type: 'com.atproto.repo.applyWrites#create', collection: FOLLOW_COLLECTION, value: followRecord({ did, via, now }),
      }));
      try {
        await this.followWrites(ops, 'follow all', { onProgress, onChunk: (writes, results) => {
          writes.forEach((w, i) => { if (results[i]?.uri) followed.set(w.value.subject, results[i].uri); });
        } });
      } catch (e) {
        e.followed = followed;
        throw e;
      } finally {
        if (followed.size) await this.followsMoved([...followed.keys()], true);
      }
      return followed;
    },
    // `dids` are the same accounts in the same order, for the ring.
    // Unfollow all (D4): deletes of follow records the AppView attributes to
    // me, from the list the reader is looking at — every uri is parsed against
    // MY repo and the follow collection BEFORE any request. Returns the count.
    async unfollowAll(followUris, { dids = [], onProgress } = {}) {
      if (!session) throw new Error('lens: unfollow all needs a session — sign in first');
      const ops = followUris.map((uri) => {
        const m = /^at:\/\/([^/]+)\/([^/]+)\/([^/]+)$/.exec(uri);
        if (!m || m[1] !== session?.did) throw new Error(`lens: that follow record is outside your repo — ${uri}`);
        if (m[2] !== FOLLOW_COLLECTION) throw new Error(`lens: not a follow record — ${uri}`);
        return { $type: 'com.atproto.repo.applyWrites#delete', collection: FOLLOW_COLLECTION, rkey: m[3] };
      });
      let done = 0;
      try {
        await this.followWrites(ops, 'unfollow all', { onProgress, onChunk: (writes) => { done += writes.length; } });
      } finally {
        if (done && dids.length) await this.followsMoved(dids.slice(0, done), false);
      }
      return done;
    },

    // P5: your published hashtag subscriptions. The repo IS the set — that is
    // what makes "published means synced" true across every Forage client, and
    // it is why js/tagsubs-pds.js treats its own cache as display only.
    // Paginated, because a reader with a hundred subscriptions is a reader we
    // would otherwise silently truncate.
    async tagSubs() {
      if (!session) throw new Error('lens: reading your saved hashtags needs a session — sign in first');
      const out = [];
      let cursor;
      do {
        const data = await get('com.atproto.repo.listRecords', {
          repo: session.did, collection: TAGSUB_COLLECTION, limit: 100, cursor,
        });
        for (const r of data.records || []) {
          out.push({ tag: r.value?.tag, rkey: String(r.uri || '').split('/').pop(), createdAt: r.value?.createdAt });
        }
        cursor = data.cursor;
      } while (cursor);
      return out;
    },

    // Publish one subscription. The rkey comes back because Remove needs it and
    // a refetch to learn your own write is a round trip for nothing.
    async saveTagSub(tag) {
      if (!session) throw new Error('lens: saving a hashtag needs a session — sign in first');
      const data = await post('com.atproto.repo.createRecord', {
        repo: session.did, collection: TAGSUB_COLLECTION,
        record: { $type: TAGSUB_COLLECTION, tag, createdAt: new Date().toISOString() },
      }, 'save hashtag');
      return { uri: data.uri, rkey: String(data.uri || '').split('/').pop() };
    },

    // Unpublish one subscription. Its ABSENCE is the deletion — there is no
    // tombstone, because no client keeps a merged list to reconcile against.
    async removeTagSub(rkey) {
      if (!session) throw new Error('lens: removing a hashtag needs a session — sign in first');
      return post('com.atproto.repo.deleteRecord', {
        repo: session.did, collection: TAGSUB_COLLECTION, rkey,
      }, 'remove hashtag');
    },

    // ---- fyi.forage.mix (plan 2026-09-08 mixes-on-the-pds, Phase 2) ----
    //
    // The mix is the one record the lens EDITS IN PLACE. Its key is the mix's
    // slug (D1), so a second publish of Weekend is the same record, and
    // create-or-replace at a known rkey is the one put the lens makes —
    // admitted exactly once by test/invariants.test.js, bound to this
    // constant. Validated against the
    // lexicon BEFORE the request: a PDS accepts anything (W17), and a malformed
    // record of ours in someone's repo is our bug.
    async mixRecords() {
      if (!session) throw new Error('lens: reading your saved mixes needs a session — sign in first');
      const out = [];
      let cursor;
      do {
        const data = await get('com.atproto.repo.listRecords', {
          repo: session.did, collection: MIX_COLLECTION, limit: 100, cursor,
        });
        for (const r of data.records || []) out.push({ rkey: String(r.uri || '').split('/').pop(), value: r.value });
        cursor = data.cursor;
      } while (cursor);
      return out;
    },
    async saveMix(rkey, record) {
      if (!session) throw new Error('lens: saving a mix needs a session — sign in first');
      if (!/^[a-z0-9-]{1,64}$/.test(String(rkey))) throw new Error(`lens: ${JSON.stringify(rkey)} is not a mix slug`);
      const v = validateRecord(MIX_DEFS.main.record, record, { defs: MIX_DEFS });
      if (!v.ok) throw new Error(`lens: refusing to write a mix that fails its own lexicon — ${v.errors.map((e) => `${e.field}: ${e.message}`).join('; ')}`);
      return post('com.atproto.repo.putRecord', {
        repo: session.did, collection: MIX_COLLECTION, rkey, record: { ...record, $type: MIX_COLLECTION },
      }, 'save mix');
    },
    async removeMix(rkey) {
      if (!session) throw new Error('lens: removing a mix needs a session — sign in first');
      return post('com.atproto.repo.deleteRecord', {
        repo: session.did, collection: MIX_COLLECTION, rkey,
      }, 'remove mix');
    },

    // ---- fyi.forage.feedindex (plan 2026-09-21 own-index-on-the-pds, Phase 2) ----
    //
    // Where the reader's OWN discovery index comes from — the file as a blob in
    // their repo, or an https link — one record at the literal key `self`.
    // The second put and the second upload caller, both argued in
    // test/invariants.test.js; every read is bounded by the ONE ceiling the
    // schema declares (INDEX_BYTES_MAX), and the record is validated BEFORE
    // the request (a PDS accepts anything, W17). The link is fetched through
    // the plain transport, never the DPoP session fetch: that fetch is bound
    // to the reader's PDS, and a third-party host must never see it.
    async indexRecord() {
      if (!session) throw new Error('lens: reading your saved index needs a session — sign in first');
      const qs = new URLSearchParams({ repo: session.did, collection: FEEDINDEX_COLLECTION, rkey: FEEDINDEX_RKEY });
      const res = await session.fetchHandler(`/xrpc/com.atproto.repo.getRecord?${qs}`);
      if (res.status === 400) {
        const body = await res.json().catch(() => ({}));
        if (body.error === 'RecordNotFound') return null;
      }
      if (!res.ok) throw new Error(`lens: reading your saved index failed HTTP ${res.status}`);
      const data = await res.json();
      return { value: data.value, cid: data.cid };
    },
    async saveIndexRecord(record) {
      if (!session) throw new Error('lens: saving your index needs a session — sign in first');
      const v = validateRecord(FEEDINDEX_RECORD, record);
      if (!v.ok) throw new Error(`lens: refusing to write an index record that fails its own lexicon — ${v.errors.map((e) => `${e.field}: ${e.message}`).join('; ')}`);
      if (record.kind === 'url') {
        const bad = indexUrlProblem(record.url);
        if (bad) throw new Error(`lens: ${bad}`);
      }
      return post('com.atproto.repo.putRecord', {
        repo: session.did, collection: FEEDINDEX_COLLECTION, rkey: FEEDINDEX_RKEY, record: { ...record, $type: FEEDINDEX_COLLECTION },
      }, 'save index');
    },
    async removeIndexRecord() {
      if (!session) throw new Error('lens: removing your saved index needs a session — sign in first');
      return post('com.atproto.repo.deleteRecord', {
        repo: session.did, collection: FEEDINDEX_COLLECTION, rkey: FEEDINDEX_RKEY,
      }, 'remove index');
    },
    // The index file's bytes into MY repo. The ceiling is checked HERE, before
    // the upload, for the image's reason: the PDS accepts an oversized blob
    // with a 200 and refuses only when the record references it.
    async uploadIndex(text) {
      if (!session) throw new Error('lens: keeping your index on your account needs a session — sign in first');
      const bytes = new TextEncoder().encode(String(text));
      if (bytes.length > INDEX_BYTES_MAX) {
        throw new Error(`your index is ${bytes.length} bytes and the ceiling is ${INDEX_BYTES_MAX} bytes`);
      }
      const res = await session.fetchHandler('/xrpc/com.atproto.repo.uploadBlob', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: bytes,
      });
      if (!res.ok) throw new Error(`lens: index upload failed HTTP ${res.status}`);
      const data = await res.json();
      if (!data.blob) throw new Error('lens: the upload returned no blob');
      return data.blob;
    },
    // MY blob from MY PDS — public and CORS-open once a record names it
    // (probe-verified), read through the session fetch because it is my host.
    async fetchIndexBlob(cid) {
      if (!session) throw new Error('lens: reading your saved index needs a session — sign in first');
      const qs = new URLSearchParams({ did: session.did, cid: String(cid) });
      const res = await session.fetchHandler(`/xrpc/com.atproto.sync.getBlob?${qs}`);
      if (!res.ok) throw new Error(`lens: your index file could not be read HTTP ${res.status}`);
      return parseIndexText(await readBounded(res, INDEX_BYTES_MAX, 'your index file'), 'your index file');
    },
    // A link, on demand, https only, through the PLAIN transport. A host that
    // does not allow cross-origin reads fails as a TypeError with no status —
    // that is what the words name, because it is the thing the host's owner
    // has to change.
    async fetchIndexUrl(url) {
      const bad = indexUrlProblem(url);
      if (bad) throw new Error(`lens: ${bad}`);
      const host = new URL(url).host;
      let res;
      try {
        res = await transport(url, { headers: {} });
      } catch (e) {
        throw new Error(`could not fetch ${host} — the host must allow cross-origin reads (CORS) and be reachable: ${e.message}`);
      }
      if (!res.ok) throw new Error(`${host} answered HTTP ${res.status}`);
      return parseIndexText(await readBounded(res, INDEX_BYTES_MAX, `the file at ${host}`), `the file at ${host}`);
    },

    // 3g: content streams — one abstraction, two keys. 'feed' opens any
    // feed-generator at-uri (trending topics resolve to these, D8);
    // 'hashtag' is searchPosts tag= (session-gated, worded refusal).
    async stream({ kind, key, sort = 'feed', timeframe = 'all', nowMs = Date.now() } = {}) {
      if (kind === 'feed') return this.feed({ kind: 'feed', uri: key });
      if (kind === 'hashtag') {
        if (!session) throw new Error('lens: hashtag streams need a session (search is 403 unauthenticated) — sign in first');
        const data = await fetchSource({ kind: 'hashtag', tag: key }, { limit: 30, sort, timeframe, nowMs });
        const src = { feedId: `lens:h:${key}`, feedSlug: `h:${key}`, feedTitle: `#${key}` };
        // wholeCorpus: this ordering came from the server over EVERYTHING that
        // matched, so the board must not print the "sorted within the loaded
        // posts" caveat — it would be a lie here.
        return { ...await shapePage(data, src), ...src, wholeCorpus: true };
      }
      throw new Error(`lens: unknown stream kind: ${kind} (known: feed, hashtag)`);
    },

    // 3g: the trending rail — unspecced API (may break without notice; the
    // caller degrades to absent-with-words). Each topic's link resolves to a
    // feed generator; a non-feed link keeps the topic without a board.
    async trending() {
      const data = await get('app.bsky.unspecced.getTrendingTopics', { limit: 10 });
      return (data.topics || []).map((t) => {
        const m = String(t.link || '').match(/^\/profile\/([^/]+)\/feed\/([^/?]+)$/);
        return {
          topic: t.topic, displayName: t.displayName || t.topic, description: t.description || '',
          feedUri: m ? `at://${m[1]}/app.bsky.feed.generator/${m[2]}` : null,
          // the two halves of a shareable address (feedPath), creator first
          did: m ? m[1] : null, rkey: m ? m[2] : null,
        };
      });
    },

    // 3j: the feed's own card. NOTE (probe-verified 2026-08-26): a feed
    // generator publishes NO machine-readable criteria — did, avatar,
    // createdAt, description, displayName and nothing else. How to get INTO a
    // feed lives in the description prose, which is why we render it whole.
    async feedInfo(uri) {
      const data = await get('app.bsky.feed.getFeedGenerator', { feed: uri });
      const v = data.view || {};
      const disp = feedDisposition(v, posture);
      return {
        uri: v.uri, title: v.displayName || v.uri?.split('/').pop(), description: v.description || '',
        avatar: v.avatar || null, likeCount: v.likeCount ?? 0,
        creator: v.creator?.handle || '[unknown]',
        // v11: the curator's own name, for the card to READ out. Null when the
        // account has never set one — the handle is then the only name it has.
        creatorName: v.creator?.displayName || null,
        online: data.isOnline !== false, valid: data.isValid !== false,
        ...(disp?.mode === 'hide' ? { hidden: true } : {}),
        ...(disp?.mode === 'warn' ? { warnLabels: disp.labels } : {}),
      };
    },

    // 3v: resolve a SHARED feed link cold — handle → did → feed. Both calls
    // are unauth-200 (verified live), so a stranger with the link gets the
    // board, which is the entire point of a shareable URL. A did in the handle
    // position is already resolved and is not looked up again.
    async resolveFeed({ handle, rkey }) {
      const did = await this.resolveDid(handle);
      return this.feedInfo(`at://${did}/app.bsky.feed.generator/${rkey}`);
    },

    // The identity half of any shared link — handle -> did. Split out of
    // resolveFeed when the share target arrived (2026-09-04), because a shared
    // POST needs exactly the same step and an at-uri cannot be built without
    // it: `at://<handle>/app.bsky.feed.post/<rkey>` is legal AT-URI syntax, but
    // whether the AppView resolves one inside getPostThread is not something
    // this repo has measured, and the /f/ cold-resolve bug is what shipping on
    // an unmeasured assumption looks like. resolveHandle is unauth-200 and
    // proven here (3v).
    //
    // A segment that is ALREADY a did is returned untouched. That is not an
    // optimisation: social-app's makeProfileLink falls back to the did when an
    // account's handle is invalid (src/lib/routes/links.ts:6-18), so a share
    // payload carrying one is ordinary, and resolving a did as if it were a
    // handle is a guaranteed 400.
    async resolveDid(handle) {
      const h = String(handle || '').trim().replace(/^@/, '');
      if (!h) throw new Error('lens: no handle to resolve');
      if (h.startsWith('did:')) return h;
      const { did } = await get('com.atproto.identity.resolveHandle', { handle: h });
      if (!did) throw new Error(`lens: could not resolve @${h} to an account`);
      return did;
    },

    // feed-index Phase 3: a SHARED starter pack link cold — handle → did →
    // starter pack, the same arc as resolveFeed (3v); both calls unauth-200.
    async resolveStarterPack({ handle, rkey }) {
      const did = String(handle || '').startsWith('did:')
        ? handle
        : (await get('com.atproto.identity.resolveHandle', { handle })).did;
      if (!did) throw new Error(`lens: could not resolve @${handle} to an account`);
      return this.starterPack(`at://${did}/app.bsky.graph.starterpack/${rkey}`);
    },

    // feed-index Phase 3: index starter pack rows shaped for the view — posture
    // applied to the file's label hints; the AppView's labels re-apply on open.
    indexStarterPacks(rows, index) {
      return rows.map((r) => {
        const disp = feedDisposition({ labels: (r.labels || []).map((val) => ({ val })) }, posture);
        return { ...r, feedCount: index ? index.feedsInPack(r.uri).length : 0,
          ...(disp?.mode === 'hide' ? { hidden: true } : {}), ...(disp?.mode === 'warn' ? { warnLabels: disp.labels } : {}) };
      }).filter((r) => !r.hidden);
    },

    // 3j: discovery — popular generators, optionally searched. Unauth-200
    // (probe-verified), so guests browse too.
    // 4a: the account's posture applies HERE, in the shape layer, exactly as it
    // does to posts — a hidden feed never reaches a component, so there is
    // nothing for a discovery-local toggle to re-reveal.
    // 4b: BROWSE pages the whole corpus (bounded: 117 feeds, 2 requests, 0.62s
    // — measured 2026-08-26) so every sort is honest about all of it. A QUERY
    // hits a real search index over the entire generator population (`query=a`
    // still had more after 1,500 rows), so it takes one page and keeps the
    // server's relevance order — sorting a slice of that would present itself
    // as a ranking of everything that matched, which it is not.
    // feed-index Phase 2 (plan 2026-09-08): BROWSE is the popular corpus ∪ the
    // index — the file that ships with the app (js/feed-index-store.js). Every
    // row says whose it is (`source`: popular | index | both), an index-only
    // row carries its BAND and `likeCount: null` until hydrateFeeds fills it
    // (D2: the file holds no count; null is never a silent zero), and posture
    // applies to it here, in the shape layer, exactly as to a browse row. A
    // QUERY never consults the index: the view searches the file itself
    // (instant, offline) and shows the server's slice beneath, in its order.
    async discoverFeeds({ query, limit = 100, index = null } = {}) {
      const collected = [];
      let cursor;
      do {
        const data = await get('app.bsky.unspecced.getPopularFeedGenerators', { limit, query, cursor });
        collected.push(...(data.feeds || []));
        cursor = query ? null : data.cursor;
      } while (cursor && collected.length < MAX_DISCOVERY_FEEDS);
      const rows = collected.map((f) => shapeDiscoverFeed(f, 'popular')).filter((f) => !f.hidden);
      if (query || !index) return rows;
      const seen = new Map(rows.map((r) => [r.uri, r]));
      for (const r of index.feeds()) {
        const inPacks = index.packsWithFeed(r.uri).length;
        const have = seen.get(r.uri);
        if (have) { Object.assign(have, { source: 'both', band: r.band, tags: r.tags || [], lang: r.lang || null, inPacks }); continue; }
        const row = shapeIndexFeed(r, inPacks);
        if (!row.hidden) { seen.set(r.uri, row); rows.push(row); }
      }
      return rows;
    },

    // feed-index Phase 2: index rows (a search's matches, a starter pack's feeds
    // from the file) shaped for the view — posture applied, edges attached.
    indexRows(rows, index) {
      return rows.map((r) => shapeIndexFeed(r, index ? index.packsWithFeed(r.uri).length : 0)).filter((f) => !f.hidden);
    },

    // feed-index Phase 2: the live counts for index rows, 25 per request
    // (getFeedGenerators' page), announced as each batch lands so the list
    // repaints progressively (3l's idiom). A row posture hides once its live
    // labels arrive is announced as NULL, and the view drops it.
    async hydrateFeeds(uris, { onFeed, concurrency = 3 } = {}) {
      const out = new Map();
      const batches = [];
      for (let i = 0; i < uris.length; i += 25) batches.push(uris.slice(i, i + 25));
      const worker = async () => {
        for (let b = batches.shift(); b !== undefined; b = batches.shift()) {
          let feeds = [];
          try { feeds = (await get('app.bsky.feed.getFeedGenerators', Object.fromEntries(b.map((u, i) => [`feeds[${i}]`, u])))).feeds || []; }
          catch { continue; /* unmeasured: the row keeps its band and says so */ }
          for (const f of feeds) {
            const row = shapeDiscoverFeed(f, 'index');
            const value = row.hidden ? null : row;
            out.set(f.uri, value);
            onFeed?.(f.uri, value);
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(concurrency, batches.length) }, worker));
      return out;
    },

    // feed-index Phase 3: one starter pack, from
    // getStarterPack — unauth-200 (probed 2026-09-04). Its labels go through
    // the same disposition as a feed's; a hidden one comes back as { hidden }.
    async starterPack(uri) {
      const data = await get('app.bsky.graph.getStarterPack', { starterPack: uri });
      const sp = data.starterPack || {};
      const disp = feedDisposition(sp, posture);
      if (disp?.mode === 'hide') return { uri, hidden: true };
      const rec = sp.record || {};
      return {
        uri: sp.uri || uri, cid: sp.cid || null,
        name: rec.name || uri.split('/').pop(), description: rec.description || '',
        creator: sp.creator?.handle || '[unknown]', creatorDid: sp.creator?.did || null,
        creatorName: sp.creator?.displayName || null, creatorAvatar: sp.creator?.avatar || null,
        joinedAllTime: sp.joinedAllTimeCount ?? 0, joinedWeek: sp.joinedWeekCount ?? 0,
        members: sp.list?.listItemCount ?? 0, listUri: sp.list?.uri || null,
        feeds: (sp.feeds || []).map((f) => shapeDiscoverFeed(f, 'starterpack')).filter((f) => !f.hidden),
        sample: (sp.listItemsSample || []).map((it) => ({
          did: it.subject?.did || null, handle: it.subject?.handle || '', displayName: it.subject?.displayName || null,
          avatar: it.subject?.avatar || null })),
        indexedAt: sp.indexedAt || null,
        ...(disp?.mode === 'warn' ? { warnLabels: disp.labels } : {}),
      };
    },

    // 4c: one getLikes per feed, bounded concurrency, announced as each lands
    // so the view can repaint progressively (the ring board's idiom, 3l). A
    // feed that fails or times out stays UNMEASURED — never a silent zero.
    async likeWindows(uris, { nowMs = Date.now(), onWindow, concurrency = 8, timeoutMs = 8000 } = {}) {
      const out = new Map();
      const queue = [...uris];
      const worker = async () => {
        for (let uri = queue.shift(); uri !== undefined; uri = queue.shift()) {
          try {
            const data = await withTimeout(
              get('app.bsky.feed.getLikes', { uri, limit: LIKE_PAGE }), timeoutMs);
            const w = likeWindow(data.likes || [], nowMs);
            out.set(uri, w);
            onWindow?.(uri, w);
          } catch { /* unmeasured: the sort keeps it at the back, with words */ }
        }
      };
      await Promise.all(Array.from({ length: Math.min(concurrency, uris.length) }, worker));
      return out;
    },

    // 4f: widen a /f/ board's window by paging BACKWARDS, on a budget. A
    // generator publishes no window lever (getFeedSkeleton takes only limit and
    // cursor — DL-032), so this is the only way, and its cost varies by two
    // orders of magnitude between feeds: measured, Astronomy covered 24h in ONE
    // page while Blacksky reached 3.6h in forty. Deep paging is also not
    // reliable — two feeds errored mid-run — so a page that fails ends the walk
    // with what we have rather than throwing the board away.
    //
    // Three honest endings, and the caller renders whichever happened:
    //   covered   — we reached past the requested window
    //   exhausted — the feed ran out first (not a failure: it has no more)
    //   budget    — it posts faster than we can page
    async deepen(source, { toHours, nowMs = Date.now(), maxPages = 8, timeoutMs = 12000 } = {}) {
      const wantMs = toHours * 3600_000;
      const seen = new Set();
      const posts = [];
      let cursor;
      let pages = 0;
      let reachedMs = 0;
      let outcome = 'budget';
      const started = Date.now();
      while (pages < maxPages) {
        let batch;
        try {
          batch = await withTimeout(this.feed(source, { cursor }), timeoutMs);
        } catch {
          // a page that will not load ends the walk with what we already have
          break;
        }
        pages += 1;
        for (const p of batch.posts) {
          if (seen.has(p.id)) continue;
          seen.add(p.id);
          posts.push(p);
        }
        if (posts.length) reachedMs = Math.max(...posts.map((p) => nowMs - p.createdTs));
        cursor = batch.cursor;
        if (!cursor || !batch.posts.length) { outcome = 'exhausted'; break; }
        if (reachedMs >= wantMs) { outcome = 'covered'; break; }
        if (Date.now() - started > timeoutMs) break;
      }
      return { posts, cursor, pages, outcome, reachedHours: Math.round(reachedMs / 3600_000) };
    },

    // 4g: the two adoption counts for one feed. Goes through the PLAIN
    // transport, never the session — a third-party host learns nothing about
    // who is looking (ADR-004 point 4). Returns null, never zeroes, when the
    // host will not answer: an absent signal must not render as "0 shares".
    async adoption(uri, { nowMs = Date.now(), timeoutMs = 6000 } = {}) {
      try {
        const pages = await Promise.all(BACKLINKS.map(async ({ collection, path }) => {
          const qs = new URLSearchParams({ target: uri, collection, path, limit: String(LIKE_PAGE) });
          const res = await withTimeout(
            transport(`${CONSTELLATION}/links?${qs}`, { headers: { 'user-agent': CONSTELLATION_UA } }),
            timeoutMs);
          if (!res.ok) throw new Error(`constellation: HTTP ${res.status}`);
          return res.json();
        }));
        return Object.fromEntries(BACKLINKS.map(({ key }, i) => [key, {
          ...countRecent(pages[i].linking_records || [], nowMs),
          total: pages[i].total ?? 0,
        }]));
      } catch {
        return null;   // ADR-004 point 2: degrade to absent, with words upstairs
      }
    },

    // 4d: one getFeed per feed, limit=1 — freshness needs the newest post, not
    // a page. Same bounded-concurrency, announce-as-it-lands shape as 4c.
    async liveness(uris, { nowMs = Date.now(), onState, concurrency = 8, timeoutMs = 8000 } = {}) {
      const out = new Map();
      const queue = [...uris];
      const worker = async () => {
        for (let uri = queue.shift(); uri !== undefined; uri = queue.shift()) {
          let state = 'silent';
          try {
            const data = await withTimeout(get('app.bsky.feed.getFeed', { feed: uri, limit: 1 }), timeoutMs);
            state = feedLiveness(data.feed || [], nowMs);
          } catch { /* silent: it did not answer, and we do not know why */ }
          out.set(uri, state);
          onState?.(uri, state);
        }
      };
      await Promise.all(Array.from({ length: Math.min(concurrency, uris.length) }, worker));
      return out;
    },

    // 3j: join / leave a feed — the SECOND lens write (preferences, not
    // records). Read-modify-write so nothing else in the blob is disturbed.
    async setFeedSaved(uri, saved) {
      if (!session) throw new Error('lens: joining a feed needs a session — sign in first');
      const prefs = await get('app.bsky.actor.getPreferences');
      const next = withSavedFeed(prefs.preferences || [], uri, saved);
      await post('app.bsky.actor.putPreferences', { preferences: next }, saved ? 'join feed' : 'leave feed');
      return next;
    },
    joinFeed(uri) { return this.setFeedSaved(uri, true); },
    leaveFeed(uri) { return this.setFeedSaved(uri, false); },

    // 3s: favoriting = pinning it to the top row, the same row the official
    // app shows. Independent of joining, and it joins you if you weren't.
    async favoriteFeed(uri, on) {
      if (!session) throw new Error('lens: favoriting a feed needs a session — sign in first');
      const prefs = await get('app.bsky.actor.getPreferences');
      const next = withPinnedFeed(prefs.preferences || [], uri, on);
      await post('app.bsky.actor.putPreferences', { preferences: next }, on ? 'favorite feed' : 'unfavorite feed');
      return next;
    },
    // 4b (O5): the THIRD preferences write — see withMutedWord.
    async muteWord(word) {
      if (!session) throw new Error('lens: muting a word needs a session — sign in first');
      const prefs = await get('app.bsky.actor.getPreferences');
      const next = withMutedWord(prefs.preferences || [], word);
      if (!next) return false;
      await post('app.bsky.actor.putPreferences', { preferences: next }, 'mute word');
      return true;
    },

    // 3k: a user's profile card — the persistent /u/<handle> surface. Read
    // only: editing lives on bsky.app (the lens tenet).
    async profile(actor) {
      const v = await get('app.bsky.actor.getProfile', { actor });
      return {
        did: v.did, handle: v.handle, displayName: v.displayName || v.handle,
        avatar: v.avatar || null, banner: v.banner || null, description: v.description || '',
        followers: v.followersCount ?? 0, following: v.followsCount ?? 0, posts: v.postsCount ?? 0,
        followingUri: v.viewer?.following || null, // feed-row v7: my follow of them, if any
        verified: v.verification?.verifiedStatus === 'valid' ? 'valid'
          : v.verification?.trustedVerifierStatus === 'valid' ? 'trusted' : null,
      };
    },

    async search(q, { limit = 30 } = {}) {
      if (!session) throw new Error('lens: search needs a session (403 unauth — probe-verified)');
      const data = await get('app.bsky.feed.searchPosts', { q, limit });
      const src = { feedId: 'lens:search', feedSlug: 'search', feedTitle: `Search: ${q}` };
      const rules = unringed(posture); // it is read for the tags in use on the network
      return { posts: (data.posts || [])
        .filter((p) => !posture.blockedDids.has(p.author?.did))
        .map((p) => shapeLensPost(p, src, rules))
        .filter((p) => !p.hidden) };
    },
  };
}
