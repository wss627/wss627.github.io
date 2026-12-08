// Function tests for scripts/refresh-youtube.mjs. Each case runs the script in its own
// throwaway copy of the files it reads and writes, against a local node:http server on
// 127.0.0.1 that stands in for the watch pages and the thumbnail host.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { extractYouTubeVideoId } from '../../src/lib/youtube-ids.js';
import { featuredBrandCollaborations } from '../../app/data.js';
import { makeFixture, run, sha256 } from '../helpers/fixture.mjs';

const DATA = 'src/data/youtube.json';
const MANIFEST = 'src/assets/youtube/manifest.json';

// The ids the script fetches a count for, in the order it fetches them.
const countIds = [...new Set(featuredBrandCollaborations.map((item) => extractYouTubeVideoId(item?.url)).filter(Boolean))];

// A small byte string that passes the script's JPEG check (FF D8 FF ... FF D9), and a PNG.
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0xff, 0xd9]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);

function tree(t) {
  return makeFixture(t, {
    copy: ['scripts/refresh-youtube.mjs', 'src/lib/youtube-ids.js', 'app/data.js', DATA, 'src/assets/youtube'],
  });
}

function readJson(dir, rel) {
  return JSON.parse(readFileSync(`${dir}/${rel}`, 'utf8'));
}

// Starts a server on 127.0.0.1, port 0. views(id) returns a count to serve in the watch
// page, or null for an HTTP 500. thumb(id) returns { type, body } or null for an HTTP 404.
// Resolves with the base URL and the list of request paths it saw.
async function youtubeServer(t, { views = () => null, thumb = () => null } = {}) {
  const requests = [];
  const server = createServer((req, res) => {
    requests.push(req.url);
    const url = new URL(req.url, 'http://127.0.0.1');
    const thumbPath = /^\/vi\/([^/]+)\/hqdefault\.jpg$/.exec(url.pathname);
    if (url.pathname === '/watch') {
      const count = views(url.searchParams.get('v'));
      if (count === null) return res.writeHead(500).end();
      res.writeHead(200, { 'content-type': 'text/html' });
      return res.end(`<script>var ytInitialPlayerResponse = {"videoDetails":{"videoId":"x","viewCount":"${count}"}};</script>`);
    }
    if (thumbPath) {
      const reply = thumb(decodeURIComponent(thumbPath[1]));
      if (reply === null) return res.writeHead(404).end();
      res.writeHead(200, { 'content-type': reply.type });
      return res.end(reply.body);
    }
    res.writeHead(404).end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return { base: `http://127.0.0.1:${server.address().port}`, requests };
}

function refresh(dir, base) {
  return run(process.execPath, ['scripts/refresh-youtube.mjs'], {
    cwd: dir,
    env: { YOUTUBE_WATCH_BASE: base, YOUTUBE_THUMB_BASE: base },
  });
}

function summaryOf(r) {
  return r.stdout.split('\n').filter((l) => / ok, \d+ failed /.test(l)).at(-1);
}

function todayRange(before, after) {
  return new Set([before.toISOString().slice(0, 10), after.toISOString().slice(0, 10)]);
}

test('refresh-youtube: the fixture has view-count ids and a stored entry for each', () => {
  const stored = JSON.parse(readFileSync(new URL(`../../${DATA}`, import.meta.url), 'utf8'));
  assert.ok(countIds.length >= 2, 'need at least two count ids to test a partial failure');
  for (const id of countIds) assert.ok(stored.counts[id], `no stored entry for ${id}`);
});

test('refresh-youtube: all counts fetched are written with a new date', async (t) => {
  const dir = tree(t);
  const stored = readJson(dir, DATA);
  const fresh = Object.fromEntries(countIds.map((id) => [id, stored.counts[id].views + 1000]));
  const { base, requests } = await youtubeServer(t, { views: (id) => fresh[id] ?? null });

  const before = new Date();
  const r = await refresh(dir, base);
  const after = new Date();

  assert.equal(r.status, 0, r.output);
  assert.equal(summaryOf(r), `refresh-youtube: ${countIds.length} ok, 0 failed (kept previous), 0 new thumbnails, file changed`);
  assert.deepEqual(requests.sort(), ['/@wss627', ...countIds.map((id) => `/watch?v=${id}`)].sort());
  const written = readJson(dir, DATA);
  for (const id of countIds) {
    assert.equal(written.counts[id].views, fresh[id]);
    assert.match(written.counts[id].fetched, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  }
  assert.ok(todayRange(before, after).has(written.updated), `updated is ${written.updated}`);
});

test('refresh-youtube: one failed fetch keeps that id and reports 1 failed', async (t) => {
  const dir = tree(t);
  const stored = readJson(dir, DATA);
  const [failing] = countIds;
  const { base } = await youtubeServer(t, { views: (id) => (id === failing ? null : stored.counts[id].views + 1) });

  const r = await refresh(dir, base);

  assert.equal(r.status, 0, r.output);
  assert.equal(
    summaryOf(r),
    `refresh-youtube: ${countIds.length - 1} ok, 1 failed (kept previous), 0 new thumbnails, file changed`
  );
  assert.match(r.stderr, new RegExp(`^refresh-youtube: ${failing}: view count fetch failed \\(HTTP 500\\); kept previous$`, 'm'));
  const written = readJson(dir, DATA);
  assert.deepEqual(written.counts[failing], stored.counts[failing]);
  for (const id of countIds.slice(1)) assert.equal(written.counts[id].views, stored.counts[id].views + 1);
});

test('refresh-youtube: every fetch failing exits 3 and leaves the file byte-identical', async (t) => {
  const dir = tree(t);
  const hash = await sha256(`${dir}/${DATA}`);
  const { base } = await youtubeServer(t);

  const r = await refresh(dir, base);

  assert.equal(r.status, 3, r.output);
  assert.equal(
    summaryOf(r),
    `refresh-youtube: 0 ok, ${countIds.length} failed (kept previous), 0 new thumbnails, file unchanged`
  );
  assert.equal(await sha256(`${dir}/${DATA}`), hash);
});

test('refresh-youtube: a rerun with the same values leaves the file unchanged', async (t) => {
  const dir = tree(t);
  const stored = readJson(dir, DATA);
  const { base } = await youtubeServer(t, { views: (id) => stored.counts[id].views + 7 });

  const first = await refresh(dir, base);
  assert.equal(first.status, 0, first.output);
  assert.match(summaryOf(first), /, file changed$/);
  const hash = await sha256(`${dir}/${DATA}`);
  const inode = statSync(`${dir}/${DATA}`).ino;

  const second = await refresh(dir, base);

  assert.equal(second.status, 0, second.output);
  assert.equal(summaryOf(second), `refresh-youtube: ${countIds.length} ok, 0 failed (kept previous), 0 new thumbnails, file unchanged`);
  assert.equal(await sha256(`${dir}/${DATA}`), hash);
  assert.equal(statSync(`${dir}/${DATA}`).ino, inode, 'the file must not be rewritten');
});

test('refresh-youtube: a missing thumbnail is downloaded and added to manifest.json', async (t) => {
  const dir = tree(t);
  const stored = readJson(dir, DATA);
  const manifest = readJson(dir, MANIFEST);
  const missing = manifest.items[0].id;
  rmSync(`${dir}/src/assets/youtube/${missing}.jpg`);
  writeFileSync(`${dir}/${MANIFEST}`, `${JSON.stringify({ ...manifest, items: manifest.items.slice(1) }, null, 2)}\n`);
  const { base, requests } = await youtubeServer(t, {
    views: (id) => stored.counts[id].views,
    thumb: (id) => (id === missing ? { type: 'image/jpeg', body: JPEG } : null),
  });

  const r = await refresh(dir, base);

  assert.equal(r.status, 0, r.output);
  assert.equal(summaryOf(r), `refresh-youtube: ${countIds.length} ok, 0 failed (kept previous), 1 new thumbnails, file unchanged`);
  assert.deepEqual(requests.filter((p) => p.startsWith('/vi/')), [`/vi/${missing}/hqdefault.jpg`]);
  assert.deepEqual(readFileSync(`${dir}/src/assets/youtube/${missing}.jpg`), JPEG);
  const after = readJson(dir, MANIFEST);
  const entry = after.items.find((item) => item.id === missing);
  assert.deepEqual(
    { ...entry, fetched: undefined },
    {
      id: missing,
      file: `${missing}.jpg`,
      source: `${base}/vi/${missing}/hqdefault.jpg`,
      bytes: JPEG.length,
      sha256: await sha256(JPEG),
      fetched: undefined,
    }
  );
  assert.deepEqual(after.items.map((item) => item.id), manifest.items.map((item) => item.id));
});

test('refresh-youtube: a non-JPEG thumbnail response is refused', async (t) => {
  const dir = tree(t);
  const stored = readJson(dir, DATA);
  const manifest = readJson(dir, MANIFEST);
  const missing = manifest.items[0].id;
  rmSync(`${dir}/src/assets/youtube/${missing}.jpg`);
  const manifestHash = await sha256(`${dir}/${MANIFEST}`);
  const { base } = await youtubeServer(t, {
    views: (id) => stored.counts[id].views,
    thumb: () => ({ type: 'image/png', body: PNG }),
  });

  const r = await refresh(dir, base);

  assert.equal(r.status, 0, r.output);
  assert.equal(summaryOf(r), `refresh-youtube: ${countIds.length} ok, 0 failed (kept previous), 0 new thumbnails, file unchanged`);
  assert.match(r.stderr, new RegExp(`^refresh-youtube: ${missing}: thumbnail download failed \\(not a JPEG \\(image/png\\)\\);`, 'm'));
  assert.equal(existsSync(`${dir}/src/assets/youtube/${missing}.jpg`), false);
  assert.equal(await sha256(`${dir}/${MANIFEST}`), manifestHash);
});
