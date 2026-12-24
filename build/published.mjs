// What a publish keeps of the one before it, and when it does not happen. Used by tools/prepare-publish.mjs.

// GitHub may hand out an old page for ten minutes after a publish, and a tab without a service worker can
// stay open for days. Both ask for files the new build no longer has. (Installed copies keep the version
// before on the device: build/worker.js.)
const KEEP_MS = 7 * 24 * 60 * 60 * 1000;

export const LEDGER = 'published.json';
const isKeepable = (file) => file !== LEDGER && !file.startsWith('pr-preview/');

/** The files to carry over, each with the moment it was replaced; also the ledger the next publish reads,
 *  since git says when a file came and not when it was replaced. */
export function filesToKeep({ published, built, ledger, now }) {
  const gone = published.filter((file) => isKeepable(file) && !built.includes(file));
  return Object.fromEntries(gone
    .map((file) => [file, ledger[file] ?? new Date(now).toISOString()])
    .filter(([file, since]) => {
      const age = now - Date.parse(since);
      if (Number.isNaN(age)) throw new Error(`${LEDGER} has no readable date for ${file}: ${since}`);
      return age < KEEP_MS;
    }));
}

/** Publish jobs run in the order they start waiting, not in the order of the merges. */
export const isOlder = ({ commit, published, isAncestor }) => published !== null && commit !== published && isAncestor(commit, published);
