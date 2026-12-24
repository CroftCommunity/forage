// When a page stops loading, the harness says where the request stopped. A rare stall on the
// harness's own server (first seen 2026-08-26) has outlived every attempt to repeat it, so what
// it leaves behind is all there is to go on: run 51393598932 named four files and no more.
import assert from 'node:assert/strict';
import { scenario, diagnoseLive } from './harness/scenario.mjs';

export async function run() {
  const s = await scenario('seeded', { doors: true });
  try {
    await s.page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await s.page.context().route('**/js/router.js?stuck', () => {}); // taken, and never answered
    await s.page.evaluate(() => { import('/js/router.js?stuck').catch(() => {}); }); // a module, as in that run: window.fetch is the shim's
    await s.page.waitForTimeout(300);
    const said = await diagnoseLive();
    const line = said.split('\n').find((l) => l.includes('/js/router.js?stuck'));
    assert.ok(line, `the stuck request is named:\n${said}`);
    assert.match(line, /asked by the worker, waiting \d+ ms, no answer began/, 'whose request, for how long, and whether an answer began');
    assert.match(line, /server: never asked/, 'it stopped before the server');
    assert.match(line, /worker's cache: (has it|no copy)/, 'whether the worker had it to give');
    assert.match(line, /asked again: (arrived|no answer)/, 'whether asking again gets through');
    assert.match(said, /3 s later: still waiting for 1/, 'and whether it was slow or stuck');
  } finally { await s.close().catch(() => {}); }

  // a page with nothing outstanding is not made to look stuck
  const ok = await scenario('seeded');
  try {
    await ok.page.waitForLoadState('networkidle');
    assert.match(await diagnoseLive(), /outstanding requests \(0\)/);
  } finally { await ok.close(); }
}
