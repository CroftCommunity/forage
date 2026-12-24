// What a publish keeps of the one before it, and when it does not publish at all (build/published.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filesToKeep, isOlder } from '../build/published.mjs';

const DAY = 24 * 60 * 60 * 1000;
const now = Date.parse('2027-01-10T12:00:00Z');
const ago = (days) => new Date(now - days * DAY).toISOString();
const plan = (over = {}) => filesToKeep({ published: [], built: ['index.html', 'app/main-NEW.js'], ledger: {}, now, ...over });

test('a file the new build no longer has is kept, from today on', () => {
  assert.deepEqual(plan({ published: ['index.html', 'app/main-OLD.js'] }), { 'app/main-OLD.js': ago(0) });
});

test('it stays seven days after it was REPLACED, however long it was live before', () => {
  const ledger = { 'app/a.js': ago(6.9), 'app/b.js': ago(7.1) };
  assert.deepEqual(plan({ published: ['app/a.js', 'app/b.js'], ledger }), { 'app/a.js': ago(6.9) });
});

test('a file that is back in the build starts over the next time it is replaced', () => {
  assert.deepEqual(plan({ published: ['app/main-NEW.js'], ledger: { 'app/main-NEW.js': ago(3) } }), {});
});

test('a file in the ledger that is not there any more is forgotten', () => {
  assert.deepEqual(plan({ ledger: { 'app/gone.js': ago(1) } }), {});
});

test('the ledger itself, and previews, are not kept files', () => {
  assert.deepEqual(plan({ published: ['published.json', 'pr-preview/pr-1/index.html'] }), {});
});

test('a date that cannot be read stops the publish', () => {
  assert.throws(() => plan({ published: ['app/a.js'], ledger: { 'app/a.js': 'soon' } }), /app\/a\.js/);
});

test('a commit is older when what is published was built after it', () => {
  const ancestors = { newer: ['older', 'oldest'], older: ['oldest'], oldest: [] };
  const isAncestor = (a, b) => a === b || ancestors[b].includes(a); // as git says it
  assert.equal(isOlder({ commit: 'older', published: 'newer', isAncestor }), true);
  assert.equal(isOlder({ commit: 'newer', published: 'older', isAncestor }), false);
  assert.equal(isOlder({ commit: 'newer', published: 'newer', isAncestor }), false, 'the same commit again is harmless');
  assert.equal(isOlder({ commit: 'newer', published: null, isAncestor }), false, 'nothing is published yet');
});
