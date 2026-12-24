// A failing check stops the publish only because ci.yml's `deploy` job names every other job in `needs`. A job
// added later and not named there would go red and publish anyway.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const workflow = (name) => readFileSync(join(import.meta.dirname, '..', '.github/workflows', name), 'utf8');

/** Each job of a workflow, by name, as its text. */
function jobs(text) {
  const parts = text.slice(text.indexOf('\njobs:\n') + 7).split(/^ {2}([\w-]+):\n/m).slice(1);
  return Object.fromEntries(parts.flatMap((p, i) => (i % 2 ? [] : [[p, parts[i + 1]]])));
}

test('deploy waits for every other job of ci.yml', () => {
  const { deploy, ...checks } = jobs(workflow('ci.yml'));
  assert.ok(Object.keys(checks).length >= 5, `premise: the jobs were read (${Object.keys(checks)})`);
  assert.deepEqual(deploy.match(/^ {4}needs: \[(.*)\]$/m)[1].split(', ').sort(), Object.keys(checks).sort());
});

test('deploy has no condition that would let it run after a failure', () => {
  assert.equal(jobs(workflow('ci.yml')).deploy.match(/^ {4}if: (.*)$/m)[1], "github.ref == 'refs/heads/main'");
});

test('both workflows that write gh-pages take turns', () => {
  for (const [name, job] of [['ci.yml', 'deploy'], ['rollback.yml', 'rollback']]) {
    assert.match(jobs(workflow(name))[job], /concurrency:\n {6}group: gh-pages\b.*\n {6}cancel-in-progress: false\n {6}queue: max\n/, name);
  }
});

test('the weekly feed index starts ci.yml after its push, or it would never be published', () => {
  const harvest = workflow('feed-index.yml');
  assert.match(harvest, /git push origin HEAD:main; then gh workflow run ci\.yml --ref main/);
  assert.match(harvest, /actions: write/);
});
