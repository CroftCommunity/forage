// The last board you were reading, as ONE device-local preference.
//
// This exists because the landing rule needs it: a returning reader lands on
// the board they left, which is only meaningful if the choice outlives the tab.
// Modelled on js/board-density.js — one key, read through one module, never
// `forage.state` (that belongs to the memory population and this is neither
// population's data, it is the device's).
//
// A board id is OPEN-ENDED on purpose: a ring rung ('mut'), a feed slug
// ('whats-hot') and a hashtag ('tag-harvest') are all boards, which is the
// whole point of the taxonomy in plan 2026-08-26-4. So this cannot validate
// against a fixed list the way density can, and the contract is narrower for
// it: store a non-empty string, return it, and refuse anything else rather
// than writing a value that would later resolve to nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LAST_BOARD_KEY, lastBoard, setLastBoard, onChange } from '../js/last-board.js';

const withStorage = (seed, fn) => {
  const store = { ...seed };
  const saved = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  try { return fn(store); }
  finally { if (saved === undefined) delete globalThis.localStorage; else globalThis.localStorage = saved; }
};

test('the key is namespaced to the app, like every other device preference', () => {
  assert.match(LAST_BOARD_KEY, /^forage\./);
});

test('no remembered board reads as null rather than throwing, with or without storage', () => {
  const saved = globalThis.localStorage;
  delete globalThis.localStorage;                       // node, private mode, blocked storage
  try {
    assert.equal(lastBoard(), null, 'no storage is not an error, it is no memory');
    setLastBoard('mut');                                // must not throw
  } finally {
    if (saved === undefined) delete globalThis.localStorage; else globalThis.localStorage = saved;
  }
  withStorage({}, () => assert.equal(lastBoard(), null, 'empty storage is also no memory'));
});

test('a board written by a previous session is read back — this is what "returning" means', () => {
  // Seeded directly, with no set() call in this session: the reload case.
  withStorage({ [LAST_BOARD_KEY]: 'whats-hot' }, () => {
    assert.equal(lastBoard(), 'whats-hot');
  });
});

test('setting round-trips, notifies, and reads THROUGH storage rather than caching', () => {
  withStorage({}, (store) => {
    const seen = [];
    const off = onChange((v) => seen.push(v));
    try {
      setLastBoard('mut');
      assert.equal(lastBoard(), 'mut');
      assert.deepEqual(seen, ['mut'], 'a listener hears the change');
      // Another tab writes; this one must see it on the next read.
      store[LAST_BOARD_KEY] = 'tag-harvest';
      assert.equal(lastBoard(), 'tag-harvest', 'reads storage, not a module variable');
    } finally { off(); }
  });
});

test('any board id is storable — a rung, a feed slug, a hashtag are all boards', () => {
  for (const id of ['me', 'mut', 'fol', 'hop', 'world', 'whats-hot', 'tag-harvest']) {
    withStorage({}, () => {
      setLastBoard(id);
      assert.equal(lastBoard(), id, `${id} round-trips`);
    });
  }
});

test('junk is refused rather than written, and never clobbers a good value', () => {
  withStorage({ [LAST_BOARD_KEY]: 'mut' }, () => {
    for (const junk of ['', '   ', null, undefined, 42, {}, []]) {
      setLastBoard(junk);
      assert.equal(lastBoard(), 'mut', `${JSON.stringify(junk)} left the remembered board alone`);
    }
  });
});

// ---- V5: the landing rule ----
//
// Where `/` goes, as one pure function, because the interesting part is the
// THREE cases and not the storage. Owner's rule (plan 2026-08-26-4, Revision
// 2): a guest gets the directory; a returning reader gets the board they left;
// a brand-new account gets Following.
//
// That last case read 'fol' — the ring rung — until 2026-09-03. It is a RENAME
// and not a new destination: /r/fol delegated straight to the timeline in one
// request, so a first sign-in has always landed on exactly this board. The
// rungs stopped being addresses when the ring became a display scope, which
// left the timeline to be named by its own slug.
import { landingBoard, boardPath, DIRECTORY, FIRST_TIME_BOARD } from '../js/last-board.js';

// What the page knows by a bare slug: the shipped boards, and Following once
// there is a session. Whether a slug is known is the lens's answer, handed in.
const registered = (slug) => ['whats-hot', 'following'].includes(slug);

test('a guest lands on the directory — they have no history worth remembering', () => {
  for (const stored of [null, 'whats-hot', '@bsky.app/whats-hot', 'm/home', 'trend-abc']) {
    assert.equal(landingBoard({ signedIn: false, stored, registered }), DIRECTORY,
      `even with ${stored} remembered from a previous session: signed out it has none of their context`);
  }
});

test('a returning reader lands on the board they left', () => {
  assert.equal(landingBoard({ signedIn: true, stored: 'following', registered }), 'following');
  assert.equal(landingBoard({ signedIn: true, stored: 'whats-hot', registered }), 'whats-hot',
    'a feed is a board too — the whole point of the taxonomy');
  assert.equal(landingBoard({ signedIn: true, stored: 'm/science', registered }), 'm/science',
    'a mix, and not Home, which is where a lost one would land too');
  assert.equal(landingBoard({ signedIn: true, stored: '@grower.test/gardentalk', registered }), '@grower.test/gardentalk',
    'a feed kept with its creator opens again whether or not this page has met it');
  assert.equal(landingBoard({ signedIn: true, stored: '@did:plc:trends/meadow1', registered }), '@did:plc:trends/meadow1');
});

// Owner, 2026-12-22: signing in landed on "Unknown feed". The stored board was
// half an address, and devices are already holding more of them: a trending
// topic's `trend-<id>`, and the bare id of any feed opened by its full address.
test('a board that cannot be opened again is no memory at all', () => {
  for (const stored of ['trend-dfcf36', 'gardentalk', '@grower.test', '@grower.test/', '@grower.test/a/b', 'x@grower.test/a', 'm/', 'm/a/b', '', '   ', null, 7]) {
    assert.equal(landingBoard({ signedIn: true, stored, registered }), FIRST_TIME_BOARD, JSON.stringify(stored));
  }
});

test('a first sign-in lands on Home — the mix of everything you subscribed to (plan 2026-09-08, D5)', () => {
  assert.equal(landingBoard({ signedIn: true, stored: null, registered }), 'm/home');
  assert.equal(FIRST_TIME_BOARD, 'm/home', 'a MIX id; no rung is addressable any more');
  assert.equal(landingBoard({ signedIn: true, stored: 'following', registered }), 'following',
    'and a returning reader still lands on the board they left');
});

test('a board id knows its path: a mix under /m/, anything else under /f/', () => {
  assert.equal(boardPath('m/home'), '/m/home');
  assert.equal(boardPath('m/weekend-reads'), '/m/weekend-reads');
  assert.equal(boardPath('following'), '/f/following');
  assert.equal(boardPath('whats-hot'), '/f/whats-hot');
  assert.equal(boardPath('@bsky.app/whats-hot'), '/f/@bsky.app/whats-hot', 'and a feed kept with its creator under its shareable address');
});

test('the directory is a named destination, not an empty string masquerading as one', () => {
  assert.equal(typeof DIRECTORY, 'string');
  assert.ok(DIRECTORY.length > 0);
});
