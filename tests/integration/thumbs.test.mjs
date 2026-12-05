// Integration tests on the YouTube thumbnails Astro emits as /_astro/<id>.<hash>.jpg. The
// glob that imports them is eager, so the build holds one per YouTube id in the data, even
// for ids no page shows. The site is built once for this file; hashes are never asserted.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import * as data from '../../app/data.js';
import { extractYouTubeVideoId } from '../../src/lib/youtube-ids.js';
import { buildSite, readPage, removeBuild, srcExists, youtubeThumbRefs } from '../helpers/build.mjs';

let dir;
before(async () => {
  dir = await buildSite();
});
after(() => removeBuild(dir));

// Every YouTube id in app/data.js: the id of each YouTube list entry, plus the id of every
// string anywhere in the exports that is a YouTube video URL.
function dataYouTubeIds() {
  const ids = new Set([...data.youtubeFeaturedVideos, ...data.youtubeLatestVideos].map((video) => video.id));
  const walk = (value) => {
    if (typeof value === 'string') {
      const id = extractYouTubeVideoId(value);
      if (id) ids.add(id);
    } else if (value && typeof value === 'object') {
      for (const item of Object.values(value)) walk(item);
    }
  };
  for (const value of Object.values(data)) walk(value);
  return ids;
}

// The ids of the /_astro/<11-char id>.<hash>.jpg files in the build.
function builtThumbIds() {
  return readdirSync(path.join(dir, '_astro'))
    .map((name) => name.match(/^([A-Za-z0-9_-]{11})\.[A-Za-z0-9_-]+\.jpg$/)?.[1])
    .filter(Boolean);
}

// Every .html file in the build, relative to it.
function htmlPages() {
  return readdirSync(dir, { recursive: true })
    .filter((rel) => rel.endsWith('.html'))
    .toSorted();
}

test('the build emits exactly 13 id thumbnails, one per YouTube id in the data', () => {
  const built = builtThumbIds();
  assert.equal(built.length, 13, `built: ${built.toSorted().join(', ')}`);
  assert.deepEqual(new Set(built), dataYouTubeIds());
});

test('every /_astro/<id> thumbnail a page references exists in the build', async (t) => {
  const pages = htmlPages();
  assert.ok(pages.includes('index.html'), `pages: ${pages.join(', ')}`);
  for (const rel of pages) {
    const refs = [...new Set(youtubeThumbRefs(readPage(dir, rel)).map((ref) => ref.path))];
    for (const ref of refs) {
      await t.test(`${rel} ${ref}`, () => {
        assert.ok(srcExists(dir, ref), `${ref} is not in the build`);
      });
    }
  }
});
