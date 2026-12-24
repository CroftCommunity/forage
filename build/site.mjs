// The published site: the app as a few fingerprinted scripts, and the files beside it.
// Plan: plans/2026-12-23-plan-publish-step-and-bundling.md. Checks: tools/build-gate.mjs.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { bundle } from './bundle.mjs';

const START = '/js/main.js';

// Published as they are. Nothing else in the repo is.
const COPIED = ['css', 'skins', 'icons', 'assets', 'lexicons', 'data/feed-index.json', 'data/feed-index-meta.json', 'vendor/hls.light.min.js',
  'vendor/pds-walker/tally/panel.css', 'client-metadata.json', 'manifest.webmanifest', 'tally-registry.json', 'LICENSE', 'CNAME', '.nojekyll'];

// Stored on the device with the app, beside every script, stylesheet and skin. The rest is fetched when it is
// wanted: the feed index (900 KB, weekly), the video player, the pictures of the About page.
const STORED = ['manifest.webmanifest', 'icons/favicon-32.png', 'icons/icon-192.png', 'assets/logo-wordmark-400.jpg', 'assets/logo-wordmark-800.jpg', 'assets/logo-wordmark-1200.jpg'];
const isStored = (file) => /^(app|css|skins)\//.test(file) || file.endsWith('.css') || STORED.includes(file);

const sha256 = (data) => createHash('sha256').update(data).digest('hex');

function once(text, from, to, where) {
  if (text.split(from).length !== 2) throw new Error(`${where} should name ${from} exactly once`);
  return text.replace(from, () => to);
}

// The modules journeys reach into, to read or change the app's state (e2e/harness/scenario.mjs, `doors`).
const DOORS = ['js/router.js', 'js/store.js', 'js/board-cache.js', 'js/ring-scope.js', 'js/substrates/lens.js', 'js/usage/app.js', 'js/skins.js'];

/** `doors`: also answer at those modules' own addresses, for journeys. Never published.
 *  `mark`: a word put into the page and every script, so a test can tell two builds apart. */
export async function buildSite({ root, out, commit, doors = false, mark }) {
  rmSync(out, { recursive: true, force: true });
  const write = (file, text) => { mkdirSync(dirname(join(out, file)), { recursive: true }); writeFileSync(join(out, file), text); };

  const entries = await bundle({ root, out, extra: doors ? DOORS : [], mark });
  const start = entries['js/main.js'];
  if (doors) for (const file of DOORS) write(file, `export * from '/${entries[file]}';\n`);
  for (const file of COPIED) cpSync(join(root, file), join(out, file), { recursive: true });

  const source = once(readFileSync(join(root, 'index.html'), 'utf8'), `src="${START}"`, `src="/${start}"`, 'index.html');
  const page = mark ? source.replace('<html', `<html data-page="${mark}"`) : source;
  write('index.html', page);
  write('404.html', page); // Pages serves it for a deep link

  // the vendored sign-in client's own header, which minifying drops
  const client = 'vendor/atproto-oauth-client-browser.js';
  const header = readFileSync(join(root, client), 'utf8').split('\n').filter((line) => line.startsWith('//')).join('\n');
  write('licenses.txt', `Forage is AGPL-3.0 (/LICENSE). Its source: https://github.com/CroftCommunity/forage\n\nThe published scripts also contain:\n\n${header}\n`);

  const files = readdirSync(out, { recursive: true }).filter((f) => statSync(join(out, f)).isFile()).sort();
  const stored = files.filter(isStored);
  const worker = readFileSync(join(root, 'build/worker.js'), 'utf8');
  const pageHash = sha256(page);
  // what a reader gets, and the code that hands it out: not the commit, or a changed plan would be a new version
  const version = `forage-v${sha256(JSON.stringify([worker, pageHash, stored.map((f) => [f, sha256(readFileSync(join(out, f)))])])).slice(0, 10)}`;
  const filled = [["'%VERSION%'", `'${version}'`], ["'%PAGE%'", `'${pageHash}'`], ["['%FILES%']", JSON.stringify(['/', ...stored.map((f) => `/${f}`)])]]
    .reduce((text, [from, to]) => once(text, from, to, 'build/worker.js'), worker);
  write('sw.js', filled);
  write('version.json', `${JSON.stringify({ version, commit })}\n`);
  return { version, files: files.length + 2 };
}
