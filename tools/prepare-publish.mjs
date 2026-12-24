// The last step before a publish (ci.yml, rollback.yml), run in the checkout that has dist/:
//
//   node tools/prepare-publish.mjs                          dist/ is this commit's build
//   node tools/prepare-publish.mjs --rollback-to <commit>   dist/ becomes what that commit of gh-pages published
//
// Adds to dist/ the files the build replaces (build/published.mjs), and says whether to publish at all: an older
// merge that finishes after a newer one must not replace it. Checks: tools/publish-gate.mjs.
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { LEDGER, filesToKeep, isOlder } from '../build/published.mjs';

const git = (...args) => execFileSync('git', args, { maxBuffer: 256 * 1024 * 1024 });
const filesIn = (commit) => git('ls-tree', '-r', '--name-only', commit).toString().split('\n').filter(Boolean);
const jsonIn = (commit, file, otherwise) => (filesIn(commit).includes(file) ? JSON.parse(git('show', `${commit}:${file}`)) : otherwise);
const put = (file, data) => { mkdirSync(dirname(join('dist', file)), { recursive: true }); writeFileSync(join('dist', file), data); };

function isAncestor(a, b) {
  const { status, stderr } = spawnSync('git', ['merge-base', '--is-ancestor', a, b], { encoding: 'utf8' });
  if (status !== 0 && status !== 1) throw new Error(`cannot compare ${a} with ${b}: ${stderr}`);
  return status === 0;
}

/** The branch as it is now, or null before the first publish. Asked first, so a failed fetch is not "none". */
function fetchPublished() {
  if (git('ls-remote', '--heads', 'origin', 'gh-pages').toString().trim() === '') return null;
  git('fetch', '--no-tags', 'origin', 'gh-pages');
  return git('rev-parse', 'FETCH_HEAD').toString().trim();
}

function takeFrom(commit, published) {
  if (!published || !isAncestor(commit, published)) throw new Error(`${commit} is not a commit of gh-pages`);
  rmSync('dist', { recursive: true, force: true });
  const kept = Object.keys(jsonIn(commit, LEDGER, {})); // files that version carried over, not its own
  for (const file of filesIn(commit)) if (file !== LEDGER && !kept.includes(file) && !file.startsWith('pr-preview/')) put(file, git('show', `${commit}:${file}`));
}

function answer(yes, why) {
  console.log(`publish: ${yes ? 'yes' : 'no'} (${why})`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `publish=${yes}\n`);
}

const published = fetchPublished();
const at = process.argv.indexOf('--rollback-to');
const rollback = at === -1 ? null : process.argv[at + 1];
if (at !== -1 && !rollback) throw new Error('--rollback-to needs a commit of gh-pages');
if (rollback) takeFrom(rollback, published);

const { commit } = JSON.parse(readFileSync('dist/version.json', 'utf8'));
const live = published && jsonIn(published, 'version.json', null);

if (!rollback && isOlder({ commit, published: live?.commit ?? null, isAncestor })) {
  answer(false, `${live.commit} is published, and newer than ${commit}`);
} else {
  const built = readdirSync('dist', { recursive: true }).filter((f) => statSync(join('dist', f)).isFile());
  const keep = published ? filesToKeep({ published: filesIn(published), built, ledger: jsonIn(published, LEDGER, {}), now: Date.now() }) : {};
  for (const file of Object.keys(keep)) put(file, git('show', `${published}:${file}`));
  put(LEDGER, `${JSON.stringify(keep, null, 1)}\n`);
  answer(true, `${built.length} files of ${commit}, and ${Object.keys(keep).length} replaced ones kept for a week`);
}
