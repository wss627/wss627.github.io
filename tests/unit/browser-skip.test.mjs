import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync } from 'node:fs';
import { makeFixture, writeFiles } from '../helpers/fixture.mjs';
import { runModule } from '../helpers/child.mjs';

// findBrowser() reads PATH and CHROME_BIN, so each case runs in a child process with its
// own environment. The child is started by absolute path, so an empty PATH is safe.
function probe(env) {
  return runModule(
    `import { findBrowser, skipReason } from './tests/helpers/browser.mjs';
     console.log(JSON.stringify({ found: findBrowser(), reason: skipReason() }));`,
    { env }
  );
}

// An executable shell script named `name` in a fresh fixture tree; resolves its path.
function stub(t, name) {
  const dir = makeFixture(t);
  writeFiles(dir, { [`bin/${name}`]: '#!/bin/sh\nexit 0\n' });
  chmodSync(`${dir}/bin/${name}`, 0o755);
  return { dir, file: `${dir}/bin/${name}` };
}

test('no chromium on PATH and CHROME_BIN unset: null and "chromium not installed"', (t) => {
  const empty = makeFixture(t);
  const result = probe({ PATH: empty, CHROME_BIN: undefined });
  assert.deepEqual(result, { found: null, reason: 'chromium not installed' });
});

test('CHROME_BIN names a missing file: null and "chromium not installed"', (t) => {
  const empty = makeFixture(t);
  const result = probe({ PATH: empty, CHROME_BIN: `${empty}/no-such-chromium` });
  assert.deepEqual(result, { found: null, reason: 'chromium not installed' });
});

test('CHROME_BIN names a file that is not executable: null', (t) => {
  const dir = makeFixture(t, { files: { 'chromium': '#!/bin/sh\n' } });
  chmodSync(`${dir}/chromium`, 0o644);
  const result = probe({ PATH: makeFixture(t), CHROME_BIN: `${dir}/chromium` });
  assert.deepEqual(result, { found: null, reason: 'chromium not installed' });
});

test('CHROME_BIN names a directory: null', (t) => {
  const dir = makeFixture(t, { files: { 'chromium/': '' } });
  const result = probe({ PATH: makeFixture(t), CHROME_BIN: `${dir}/chromium` });
  assert.deepEqual(result, { found: null, reason: 'chromium not installed' });
});

test('CHROME_BIN names an executable stub: findBrowser() returns its path', (t) => {
  const { file } = stub(t, 'my-chrome');
  const result = probe({ PATH: makeFixture(t), CHROME_BIN: file });
  assert.deepEqual(result, { found: file, reason: null });
});

test('CHROME_BIN unset and a chromium stub on PATH: findBrowser() returns it', (t) => {
  const { dir, file } = stub(t, 'chromium');
  const result = probe({ PATH: `${makeFixture(t)}:${dir}/bin`, CHROME_BIN: undefined });
  assert.deepEqual(result, { found: file, reason: null });
});

test('CHROME_BIN wins over chromium on PATH', (t) => {
  const onPath = stub(t, 'chromium');
  const fromEnv = stub(t, 'my-chrome');
  const result = probe({ PATH: `${onPath.dir}/bin`, CHROME_BIN: fromEnv.file });
  assert.deepEqual(result, { found: fromEnv.file, reason: null });
});

test('a missing CHROME_BIN falls back to chromium on PATH', (t) => {
  const { dir, file } = stub(t, 'chromium');
  const result = probe({ PATH: `${dir}/bin`, CHROME_BIN: `${dir}/missing` });
  assert.deepEqual(result, { found: file, reason: null });
});
