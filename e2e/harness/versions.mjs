// A server for update tests: several versions of the site behind one address, one served at a time.
// It answers as GitHub Pages does where that matters to an update (docs/HOSTING.md):
//   - every file may be kept by the browser for a while (`cache-control: max-age`; 10 minutes there)
//   - GitHub's own cache can hand out an old copy of a file after a publish (`edge`)
//   - a file can fail to arrive (`broken`), or keep a reader waiting (`held`, until `release`)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = normalize(join(fileURLToPath(import.meta.url), '..', '..', '..'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

/** `kept`: how long the browser may keep a file, in seconds. `versions`: { name: { root, files } }: a folder,
 *  this checkout if none is named, and { '/path': text } laid over it; null means the file is not there. */
export async function serveVersions(versions, first, kept) {
  let now = first;
  const edge = new Map(); // path -> the version GitHub's cache still answers with
  const broken = new Set();
  const held = new Set();
  let waiting = [];
  const read = async (name, path) => {
    const { root = ROOT, files = {} } = versions[name];
    const own = files[path];
    if (own === null) throw new Error('not in this version');
    return own ?? readFile(join(root, path));
  };
  const server = createServer(async (req, res) => {
    const asked = new URL(req.url, 'http://x').pathname;
    const path = asked === '/' ? '/index.html' : asked;
    const headers = { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream', 'cache-control': `max-age=${kept}` };
    if (held.has(path)) await new Promise((r) => waiting.push(r));
    if (broken.has(path)) { res.writeHead(503).end(); return; }
    try {
      const body = await read(edge.get(path) ?? now, path);
      res.writeHead(200, headers).end(body);
    } catch {
      if (extname(path)) { res.writeHead(404).end('not found'); return; }
      res.writeHead(404, { ...headers, 'content-type': 'text/html' }).end(await read(now, '/404.html'));
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    publish: (name) => { now = name; },
    edge,
    broken,
    held,
    release: () => { held.clear(); waiting.forEach((r) => r()); waiting = []; },
    close: () => { server.closeAllConnections(); return new Promise((r) => server.close(r)); },
  };
}
