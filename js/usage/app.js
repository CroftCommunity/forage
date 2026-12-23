// Forage's one usage-counting instance. The library is croft-pwa/tally (vendor/pds-walker/tally);
// what is counted is ./registry.js; the plan is plans/2026-12-22-plan-usage-counts.md.
//
// Counting happens on the device. Only https://forage.fyi can send, and only once RECEIVER holds an
// address. Every other place keeps its counts under a separate storage name and writes its reports
// to the console.
//
// THE SANDBOX records and sends nothing: it promises "Nothing leaves this device". Which view this
// is, is asked at every count and every send and never remembered, because choosing the sandbox in
// one tab changes the others with no page load.
//
// Nothing here may put content into a counter or a stored event: the page label is the screen's
// declared name, because an address here names boards, hashtags, posts and people.

import { browserArrival, commonTimings, createSharing, createTally, destinationFor, httpTransport } from '../../vendor/pds-walker/tally/index.js';
import * as mode from '../mode.js';
import { createArrivals } from './arrivals.js';
import { REGISTRY } from './registry.js';

/** The receiver's address. Empty until it holds Forage's list: a merge here is the release. */
const RECEIVER = '';

const PUBLISHED = REGISTRY.origins[0];
const LOCAL = { storageName: 'local' };
/** The two waits Forage measures, and the screens each belongs to. */
const WAITS = { board: 'board', mix: 'board', hashtag: 'board', thread: 'thread' };
/** What a reader came to see: a row of a board, a frame of a reel, the post a thread is about. */
const SHOWN = '.postrow, .reel-item, .head-byline';

/**
 * Where a page counts and sends. Without a receiver the library marks a logged count as sent, so
 * those counts are kept apart from the ones that will be; the reader's choice is not, so sharing
 * turned off early stays off.
 */
export function placementFor(origin, receiver) {
  const here = origin === PUBLISHED;
  const endpoint = here ? receiver : '';
  return { endpoint, counts: endpoint ? {} : LOCAL, choice: here ? {} : LOCAL };
}

/** Reaching for storage can throw when it is blocked. Here the library sees the throw and counts in memory. */
const port = (reach) => ({
  getItem: (key) => reach().getItem(key),
  setItem: (key, value) => reach().setItem(key, value),
  removeItem: (key) => reach().removeItem(key),
});

const consoleLog = {
  debug: (line, value) => console.debug(`[usage] ${line}`, value ?? ''),
  info: (line, value) => console.info(`[usage] ${line}`, value ?? ''),
  warn: (line, value) => console.warn(`[usage] ${line}`, value ?? ''),
};

export function createUsage({ win, endpoint, inBluesky, log = consoleLog, write, fetch, ...clock }) {
  const place = placementFor(win.location.origin, endpoint);
  const storage = port(() => win.localStorage);
  const sharing = createSharing({ app: REGISTRY.app, storage, ...place.choice });
  const destination = destinationFor(place.endpoint, write ?? ((line, report) => log.debug(line, report)));
  const post = fetch && place.endpoint ? httpTransport({ endpoint: place.endpoint, fetch }) : destination.transport;
  const transport = async (report) => (inBluesky() ? post(report) : { action: 'keep-and-retry', reason: 'the sandbox sends nothing' });
  const elapsed = () => win.performance.now();
  let label = 'start';
  const tally = createTally({ registry: REGISTRY, storage, session: port(() => win.sessionStorage), transport,
    sharing: sharing.on, page: () => label, log, elapsed, ...place.counts, ...clock });

  const listeners = new Set();
  const changed = () => { for (const fn of listeners) fn(); };
  const send = (ask) => { if (inBluesky()) void ask().then(changed); };

  let begun = false;
  const begin = () => {
    begun = true;
    // The library flushes at the start and on each return to the page; the sandbox must not.
    send(() => tally.start({
      get visibilityState() { return inBluesky() ? win.document.visibilityState : 'hidden'; },
      addEventListener: (type, fn) => win.document.addEventListener(type, fn),
    }));
    commonTimings({ time: (name, ms) => { if (inBluesky()) { tally.time(name, ms); changed(); } } }, win);
  };

  let waiting = null; // the wait in progress: { what, from }
  let early = null;   // a view that painted before it was on the page: { what, node }
  win.document.addEventListener('visibilitychange', () => { if (win.document.visibilityState === 'hidden') waiting = null; });
  const end = (what, node) => {
    if (waiting?.what !== what) return;
    const { from } = waiting;
    waiting = null; // an empty or failed screen ends the wait too, so no later repaint can claim it
    if (!inBluesky() || !node.querySelector(SHOWN)) return;
    tally.time(`time_${what}`, elapsed() - from);
    changed();
  };

  return {
    tally, sharing, destination,
    /** A new screen: its declared name, or null for one that is not counted; `from`, when it began. */
    screen(name, arrival, from) {
      waiting = null;
      if (name === null || !inBluesky()) { tally.arrive('uncounted', arrival); return; } // forgets the page before it
      label = name;
      tally.arrive(`page_${name}`, arrival);
      if (WAITS[name] && win.document.visibilityState === 'visible') waiting = { what: WAITS[name], from };
      changed();
      if (begun) send(() => tally.flush()); else begin();
    },
    action(name) {
      if (!inBluesky()) return;
      tally.record(`feature_${name}`);
      changed();
    },
    /** A board or a thread has been drawn, or has failed to be. */
    shown(what, node) {
      if (node.isConnected) end(what, node); else early = { what, node };
    },
    /** The page has just been put together: a view that painted before that may count now. */
    attached() {
      const view = early;
      early = null;
      if (view?.node.isConnected) end(view.what, view.node);
    },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}

// ---------- the page's own instance ----------
let running = null;
export function usage() {
  running ??= createUsage({ win: window, endpoint: RECEIVER, inBluesky: () => mode.active() === 'bluesky' });
  return running;
}

/** Counting must never break the page it counts: a failure is one warning, and the call is dropped. */
let warned = false;
const safely = (count) => (...args) => {
  try { count(...args); } catch (e) {
    if (!warned) console.warn(`[usage] counting is unavailable on this page: ${e}`);
    warned = true;
  }
};

const arrivals = createArrivals({
  arrive: (screen, arrival, at) => usage().screen(screen, arrival, at),
  first: () => browserArrival(window),
  shared: () => usage().action('opened_shared_link'),
});
let known = false; // whether the session check has ended

/** The end of every render; see `rendered` in ./arrivals.js for what it is told. */
export const rendered = safely((now) => {
  arrivals.rendered({ ...now, settled: known });
  running?.attached();
});
/** It is known who is reading. No render is certain to follow, so what is showing is looked at again. */
export const settled = safely((now) => { known = true; rendered(now); });
export const restored = safely((at) => arrivals.restored(at));
export const action = safely((name) => usage().action(name));
export const shown = safely((what, node) => usage().shown(what, node));
