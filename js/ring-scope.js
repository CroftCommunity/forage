// The reader's ring — which stops the pill offers and which one is selected. It reaches
// every board, feeds and hashtags included (owner, 2026-12-23).
//
// One module, read by everything, on the same tenet as js/board-density.js: a
// second file reaching for the raw key is how two surfaces start disagreeing
// about one preference. The bar on a board, the pill at the top of a
// thread and the Advanced settings on /me are three views of what is here.
//
// Device-local, like skin and density — never forage.state. Your ring is a
// property of how you are reading right now, not of your account.
//
// WHAT THIS MODULE IS DEFENDING AGAINST. The stops are the reader's to compose
// (owner, 2026-09-03: "users can remove or add entries on the slider"), and a
// composable list can be wrong in ways the frozen ladder could not be. Every
// read below is therefore a REPAIR, not a parse: a stop list stored in an order
// that inverts containment is re-sorted, one naming a retired scope is trimmed,
// one that ends up empty falls back. None of those throw, because this list is
// read on every render and taking the control away over a bookkeeping problem
// is a worse answer than showing the stops that still make sense.
//
// Writes are the opposite and refuse by name. Storage can be stale through no
// fault of the caller; a caller asking to select a scope that is not on the pill
// is a bug in the caller.

import { byRank, RUNG_IDS, scopeFor } from './rings.js';

export const STOPS_KEY = 'forage.ringstops';
export const SCOPE_KEY = 'forage.ringscope';
export const OPEN_KEY = 'forage.ringopenthreads';

// Decision 1 (owner, 2026-09-03): Mutuals | Follows | World. Mutuals are a
// SUBSET of follows, so these three are a real containment chain. `hop` — your
// follows plus everyone your mutuals follow — stays in the registry rather than
// on the pill: it is the one scope whose cost scales with your mutual count,
// and a reader who wants it adds it, which is what composability is for.
export const DEFAULT_STOPS = Object.freeze(['mut', 'fol', 'world']);

// World is the default selection for two reasons that agree: it is what the app
// does today (`activeRing = 'world'`), so nobody's reading changes on upgrade,
// and it is the only scope that costs no graph reads, so the walk is paid by
// the readers who asked for it.
export const DEFAULT_SCOPE = 'world';

const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, String(v)); } catch { /* private mode */ } };

// World is pinned into every stop list (owner, 2026-09-03: "fine on pinning
// world"). It is not a stop like the others — it is the ring declining to narrow
// (`members === null`), which makes it the pill's off position. Off for the
// RING only: blocks, mutes and label prefs are untouched by where this pill
// sits, and a reader at World is still moderated. A pill whose every segment filters cannot answer "what am I not
// seeing?", which is the question a ring most needs to be able to answer, and a
// reader who removed World would have no way back to it from the control itself.
const withWorld = (ids) => byRank([...ids, 'world']);

export function stops() {
  const raw = read(STOPS_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const kept = byRank(parsed.filter((id) => RUNG_IDS.includes(id)));
        if (kept.length) return withWorld(kept);
      }
    } catch { /* corrupt: fall through to the default */ }
  }
  return withWorld(DEFAULT_STOPS);
}

export function setStops(ids) {
  write(STOPS_KEY, JSON.stringify(withWorld(byRank(ids || []))));
  notify();
}

export function addStop(id) { setStops([...stops(), id]); }

export function removeStop(id) {
  // Removing World is a no-op rather than an error: it is a reasonable thing to
  // ask for and an unreasonable thing to grant, and refusing loudly would make
  // a settings checkbox throw.
  if (id === 'world') return;
  setStops(stops().filter((s) => s !== id));
}

export function scope() {
  const open = stops();
  const stored = read(SCOPE_KEY);
  if (stored && open.includes(stored)) return stored;
  // The stored scope is not on the pill — the reader removed it, or it was
  // retired. Filtering by a scope with no segment is a state they cannot
  // observe and cannot leave, so fall to the WIDEST stop: the one that hides
  // the least. `stops()` is rank-ascending, so that is the last one.
  return open.at(-1);
}

export function setScope(id) {
  const open = stops();
  if (!open.includes(id)) {
    throw new Error(`ring: ${id} is not a stop on this pill (stops: ${open.join(', ')})`);
  }
  write(SCOPE_KEY, id);
  notify();
}

// The thread pill (owner, 2026-09-03: "just overrides the thread"). The override
// is an ARGUMENT, never a write, and that is the whole of what makes it
// transient — leaving the thread drops it and the site-wide scope is what
// remains. An override naming something that is not a stop is ignored for the
// same reason `scope()` falls back rather than throwing.
export function effectiveScope(override) {
  if (override && stops().includes(override)) return override;
  return scope();
}

// The punch-hole (owner, 2026-09-04). At Mutuals "this is the whole universe
// — there are only mutuals and mutuals' activities", and nothing outside it is
// so much as hinted at. The ONE exception, "just for practicality": on a post
// from someone IN the ring, the replies from outside it show, because a post
// you cannot see the answers to is hard to interact with. On by default; a
// reader who wants the universe airtight turns it off. It opens THREADS, never
// posts — a stranger's post stays hidden however it was reached.
export function opensThreads() { return read(OPEN_KEY) !== '0'; }

export function setOpensThreads(on) { write(OPEN_KEY, on ? '1' : '0'); notify(); }

const listeners = new Set();
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

// One payload for all three settings: a listener that repaints on a scope change
// repaints on a stop change too, and the pill needs both anyway.
function notify() {
  const state = { scope: scope(), stops: stops(), opensThreads: opensThreads() };
  for (const fn of listeners) fn(state);
}

// ---- what a board says about its ring ----
//
// `state` is ready, waiting (no ring in force yet), reading (another one still is) or
// failed. `shown` of `of` are the board's topics or posts, counted after its type, language
// and time window. → { text, offer }, or null when there is nothing to say.
// `locked` is a guest, whose bar has World alone: why the rest is off is said here, because
// a phone has no hover.
export function ringWords({ scope: at, state, shown = 0, of = 0, noun = 'post', locked = false }) {
  if (locked) return { text: 'Sign in to see only the people you follow.', offer: null };
  if (at === 'world') return null;
  if (state === 'waiting' || state === 'reading') return { text: 'Finding the people you follow\u2026', offer: null };
  if (state === 'failed') return { text: 'Could not read who you follow, so this shows everyone.', offer: 'retry' };
  if (!of) return null;
  const count = of === 1 ? `the one ${noun} here${shown ? '' : ' is hidden'}`
    : shown === of ? `all ${of} ${noun}s here` : `${shown || 'none'} of the ${of} ${noun}s here`;
  return { text: `${scopeFor(at).pill} \u00b7 ${count}`, offer: shown === of ? null : 'world' };
}

// ---- the control ----
//
// Built with an injected el(), the same way js/board-density.js builds its
// density dial, so this module still needs no DOM and stays unit-testable.
//
// NATIVE RADIOS, not buttons with role="radio". A radio group gives arrow-key
// navigation, roving focus and the "3 of 4" announcement for free, and every
// hand-rolled segmented control has to reimplement all three. The inputs are
// visually hidden and the LABELS are the segments, which is also what puts a
// 44px tap target under each one without a min-height on a <button> fighting
// its own line-height.
//
// The visible text is the SHORT label. "My follows, one hop out" beside three
// siblings does not fit a 390px phone; the long wording lives in the title and
// on the settings page, where there is room for it.
let pillSeq = 0;

//
// `absent` is the thread pill's answer to "otherwise what's the point?" (owner,
// 2026-09-04): a map of stop id -> reason, for the stops nobody on this thread
// belongs to. Those segments draw disabled with the reason as their tooltip,
// the same shape as `locked`. The VIEW computes the map — it has the thread's
// authors and the lens has the members; this module only draws the answer.
// Two stops are never muted: World, which is the ring not narrowing and so
// has everyone on it; and the CURRENT stop, because disabling the checked
// segment leaves a radio group with no reachable selection, and a reader on an
// empty stop still has to see where they are to move from it.
export function ringPill(el, {
  override = null, onPicked, ariaLabel = 'How close', block = false, locked = false, absent = {},
} = {}) {
  const open = stops();
  // A control with one value is not a control — it is a label that absorbs
  // clicks. World is pinned, so this is what a reader who removed everything
  // else gets, and rendering nothing is the honest answer.
  if (open.length < 2) return null;

  // Locked is the signed-out pill (owner, 2026-09-03: "on logged out I still
  // want the pill but only world is selectable and selected"). World is forced
  // rather than read: a reader who scoped to Follows and signed out has no
  // follow graph, so nothing is being narrowed and a pill still claiming
  // Follows would be lying. Their stored scope is untouched and comes back with
  // them.
  const current = locked ? 'world' : effectiveScope(override);
  // Two pills can be on one page at once — the masthead and a thread header —
  // and radios sharing a `name` are ONE group, so the second would steer the
  // first. The sequence is what keeps them apart.
  const group = `ringpill-${++pillSeq}`;

  const segs = open.flatMap((id) => {
    const s = scopeFor(id);
    const inputId = `${group}-${id}`;
    const empty = id !== 'world' && id !== current && !!absent[id];
    return [
      el('input', {
        type: 'radio', name: group, id: inputId, class: 'ringpill-in',
        'data-scope': id, checked: id === current || false,
        disabled: (locked && id !== 'world') || empty || false,
        onchange: () => onPicked(id),
      }),
      // The icon is dropped in the block variant: the nav column is 200px, and
      // three segments there have room for a word each or a glyph and a word
      // squeezed, not both. The word is the half that identifies the stop.
      el('label', {
        class: 'ringseg', for: inputId,
        // A dead control that does not say why is worse than one that is
        // missing, which is the half of the guest-surface rule still in force
        // here.
        title: locked && id !== 'world'
          ? `${s.label} — computed from your own follow graph, so sign in to use it`
          : empty ? String(absent[id]) : `${s.label} — ${s.blurb}`,
      },
        block ? null : el('span', { class: 'ico', 'aria-hidden': 'true' }, '◍'),
        el('span', { class: 'ringseg-t' }, s.pill)),
    ];
  });

  return el('div', {
    class: block ? 'ringpill ringpill-block' : 'ringpill',
    'data-ring-pill': '1', role: 'radiogroup', 'aria-label': ariaLabel,
  }, ...segs);
}
