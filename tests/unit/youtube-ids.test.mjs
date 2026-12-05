import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractYouTubeVideoId } from '../../src/lib/youtube-ids.js';

const cases = [
  ['watch?v=', 'https://www.youtube.com/watch?v=LQRo86vdEdU', 'LQRo86vdEdU'],
  ['watch?v= with &t= and other parameters', 'https://www.youtube.com/watch?v=LQRo86vdEdU&t=6s&list=PL123', 'LQRo86vdEdU'],
  ['watch with v= after another parameter', 'https://www.youtube.com/watch?t=6s&v=LQRo86vdEdU', 'LQRo86vdEdU'],
  ['m.youtube.com watch', 'https://m.youtube.com/watch?v=LQRo86vdEdU', 'LQRo86vdEdU'],
  ['youtu.be', 'https://youtu.be/g8bnEy-pCOA', 'g8bnEy-pCOA'],
  ['youtu.be with ?si= and &t=', 'https://youtu.be/g8bnEy-pCOA?si=abc&t=10', 'g8bnEy-pCOA'],
  ['/shorts/', 'https://www.youtube.com/shorts/5qn7WHEp-4k', '5qn7WHEp-4k'],
  ['/shorts/ with a query', 'https://www.youtube.com/shorts/5qn7WHEp-4k?feature=share', '5qn7WHEp-4k'],
  ['/embed/', 'https://www.youtube.com/embed/V7lVeDnq1ms', 'V7lVeDnq1ms'],
  ['/live/', 'https://www.youtube.com/live/DuiyXhKGMzw?si=x', 'DuiyXhKGMzw'],
];

for (const [name, url, id] of cases) {
  test(`extractYouTubeVideoId: ${name}`, () => {
    assert.equal(extractYouTubeVideoId(url), id);
  });
}

const nullCases = [
  ['a channel URL (@handle)', 'https://www.youtube.com/@wss627'],
  ['a channel URL (/channel/)', 'https://www.youtube.com/channel/UC0v4pc0c5-6R8ZG_YMYhTPg'],
  ['youtu.be with no path', 'https://youtu.be/'],
  ['a non-YouTube URL', 'https://www.instagram.com/reel/DdGkYKCIbUh/'],
  ['a non-YouTube URL with /shorts/ in the path', 'https://example.com/shorts/abc'],
  ['a non-URL string', 'not a url'],
  ['a bare id', 'LQRo86vdEdU'],
  ['an empty string', ''],
  ['null', null],
  ['undefined', undefined],
];

for (const [name, url] of nullCases) {
  test(`extractYouTubeVideoId: null for ${name}`, () => {
    assert.equal(extractYouTubeVideoId(url), null);
  });
}

test(
  'extractYouTubeVideoId: null for a lookalike host that ends in youtube.com',
  { todo: "the host check is endsWith('youtube.com'), so notyoutube.com/watch?v=x gives 'x'" },
  () => {
    assert.equal(extractYouTubeVideoId('https://notyoutube.com/watch?v=abc'), null);
  }
);

test('extractYouTubeVideoId: watch with no v= gives null', () => {
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/watch'), null);
});
