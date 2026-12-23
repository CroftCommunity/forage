// What KIND of post a board shows: everything, words, photos or video (plan
// 2026-12-23-plan-formats-and-types). The view (js/view-mode.js) says how a board is laid
// out; this says what is on it, and any type goes with any view. It lasts the visit, on
// this device, and judges only what is loaded.
//
// A GIF is video: it moves. A link card is words, picture or not (owner, 2026-12-23): the
// picture is the site's, and on a news board nearly every post has one. A post is typed by
// what it carries itself, never by what it quotes.
export const KEY = 'forage.type';
export const TYPES = Object.freeze([
  { id: 'all', label: 'All types' },
  { id: 'text', label: 'Text' },
  { id: 'photo', label: 'Photo' },
  { id: 'video', label: 'Video' },
].map(Object.freeze));
const known = (id) => TYPES.some((t) => t.id === id);

export function active() {
  try {
    const v = sessionStorage.getItem(KEY);
    return known(v) ? v : 'all';
  } catch { return 'all'; }
}

export function set(id) {
  if (!known(id)) throw new Error(`type: ${id} is not a type`);
  try { sessionStorage.setItem(KEY, id); } catch { /* private mode: this page only */ }
}

const OF_MEDIA = Object.freeze({ images: 'photo', video: 'video', gif: 'video' });
export const typeOf = (p) => OF_MEDIA[p.media?.kind] ?? 'text';
export const matches = (p, type = active()) => type === 'all' || typeOf(p) === type;

// Fewer than this many leave the screen looking broken rather than filtered.
const SCREENFUL = 8;
export function fewWords({ type, found, loaded, more }) {
  if (type === 'all' || found >= SCREENFUL) return null;
  const posts = `${found || 'No'} ${type} post${found === 1 ? '' : 's'} in the ${loaded}`;
  return more ? `${posts} loaded so far. More looks further.` : `${posts} here.`;
}

export function typeSelect(el, { onPicked }) {
  const now = active();
  const select = el('select', { class: 'pillsel typesel', 'data-type-select': '1', 'aria-label': 'Type of post' },
    ...TYPES.map((t) => el('option', { value: t.id, selected: t.id === now || false }, t.label)));
  select.addEventListener('change', () => { set(select.value); onPicked(); });
  return select;
}
