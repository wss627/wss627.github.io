// Page snapshots: each built page, as the text view from tests/helpers/snapshot.mjs, must
// match its file in tests/snapshots/. They record the pages as they are today, so a rewrite
// of the data or the components must render the same content. The site is built once for
// this file. After an intended change, run UPDATE_SNAPSHOTS=1 npm test and read the diff.
import { test, before, after } from 'node:test';
import { buildSite, readPage, removeBuild } from '../helpers/build.mjs';
import { matchSnapshot, pageView } from '../helpers/snapshot.mjs';

let dir;
before(async () => {
  dir = await buildSite();
});
after(() => removeBuild(dir));

const PAGES = [
  { name: 'index', file: 'index.html' },
  { name: 'brand-collaborations', file: 'brand-collaborations/index.html' },
  { name: 'youtube', file: 'youtube/index.html' },
  { name: '404', file: '404.html' },
];

for (const page of PAGES) {
  test(`snapshot: ${page.name} (${page.file})`, (t) => {
    matchSnapshot(t, page.name, pageView(readPage(dir, page.file)));
  });
}
