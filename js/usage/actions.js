// The writes Forage counts. Every one goes through the lens (js/substrates/lens.js), so the lens
// is what is wrapped, and a write is counted after it has gone through: a like Bluesky refused is
// not a like. Undoing is not counted, and neither is a post or a quote
// (plans/2026-12-22-plan-usage-counts.md, "Actions are counted where they succeed").

export function countingLens(lens, count) {
  const counted = (method, nameFor) => async (...args) => {
    const answer = await lens[method](...args);
    const name = nameFor(...args);
    if (name) count(name);
    return answer;
  };
  return {
    ...lens,
    like: counted('like', () => 'liked'),
    repost: counted('repost', () => 'reposted'),
    bookmark: counted('bookmark', (_uri, _cid, on) => (on ? 'saved' : null)),
    publish: counted('publish', (post) => (post?.replyTo ? 'replied' : null)),
    follow: counted('follow', () => 'followed'),
    // one row of a pack's list goes the same way as the whole pack, so the caller says which
    followAll: counted('followAll', (_dids, options) => (options?.wholePack ? 'followed_starter_pack' : 'followed')),
  };
}
