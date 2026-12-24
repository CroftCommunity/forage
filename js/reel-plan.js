// The wave planner — how a people-scope reel asks the network (plan
// 2026-09-14-plan-clips, § B and D1 (a)).
//
// At World the reel is the board's own posts, narrowed. At a people-scope —
// me, mutuals, follows, one hop out — the scope's MEMBERS are the source list:
// each is asked for their author feed with the filter of the type the reader chose (the network
// offers `posts_with_video` and `posts_with_media`, lexicon-verified
// 2026-09-14), and the answers are dealt across people. Skylight's CTO says
// their following feed is "like half of our production workload"; with no
// index, forage's answer is BACKPRESSURE: a wave of a few members at a time,
// the next wave only when the reader reaches the end of what they have. A
// reader who watches five clips costs a handful of requests, never the scope.
//
// Pure. The cursor is a STRING so the board can hold it exactly as it holds a
// feed's cursor — More needs nothing new — and it carries the whole state:
// the member order, how far the fresh asks have got, and the continuation
// cursors of members who answered with frames and have more.

export const FILTER = Object.freeze({ photo: 'posts_with_media', video: 'posts_with_video' });

// Known posters first (the device's register, js/media-posters.js), in the
// order given; then everyone else in the scope's order. A cold device asks in
// scope order, which at Mutuals is small by construction.
export function orderMembers(members, known) {
  const seen = new Set();
  const out = [];
  for (const did of members) { if (known.has(did) && !seen.has(did)) { seen.add(did); out.push(did); } }
  for (const did of members) { if (!seen.has(did)) { seen.add(did); out.push(did); } }
  return out;
}

// Continuations first: a member who answered with frames and still has a
// cursor is the surest next frame. Then fresh members from `at`, then the ones
// whose first page held nothing. Never more than `size` asks in one wave.
export function nextWave({ order, at, cursors, again = {} }, size) {
  const asks = [];
  for (const [did, cursor] of Object.entries(cursors)) { if (asks.length < size) asks.push({ did, cursor }); }
  let i = at;
  while (asks.length < size && i < order.length) asks.push({ did: order[i++] });
  for (const [did, cursor] of Object.entries(again)) { if (asks.length < size) asks.push({ did, cursor }); }
  return { asks, at: i, done: asks.length === 0 };
}

// Who is asked again after a wave. A member whose page held nothing of the type gets one
// more: a page is their last 25 posts with anything attached, and three in four held none
// (measured 2026-12-23). A second empty page ends it, or a wave would be spent on people
// who never post any.
export function carryOn(answers, again = {}) {
  const left = { ...again };
  const cursors = {};
  for (const { did, ok, posts, cursor } of answers) {
    const second = did in left;
    delete left[did];
    if (!ok || !cursor) continue;
    if (posts.length) cursors[did] = cursor;
    else if (!second) left[did] = cursor;
  }
  return { cursors, again: left };
}

export function encodeCursor(state) { return JSON.stringify(state); }

export function decodeCursor(str) {
  let s;
  try { s = JSON.parse(str); } catch { throw new Error('reel cursor: not readable'); }
  if (!s || !Array.isArray(s.order) || !Number.isInteger(s.at) || typeof s.cursors !== 'object' || s.cursors === null) {
    throw new Error('reel cursor: not a reel cursor');
  }
  if (s.total !== undefined && !Number.isInteger(s.total)) throw new Error('reel cursor: not a reel cursor');
  return s;
}

// THE +1 CAP. Phase 0 (2026-09-21) measured one hop out at ~262,000 edges for a
// 46-mutual account, against 701 follows that a wave of eight walks in under a
// second. So `hop` alone is bounded: the reel asks the first HOP_CAP people of
// the ordered pool — known posters first, then the scope's order — and the
// count line says how far it looked (originWords), which is what makes the
// bound honest rather than silent (DL-016's rule). Every other scope is whole.
export const HOP_CAP = 300;
export function poolFor(members, scope) {
  const total = members.length;
  return { order: scope === 'hop' ? members.slice(0, HOP_CAP) : members.slice(), total };
}

// Where a people-scope reel's frames came from, as the count line says it.
const n = (x) => Number(x).toLocaleString('en-US');
export function originWords({ scope, total, pool }) {
  if (scope === 'me') return 'from you';
  if (scope === 'mut') return `from your ${n(total)} mutuals`;
  if (scope === 'hop') return pool < total ? `from the first ${n(pool)} of ${n(total)} people one hop out` : `from ${n(total)} people, one hop out`;
  return `from ${n(total)} people you follow`;
}

// The deal for a reel: one frame per person per round, in the order the
// people were ASKED (known posters, then the scope's order) — not
// js/mix-deal.js's, whose tie-break sorts sources by id and put the tenth
// follow before the ninth (journey, 2026-09-21). A frame dealt twice (a repost
// of a clip beside the clip) shows once.
export function roundRobin(queues) {
  const live = queues.map((q) => ({ posts: q.posts || [], at: 0 }));
  const out = [];
  const seen = new Set();
  let dealt = true;
  while (dealt) {
    dealt = false;
    for (const q of live) {
      while (q.at < q.posts.length) {
        const post = q.posts[q.at++];
        if (seen.has(post.id)) continue;
        seen.add(post.id);
        out.push(post);
        dealt = true;
        break;
      }
    }
  }
  return out;
}
