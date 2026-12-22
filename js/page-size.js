// How many posts a tap on More adds (owner, 2026-12-22): 10, 25 or 50, 25 unless
// chosen. The card-size pattern: a read that repairs, a write that refuses by name.
// Device-local; never account state.

export const KEY = 'forage.pagesize';
export const CHOICES = Object.freeze([10, 25, 50]);
const DEFAULT = 25;

// A stored value that is not a choice reads as none, and says so once: the raw
// string is the whole diagnosis.
const warned = new Set();
export function active() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { return DEFAULT; }
  if (raw === null) return DEFAULT;
  const chosen = CHOICES.find((n) => String(n) === raw);
  if (chosen) return chosen;
  if (!warned.has(raw)) { warned.add(raw); console.warn(`forage: page size ${JSON.stringify(raw)} is not 10, 25 or 50; reading as ${DEFAULT}`); }
  return DEFAULT;
}

export function set(n) {
  if (!CHOICES.includes(n)) throw new Error(`page size must be 10, 25 or 50, got ${JSON.stringify(n)}`);
  try { localStorage.setItem(KEY, String(n)); } catch { /* private mode: the board still works */ }
}
