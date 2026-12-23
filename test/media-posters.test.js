// The media-posters register (plan 2026-09-14-plan-clips, Phase 1, § B bound 2):
// who has answered a reel with a frame before, per type, on this device — so
// the next cold wave asks known posters first. Device-local, a hint only:
// nothing here decides who is IN a scope, only who is asked first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KEY, known, remember, clear } from '../js/media-posters.js';

function withStorage(seed = {}, fn) {
  const store = { ...seed };
  const saved = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  try { return fn(store); } finally { if (saved === undefined) delete globalThis.localStorage; else globalThis.localStorage = saved; }
}

test('the key, and nothing known on a fresh device', () => {
  assert.equal(KEY, 'forage.media-posters');
  withStorage({}, () => { assert.deepEqual([...known('video')], []); assert.deepEqual([...known('photo')], []); });
});

test('remembering posters per type; the other type is untouched; a second remember adds', () => {
  withStorage({}, (store) => {
    remember('video', ['did:plc:a', 'did:plc:b']);
    remember('video', ['did:plc:b', 'did:plc:c']);
    remember('photo', ['did:plc:z']);
    assert.deepEqual([...known('video')].sort(), ['did:plc:a', 'did:plc:b', 'did:plc:c']);
    assert.deepEqual([...known('photo')], ['did:plc:z']);
    assert.ok(store[KEY].includes('did:plc:a'));
  });
});

test('a corrupt store reads as nothing known, and the next remember heals it', () => {
  withStorage({ [KEY]: '{not json' }, () => {
    assert.deepEqual([...known('video')], []);
    remember('video', ['did:plc:a']);
    assert.deepEqual([...known('video')], ['did:plc:a']);
  });
});

test('the register is bounded: the newest 500 per type survive', () => {
  withStorage({}, () => {
    remember('video', Array.from({ length: 600 }, (_, i) => `did:plc:n${i}`));
    assert.equal(known('video').size, 500);
    assert.ok(known('video').has('did:plc:n599'));
    assert.ok(!known('video').has('did:plc:n0'));
  });
});

test('an unknown type refuses by name; clear forgets', () => {
  withStorage({}, () => {
    assert.throws(() => remember('shorts', ['x']), /shorts/);
    assert.throws(() => known('text'), /text/, 'nobody is asked for words');
    remember('video', ['did:plc:a']);
    clear();
    assert.deepEqual([...known('video')], []);
  });
});

test('what was kept for Clip and Gram is not read, and goes at the next write', () => {
  withStorage({ [KEY]: JSON.stringify({ clip: ['did:plc:old'], gram: ['did:plc:old'] }) }, (store) => {
    assert.deepEqual([[...known('video')], [...known('photo')]], [[], []]);
    remember('photo', ['did:plc:a']);
    assert.deepEqual(JSON.parse(store[KEY]), { photo: ['did:plc:a'] });
  });
});
