import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { viewCountFor, youtubeUpdatedIso } from '../../src/lib/youtube-data.js';
import { youtubeLastUpdatedIso } from '../../app/data.js';
import { runModule } from '../helpers/child.mjs';

// The refreshed values as the file holds them now; the test never writes the file.
const refreshed = JSON.parse(readFileSync(new URL('../../src/data/youtube.json', import.meta.url), 'utf8'));
const refreshedIds = Object.keys(refreshed.counts ?? {}).filter((id) => {
  const views = refreshed.counts[id]?.views;
  return Number.isSafeInteger(views) && views > 0;
});
const missingId = 'zzzzzzzzzzz';

test('src/data/youtube.json holds at least one positive refreshed count to test with', () => {
  assert.ok(refreshedIds.length > 0);
  assert.equal(refreshed.counts[missingId], undefined);
});

for (const id of refreshedIds) {
  test(`viewCountFor: the refreshed count wins over the fallback for ${id}`, () => {
    const views = refreshed.counts[id].views;
    assert.equal(viewCountFor(`https://www.youtube.com/watch?v=${id}`, views + 1), views);
    assert.equal(viewCountFor(`https://youtu.be/${id}`, 1), views);
    assert.equal(viewCountFor(`https://www.youtube.com/shorts/${id}`, null), views);
  });
}

test('viewCountFor: the fallback is used for an id missing from the file', () => {
  assert.equal(viewCountFor(`https://www.youtube.com/watch?v=${missingId}`, 1234), 1234);
});

test('viewCountFor: the fallback is used for a non-YouTube URL', () => {
  assert.equal(viewCountFor('https://www.instagram.com/reel/DdGkYKCIbUh/', 14000), 14000);
});

test('viewCountFor: a numeric string fallback is converted to a number', () => {
  assert.equal(viewCountFor('https://www.instagram.com/p/x/', '9186'), 9186);
});

test('viewCountFor: a non-number fallback gives null', () => {
  for (const fallback of [undefined, 'many', NaN, Infinity, {}]) {
    assert.equal(viewCountFor(`https://www.youtube.com/watch?v=${missingId}`, fallback), null, String(fallback));
  }
});

// Current behaviour, kept from resolveBrandCollabViewCounts() in lib/youtube.js:
// Number(null) is 0, so a null fallback gives 0, not null.
test('viewCountFor: a null fallback gives 0 (Number(null) is finite)', () => {
  assert.equal(viewCountFor(`https://www.youtube.com/watch?v=${missingId}`, null), 0);
});

// Bad refreshed values: the loader hook below (run in a child process, so nothing on disk
// changes) serves youtube.json with these counts instead of the real file.
test('viewCountFor: the fallback is used for a refreshed value of 0, a negative number or a non-integer', () => {
  const counts = {
    positive0000: { views: 7 },
    zero00000000: { views: 0 },
    negative0000: { views: -5 },
    fraction0000: { views: 12.5 },
    numstring000: { views: '100' },
    noviews00000: {},
  };
  const json = JSON.stringify({ counts, updated: 'not-a-date' });
  const hooks = `
    export async function load(url, context, nextLoad) {
      if (url.endsWith('/src/data/youtube.json')) {
        return { format: 'module', shortCircuit: true, source: 'export default ' + ${JSON.stringify(json)} };
      }
      return nextLoad(url, context);
    }`;
  const override = `data:text/javascript,${encodeURIComponent(
    `import { register } from 'node:module'; register(${JSON.stringify(`data:text/javascript,${encodeURIComponent(hooks)}`)});`
  )}`;
  const libUrl = pathToFileURL(new URL('../../src/lib/youtube-data.js', import.meta.url).pathname).href;
  const result = runModule(
    `import { viewCountFor, youtubeUpdatedIso } from ${JSON.stringify(libUrl)};
     const ids = ${JSON.stringify(Object.keys(counts))};
     console.log(JSON.stringify({
       counts: Object.fromEntries(ids.map((id) => [id, viewCountFor('https://youtu.be/' + id, 42)])),
       updated: youtubeUpdatedIso(),
     }));`,
    { imports: [override] }
  );
  // positive0000 proves the override file is the one being read.
  const expected = Object.fromEntries(Object.keys(counts).map((id) => [id, 42]));
  expected.positive0000 = 7;
  assert.deepEqual(result.counts, expected);
  assert.equal(result.updated, youtubeLastUpdatedIso, 'a malformed updated date falls back to data.js');
});

test('youtubeUpdatedIso: returns the file date when it is YYYY-MM-DD, else the data.js date', () => {
  const expected = /^\d{4}-\d{2}-\d{2}$/.test(refreshed.updated ?? '') ? refreshed.updated : youtubeLastUpdatedIso;
  assert.equal(youtubeUpdatedIso(), expected);
  assert.match(youtubeUpdatedIso(), /^\d{4}-\d{2}-\d{2}$/);
});
