import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runModule } from '../helpers/child.mjs';

const youtubeJsonUrl = new URL('../../src/data/youtube.json', import.meta.url);

test('a JSON file under src/ imports without a type attribute', async () => {
  const { default: data } = await import(youtubeJsonUrl);
  assert.deepEqual(data, JSON.parse(readFileSync(youtubeJsonUrl, 'utf8')));
});

test('a JSON file under src/ still imports with a type attribute', async () => {
  const { default: data } = await import(youtubeJsonUrl, { with: { type: 'json' } });
  assert.deepEqual(data, JSON.parse(readFileSync(youtubeJsonUrl, 'utf8')));
});

const probeRoutes = `
  import { pageHref } from './src/lib/routes.js';
  console.log(JSON.stringify(pageHref('/probe')));
`;

test('import.meta.env.BASE_URL defaults to / when BASE_URL is unset', () => {
  assert.equal(runModule(probeRoutes, { env: { BASE_URL: undefined } }), '/probe/');
});

test('import.meta.env.BASE_URL follows BASE_URL when it is set', () => {
  assert.equal(runModule(probeRoutes, { env: { BASE_URL: '/sub/' } }), '/sub/probe/');
});

test('a JSON file outside src/ is passed through unchanged (still needs the attribute)', async () => {
  await assert.rejects(import(new URL('../fixtures/plain.json', import.meta.url)), { code: 'ERR_IMPORT_ATTRIBUTE_MISSING' });
});

test('a .js file outside src/ is passed through unchanged (no import.meta.env)', async () => {
  const { env } = await import(new URL('../fixtures/env-probe.js', import.meta.url));
  assert.equal(env, undefined);
});
