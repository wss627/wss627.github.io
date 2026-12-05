import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runModule } from '../helpers/child.mjs';

// routes.js reads import.meta.env.BASE_URL once, when it loads, so each BASE_URL runs in
// its own child process. undefined does not survive JSON, so each result is wrapped.
const inputs = [
  '/',
  '/brand-collaborations',
  '/brand-collaborations/',
  '/youtube',
  '/projects/donut-postcard',
  '/youtube#latest',
  'https://www.youtube.com/@wss627',
  'mailto:hello@example.com',
  '#work',
  'relative/path',
  '',
  null,
  undefined,
  42,
];

function hrefsWith(baseUrl) {
  return runModule(
    `import * as routes from './src/lib/routes.js';
     const inputs = ${JSON.stringify(inputs.map((value) => (value === undefined ? { undef: true } : { value })))}
       .map((item) => (item.undef ? undefined : item.value));
     const wrap = (value) => (value === undefined ? { undef: true } : { value });
     console.log(JSON.stringify({
       exports: Object.keys(routes).sort(),
       hrefs: inputs.map((input) => wrap(routes.pageHref(input))),
     }));`,
    { env: { BASE_URL: baseUrl } }
  );
}

function unwrap(item) {
  return item.undef ? undefined : item.value;
}

// The expected output for each BASE_URL, by input. Inputs that are not site paths (no
// leading /) come back unchanged; a site path gets the base and a trailing slash.
const expected = {
  unset: {
    '/': '/',
    '/brand-collaborations': '/brand-collaborations/',
    '/brand-collaborations/': '/brand-collaborations/',
    '/youtube': '/youtube/',
    '/projects/donut-postcard': '/projects/donut-postcard/',
  },
  '/sub/': {
    '/': '/sub/',
    '/brand-collaborations': '/sub/brand-collaborations/',
    '/brand-collaborations/': '/sub/brand-collaborations/',
    '/youtube': '/sub/youtube/',
    '/projects/donut-postcard': '/sub/projects/donut-postcard/',
  },
};

const hashTodo = "the trailing slash is added after the #fragment: '/youtube#latest' gives '/youtube#latest/'; no caller passes a fragment yet";

for (const [label, baseUrl] of [['unset', undefined], ['/sub/', '/sub/']]) {
  test(`routes.js with BASE_URL ${label}`, async (t) => {
    const result = hrefsWith(baseUrl);
    const base = baseUrl ?? '/';

    await t.test('pageHref is the only export', () => {
      assert.deepEqual(result.exports, ['pageHref']);
    });

    for (const [index, input] of inputs.entries()) {
      const actual = unwrap(result.hrefs[index]);
      const name = `pageHref(${input === undefined ? 'undefined' : JSON.stringify(input)})`;

      if (input === '/youtube#latest') {
        await t.test(`${name} keeps the fragment last`, { todo: hashTodo }, () => {
          assert.equal(actual, `${base}youtube/#latest`);
        });
      } else if (typeof input === 'string' && input.startsWith('/')) {
        await t.test(`${name} adds the base path and a trailing slash`, () => {
          assert.equal(actual, expected[label][input]);
        });
      } else {
        await t.test(`${name} is returned unchanged`, () => {
          assert.equal(actual, input);
        });
      }
    }
  });
}

test('routes.js with BASE_URL /sub (no trailing slash) normalizes the base', () => {
  const result = hrefsWith('/sub');
  assert.equal(unwrap(result.hrefs[inputs.indexOf('/youtube')]), '/sub/youtube/');
  assert.equal(unwrap(result.hrefs[inputs.indexOf('/')]), '/sub/');
});
