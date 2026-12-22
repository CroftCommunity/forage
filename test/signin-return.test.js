// The page a reader was on when they pressed Sign in (js/signin-return.js).
//
// Signing in leaves for another origin and comes back to `/` — the redirect
// address is the origin root and nothing else — so without a note the reader
// lands on the landing rule's board and not where they were (owner, 2026-12-22:
// sign in from Trending came back to "Unknown feed").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KEY, MAX_AGE_MS, remember, take } from '../js/signin-return.js';

const T0 = Date.UTC(2026, 11, 22, 18, 0, 0);

// Every case gets a store of its own, and the words a refusal says to the console.
function visit(fn, { storage } = {}) {
  const kept = new Map();
  const own = storage || {
    getItem: (k) => (kept.has(k) ? kept.get(k) : null),
    setItem: (k, v) => kept.set(k, String(v)),
    removeItem: (k) => kept.delete(k),
  };
  const before = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const realWarn = console.warn;
  const warned = [];
  console.warn = (...args) => warned.push(args.join(' '));
  Object.defineProperty(globalThis, 'sessionStorage', { value: own, configurable: true, writable: true });
  try { return fn({ kept, warned }); }
  finally {
    console.warn = realWarn;
    if (before) Object.defineProperty(globalThis, 'sessionStorage', before); else delete globalThis.sessionStorage;
  }
}

test('the page left is given back once, and only once', () => visit(() => {
  remember('/trending', T0);
  assert.equal(take(T0 + 1000), '/trending');
  assert.equal(take(T0 + 1000), null, 'a second read has nothing: it is a note for one return, not a preference');
}));

test('a path keeps its query — a thread IS its query', () => visit(() => {
  const thread = '/p?uri=at%3A%2F%2Fdid%3Aplc%3Aa%2Fapp.bsky.feed.post%2F3k';
  remember(thread, T0);
  assert.equal(take(T0), thread);
}));

const ELSEWHERE = ['//evil.example', '//[', 'https://evil.example/x', 'javascript:alert(1)', '/\\evil.example', '/\t/evil.example', 'trending', '', null, undefined, 7];

test('only a path on this site is ever remembered', () => {
  for (const bad of ELSEWHERE) {
    visit(({ kept, warned }) => {
      remember(bad, T0);
      assert.equal(kept.size, 0, `${JSON.stringify(bad)} is not written`);
      assert.equal(warned.length, 1, `${JSON.stringify(bad)} is refused in words, once`);
      assert.match(warned[0], /^forage: /);
      assert.equal(take(T0), null);
    });
  }
});

test('and a stored value is checked again on the way out — storage is not trusted', () => {
  for (const bad of ELSEWHERE) {
    visit(({ kept, warned }) => {
      kept.set(KEY, JSON.stringify({ path: bad, at: T0 }));
      assert.equal(take(T0), null, `${JSON.stringify(bad)} never becomes a destination`);
      assert.equal(kept.size, 0, 'and it is gone');
      assert.equal(warned.length, 1);
    });
  }
});

test('a refused page also clears an older note, which is not the page being left', () => visit(() => {
  remember('/trending', T0);
  remember('//evil.example', T0);
  assert.equal(take(T0), null);
}));

test('leaving from / leaves no note: / is the landing rule, not a page to return to', () => visit(({ warned }) => {
  remember('/trending', T0);
  remember('/', T0);
  assert.equal(take(T0), null);
  assert.deepEqual(warned, [], 'and that is ordinary, not a refusal');
}));

test('a note is good for fifteen minutes', () => {
  assert.equal(MAX_AGE_MS, 15 * 60_000);
  const after = (ms) => visit(() => { remember('/trending', T0); return take(T0 + ms); });
  assert.equal(after(14 * 60_000 + 59_000), '/trending', '14:59');
  assert.equal(after(15 * 60_000), '/trending', '15:00 exactly');
  assert.equal(after(15 * 60_000 + 1000), null, '15:01');
  assert.equal(after(-1000), null, 'a note from the future is a changed clock, not a fresh note');
});

test('a value this module did not write reads as nothing', () => {
  for (const raw of ['not json', 'null', '"/trending"', '{"path":"/trending"}', '{"path":"/trending","at":"soon"}']) {
    visit(({ kept }) => { kept.set(KEY, raw); assert.equal(take(T0), null, raw); });
  }
});

test('storage that throws is no memory, never an error', () => {
  const boom = () => { throw new Error('private mode'); };
  visit(() => {
    assert.doesNotThrow(() => remember('/trending', T0));
    assert.equal(take(T0), null);
  }, { storage: { getItem: boom, setItem: boom, removeItem: boom } });
});
