import { join, relative } from 'node:path';
import { build } from 'esbuild';

/** Bundles js/main.js, and any `extra` modules, into `out`/app. Answers with the file each became, as
 *  `{ 'js/main.js': 'app/main-<fingerprint>.js' }`. What the app imports on demand stays a file of its own, and
 *  a module two of them use exists once. */
export async function bundle({ root, out, extra = [], mark }) {
  const { metafile } = await build({
    absWorkingDir: root,
    entryPoints: ['js/main.js', ...extra],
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
  return Object.fromEntries(Object.entries(metafile.outputs).filter(([, o]) => o.entryPoint).map(([file, o]) => [o.entryPoint, relative(out, join(root, file))]));
}
