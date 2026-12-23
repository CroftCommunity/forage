// Forum as topics (plan 2026-12-23-plan-formats-and-types). A post that quotes or
// answers another is a response, and what it is about is the topic. A quote arrives
// with its original attached and a reply with the top of its thread (`post.original`,
// js/substrates/lens.js), so grouping asks the network for nothing.
//
// Pure. Topics stand in the order their first post stood on the board; a response sits
// under what it responds to, so a quote of a quote is nested, as the thread page has it.
export function topicsOf(posts) {
  const nodes = new Map();
  const node = (post, loaded) => {
    const had = nodes.get(post.id);
    if (!had) nodes.set(post.id, { post, loaded, kids: [], up: null });
    else if (loaded && !had.loaded) { had.post = post; had.loaded = true; }
    return nodes.get(post.id);
  };
  const under = (n, id) => { for (let a = n; a; a = a.up) if (a.post.id === id) return true; return false; };
  for (const p of posts) {
    const n = node(p, true);
    if (!p.original || n.up) continue;
    const top = node(p.original, false);
    const at = nodes.get(p.replyTo?.uri) ?? top;
    if (under(at, p.id)) continue; // two posts cannot each be about the other
    n.up = at;
    at.kids.push(n);
  }
  const seen = new Set();
  const topics = [];
  const flat = (n, depth) => n.kids.flatMap((k) => [{ post: k.post, depth }, ...flat(k, depth + 1)]);
  for (const p of posts) {
    let root = nodes.get(p.id);
    while (root.up) root = root.up;
    if (seen.has(root)) continue;
    seen.add(root);
    topics.push({ post: root.post, loaded: root.loaded, responses: flat(root, 0) });
  }
  return topics;
}
