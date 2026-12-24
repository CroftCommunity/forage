// npm run build: the app as it is published, into dist/. With --doors: the build journeys use to reach into
// the app's modules, into dist-doors/, which is never published.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { buildSite } from './build/site.mjs';

const root = import.meta.dirname;
const doors = process.argv.includes('--doors');
const folder = doors ? 'dist-doors' : 'dist';
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const { version, files } = await buildSite({ root, out: join(root, folder), commit, doors });
console.log(`built ${commit.slice(0, 7)} -> ${folder}/  (${files} files, ${version})`);
