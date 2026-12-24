// Who has answered a reel with a frame before, per type, on this device
// (plan 2026-09-14-plan-clips, § B bound 2). A HINT, read by the wave planner
// to ask known posters first on a cold wave: nothing here decides who is in a
// scope, only who is asked before whom. Device-local; never forage.state.
//
// Bounded, newest last, so a long-lived device does not carry every account
// that ever posted a clip. Every read is a repair (garbage reads as nothing
// known); writes refuse an unknown type by name. A list
// kept under an older name is not read, and goes at the next write.
import { FILTER } from './reel-plan.js';

export const KEY = 'forage.media-posters';
const CAP = 500;

const read = () => {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { return {}; }
  if (!raw) return {};
  try {
    const v = JSON.parse(raw);
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
};
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode */ } };

const TYPES = Object.keys(FILTER);
const check = (type) => { if (!TYPES.includes(type)) throw new Error(`media-posters: nobody is asked for ${type}`); };

export function known(type) {
  check(type);
  const list = read()[type];
  return new Set(Array.isArray(list) ? list.filter((d) => typeof d === 'string') : []);
}

export function remember(type, dids) {
  const next = [...[...known(type)].filter((d) => !dids.includes(d)), ...dids].slice(-CAP);
  const all = { ...read(), [type]: next };
  write(Object.fromEntries(TYPES.filter((t) => t in all).map((t) => [t, all[t]])));
}

export function clear() { try { localStorage.removeItem(KEY); } catch { /* nothing to forget */ } }
