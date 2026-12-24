// Forum as topics (plan 2026-12-23-plan-formats-and-types). A post that quotes or answers
// another is a response, and what it is about is the topic. A quote arrives with its
// original attached and a reply with the top of its thread (`post.original`,
// js/substrates/lens.js), so grouping asks the network for nothing.
//
// Pure, but for copiesAgree(), which edits the posts it is handed.
import { sortWindow } from './substrates/lens.js';

// → [{ post, loaded, posts, responses: [{ post, depth, under }] }], where the first post of
// each stood. `loaded` is whether the board itself holds the topic's own post, `posts` is
// what it does hold of the topic, and `under` is the id a response stands beneath.
export function topicsOf(posts, { isGone = () => false } = {}) {
  const nodes = new Map();
  for (const post of posts) if (!nodes.has(post.id)) nodes.set(post.id, { post, loaded: true, kids: [], up: null });
  const own = [...nodes.values()];
  const about = (original) => {
    if (!original || isGone(original.id)) return null;
    const had = nodes.get(original.id);
    if (!had) nodes.set(original.id, { post: original, loaded: false, kids: [], up: null });
    else if (!had.loaded && had.post.stateKnown === false) had.post = original;
    return nodes.get(original.id);
  };
  // two posts cannot each be about the other
  const isUnder = (node, top) => { for (let a = node; a; a = a.up) if (a === top) return true; return false; };
  for (const n of own) {
    const parent = nodes.get(n.post.replyTo?.uri);
    const at = parent?.loaded ? parent : about(n.post.original);
    if (!at || isUnder(at, n)) continue;
    n.up = at;
    at.kids.push(n);
  }
  const below = (n, depth) => n.kids.flatMap((k) => [{ post: k.post, depth, under: n.post.id }, ...below(k, depth + 1)]);
  const tops = new Set(own.map((n) => { let top = n; while (top.up) top = top.up; return top; }));
  return [...tops].map((top) => {
    const responses = below(top, 0);
    return { post: top.post, loaded: top.loaded, responses, posts: [...(top.loaded ? [top.post] : []), ...responses.map((r) => r.post)] };
  });
}

// The topics somebody in the ring is part of: they wrote it, passed it on, quoted it or
// answered it. Asked of topics already made, because which posts group together must not
// depend on who may be seen. What strangers said is left out, and an answer to one of them
// hangs under the nearest post above it that is there. The topics handed over are not edited.
export function ringTopics(topics, isIn) {
  return topics.flatMap((topic) => {
    const posts = topic.posts.filter(isIn);
    if (!posts.length) return [];
    const at = new Map([[topic.post.id, { id: topic.post.id, depth: -1 }]]);
    const responses = [];
    for (const { post, under } of topic.responses) { // a response always comes after what it stands under
      const above = at.get(under);
      const here = isIn(post) ? { id: post.id, depth: above.depth + 1 } : above;
      at.set(post.id, here);
      if (here !== above) responses.push({ post, depth: here.depth, under: above.id });
    }
    return [{ ...topic, responses, posts }];
  });
}

// The board's sort, for topics. New asks when something was last said; Hot and Top rank
// what is being talked about, by its own date: a fresh quote does not make it today's.
export function orderTopics(topics, sort, timeframe, nowMs) {
  const stand = topics.map((topic) => {
    const weights = topic.posts.map((p) => p.mixWeight).filter((w) => w !== undefined);
    return { ...topic.post, topic, ...(weights.length ? { mixWeight: Math.max(...weights) } : {}),
      ...(sort === 'new' ? { createdTs: Math.max(...topic.posts.map((p) => p.createdTs)) } : {}) };
  });
  return sortWindow(stand, sort, timeframe, nowMs).map((s) => s.topic);
}

// One post can be on a board several times: its own row, and attached to each quote of it.
// A like lands on the copy that was pressed, and a repaint may draw another, fetched before
// the like: it would show none, and the next press would write a second.
const DONE = ['likes', 'myVote', 'likeUri', 'saved', 'repostUri', 'repostCount', 'threadMute', 'stateKnown', 'actedAt'];
export function copiesAgree(posts) {
  const copies = posts.flatMap((p) => (p.original ? [p, p.original] : [p]));
  const last = new Map();
  for (const p of copies) if (p.actedAt && !(last.get(p.id)?.actedAt >= p.actedAt)) last.set(p.id, p);
  if (!last.size) return;
  for (const p of copies) {
    const from = last.get(p.id);
    if (from && from !== p) for (const k of DONE) if (from[k] !== undefined) p[k] = from[k];
  }
}
