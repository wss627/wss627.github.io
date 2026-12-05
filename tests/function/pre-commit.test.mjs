// Function tests for .githooks/pre-commit. Each case makes a throwaway git repository under
// os.tmpdir() whose core.hooksPath points at a copy of .githooks in a separate throwaway
// directory, and commits there; nothing runs in the real repository. Global and system git
// config are switched off so the user's own settings cannot change the result.
// Every case needs git. Where `git --version` fails (the pinned deploy image has no git),
// each case is skipped with the reason "git not installed", never failed. The check uses
// the runner's PATH; run() searches that PATH too, after /usr/bin:/bin, so a git found here
// is always found by the cases.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { makeFixture, writeFiles, run } from '../helpers/fixture.mjs';

const MARKER = 'zq-private-marker-7731';
const GIT_ENV = { GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' };
const skip = spawnSync('git', ['--version'], { stdio: 'ignore' }).status === 0 ? false : 'git not installed';

function git(dir, ...args) {
  return run('git', args, { cwd: dir, env: GIT_ENV });
}

async function repo(t, files = {}) {
  const hooks = makeFixture(t, { copy: ['.githooks'] });
  const dir = makeFixture(t);
  for (const args of [
    ['init', '-q', '-b', 'main'],
    ['config', 'user.name', 'Test User'],
    ['config', 'user.email', 'test@example.com'],
    ['config', 'commit.gpgsign', 'false'],
    ['config', 'core.hooksPath', `${hooks}/.githooks`],
  ]) {
    const r = await git(dir, ...args);
    assert.equal(r.status, 0, r.output);
  }
  writeFiles(dir, files);
  return dir;
}

// Stages the given paths and tries to commit; resolves with the commit result.
async function commit(dir, paths) {
  const added = await git(dir, 'add', '--', ...paths);
  assert.equal(added.status, 0, added.output);
  return git(dir, 'commit', '-q', '-m', 'test commit');
}

async function hasCommit(dir) {
  return (await git(dir, 'rev-parse', '--verify', '-q', 'HEAD')).status === 0;
}

test('pre-commit: a staged line matching .private-patterns blocks the commit', { skip }, async (t) => {
  const dir = await repo(t, {
    '.private-patterns': `# private names\n  ${MARKER}  \n`,
    'notes.txt': `first line\ncontact ${MARKER.toUpperCase()} here\n`,
  });
  const r = await commit(dir, ['notes.txt']);
  assert.equal(r.status, 1, r.output);
  assert.match(r.output, /^pre-commit: a staged line matches \.private-patterns; remove it before committing$/m);
  assert.match(r.output, /^pre-commit: commit stopped$/m);
  assert.ok(!r.output.toLowerCase().includes(MARKER), 'the pattern text must not be printed');
  assert.equal(await hasCommit(dir), false);
});

test('pre-commit: a clean commit passes', { skip }, async (t) => {
  const dir = await repo(t, {
    '.private-patterns': `${MARKER}\n`,
    'notes.txt': 'nothing private here\n',
  });
  const r = await commit(dir, ['notes.txt']);
  assert.equal(r.status, 0, r.output);
  assert.doesNotMatch(r.output, /pre-commit:/);
  assert.equal(await hasCommit(dir), true);
});

test('pre-commit: an invalid pattern line stops the commit without printing it', { skip }, async (t) => {
  const dir = await repo(t, {
    '.private-patterns': `${MARKER}\nabc(def\n`,
    'notes.txt': 'nothing private here\n',
  });
  const r = await commit(dir, ['notes.txt']);
  assert.equal(r.status, 1, r.output);
  assert.match(r.output, /^pre-commit: grep cannot read \.private-patterns \(exit 2\)\.$/m);
  assert.match(r.output, /^pre-commit: run \.\/scripts\/site verify to see which line has unsupported syntax$/m);
  assert.match(r.output, /^pre-commit: commit stopped$/m);
  assert.ok(!r.output.includes('abc(def'), 'the pattern text must not be printed');
  assert.ok(!r.output.toLowerCase().includes(MARKER), 'the pattern text must not be printed');
  assert.equal(await hasCommit(dir), false);
});

test('pre-commit: staging .private-patterns itself is refused', { skip }, async (t) => {
  const dir = await repo(t, { '.private-patterns': `${MARKER}\n` });
  const r = await commit(dir, ['.private-patterns']);
  assert.equal(r.status, 1, r.output);
  assert.match(r.output, /^pre-commit: refusing to commit \.private-patterns$/m);
  assert.match(r.output, /^pre-commit: commit stopped$/m);
  assert.equal(await hasCommit(dir), false);
});
