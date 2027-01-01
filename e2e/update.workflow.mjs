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
// 1 to 4 also start from the worker as shipped up to v101, which is on people's devices now. The cases are in
// e2e/harness/updates.mjs; e2e/update-built.workflow.mjs runs them for the bundle.
// UPDATE_ENGINES=chromium,webkit,firefox runs others; CI has Chromium.
import { CASES, EVERY_UPDATE, SHIPPED, runUpdates, sourceVersion } from './harness/updates.mjs';

/** A page of the bundled app: it starts a file that no version of the source has. */
const bundlePage = { files: { '/index.html': sourceVersion('X').files['/index.html'].replace('/js/main.js', '/app/main-abc.js') } };

const world = (name, worker) => ({
  name,
  mixes: worker === SHIPPED, // v101's worker stores the next version's files one by one (harness/updates.mjs)
  versions: { A: sourceVersion('A', worker), B: sourceVersion('B'), C: sourceVersion('C'), bundlePage },
  only: { A: '/js/only-A.js', B: '/js/only-B.js' },
  page: 'bundlePage',
});

export const servesItself = true;

export async function run() {
  const [now, shipped] = [world('from this worker'), world('from the worker of v101', SHIPPED)];
  // every case for today's worker, 'a second open asks for nothing it has' included since it stopped refreshing its own files
  await runUpdates([...Object.keys(CASES).map((name) => [now, name]), ...EVERY_UPDATE.map((name) => [shipped, name])]);
}
