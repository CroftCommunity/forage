import { join, relative } from 'node:path';
import { build } from 'esbuild';

/** Bundles js/main.js into `out`/app and answers with the start file, as `app/main-<fingerprint>.js`.
 *  What the app imports on demand stays a file of its own. */
export async function bundle({ root, out, mark }) {
  const { metafile } = await build({
    absWorkingDir: root,
    entryPoints: ['js/main.js'],
    outdir: join(out, 'app'),
    entryNames: '[name]-[hash]',
    chunkNames: '[name]-[hash]',
    bundle: true,
    splitting: true,
    format: 'esm',
    target: 'es2022',
    minify: true,
    metafile: true,
    logLevel: 'warning',
    ...(mark ? { footer: { js: `globalThis.__running=${JSON.stringify(mark)};` } } : {}),
  });
  const [start] = Object.entries(metafile.outputs).find(([, o]) => o.entryPoint === 'js/main.js');
  return relative(out, join(root, start));
}
