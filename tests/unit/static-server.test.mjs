import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { writeFiles } from '../helpers/fixture.mjs';
import { startServer } from '../helpers/static-server.mjs';

// The tree: <dir>/site is the served root, <dir>/secret.txt sits outside it.
const dir = mkdtempSync(`${tmpdir()}/lucy-static-`);
const root = `${dir}/site`;
let server;

const TYPES = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
  xml: 'application/xml; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  pdf: 'application/pdf',
  woff2: 'font/woff2',
  bin: 'application/octet-stream',
};

before(async () => {
  const files = {
    'secret.txt': 'outside the root',
    'site/index.html': 'home page',
    'site/404.html': 'not found page',
    'site/youtube/index.html': 'youtube page',
    'site/_astro/fonts/nested/font.woff2': 'nested asset',
  };
  for (const ext of Object.keys(TYPES)) files[`site/types/file.${ext}`] = `type ${ext}`;
  writeFiles(dir, files);
  server = await startServer(root);
});

after(async () => {
  await server?.close();
  rmSync(dir, { recursive: true, force: true });
});

// A raw request, so the client does not normalize `..` segments before sending them.
function get(path) {
  const { hostname, port } = new URL(server.url);
  return new Promise((resolve, reject) => {
    const req = request({ hostname, port, path, method: 'GET' }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], body }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('listens on 127.0.0.1 with an OS-chosen port', () => {
  assert.match(server.url, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.notEqual(new URL(server.url).port, '0');
});

test('/ serves index.html', async () => {
  const res = await get('/');
  assert.equal(res.status, 200);
  assert.equal(res.type, TYPES.html);
  assert.equal(res.body, 'home page');
});

test('/youtube/ serves youtube/index.html', async () => {
  const res = await get('/youtube/');
  assert.equal(res.status, 200);
  assert.equal(res.body, 'youtube page');
});

test('a nested asset is served by its path', async () => {
  const res = await get('/_astro/fonts/nested/font.woff2');
  assert.equal(res.status, 200);
  assert.equal(res.type, TYPES.woff2);
  assert.equal(res.body, 'nested asset');
});

test('a query string does not change the file', async () => {
  const res = await get('/youtube/?v=1#top');
  assert.equal(res.status, 200);
  assert.equal(res.body, 'youtube page');
});

test('a missing path serves 404.html with status 404', async () => {
  for (const path of ['/missing', '/missing/', '/types/file.gif']) {
    const res = await get(path);
    assert.equal(res.status, 404, path);
    assert.equal(res.type, TYPES.html, path);
    assert.equal(res.body, 'not found page', path);
  }
});

test('a path that escapes the root gets 404 and never reads outside it', async () => {
  const paths = [
    '/../secret.txt',
    '/youtube/../../secret.txt',
    '/%2e%2e/secret.txt',
    '/%2E%2E%2Fsecret.txt',
    '/youtube/%2e%2e%2f%2e%2e%2fsecret.txt',
    '/..%5csecret.txt',
    '/%2e%2e',
  ];
  for (const path of paths) {
    const res = await get(path);
    assert.equal(res.status, 404, path);
    assert.ok(!res.body.includes('outside the root'), path);
    assert.equal(res.body, 'not found page', path);
  }
});

test('a malformed percent-encoding gets 404', async () => {
  const res = await get('/%E0%A4%A');
  assert.equal(res.status, 404);
});

for (const [ext, type] of Object.entries(TYPES)) {
  test(`.${ext} is served as ${type}`, async () => {
    const res = await get(`/types/file.${ext}`);
    assert.equal(res.status, 200);
    assert.equal(res.type, type);
    assert.equal(res.body, `type ${ext}`);
  });
}

test('close() stops the server', async () => {
  const { url, close } = await startServer(root);
  await close();
  await assert.rejects(fetch(url));
});
