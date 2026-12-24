// npm run build: the app as it is published, into dist/ (or the folder named after it).
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { buildSite } from './build/site.mjs';

const root = import.meta.dirname;
const folder = process.argv[2] ?? 'dist';
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const { version, files } = await buildSite({ root, out: join(root, folder), commit });
console.log(`built ${commit.slice(0, 7)} -> ${folder}/  (${files} files, ${version})`);
