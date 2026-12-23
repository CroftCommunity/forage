// When a render is a new screen, and how it was reached. Forage changes screens without a page
// load, and render() in js/main.js also runs on every store change, so the hook is called at the
// end of every render and decides here. The rules and their reasons:
// plans/2026-12-22-plan-usage-counts.md, "One hook counts screens".

import { PENDING, screenOf } from './screens.js';

const FROM_FORAGE = Object.freeze({ type: 'navigate', fromSameSite: true });
const RETURN = Object.freeze({ type: 'back_forward', fromSameSite: false });

/**
 * @param arrive called once for each new screen with its name, or null for one that is not
 *   counted (the page before it must still be forgotten), how it was reached, and when it began.
 * @param first how the browser says this load began.
 * @param shared called once when a link shared to Forage has opened a screen.
 */
export function createArrivals({ arrive, first, shared = () => {} }) {
  let last = null;      // the history entry counted most recently
  let screen = null;    // and the screen it showed
  let held = null;      // an entry seen but not yet nameable: { entry, arrival, at, share }
  let started = false;  // whether any entry has been seen in this load

  const reached = (entry, kind, at) => {
    if (held?.entry === entry) return held;
    if (!started) return { entry, arrival: first(), at: 0 }; // the first screen began with the load
    return { entry, arrival: kind === 'pop' ? RETURN : FROM_FORAGE, at };
  };

  return {
    /**
     * `path` is the address once the render is done and `asked` the one it began with: a view may
     * replace it on the way. `at`: when the render began. `settled`: whether it is known who is
     * reading, which decides where '/' lands.
     */
    rendered({ entry, path, asked = path, kind, at, settled }) {
      if (!entry || entry === last) return;
      const visit = reached(entry, kind, at);
      if (screenOf(asked) === PENDING) visit.share = true;
      started = true;
      const now = screenOf(path);
      const landing = path.split('?', 1)[0] === '/' && !settled;
      if (now === PENDING || landing) { held = visit; return; }
      held = null;
      last = entry;
      screen = now;
      arrive(now, visit.arrival, visit.at);
      if (visit.share && now !== null) shared();
    },
    /** The browser put this page back whole: no render runs, and the reader sees it again. */
    restored(at) {
      if (last !== null) arrive(screen, RETURN, at);
    },
  };
}
