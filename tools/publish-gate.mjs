// The publish steps against a real git remote, as ci.yml and rollback.yml run them: tools/prepare-publish.mjs,
// then croft-pwa's pages-deploy.sh. Part of `npm run build-gate`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const root = join(import.meta.dirname, '..');
const DEPLOY = join(root, 'node_modules/croft-pwa/scripts/pages-deploy.sh');
const PREPARE = join(root, 'tools/prepare-publish.mjs');

/** An empty remote and a clone of it with one commit on main, and the steps to publish from there. */
function site(t) {
  const dir = mkdtempSync(join(tmpdir(), 'forage-publish-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const work = join(dir, 'work');
  const env = { ...process.env, RUNNER_TEMP: join(dir, 'tmp'), GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.org', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.org' };
  mkdirSync(env.RUNNER_TEMP);
  const at = (cwd, cmd, ...args) => execFileSync(cmd, args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  at(dir, 'git', 'init', '-q', '--bare', '-b', 'main', 'origin.git');
  at(dir, 'git', 'clone', '-q', 'origin.git', 'work');
  const git = (...args) => at(work, 'git', ...args);
  const merge = (name) => { git('commit', '-q', '--allow-empty', '-m', name); git('push', '-q', 'origin', 'HEAD:main'); return git('rev-parse', 'HEAD'); };
  const write = (file, text) => { mkdirSync(dirname(join(work, file)), { recursive: true }); writeFileSync(join(work, file), text); };
  const publish = (commit, files) => {
    rmSync(join(work, 'dist'), { recursive: true, force: true });
    for (const [f, text] of Object.entries({ ...files, 'version.json': JSON.stringify({ version: 'v', commit }) })) write(`dist/${f}`, text);
    const said = at(work, 'node', PREPARE);
    if (/^publish: yes/m.test(said)) at(work, 'bash', DEPLOY, 'root', 'dist', `deploy ${commit}`);
    return said;
  };
  const live = () => { git('fetch', '-q', 'origin', 'gh-pages:refs/remotes/origin/gh-pages'); return git('ls-tree', '-r', '--name-only', 'origin/gh-pages').split('\n'); };
  const show = (file) => git('show', `origin/gh-pages:${file}`);
  return { at, work, git, merge, publish, live, show, write };
}

test('the first publish, with no gh-pages yet; then the next keeps the files it replaces', (t) => {
  const s = site(t);
  s.publish(s.merge('a'), { 'index.html': 'A', '.nojekyll': '', 'app/main-A.js': 'a' });
  assert.deepEqual(s.live(), ['.nojekyll', 'app/main-A.js', 'index.html', 'published.json', 'version.json']);
  s.publish(s.merge('b'), { 'index.html': 'B', '.nojekyll': '', 'app/main-B.js': 'b' });
  assert.deepEqual(s.live(), ['.nojekyll', 'app/main-A.js', 'app/main-B.js', 'index.html', 'published.json', 'version.json']);
  assert.equal(s.show('app/main-A.js'), 'a');
  assert.deepEqual(Object.keys(JSON.parse(s.show('published.json'))), ['app/main-A.js']);
});

test('an older merge that finishes later does not replace a newer one', (t) => {
  const s = site(t);
  const [a, b] = [s.merge('a'), s.merge('b')];
  s.publish(b, { 'index.html': 'B' });
  assert.match(s.publish(a, { 'index.html': 'A' }), /^publish: no/m);
  s.live();
  assert.equal(s.show('index.html'), 'B');
  assert.match(s.publish(s.merge('c'), { 'index.html': 'C' }), /^publish: yes/m);
});

test('a rollback publishes an earlier version again, and the next merge publishes over it', (t) => {
  const s = site(t);
  s.publish(s.merge('a'), { 'index.html': 'A', 'app/main-A.js': 'a' });
  s.live();
  const good = s.git('rev-parse', 'origin/gh-pages');
  s.publish(s.merge('b'), { 'index.html': 'B', 'app/main-B.js': 'b' });
  const said = s.at(s.work, 'node', PREPARE, '--rollback-to', good);
  assert.match(said, /^publish: yes/m);
  s.at(s.work, 'bash', DEPLOY, 'root', 'dist', 'rollback');
  assert.deepEqual(s.live(), ['app/main-A.js', 'app/main-B.js', 'index.html', 'published.json', 'version.json']);
  assert.equal(s.show('index.html'), 'A');
  assert.deepEqual(Object.keys(JSON.parse(s.show('published.json'))), ['app/main-B.js'], 'the bad one\'s files stay for tabs that run it');
  assert.match(s.publish(s.merge('c'), { 'index.html': 'C' }), /^publish: yes/m);
});

test('a version that carried older files over is rolled back to without making them its own', (t) => {
  const s = site(t);
  s.publish(s.merge('a'), { 'index.html': 'A', 'app/main-A.js': 'a' });
  s.publish(s.merge('b'), { 'index.html': 'B', 'app/main-B.js': 'b' });
  s.live();
  const [b, since] = [s.git('rev-parse', 'origin/gh-pages'), JSON.parse(s.show('published.json'))['app/main-A.js']];
  s.publish(s.merge('c'), { 'index.html': 'C', 'app/main-C.js': 'c' });
  s.at(s.work, 'node', PREPARE, '--rollback-to', b);
  s.at(s.work, 'bash', DEPLOY, 'root', 'dist', 'rollback');
  s.live();
  const ledger = JSON.parse(s.show('published.json'));
  assert.deepEqual(Object.keys(ledger).sort(), ['app/main-A.js', 'app/main-C.js']);
  assert.equal(ledger['app/main-A.js'], since, 'and still from the day it was replaced');
});

test('a rollback to something that was never published is refused', (t) => {
  const s = site(t);
  const a = s.merge('a');
  s.publish(a, { 'index.html': 'A' });
  assert.throws(() => s.at(s.work, 'node', PREPARE, '--rollback-to', a), /Error: \w+ is not a commit of gh-pages/);
});

test('a dist without its version is refused', (t) => {
  const s = site(t);
  s.merge('a');
  s.write('dist/index.html', 'A');
  assert.throws(() => s.at(s.work, 'node', PREPARE), /version\.json/);
  assert.equal(existsSync(join(s.work, 'dist/published.json')), false);
});
