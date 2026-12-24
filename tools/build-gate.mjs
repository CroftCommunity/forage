// The build's own checks (plan 2026-12-23-plan-publish-step-and-bundling, phase 3). `npm run build-gate`.
// Not in `npm test`, which runs with nothing installed; this needs esbuild.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { buildSite } from '../build/site.mjs';
import { emblemSources, EMBLEM } from '../js/hero.js';
import { parseShellVersion } from '../js/version.js';

const root = join(import.meta.dirname, '..');
const tmp = mkdtempSync(join(tmpdir(), 'forage-build-'));
process.on('exit', () => rmSync(tmp, { recursive: true, force: true }));

const files = (dir) => readdirSync(dir, { recursive: true }).filter((f) => statSync(join(dir, f)).isFile()).sort();
const read = (dir, f) => readFileSync(join(dir, f), 'utf8');
const contents = (dir) => Object.fromEntries(files(dir).map((f) => [f, createHash('sha256').update(readFileSync(join(dir, f))).digest('hex')]));
const listOf = (dir) => JSON.parse(read(dir, 'sw.js').match(/const SHELL = (\[.*?\]);/s)[1]);
const versionOf = (dir) => parseShellVersion(read(dir, 'sw.js'));

const dist = join(tmp, 'dist');
const built = await buildSite({ root, out: dist, commit: 'abc1234' });

/** This checkout with some files changed, built. */
async function buildWith(name, changes) {
  const src = join(tmp, `src-${name}`);
  for (const f of ['js', 'css', 'skins', 'icons', 'assets', 'data', 'lexicons', 'scenarios', 'ledger', 'vendor', 'build', 'plans', 'index.html', 'client-metadata.json', 'manifest.webmanifest', 'tally-registry.json', 'CNAME', '.nojekyll', 'LICENSE']) cpSync(join(root, f), join(src, f), { recursive: true });
  for (const [f, change] of Object.entries(changes)) writeFileSync(join(src, f), change(read(src, f)));
  const out = join(tmp, `out-${name}`);
  await buildSite({ root: src, out, commit: 'abc1234' });
  return out;
}

test('what is published is this and nothing else', () => {
  const folders = [...new Set(files(dist).map((f) => (f.includes('/') ? `${f.split('/')[0]}/` : f)))].sort();
  assert.deepEqual(folders, ['.nojekyll', '404.html', 'CNAME', 'LICENSE', 'app/', 'assets/', 'client-metadata.json', 'css/', 'data/', 'icons/', 'index.html',
    'lexicons/', 'licenses.txt', 'manifest.webmanifest', 'skins/', 'sw.js', 'tally-registry.json', 'vendor/', 'version.json'].sort());
  assert.deepEqual(files(join(dist, 'data')), ['feed-index-meta.json', 'feed-index.json']);
  assert.deepEqual(files(join(dist, 'vendor')), ['hls.light.min.js', 'pds-walker/tally/panel.css']);
  assert.deepEqual(files(join(dist, 'app')).filter((f) => !/-[A-Z0-9]{8}\.js$/.test(f)), [], 'every script carries a fingerprint, and there are no source maps');
});

test('what other parties rely on is byte for byte the source', () => {
  // the sign-in client id is this file's address, and people's servers read it
  for (const f of ['client-metadata.json', 'tally-registry.json', 'manifest.webmanifest', 'CNAME', 'data/feed-index.json', 'data/feed-index-meta.json', 'vendor/hls.light.min.js']) {
    assert.ok(readFileSync(join(dist, f)).equals(readFileSync(join(root, f))), f);
  }
});

test('the page starts the bundle, and an unknown address gets the same page', () => {
  assert.equal(read(dist, '404.html'), read(dist, 'index.html'));
  const [, start] = read(dist, 'index.html').match(/<script type="module" src="\/([^"]+)"/);
  assert.match(start, /^app\/main-[A-Z0-9]{8}\.js$/);
  assert.ok(files(dist).includes(start));
  assert.ok(!read(dist, 'index.html').includes('/js/'), 'nothing on the page asks for a source file');
});

test('the worker\'s list: every file exists, none twice, every script and skin is in it', () => {
  const list = listOf(dist);
  assert.deepEqual(list.filter((u, i) => list.indexOf(u) !== i), []);
  assert.deepEqual(list.filter((u) => u !== '/' && !files(dist).includes(u.slice(1))), []);
  assert.ok(list.includes('/'));
  const must = files(dist).filter((f) => /^(app|css|skins)\//.test(f) || f.endsWith('panel.css') || f === 'manifest.webmanifest').map((f) => `/${f}`);
  assert.deepEqual(must.filter((u) => !list.includes(u)), []);
});

test('the front page\'s pictures are in the list, or it is the one thing that breaks offline', () => {
  assert.deepEqual([EMBLEM.src, ...emblemSources()].filter((u) => !listOf(dist).includes(u)), []);
});

test('a file the app asks for by address is published, and listed unless it is only fetched when wanted', () => {
  const later = ['/vendor/hls.light.min.js', '/data/feed-index.json', '/data/feed-index-meta.json', '/assets/banner-forum.jpg', '/icons/apple-touch-icon.png'];
  const text = ['index.html', ...files(join(dist, 'app')).map((f) => `app/${f}`)].map((f) => read(dist, f)).join('\n');
  const asked = [...new Set([...text.matchAll(/["'`](\/(?:app|js|css|skins|icons|assets|data|vendor|scenarios|ledger)\/[\w./-]+\.\w+)["'` ]/g)].map((m) => m[1]))];
  assert.ok(asked.length > 8, `premise: addresses were found (${asked.length})`);
  assert.deepEqual(asked.filter((u) => !files(dist).includes(u.slice(1))), []);
  assert.deepEqual(asked.filter((u) => !listOf(dist).includes(u) && !later.includes(u)), []);
});

test('the worker knows its own page', () => {
  const hash = createHash('sha256').update(readFileSync(join(dist, 'index.html'))).digest('hex');
  assert.equal(read(dist, 'sw.js').match(/const PAGE = '([0-9a-f]+)'/)[1], hash);
});

test('the version is one that installed copies can read, and version.json gives the commit too', () => {
  assert.match(versionOf(dist), /^forage-v[0-9a-f]{10}$/);
  assert.deepEqual(JSON.parse(read(dist, 'version.json')), { version: versionOf(dist), commit: 'abc1234' });
  assert.equal(built.version, versionOf(dist));
});

test('building twice gives the same bytes', async () => {
  const again = join(tmp, 'again');
  await buildSite({ root, out: again, commit: 'abc1234' });
  assert.deepEqual(contents(again), contents(dist));
});

test('the version changes with what a reader gets, and with nothing else', async () => {
  const [plan, script, style, page, worker, index] = await Promise.all([
    buildWith('plan', { 'plans/2026-12-23-plan-publish-step-and-bundling.md': (s) => `${s}\nmore\n` }),
    buildWith('script', { 'js/util.js': (s) => `${s}\nglobalThis.__x = 1;\n` }),
    buildWith('style', { 'css/app.css': (s) => `${s}\n.x { color: red }\n` }),
    buildWith('page', { 'index.html': (s) => s.replace('Find the good stuff.', 'Find it.') }),
    buildWith('worker', { 'build/worker.js': (s) => `${s}\n// more\n` }),
    buildWith('index', { 'data/feed-index-meta.json': (s) => `${s}\n` }),
  ]);
  assert.equal(versionOf(plan), versionOf(dist), 'a plan');
  assert.equal(versionOf(index), versionOf(dist), 'the weekly index, which is fetched when it is wanted');
  for (const [name, dir] of Object.entries({ script, style, page, worker })) assert.notEqual(versionOf(dir), versionOf(dist), name);
});

test('the notices of the code we ship go with it', () => {
  assert.match(read(dist, 'LICENSE'), /GNU AFFERO GENERAL PUBLIC LICENSE/);
  assert.match(read(dist, 'licenses.txt'), /oauth-client-browser/);
});

test('a page without its start file fails the build', async () => {
  await assert.rejects(buildWith('nostart', { 'index.html': (s) => s.replace('/js/main.js', '/js/other.js') }), /main\.js/);
});

test('the build with doors: each module the journeys reach into exists once, and is not in what is published', async () => {
  const out = join(tmp, 'doors');
  await buildSite({ root, out, commit: 'abc1234', doors: true });
  const doors = files(join(out, 'js'));
  assert.deepEqual(doors, ['board-cache.js', 'ring-scope.js', 'router.js', 'skins.js', 'store.js', 'substrates/lens.js', 'usage/app.js']);
  assert.equal(files(dist).filter((f) => f.startsWith('js/')).length, 0);
  // one copy: a string only that module has is in one script (read from the app's own name for its cache key)
  const scripts = files(join(out, 'app')).map((f) => read(out, `app/${f}`));
  for (const own of ['forage.ringexempt', 'forage.skin', 'forage.state']) assert.equal(scripts.filter((s) => s.includes(`"${own}"`)).length, 1, own);
});
