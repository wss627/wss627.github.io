// Minimal static file server for tests: serves a built site from `root`
// on 127.0.0.1 with an OS-chosen port. No dependencies.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.woff2': 'font/woff2',
};

export function contentType(file) {
  return TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
}

// Map a request URL to an absolute file path inside `root`, or null when the
// path is malformed or escapes `root`. The raw path is checked before any
// normalization, because `new URL()` would quietly fold `/../x` into `/x`.
function resolvePath(root, rawUrl) {
  if (!rawUrl.startsWith('/')) return null;
  let pathname = rawUrl.split(/[?#]/, 1)[0];
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (pathname.includes('\0')) return null;
  // Reject any `..` segment outright (after decoding, with either slash).
  if (pathname.split(/[\\/]/).includes('..')) return null;
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = path.resolve(root, '.' + pathname);
  if (file !== root && !file.startsWith(root + path.sep)) return null;
  return file;
}

async function readIfFile(file) {
  try {
    let info = await stat(file);
    if (info.isDirectory()) {
      file = path.join(file, 'index.html');
      info = await stat(file);
    }
    if (!info.isFile()) return null;
    return { file, body: await readFile(file) };
  } catch {
    return null;
  }
}

async function handle(root, req, res) {
  const file = resolvePath(root, req.url ?? '/');
  const found = file && (await readIfFile(file));
  if (found) {
    res.writeHead(200, { 'content-type': contentType(found.file) });
    res.end(req.method === 'HEAD' ? undefined : found.body);
    return;
  }
  const notFound = await readIfFile(path.join(root, '404.html'));
  res.writeHead(404, {
    'content-type': notFound ? TYPES['.html'] : TYPES['.txt'],
  });
  res.end(req.method === 'HEAD' ? undefined : (notFound?.body ?? 'Not Found'));
}

export async function startServer(root) {
  const base = path.resolve(root);
  const server = createServer((req, res) => {
    handle(base, req, res).catch(() => {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise((resolve, reject) => {
        server.closeAllConnections?.();
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}
