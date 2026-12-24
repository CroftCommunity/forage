// What happens to an installed copy of Forage when a new version is published (plan
// 2026-12-23-plan-publish-step-and-bundling, phase 1). Every case asks WHICH VERSION IS RUNNING. "The
// page is not blank" is not enough: a worker can store the old app under the new version's name.
//
//   1. reopened at once, and after the browser's short cache has expired: the new version
//   2. GitHub's cache hands out a page that is not this version's: the old version stays, then updates
//   3. a file fails to arrive: the same
//   4. a tab left open still finds a file it had not loaded yet
//   5. the version line in Settings names what is deployed and what is running
//   6. back to an earlier version: that one runs
//   7. reloaded faster than the files arrive: one refresh per file, not one per reload
//
// 1 to 4 also start from the worker as shipped up to v101, which is on people's devices now.
// UPDATE_ENGINES=chromium,webkit,firefox runs others; CI has Chromium.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import playwright from '@playwright/test';
import { fetchShim } from './harness/shim.mjs';
import { serveVersions } from './harness/versions.mjs';

const repo = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const SW = repo('sw.js');
const HANDLERS = SW.indexOf("self.addEventListener('install'");
const SHIPPED = SW.slice(0, SW.indexOf('const CACHE')) + SW.slice(SW.indexOf('const CACHE'), SW.indexOf('];', SW.indexOf('const SHELL')) + 2)
  + repo('e2e/harness/fixtures/sw-handlers-v101.js');

/** A version of the site that says its own name, and has one file no other version has. */
function version(name, worker = SW) {
  assert.ok(HANDLERS > 0);
  const page = repo('index.html').replace('<html', `<html data-page="${name}"`);
  return {
    '/index.html': page,
    '/404.html': page,
    '/sw.js': worker.replace(/const CACHE = '[^']+'/, `const CACHE = 'forage-v${name}'`).replace('const SHELL = [', `const SHELL = ['/js/only-${name}.js', `),
    '/js/main.js': `${repo('js/main.js')}\nwindow.__running = '${name}';\n`,
    [`/js/only-${name}.js`]: `export const from = '${name}';\n`,
  };
}
// How long the browser may keep a file: as Pages says, or cut short in the cases that wait for it to pass.
const PAGES_SECONDS = 600;
const SHORT_SECONDS = 3;
const shortCacheOver = () => pause((SHORT_SECONDS + 1) * 1000);

/** A page of the bundled app: it starts another file, which only that version has. */
const bundlePage = () => ({ '/index.html': repo('index.html').replace('/js/main.js', '/app/main-abc.js'), '/js/main.js': null });

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
/** The version running: its page and its start file, which must be of the same one. */
const running = (page) => page.evaluate(() => {
  const [html, script] = [document.documentElement.dataset.page, window.__running];
  return html === script ? script : `the page of ${html}, the start file of ${script}`;
});
const stored = (page) => page.evaluate(() => caches.keys());

async function reopen(page) {
  await page.reload();
  await page.waitForFunction(() => window.__running, null, { timeout: 5000 }).catch(() => {});
  return running(page);
}
async function until(page, what, test) {
  for (let i = 0; i < 100; i += 1) { if (test(await stored(page))) return; await pause(100); }
  assert.fail(`${what}: the caches are ${JSON.stringify(await stored(page))}`);
}
/** The new worker is in charge: only then is its version's cache complete. (Asked in a loop from here:
 *  `waitForFunction` takes the promise of an async function for a yes.) */
async function inCharge(page, name) {
  // the browser looks for a new version some seconds after a page opens; asking now only saves the wait
  await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update().catch(() => {}); });
  for (let i = 0; i < 150; i += 1) {
    const yes = await page.evaluate(async (n) => {
      const reg = await navigator.serviceWorker.getRegistration();
      return !reg.installing && !reg.waiting && reg.active?.state === 'activated' && (await caches.keys()).includes(`forage-v${n}`);
    }, name);
    if (yes) return;
    await pause(100);
  }
  assert.fail(`version ${name} never took over: the caches are ${JSON.stringify(await stored(page))}`);
}
/** An install was tried and given up on. */
async function refused(page) {
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    await reg.update().catch(() => {});
    for (let i = 0; i < 100 && reg.installing; i += 1) await new Promise((r) => setTimeout(r, 100));
  });
}

async function installed(engine, versions, first, kept) {
  const site = await serveVersions(versions, first, kept);
  const browser = await playwright[engine].launch();
  const context = await browser.newContext();
  await context.addInitScript(fetchShim());
  await context.addInitScript("try { localStorage.setItem('forage.mode', 'memory'); } catch {}");
  const page = await context.newPage();
  await page.goto(`${site.origin}/`);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await inCharge(page, first);
  assert.equal(await running(page), first, 'premise: the first version is installed and running');
  return { site, context, page, engine, close: async () => { await browser.close(); await site.close(); } };
}

// After a refused update. Today's worker refreshes its files one by one in the background, so the version
// on the device may already have the new start file. What matters is that the app runs.
const ON_DEVICE = /^(A|the page of A, the start file of B)$/;

const CASES = {
  async 'reopened at once'({ site, page }) {
    site.publish('B');
    await reopen(page);
    await inCharge(page, 'B');
    assert.equal(await reopen(page), 'B');
  },
  async 'reopened after the short cache'({ site, page }) {
    site.publish('B');
    await reopen(page);
    await inCharge(page, 'B');
    await shortCacheOver();
    assert.equal(await reopen(page), 'B');
    site.publish('C');
    await reopen(page);
    await inCharge(page, 'C');
    assert.equal(await reopen(page), 'C', 'and again');
    assert.deepEqual((await stored(page)).sort(), ['forage-vB', 'forage-vC'], 'the version before is kept, older ones are not');
  },
  async 'a page that is not this version\'s'({ site, page }) {
    site.edge.set('/index.html', 'bundle');
    site.publish('B');
    await reopen(page);
    await refused(page);
    await shortCacheOver();
    assert.match(await reopen(page), ON_DEVICE, 'the version on the device keeps working');
    assert.ok(!(await stored(page)).includes('forage-vB'), 'and nothing is left of the attempt');
    site.edge.clear();
    await reopen(page);
    await inCharge(page, 'B');
    assert.equal(await reopen(page), 'B', 'then it updates');
  },
  async 'a file that fails to arrive'({ site, page }) {
    site.broken.add('/js/only-B.js');
    site.publish('B');
    await reopen(page);
    await refused(page);
    await shortCacheOver();
    assert.match(await reopen(page), ON_DEVICE);
    assert.ok(!(await stored(page)).includes('forage-vB'), 'nothing is left of the attempt');
    site.broken.clear();
    await reopen(page);
    await inCharge(page, 'B');
    assert.equal(await reopen(page), 'B');
  },
  async 'a tab left open'({ site, context, page }) {
    const tab = await context.newPage();
    await tab.goto(`${site.origin}/`);
    await tab.waitForFunction(() => window.__running === 'A');
    site.publish('B');
    await reopen(page);
    await inCharge(page, 'B');
    await shortCacheOver();
    assert.equal(await tab.evaluate(async () => (await import('/js/only-A.js')).from), 'A', 'a file only the version before had');
    assert.equal(await reopen(tab), 'B');
  },
  async 'the version line'({ site, page }) {
    const line = () => page.evaluate(async () => { const v = await import('/js/version.js'); return [await v.deployedVersion(), await v.runningVersion()]; });
    assert.deepEqual(await line(), ['forage-vA', 'forage-vA']);
    site.publish('B');
    assert.deepEqual(await line(), ['forage-vB', 'forage-vA'], 'a new version is out, this one is running');
    await reopen(page);
    await inCharge(page, 'B');
    await reopen(page);
    assert.deepEqual(await line(), ['forage-vB', 'forage-vB'], 'with the version before still kept');
  },
  async 'back to an earlier version'({ site, page }) {
    for (const name of ['B', 'A']) {
      site.publish(name);
      await reopen(page);
      await until(page, `${name} is the newest cache`, (keys) => keys.at(-1) === `forage-v${name}`);
      await inCharge(page, name);
      assert.equal(await reopen(page), name);
    }
  },
  async 'reloaded faster than files arrive'({ site, context, page, engine }) {
    await shortCacheOver();
    let asked = 0;
    // only Chromium shows a worker's own requests
    context.on('request', (r) => { if (r.serviceWorker() && r.url().endsWith('/js/util.js')) asked += 1; });
    site.held.add('/js/util.js');
    for (let i = 0; i < 4; i += 1) assert.equal(await reopen(page), 'A', 'the app does not wait for a refresh');
    if (engine === 'chromium') assert.equal(asked, 1);
    site.release();
  },
};
const FROM_SHIPPED = ['reopened at once', 'reopened after the short cache', 'a page that is not this version\'s', 'a file that fails to arrive', 'a tab left open'];

export async function run() {
  const failures = [];
  const one = async (engine, from, name) => {
    const versions = { A: version('A', from), B: version('B'), C: version('C'), bundle: bundlePage() };
    const s = await installed(engine, versions, 'A', /shortCacheOver/.test(CASES[name].toString()) ? SHORT_SECONDS : PAGES_SECONDS);
    try { await CASES[name](s); } catch (e) { failures.push(`${engine}, ${from === SW ? 'from this worker' : 'from the worker of v101'}, ${name}: ${e.message}`); } finally { await s.close(); }
  };
  for (const engine of (process.env.UPDATE_ENGINES ?? 'chromium').split(',')) {
    const jobs = [...Object.keys(CASES).map((n) => [SW, n]), ...FROM_SHIPPED.map((n) => [SHIPPED, n])];
    while (jobs.length) await Promise.all(jobs.splice(0, 4).map(([from, n]) => one(engine, from, n)));
  }
  assert.deepEqual(failures, []);
}
