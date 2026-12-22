// The page you were on when you pressed Sign in — a note for one return trip.
//
// Signing in leaves for your provider's own page and comes back to the origin
// root, which is the only redirect address client-metadata.json declares. So
// the page has to be written down before leaving. It is written HERE and not
// carried in the OAuth `state`, because that would rest on the vendored client
// handing app state back, which is not ours to promise; sessionStorage survives
// a same-tab trip to another origin and dies with the tab.
//
// A note, not a preference: read once, good for fifteen minutes, and only ever
// a path on this site — checked going in and again coming out, because the
// value becomes an address and storage is not trusted.

export const KEY = 'forage.signinreturn';
export const MAX_AGE_MS = 15 * 60_000;

const NOWHERE = 'https://forage.invalid';

// Resolved the way the browser would resolve it, rather than by pattern: the
// URL parser turns `/\host` and `/<tab>/host` into another origin too.
function isOwnPath(path) {
  if (typeof path !== 'string' || !path.startsWith('/')) return false;
  try { return new URL(path, NOWHERE).origin === NOWHERE; } catch { return false; }
}

const refuse = (path) => console.warn(`forage: not a page to return to after sign-in: ${JSON.stringify(path)}`);

function forget() {
  try { sessionStorage.removeItem(KEY); } catch { /* no storage: nothing to forget */ }
}

export function remember(path, nowMs = Date.now()) {
  forget(); // whatever an earlier sign-in left behind is not the page being left now
  if (path === '/') return; // the landing rule decides `/`, so there is no page to come back to
  if (!isOwnPath(path)) return refuse(path);
  try { sessionStorage.setItem(KEY, JSON.stringify({ path, at: nowMs })); } catch { /* private mode: the landing rule stands */ }
}

function read() {
  try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; }
}

export function take(nowMs = Date.now()) {
  const note = read();
  forget();
  if (!note || !Number.isFinite(note.at)) return null;
  if (!isOwnPath(note.path)) { refuse(note.path); return null; }
  const age = nowMs - note.at;
  return age >= 0 && age <= MAX_AGE_MS ? note.path : null;
}
