// What KIND of post a board shows: everything, words, photos or video (plan
// 2026-12-23-plan-formats-and-types). The format says how a board is laid out; this says
// what is on it, and any type goes with any format. This visit's choice, on this device.
//
// A GIF is video: it moves. A link card is words, picture or not: its thumbnail is the
// site's, and on a news board nearly every post has one.
const KEY = 'forage.type';
export const TYPES = Object.freeze([
  { id: 'all', label: 'All types' }, { id: 'text', label: 'Text' },
  { id: 'photo', label: 'Photo' }, { id: 'video', label: 'Video' },
].map(Object.freeze));
const known = (id) => TYPES.some((t) => t.id === id);

export function active() {
  try { const v = sessionStorage.getItem(KEY); return known(v) ? v : 'all'; } catch { return 'all'; }
}
export function set(id) {
  if (!known(id)) throw new Error(`type: ${id} is not a type`);
  try { sessionStorage.setItem(KEY, id); } catch { /* private mode: this page only */ }
}
export const typeOf = (p) => ({ images: 'photo', video: 'video', gif: 'video' }[p.media?.kind] ?? 'text');
export const matches = (p, type = active()) => type === 'all' || typeOf(p) === type;

export function typeSelect(el, onPicked) {
  const now = active();
  return el('select', { class: 'pillsel typesel', 'data-type-select': '1', 'aria-label': 'Type of post',
    onchange: (e) => { set(e.target.value); onPicked(); } },
  ...TYPES.map((t) => el('option', { value: t.id, selected: t.id === now || false }, t.label)));
}
