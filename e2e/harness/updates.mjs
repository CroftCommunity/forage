// The update cases, for any two versions of the site: the source as Pages serves it today, the bundle, or one
// after the other. Used by e2e/update.workflow.mjs and e2e/update-built.workflow.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import playwright from '@playwright/test';
import { fetchShim } from './shim.mjs';
import { serveVersions } from './versions.mjs';

const repo = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const SW = repo('sw.js');
const LIST_END = SW.indexOf('];', SW.indexOf('const SHELL')) + 2;
/** The worker as shipped up to v101: people's devices run it until their next update. */
export const SHIPPED = SW.slice(0, LIST_END) + repo('e2e/harness/fixtures/sw-handlers-v101.js');

/** A version of the source, as Pages serves it: it says its own name, and has one file no other version has. */
export function sourceVersion(name, worker = SW) {
  const page = repo('index.html').replace('<html', `<html data-page="${name}"`);
  return {
    cache: `forage-v${name}`,
    files: {
      '/index.html': page,
      '/404.html': page,
      '/sw.js': worker.replace(/const CACHE = '[^']+'/, `const CACHE = 'forage-v${name}'`).replace('const SHELL = [', `const SHELL = ['/js/only-${name}.js', `),
      '/js/main.js': `${repo('js/main.js')}\nwindow.__running = '${name}';\n`,
      [`/js/only-${name}.js`]: `export const from = '${name}';\n`,
    },
  };
}

// How long the browser may keep a file: as Pages says, or cut short in the cases that wait for it to pass.
const PAGES_SECONDS = 600;
const SHORT_SECONDS = 3;
const shortCacheOver = () => pause((SHORT_SECONDS + 1) * 1000);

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
async function inCharge({ site, page }, name) {
  // the browser looks for a new version some seconds after a page opens; asking now only saves the wait
  await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update().catch(() => {}); });
  for (let i = 0; i < 150; i += 1) {
    const yes = await page.evaluate(async (n) => {
      const reg = await navigator.serviceWorker.getRegistration();
      return !reg.installing && !reg.waiting && reg.active?.state === 'activated' && (await caches.keys()).includes(n);
    }, site.cache(name));
    if (yes) return;
    await pause(100);
  }
  assert.fail(`version ${name} (${site.cache(name)}) never took over: the caches are ${JSON.stringify(await stored(page))}`);
}
/** An install was tried and given up on. */
async function refused(page) {
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    await reg.update().catch(() => {});
    for (let i = 0; i < 100 && reg.installing; i += 1) await new Promise((r) => setTimeout(r, 100));
  });
}

async function installed(engine, { versions, only, page: wrongPage }, first, kept) {
  const site = { ...await serveVersions(versions, first, kept), only, wrongPage, cache: (name) => versions[name].cache };
  const browser = await playwright[engine].launch();
  const context = await browser.newContext();
  await context.addInitScript(fetchShim());
  await context.addInitScript("try { localStorage.setItem('forage.mode', 'memory'); } catch {}");
  const page = await context.newPage();
  await page.goto(`${site.origin}/`);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await inCharge({ site, page }, first);
  assert.equal(await running(page), first, 'premise: the first version is installed and running');
  return { site, context, page, engine, close: async () => { await browser.close(); await site.close(); } };
}

// After a refused update. Today's worker refreshes its files one by one in the background, so the version
// on the device may already have the new start file. What matters is that the app runs.
const ON_DEVICE = /^(A|the page of A, the start file of B)$/;

export const CASES = {
  async 'reopened at once'(s) {
    const { site, page } = s;
    site.publish('B');
    await reopen(page);
    await inCharge(s, 'B');
    assert.equal(await reopen(page), 'B');
  },
  async 'reopened after the short cache'(s) {
    const { site, page } = s;
    site.publish('B');
    await reopen(page);
    await inCharge(s, 'B');
    await shortCacheOver();
    assert.equal(await reopen(page), 'B');
    site.publish('C');
    await reopen(page);
    await inCharge(s, 'C');
    assert.equal(await reopen(page), 'C', 'and again');
    assert.deepEqual((await stored(page)).sort(), [site.cache('B'), site.cache('C')].sort(), 'the version before is kept, older ones are not');
  },
  async 'a page that is not this version\'s'(s) {
    const { site, page } = s;
    site.edge.set('/index.html', site.wrongPage);
    site.publish('B');
    await reopen(page);
    await refused(page);
    await shortCacheOver();
    const now = await reopen(page);
    assert.match(now, ON_DEVICE, `the version on the device keeps working, not: ${now}`);
    assert.ok(!(await stored(page)).includes(site.cache('B')), 'and nothing is left of the attempt');
    site.edge.clear();
    await reopen(page);
    await inCharge(s, 'B');
    assert.equal(await reopen(page), 'B', 'then it updates');
  },
  async 'a file that fails to arrive'(s) {
    const { site, page } = s;
    site.broken.add(site.only.B);
    site.publish('B');
    await reopen(page);
    await refused(page);
    await shortCacheOver();
    assert.match(await reopen(page), ON_DEVICE);
    assert.ok(!(await stored(page)).includes(site.cache('B')), 'nothing is left of the attempt');
    site.broken.clear();
    await reopen(page);
    await inCharge(s, 'B');
    assert.equal(await reopen(page), 'B');
  },
  async 'a tab left open'(s) {
    const { site, context, page } = s;
    const tab = await context.newPage();
    await tab.goto(`${site.origin}/`);
    await tab.waitForFunction(() => window.__running === 'A');
    site.publish('B');
    await reopen(page);
    await inCharge(s, 'B');
    await shortCacheOver();
    await tab.evaluate(async (url) => { await import(url); }, site.only.A); // a file only the version before had
    assert.equal(await reopen(tab), 'B');
  },
  async 'the version line'(s) {
    const { site, page } = s;
    const line = async () => {
      await page.evaluate(() => window.dispatchEvent(new PopStateEvent('popstate'))); // drawn again, not loaded again
      await page.waitForSelector('[data-version]:not([data-version="pending"])');
      return page.locator('[data-version]').textContent();
    };
    const [a, b] = [site.cache('A'), site.cache('B')];
    await page.goto(`${site.origin}/settings`);
    assert.equal(await line(), `${a} (current)`);
    site.publish('B');
    assert.equal(await line(), `running ${a}, but ${b} is deployed — reload to updateReload now`, 'with its button');
    await reopen(page);
    await inCharge(s, 'B');
    await reopen(page);
    assert.equal(await line(), `${b} (current)`, 'with the version before still kept');
  },
  async 'back to an earlier version'(s) {
    const { site, page } = s;
    for (const name of ['B', 'A']) {
      site.publish(name);
      await reopen(page);
      await until(page, `${name} is the newest cache`, (keys) => keys.at(-1) === site.cache(name));
      await inCharge(s, name);
      assert.equal(await reopen(page), name);
    }
  },
  async 'reloaded faster than files arrive'(s) {
    const { site, context, page, engine } = s;
    await shortCacheOver();
    let asked = 0;
    // only Chromium shows a worker's own requests
    context.on('request', (r) => { if (r.serviceWorker() && r.url().endsWith('/js/util.js')) asked += 1; });
    site.held.add('/js/util.js');
    for (let i = 0; i < 4; i += 1) assert.equal(await reopen(page), 'A', 'the app does not wait for a refresh');
    if (engine === 'chromium') assert.equal(asked, 1);
    site.release();
  },
  async 'a second open asks for nothing it has'(s) {
    const { context, page, engine } = s;
    await shortCacheOver();
    const asked = [];
    context.on('request', (r) => { if (r.serviceWorker()) asked.push(new URL(r.url()).pathname); });
    assert.equal(await reopen(page), 'A');
    await pause(1000);
    if (engine === 'chromium') assert.deepEqual(asked.filter((u) => !u.startsWith('/data/') && u !== '/sw.js'), []);
  },
};
export const EVERY_UPDATE = ['reopened at once', 'reopened after the short cache', 'a page that is not this version\'s', 'a file that fails to arrive', 'a tab left open'];

/** Runs [world, case] pairs, four at a time, and reports every failure. A world: { name, versions: { A, B, C },
 *  only: { A, B }, page }, where `only` names a file no other version has, and `page` the version whose page
 *  GitHub's cache hands out by mistake. */
export async function runUpdates(pairs) {
  const failures = [];
  const one = async (engine, world, name) => {
    const s = await installed(engine, world, 'A', /shortCacheOver/.test(CASES[name].toString()) ? SHORT_SECONDS : PAGES_SECONDS);
    try { await CASES[name](s); } catch (e) { failures.push(`${engine}, ${world.name}, ${name}: ${e.message}`); } finally { await s.close(); }
  };
  for (const engine of (process.env.UPDATE_ENGINES ?? 'chromium').split(',')) {
    const jobs = [...pairs];
    while (jobs.length) await Promise.all(jobs.splice(0, 4).map(([world, name]) => one(engine, world, name)));
  }
  assert.deepEqual(failures, []);
}
