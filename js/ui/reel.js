// The reel — a board shown one post per screen (plan 2026-09-14-plan-clips,
// Phase 2; Gram for every kind of post, plan 2026-12-23-plan-formats-and-types).
// js/type-filter.js says which posts those are, this file only lays them out.
//
// WHAT A FRAME IS. The post's media, or its words, at screen height, with the post's own
// ROW laid over the foot of it — byline, words, the like / reply / repost / share row, the ⋯
// menu — the row the forum shows, compact, plus Save on the rail (plan 2027-01-01, phase 2: the
// owner asked for the column a picture app has). Save is the ⋯ menu's Save brought out, not a new
// action: what a reader can do to a post does not change with how the board is shown, and the
// writes table in AGENTS.md is untouched.
//
// WHAT THE REEL PROMISES. No control of its own to leave: the View dropdown
// in the top bar is on screen over every frame (D7, owner 2026-09-21), and a
// second control for one job is the shape the nav strip died of. One exception,
// full screen (plan 2027-01-01, phase 8): the top bar leaves with it, so its
// button, in the `tools` the board lays over the frames, is also the way out. A line saying
// where the frames came from, when it was not the board itself. An observer that marks the
// frame on screen active and rests the others; what "active" does (play a
// video, or nothing) is the caller's, through the injected observe(), and the
// browser tier holds it (e2e/view-modes.workflow.mjs). Nothing here fetches:
// the media node is the row's own (a poster and a press for a video, a stage or
// a carousel for pictures), so a frame costs exactly what its row costs.
//
// Pure over an injected el() so the structure is unit-testable (test/reel.test.js);
// the paint, the snap and the intersection are the browser's.
import { ofKind, modeFor } from '../view-mode.js';

const setAttr = (node, k, v) => {
  if (typeof node.setAttribute === 'function') node.setAttribute(k, v);
  else if (node.attrs) node.attrs[k] = v; // the unit tests' el()
};

// The default observer: the frame most on screen is the active one. A browser
// without IntersectionObserver (or a unit test) gets the first frame active.
export function viewportObserver(items, onActive) {
  if (typeof IntersectionObserver === 'undefined') { if (items[0]) onActive(items[0]); return () => {}; }
  const io = new IntersectionObserver((entries) => {
    const best = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (best) onActive(best.target);
  }, { threshold: [0.6] });
  for (const it of items) io.observe(it);
  return () => io.disconnect();
}

// `activate(post, item)` runs when a frame becomes the one on screen and
// `rest(post, item)` when it stops being — the caller decides what that means
// (mount a muted player, pause one). `origin` names where the frames came from
// when the board did not supply them itself (a people-scope reel: "from 701
// people you follow"), so D1's difference from rows is visible on the surface. `tools` is
// the board's own control, laid over the frames because its toolbar has scrolled away.
export function reel({ el, posts, mode, media, row, observe = viewportObserver, activate = null, rest = null, origin = null, tools = null,
  none = 'None in the loaded posts. Ask for more below, widen your ring, or choose All types.' }) {
  const m = modeFor(mode);
  if (mode !== 'gram') throw new Error(`reel: ${mode} is not a reel mode`);
  const frames = ofKind(posts, mode);

  // How many frames of how many posts is ours to look into, not a reader's to read over
  // the picture (owner, 2026-12-22): attributes. Where the frames came from is said.
  const attrs = { class: 'reel', 'data-reel': mode, 'data-reel-frames': String(frames.length), 'data-reel-loaded': String(posts.length) };
  const bar = (origin || tools) && el('div', { class: 'reel-bar' }, tools,
    origin && el('span', { class: 'xs reel-origin' }, origin[0].toUpperCase() + origin.slice(1)));

  if (!frames.length) {
    return el('div', attrs, bar,
      el('div', { class: 'reel-empty muted' },
        none));
  }

  const items = frames.map((p) => el('section', { class: 'reel-item', 'data-post': p.id, 'data-active': '0' },
    el('div', { class: 'reel-stage' }, media(p)),
    el('div', { class: 'reel-row' }, row(p))));

  const node = el('div', attrs, bar, ...items);
  const postOf = new Map(items.map((it, i) => [it, frames[i]]));
  let current = null;
  const stop = observe(items, (active) => {
    if (active === current) return;
    // An observer's queued entry can land after the reel was replaced (the
    // session landing repaints the board under it): a frame that is no longer
    // on the page cannot be active, and activating it mounted a player nobody
    // could see (journey, 2026-09-21: two playlists loaded for one frame).
    if (active && active.isConnected === false) return;
    for (const it of items) setAttr(it, 'data-active', it === active ? '1' : '0');
    if (current && rest) rest(postOf.get(current), current);
    current = active;
    if (active && activate) activate(postOf.get(active), active);
  });
  node._cleanup = stop;
  return node;
}
