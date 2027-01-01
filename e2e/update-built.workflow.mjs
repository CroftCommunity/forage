// The same updates for the published bundle (plan 2026-12-23-plan-publish-step-and-bundling): from today's site
// to the bundle, from one bundle to the next, and back to today's site. In each, GitHub's cache at some point
// hands out the page of the version before, which is what it does after a publish.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSite } from '../build/site.mjs';
import { EVERY_UPDATE, SHIPPED, runUpdates, sourceVersion } from './harness/updates.mjs';

const root = join(import.meta.dirname, '..');

/** A build that says its own name, with the script the app loads only when it is wanted: the sign-in client. */
async function builtVersion(dir, name) {
  const out = join(dir, name);
  const { version } = await buildSite({ root, out, commit: name, mark: name });
  const client = readdirSync(join(out, 'app')).find((f) => readFileSync(join(out, 'app', f), 'utf8').includes('BrowserOAuthClient') && !f.startsWith('main'));
  return { version: { cache: version, root: out }, only: `/app/${client}` };
}

export const servesItself = true;

export async function run() {
  const dir = mkdtempSync(join(tmpdir(), 'forage-updates-'));
  try {
    const [a, b, c] = await Promise.all(['A', 'B', 'C'].map((name) => builtVersion(dir, name)));
    const world = (name, [A, onlyA], [B, onlyB], C) => ({ name, versions: { A, B, C }, only: { A: onlyA, B: onlyB }, page: 'A' });
    const source = (name, worker) => [sourceVersion(name, worker), `/js/only-${name}.js`];
    const bundle = (v) => [v.version, v.only];
    const fromShipped = { ...world('from v101 to the bundle', source('A', SHIPPED), bundle(b), c.version), mixes: true };
    const fromSource = world('from the source to the bundle', source('A'), bundle(b), c.version);
    const between = world('from bundle to bundle', bundle(a), bundle(b), c.version);
    const back = world('back to the source', bundle(a), source('B'), sourceVersion('C'));
    await runUpdates([
      ...[fromShipped, fromSource, between, back].flatMap((w) => EVERY_UPDATE.map((name) => [w, name])),
      ...['the version line', 'back to an earlier version'].flatMap((name) => [fromSource, between].map((w) => [w, name])),
      [between, 'a second open asks for nothing it has'],
    ]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
