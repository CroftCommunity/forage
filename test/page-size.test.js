// How many posts More adds (owner, 2026-12-22: "10, 25 or 50, mine to choose").
// Device-local like the card size; it never reaches the Bluesky account.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KEY, CHOICES, active, set } from '../js/page-size.js';

const withStore = (fn) => {
  const map = new Map();
  globalThis.localStorage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
  try { return fn(map); } finally { delete globalThis.localStorage; }
};

const listening = (fn) => {
  const warned = [];
  const orig = console.warn;
  console.warn = (...a) => warned.push(a.join(' '));
  try { fn(); } finally { console.warn = orig; }
  return warned;
};

test('nothing chosen is 25', () => withStore(() => {
  assert.deepEqual(CHOICES, [10, 25, 50]);
  assert.deepEqual(listening(() => assert.equal(active(), 25)), [], 'absence is not a mistake');
}));

test('each choice persists and reads back', () => {
  for (const n of [10, 25, 50]) {
    withStore((map) => {
      set(n);
      assert.equal(map.get('forage.pagesize'), String(n));
      assert.equal(KEY, 'forage.pagesize');
      assert.equal(active(), n);
    });
  }
});

test('anything else is refused by name, and nothing is written', () => withStore((map) => {
  for (const bad of [30, '25', 0, null, NaN]) assert.throws(() => set(bad), /page size must be 10, 25 or 50/, String(bad));
  assert.equal(map.size, 0);
}));

test('a stored value that is not a choice reads as 25, and is said once with the raw value', () => withStore((map) => {
  const warned = listening(() => {
    for (const junk of ['30', 'many', ' 25']) {
      map.set('forage.pagesize', junk);
      assert.equal(active(), 25, junk);
      assert.equal(active(), 25, junk);
    }
  });
  assert.equal(warned.length, 3, JSON.stringify(warned));
  assert.ok(warned.every((w) => w.startsWith('forage: page size ')));
  assert.ok(warned[1].includes('"many"'));
}));

test('storage that throws (private mode) reads as 25 and never breaks a board', () => {
  const boom = () => { throw new Error('denied'); };
  globalThis.localStorage = { getItem: boom, setItem: boom };
  try {
    assert.equal(active(), 25);
    assert.doesNotThrow(() => set(10));
  } finally { delete globalThis.localStorage; }
});
