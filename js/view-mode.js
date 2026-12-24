// View modes — how a board is SHOWN (plan 2026-09-14-plan-clips; owner,
// 2026-09-16, on mock v1: "we are looking at a 'mode' here like 'clip' mode
// that is vids centered, and we could do a 'gram' mode where it could be
// images centred … any mode could be used at any ring scale").
//
//   forum  topics: what is being talked about, and what was said about it under it
//   chirp  a row for every post, which is what forum was until 2026-12-23
//   gram   one post per screen, its words and buttons over it
//
// WHICH posts is the type filter's business (js/type-filter.js), in any mode. There was
// another mode, clip, for videos: owner, 2026-12-22, Gram with the type on Video is that.
//
// A mode is not a board and not a source. It is a way of showing the board you
// are on, so every board has every mode, and the ring scope and the moderation posture
// apply exactly as they do to rows. Nothing here fetches and nothing writes.
//
// THE WORD. Readers say "mode"; this module says "view", because js/mode.js
// already means which POPULATION the app is (the Bluesky view or the memory
// sandbox) and `MODES` in js/config/routing.js means the substrate tables.
// Three things named mode should not become four (plan D8).
//
// TWO STORES (owner, 2026-09-21: "add a 'default' setting for it in the user
// settings and have it be 'forum' by default"). The DEFAULT is a device
// preference on the account page — forum unless the reader chooses — and is
// what a fresh visit opens in. The LIVE choice is the top bar's dropdown, and
// it lasts the visit (sessionStorage): a reader who switched to Gram for an
// evening gets Forum back tomorrow unless they made Gram their default. Both
// on js/ring-scope.js's tenet: a read that repairs (garbage reads as forum), a
// write that refuses by name.

export const KEY = 'forage.view';            // this visit's choice (sessionStorage)
export const DEFAULT_KEY = 'forage.viewdefault'; // the device's default (localStorage)

export const MODES = Object.freeze([
  { id: 'forum', label: 'Forum', blurb: 'topics, with what was said about each under it' },
  { id: 'chirp', label: 'Chirp', blurb: 'a row for every post' },
  { id: 'gram',  label: 'Gram',  blurb: 'one post per screen' },
].map(Object.freeze));
export const MODE_IDS = Object.freeze(MODES.map((m) => m.id));
export const DEFAULT_MODE = 'forum';
// a mode a device may still hold, and what it opens as now
const RETIRED = Object.freeze({ clip: 'gram' });

const now = (v) => RETIRED[v] ?? v;
const readLive = () => { try { return now(sessionStorage.getItem(KEY)); } catch { return null; } };
const writeLive = (v) => { try { sessionStorage.setItem(KEY, String(v)); } catch { /* private mode: the default stands */ } };
const readDefault = () => { try { return now(localStorage.getItem(DEFAULT_KEY)); } catch { return null; } };
const writeDefault = (v) => { try { localStorage.setItem(DEFAULT_KEY, String(v)); } catch { /* private mode: forum stands */ } };

export const modeFor = (id) => MODES.find((m) => m.id === id) || null;
const check = (id) => { if (!MODE_IDS.includes(id)) throw new Error(`view: ${id} is not a mode (modes: ${MODE_IDS.join(', ')})`); };

export function defaultMode() {
  const v = readDefault();
  return MODE_IDS.includes(v) ? v : DEFAULT_MODE;
}

export function active() {
  const v = readLive();
  return MODE_IDS.includes(v) ? v : defaultMode();
}

export function set(id) {
  check(id);
  writeLive(id);
  for (const fn of listeners) fn(id);
}

// The account-page setting. It changes what the NEXT visit opens in, not this
// one: a reader on a reel who sets their default to Forum is not thrown out of
// the reel they are watching.
export function setDefault(id) {
  check(id);
  writeDefault(id);
}

const listeners = new Set();
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

// A removed post is never a frame: there is nothing to show full-screen, and the row
// already says why.
export function ofKind(posts, mode) {
  if (!MODE_IDS.includes(mode)) throw new Error(`view: ${mode} is not a mode`);
  return mode === 'gram' ? posts.filter((p) => !p.maskedRemoved) : posts;
}

// ---- the control ----
//
// A DROPDOWN, not the ring pill's segmented control (D7, owner 2026-09-21:
// "it's not really a gradient … it's basically a content type filter and
// formatting and it's one at a time and not really graduated like mutuals to
// world"). The ring pill is a containment ladder and a segmented control says
// so; a view is one kind or another, and a select says that. It wears the sort
// bar's dressing (.pillsel) and lives in the top bar, on every board, so the
// way back to the rows is always on screen. Injected el() as everywhere.
//
// `which: 'default'` is the account page's copy of the same control, showing
// and picking the DEFAULT rather than this visit's choice.
export function viewSelect(el, { onPicked, which = 'live', ariaLabel = null } = {}) {
  const isDefault = which === 'default';
  const current = isDefault ? defaultMode() : active();
  return el('select', {
    class: 'pillsel viewsel', ...(isDefault ? { 'data-view-default': '1', id: 'pref-viewdefault' } : { 'data-view-select': '1' }),
    'aria-label': ariaLabel || (isDefault ? 'Default view \u2014 how a board opens' : 'How to show the board \u2014 topics, rows, or one post per screen'),
    onchange: (e) => onPicked(e.target.value),
  }, ...MODES.map((m) => el('option', { value: m.id, selected: m.id === current || false, title: m.blurb }, m.label)));
}
