// Where Forage keeps its counts and sends its reports, what the sandbox keeps to itself, and that
// counting can never break the page it counts (plans/2026-12-22-plan-usage-counts.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUsage, placementFor } from '../js/usage/app.js';

const RECEIVER = 'https://tally.croft.ing/v1/report';
const SITE = 'https://forage.fyi';
const FIRST = { type: 'navigate', fromSameSite: false };
const LINK = { type: 'navigate', fromSameSite: true };

const store = () => {
  const data = new Map();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
};
const denied = Object.fromEntries(['getItem', 'setItem', 'removeItem'].map((k) => [k, () => { throw new Error('denied'); }]));
const node = ({ on = true, rows = 1 } = {}) => ({ isConnected: on, querySelector: () => (rows ? {} : null) });

function rig({ origin = SITE, endpoint = '', local = store(), bluesky = true, reply = { ok: true } } = {}) {
  const state = { bluesky, clock: 1000, time: Date.UTC(2026, 11, 22, 12), posted: [], written: [], heard: {}, later: [] };
  const doc = { referrer: '', visibilityState: 'visible', readyState: 'complete',
    addEventListener: (type, fn) => { (state.heard[type] ??= []).push(fn); } };
  const win = {
    location: { origin, pathname: '/h/secret-tag', search: '?q=secret-query', href: `${origin}/h/secret-tag?q=secret-query` },
    document: doc, performance: { getEntriesByType: () => [{ type: 'navigate', name: 'first-contentful-paint', startTime: 300, loadEventEnd: 900, duration: 900 }], now: () => state.clock },
    addEventListener: () => {}, setTimeout: (fn) => state.later.push(fn), localStorage: local, sessionStorage: store(),
  };
  const usage = createUsage({
    win, endpoint, inBluesky: () => state.bluesky, now: () => state.time, timeZone: () => 'America/Chicago',
    agent: () => ({ userAgent: '', maxTouchPoints: 0 }), log: { debug() {}, info() {}, warn() {} },
    write: (_l, report) => state.written.push(report),
    fetch: async (url, init) => { state.posted.push([url, JSON.parse(init.body)]); return { status: 200, text: async () => JSON.stringify(reply) }; },
  });
  const period = () => usage.tally.view().periods[0] ?? { waiting: {}, sent: {}, inFlight: {} };
  const counted = () => Object.fromEntries([period().waiting, period().inFlight, period().sent].flatMap(Object.entries)
    .filter(([n]) => !n.startsWith('active_')));
  const setVisible = (v) => { doc.visibilityState = v; for (const fn of state.heard.visibilitychange ?? []) fn(); };
  const settle = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };
  return { usage, state, local, counted, period, setVisible, settle };
}

test('only the published site can reach a receiver; until it does, its counts stay apart but its switch does not', () => {
  assert.deepEqual(placementFor(SITE, RECEIVER), { endpoint: RECEIVER, counts: {}, choice: {} });
  assert.deepEqual(placementFor(SITE, ''), { endpoint: '', counts: { storageName: 'local' }, choice: {} });
  const elsewhere = { endpoint: '', counts: { storageName: 'local' }, choice: { storageName: 'local' } };
  for (const o of ['http://localhost:4173', 'http://forage.fyi', 'https://forage.fyi.example', 'https://www.forage.fyi'])
    assert.deepEqual(placementFor(o, RECEIVER), elsewhere, o);
});

test('turning sharing off before Forage sends anything keeps it off afterwards', async () => {
  const local = store();
  rig({ local }).usage.sharing.choose(false);
  const later = rig({ local, endpoint: RECEIVER });
  later.usage.screen('board', FIRST, 0); await later.settle();
  assert.equal(later.usage.sharing.on(), false);
  assert.deepEqual(later.state.posted, []);
});

test('counts logged before Forage sends anything never show as sent afterwards', async () => {
  const local = store();
  const early = rig({ local }); early.usage.screen('board', FIRST, 0); await early.settle();
  assert.equal(early.state.written.length, 1);
  assert.equal(early.usage.destination.delivers, false);
  const later = rig({ local, endpoint: RECEIVER });
  assert.equal(later.usage.destination.delivers, true);
  assert.deepEqual(later.usage.tally.view().periods, []);
});

test('a screen, a move and an action are counted; a screen that is not counted breaks the move', () => {
  const r = rig();
  r.usage.screen('board', FIRST, 0); r.usage.screen('thread', LINK, 0); r.usage.action('liked');
  assert.deepEqual(r.counted(), { page_board: 1, page_thread: 1, nav_board__to__thread: 1, feature_liked: 1 });
  r.usage.screen('mix', LINK, 0); r.usage.screen(null, LINK, 0); r.usage.screen('thread', LINK, 0);
  assert.equal(r.counted().nav_mix__to__thread, undefined);
  assert.equal(r.counted().page_thread, 2);
});

test('nothing stored or written says which hashtag, or what was searched', async () => {
  const r = rig(); r.usage.screen('hashtag', FIRST, 0); r.usage.action('liked'); await r.settle();
  const all = JSON.stringify([[...r.local.data], r.usage.tally.view(), r.state.written]);
  assert.doesNotMatch(all, /secret/); assert.match(all, /page_hashtag/);
  assert.deepEqual(new Set(r.usage.tally.view().events.map((e) => e.page)), new Set(['hashtag']), 'the page label is the screen');
});

test('each new screen asks for a send, so a long visit is not lost; the library keeps its five minutes', async () => {
  const r = rig({ endpoint: RECEIVER });
  r.usage.screen('board', FIRST, 0); await r.settle();
  assert.equal(r.state.posted.length, 1); assert.equal(r.state.posted[0][0], RECEIVER);
  r.usage.screen('thread', LINK, 0); await r.settle();
  assert.equal(r.state.posted.length, 1);
  r.state.time += 6 * 60_000; r.usage.screen('board', LINK, 0); await r.settle();
  assert.equal(r.state.posted.length, 2);
  assert.equal(r.state.posted[1][1].counts.page_thread, 1);
});

test('the sandbox records nothing and sends nothing, even with counts waiting from the Bluesky view', async () => {
  const local = store();
  const before = rig({ local, endpoint: RECEIVER });
  before.usage.tally.record('feature_liked'); // waiting, not sent
  const held = [...local.data].filter(([k]) => k.endsWith(':counts') || k.endsWith(':sends')).map(([k, v]) => [k, v]);
  const r = rig({ local, endpoint: RECEIVER, bluesky: false });
  r.usage.screen('about', FIRST, 0); r.usage.action('changed_skin'); r.usage.shown('board', node());
  r.setVisible('hidden'); r.setVisible('visible'); await r.settle();
  assert.ok(held.length > 0);
  for (const [k, v] of held) assert.equal(local.data.get(k), v, `${k} is untouched`);
  assert.equal(r.counted().feature_liked, 1, 'and what was waiting still waits');
});

test('choosing the sandbox in another tab stops an open Bluesky page: no count, and no send on return', async () => {
  const r = rig({ endpoint: RECEIVER });
  r.usage.screen('board', FIRST, 0); await r.settle();
  assert.equal(r.state.posted.length, 1);
  r.usage.action('liked');
  r.state.bluesky = false; r.state.time += 6 * 60_000;
  const kept = JSON.stringify([...r.local.data]);
  r.setVisible('hidden'); r.setVisible('visible'); r.usage.screen('board', LINK, 0); await r.settle();
  assert.equal(JSON.stringify([...r.local.data]), kept, 'nothing is even written');
  assert.equal(r.state.posted.length, 1);
  assert.equal(r.counted().page_board, 1);
  r.state.bluesky = true; r.setVisible('visible'); await r.settle();
  assert.equal(r.state.posted.length, 2, 'back in the Bluesky view, what waited is sent');
});

const timed = (r) => Object.keys(r.counted()).filter((n) => n.startsWith('time_'));

test('a board shown is timed from arrival to its first posts, once', () => {
  const r = rig();
  r.usage.screen('hashtag', LINK, 1000); r.state.clock = 1700;
  r.usage.shown('board', node()); r.usage.shown('board', node());
  assert.deepEqual(r.counted().time_board__le_1000, 1); assert.equal(timed(r).length, 1);
});

test('the first screen of a load is timed from the start of the load', () => {
  const r = rig(); r.usage.screen('thread', FIRST, 0); r.state.clock = 3000; r.usage.shown('thread', node());
  assert.equal(r.counted().time_thread__le_4000, 1);
});

test('a board drawn from memory paints before its arrival is counted, and is still timed', () => {
  const r = rig(); const view = node({ on: false });
  r.usage.shown('board', view); view.isConnected = true;
  r.usage.screen('board', LINK, 990); r.usage.attached();
  assert.equal(timed(r).length, 1);
});

test('not timed: a view already left, an empty or failed one and what follows it, a hidden page, another screen', () => {
  const left = rig(); left.usage.screen('board', LINK, 0); left.usage.shown('board', node({ on: false })); left.usage.attached();
  assert.deepEqual(timed(left), []);
  const empty = rig(); empty.usage.screen('board', LINK, 0); empty.usage.shown('board', node({ rows: 0 })); empty.usage.shown('board', node());
  assert.deepEqual(timed(empty), []);
  const hidden = rig(); hidden.usage.screen('board', LINK, 0); hidden.setVisible('hidden'); hidden.setVisible('visible'); hidden.usage.shown('board', node());
  assert.deepEqual(timed(hidden), []);
  const other = rig(); other.usage.screen('person', LINK, 0); other.usage.shown('board', node());
  assert.deepEqual(timed(other), []);
});

test('not timed: another screen’s posts, a wait left behind, a page opened in the background, or a swap to the sandbox', () => {
  const wrong = rig(); wrong.usage.screen('thread', LINK, 0); wrong.usage.shown('board', node()); assert.deepEqual(timed(wrong), []);
  const left = rig(); left.usage.screen('board', LINK, 0); left.usage.screen('person', LINK, 0); left.usage.shown('board', node()); assert.deepEqual(timed(left), []);
  const back = rig(); back.setVisible('hidden'); back.usage.screen('board', LINK, 0); back.setVisible('visible'); back.usage.shown('board', node()); assert.deepEqual(timed(back), []);
  const swap = rig(); swap.usage.screen('board', LINK, 0); swap.state.bluesky = false; swap.usage.shown('board', node()); assert.deepEqual(timed(swap), []);
});

test('the load is timed, but not into the sandbox', () => {
  const r = rig(); r.usage.screen('person', FIRST, 0); for (const fn of r.state.later.splice(0)) fn();
  assert.ok(timed(r).some((n) => n.startsWith('time_load')), JSON.stringify(r.counted()));
  const swap = rig(); swap.usage.screen('person', FIRST, 0); const before = timed(swap).length; swap.state.bluesky = false; for (const fn of swap.state.later.splice(0)) fn();
  assert.equal(timed(swap).length, before); assert.equal(before, 0, 'the load is timed later than the arrival');
});

test('the transport itself refuses in the sandbox: a send asked for by hand makes no request', async () => {
  const r = rig({ endpoint: RECEIVER }); r.usage.screen('board', FIRST, 0); await r.settle(); r.usage.action('liked');
  r.state.bluesky = false; const n = r.state.posted.length; await r.usage.tally.flushNow(); assert.equal(r.state.posted.length, n);
});

test('whoever draws the numbers hears of every change', async () => {
  const r = rig(); let heard = 0; r.usage.onChange(() => { heard += 1; });
  r.usage.screen('usage', FIRST, 0); const now = heard; assert.ok(now >= 1);
  await r.settle(); assert.ok(heard > now, 'and once more when the send it asked for has settled');
});

test('blocked storage: counted for this page, and nothing throws', () => {
  const r = rig({ local: denied });
  assert.doesNotThrow(() => r.usage.screen('board', FIRST, 0));
  assert.equal(r.counted().page_board, 1);
});

test('with no window at all, every call the app makes is one warning and no throw', async () => {
  const warned = []; const old = console.warn; console.warn = (...a) => warned.push(a.join(' '));
  try {
    const fresh = await import('../js/usage/app.js?alone');
    fresh.rendered({ entry: 'a', path: '/h/x', kind: 'link', at: 0 }); fresh.settled({ entry: 'b', path: '/', kind: 'rerender', at: 0 }); fresh.action('liked'); fresh.shown('board', node());
  } finally { console.warn = old; }
  assert.equal(warned.filter((l) => l.includes('[usage] counting is unavailable')).length, 1);
});

// The page's own instance, as the published site and as anywhere else would make it.
const pageAt = async (origin, tag) => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'window');
  globalThis.window = { location: { origin }, document: { addEventListener() {} }, localStorage: store(), sessionStorage: store(), performance: { now: () => 0 } };
  try { return (await import(`../js/usage/app.js?${tag}`)).usage(); } finally { if (had) Object.defineProperty(globalThis, 'window', had); else delete globalThis.window; }
};

test('forage.fyi itself sends, to the receiver by name; a preview does not', async () => {
  const site = await pageAt(SITE, 'site');
  assert.equal(site.destination.delivers, true);
  assert.match(site.destination.label, /tally\.croft\.ing/);
  assert.equal((await pageAt('http://localhost:4173', 'preview')).destination.delivers, false);
});
