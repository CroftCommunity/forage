// Entry ids outlive a load: the browser keeps history.state across a reload. Two loads that
// both hand out e1, e2 make the first link after a reload look like the page it left.
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('two loads of the router never hand out the same entry id', async () => {
  const one = await import('../js/router.js?load=1'); const two = await import('../js/router.js?load=2');
  const ids = [1, 2, 3].flatMap(() => [one.nextEntryKey(), two.nextEntryKey()]);
  assert.equal(new Set(ids).size, 6, ids.join(' '));
});
