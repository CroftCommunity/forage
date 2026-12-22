// More adds exactly the number it names (plan 2026-12-22, Phase 7).
//
// The unit a server deals in is a page, and the unit a reader counts in is a post on
// the screen; language and view mode hide some of every page, so the two never match.
// This takes pages until enough posts can be shown, hands those over, and keeps the
// remainder for the next tap.
//
// Hidden posts travel with their neighbours: the board counts them for the reader and
// can show them if the filter changes. Posts are judged as they are handed over and not
// when they arrive, so what is kept is judged by the filter in force when it is used.
//
// Pure: state in, state out. A fetch that throws leaves the caller holding what it had.

export const EMPTY = Object.freeze({ ahead: Object.freeze([]), cursor: null });

// A board whose posts are nearly all hidden would page for ever; past this it stops
// and says how many it found.
const MAX_FETCHES = 4;

// fetchNext(cursor) → { posts, cursor }
// → { posts, found, ahead, cursor, ended, stoppedShort }: `posts` to append, `found` of
// them showable; `ended` when nothing is left; `stoppedShort` when it gave up looking.
export async function fill({ ahead, cursor }, { fetchNext, isShowable, n, maxFetches = MAX_FETCHES }) {
  const queue = [...ahead];
  const posts = [];
  let found = 0;
  let next = cursor;
  let fetches = 0;
  // EMPTY has neither posts nor a cursor and still has a first page to ask for
  let more = cursor !== null || ahead.length === 0;
  for (;;) {
    while (found < n && queue.length) {
      const post = queue.shift();
      posts.push(post);
      if (isShowable(post)) found += 1;
    }
    if (found >= n || !more || fetches >= maxFetches) break;
    const page = await fetchNext(next);
    fetches += 1;
    queue.push(...page.posts);
    next = page.cursor || null;
    more = next !== null;
  }
  // a tail with nothing in it to show would make the next tap a tap for nothing
  if (!more && !queue.some(isShowable)) posts.push(...queue.splice(0));
  return { posts, found, ahead: queue, cursor: next, ended: !more && !queue.length, stoppedShort: found < n && more };
}
