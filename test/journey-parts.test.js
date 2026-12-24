// CI runs the browser journeys in parts, on separate machines (e2e/run.mjs). A part that is empty, or a
// journey in no part, would pass with nothing run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { partOf } from '../e2e/harness/parts.mjs';

const journeys = readdirSync(join(import.meta.dirname, '..', 'e2e')).filter((f) => f.endsWith('.workflow.mjs')).sort();

test('the parts together are every journey, each once', () => {
  for (const of of [1, 2, 3, 4]) {
    const parts = Array.from({ length: of }, (_, i) => partOf(journeys, `${i + 1}/${of}`));
    assert.deepEqual(parts.flat().sort(), journeys, `${of} parts`);
    assert.deepEqual(parts.filter((p) => p.length === 0), []);
  }
});

test('no part named is all of them', () => assert.deepEqual(partOf(journeys, undefined), journeys));

test('a part that cannot be is refused, not run as nothing', () => {
  for (const bad of ['0/3', '4/3', '1', 'one/3', '1/0', '', '1/999']) assert.throws(() => partOf(journeys, bad), /PART/, bad);
});
