// board-cards decision 6: the right rail is optional — on by default, usable
// but less prominent; off, the content column stays 680 and centres. One
// device-local key; anything but the word 'off' is on (a corrupt value must
// never lose the reader their rail).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KEY, enabled, set, clear, apply } from '../js/rail.js';

const withStore = (fn) => {
  const map = new Map();
  globalThis.localStorage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
  try { return fn(map); } finally { delete globalThis.localStorage; }
};

test('6: on by default; only the word off turns it off', () => {
  withStore((map) => {
    assert.equal(KEY, 'forage.rail');
    assert.equal(enabled(), true);
    set(false); assert.equal(map.get('forage.rail'), 'off'); assert.equal(enabled(), false);
    set(true); assert.equal(map.get('forage.rail'), 'on'); assert.equal(enabled(), true);
    for (const junk of ['', 'no', 'false', '0', 'OFF ']) { map.set('forage.rail', junk); assert.equal(enabled(), true, JSON.stringify(junk)); }
    clear(); assert.equal(map.has('forage.rail'), false);
  });
});

test('6: apply writes the state onto the shell, so the stylesheet decides the tracks', () => {
  withStore(() => {
    const shell = { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } };
    globalThis.document = { querySelector: (sel) => (sel === '.shell' ? shell : null) };
    try {
      apply(); assert.equal(shell.attrs['data-rail'], 'on');
      set(false); apply(); assert.equal(shell.attrs['data-rail'], 'off');
    } finally { delete globalThis.document; }
  });
});

test('6: a storage that throws still yields a rail', () => {
  const boom = () => { throw new Error('denied'); };
  globalThis.localStorage = { getItem: boom, setItem: boom, removeItem: boom };
  try { assert.equal(enabled(), true); assert.doesNotThrow(() => set(false)); assert.doesNotThrow(() => clear()); }
  finally { delete globalThis.localStorage; }
});

// ---- feed-index Phase 4 (plan 2026-09-08): the rail as PANELS ----
// The word grows into an ordered list of panel ids; the shell still reads
// on|off; the legacy words keep their meaning; a corrupt value still yields
// the rail. Starter packs led it until 2026-12-22, when the owner took them off:
// the foot of a board is Trending.
import { PANELS, DEFAULT_PANELS, panels, setPanels, has, shellWord } from '../js/rail.js';

test('the panel vocabulary and the default order — the door, then trending', () => {
  withStore(() => {
    assert.deepEqual(PANELS.map((p) => p.id), ['signin', 'trending']);
    assert.deepEqual(DEFAULT_PANELS, ['signin', 'trending']);
    assert.deepEqual(panels(), DEFAULT_PANELS);
    assert.equal(enabled(), true);
  });
});

test('P4: the legacy words still mean what they meant — off is off, on is the default order', () => {
  withStore((map) => {
    map.set(KEY, 'off'); assert.equal(enabled(), false); assert.deepEqual(panels(), []);
    map.set(KEY, 'on'); assert.equal(enabled(), true); assert.deepEqual(panels(), DEFAULT_PANELS);
  });
});

test('P4: setPanels stores an ordered list; unknown ids are dropped; an empty list is off', () => {
  withStore(() => {
    setPanels(['trending', 'signin']); assert.deepEqual(panels(), ['trending', 'signin']); assert.equal(enabled(), true);
    setPanels(['trending', 'bogus']); assert.deepEqual(panels(), ['trending']);
    setPanels([]); assert.equal(enabled(), false); assert.deepEqual(panels(), []);
  });
});

test('P4: set(true|false) keeps working — off empties, on restores the default order', () => {
  withStore(() => {
    set(false); assert.equal(enabled(), false);
    set(true); assert.deepEqual(panels(), DEFAULT_PANELS);
  });
});

test('P4: a corrupt stored value reads as the default — never an empty rail by accident', () => {
  withStore((map) => {
    map.set(KEY, '{nonsense'); assert.equal(enabled(), true); assert.deepEqual(panels(), DEFAULT_PANELS);
    map.set(KEY, JSON.stringify({ panels: 'trending' })); assert.deepEqual(panels(), DEFAULT_PANELS);
  });
});

test('P4: has(id) answers for the views; the word written on the shell is on|off, unchanged', () => {
  withStore(() => {
    setPanels(['trending']); assert.equal(has('trending'), true); assert.equal(has('signin'), false); assert.equal(shellWord(), 'on');
    set(false); assert.equal(shellWord(), 'off');
  });
});

test('a device that remembers the retired panel keeps the rest of its choice, and is not left with an empty rail', () => {
  withStore((map) => {
    const stored = (v) => { map.set(KEY, typeof v === 'string' ? v : JSON.stringify({ panels: v })); return panels(); };
    assert.deepEqual(stored(['jumpstarts']), DEFAULT_PANELS, 'its one panel is gone: that is not the same as choosing none');
    assert.deepEqual(stored(['jumpstarts', 'trending']), ['trending']);
    assert.deepEqual(stored('off'), [], 'off stays off');
    assert.deepEqual(stored([]), [], 'and so does an empty list');
  });
});

test('a corrupt value is reported once, with what it was; an ordinary one never', () => {
  withStore((map) => {
    const said = []; const warn = console.warn; console.warn = (m) => said.push(m);
    try {
      panels();
      for (const fine of ['', 'on', 'off', '{"panels":["trending"]}']) { map.set(KEY, fine); panels(); }
      assert.deepEqual(said, []);
      map.set(KEY, '{broken'); panels(); panels();
      assert.equal(said.length, 1);
      assert.match(said[0], /"\{broken"/);
      setPanels(['bogus']); assert.equal(map.get(KEY), 'off', 'an unknown panel is not stored');
    } finally { console.warn = warn; }
  });
});
