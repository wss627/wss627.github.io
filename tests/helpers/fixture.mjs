// Throwaway fixture trees for function tests. Each tree lives under os.tmpdir(), never in
// the repository, and is removed when the test ends. Scripts under test run in the tree as
// child processes through run(), with a cleaned environment.
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { repoRoot } from './child.mjs';

// Creates a fresh directory under os.tmpdir() and removes it after the test (t.after).
// copy:  repository-relative paths (files or directories) copied to the same place in the tree.
// files: { 'relative/path': content } written into the tree; a key ending in '/' makes an
//        empty directory and its value is ignored.
export function makeFixture(t, { copy = [], files = {} } = {}) {
  const dir = mkdtempSync(`${tmpdir()}/lucy-fixture-`);
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  if (`${dir}/`.startsWith(repoRoot)) {
    throw new Error('os.tmpdir() is inside the repository; set TMPDIR to a directory outside it');
  }
  for (const rel of copy) cpSync(`${repoRoot}${rel}`, `${dir}/${rel}`, { recursive: true });
  writeFiles(dir, files);
  return dir;
}

// Writes { 'relative/path': content } into dir, creating parent directories as needed.
export function writeFiles(dir, files) {
  for (const [rel, content] of Object.entries(files)) {
    if (rel.endsWith('/')) {
      mkdirSync(`${dir}/${rel}`, { recursive: true });
      continue;
    }
    const slash = rel.lastIndexOf('/');
    if (slash > 0) mkdirSync(`${dir}/${rel.slice(0, slash)}`, { recursive: true });
    writeFileSync(`${dir}/${rel}`, content);
  }
}

// Variables that would change how the scripts under test behave, so a child never inherits
// them from the shell that runs the tests.
const DROPPED = /^(GIT_.*|NODE_TEST_CONTEXT|BASE_PATH|PRIVATE_PATTERNS_FILE|YOUTUBE_.*|NODE_USE_ENV_PROXY|(https?|all|no)_proxy)$/i;

// The environment for a child process: the current one without DROPPED variables, with
// /usr/bin:/bin first on PATH, then `overrides` (a value of undefined removes the variable).
export function childEnv(overrides = {}) {
  const env = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (!DROPPED.test(key)) env[key] = value;
  }
  env.PATH = `/usr/bin:/bin${process.env.PATH ? `:${process.env.PATH}` : ''}`;
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) delete env[key];
    else env[key] = value;
  }
  return env;
}

// Runs a command without blocking the event loop (so a test's own HTTP server can answer
// it) and resolves with its exit status and output. It never rejects on a non-zero exit.
export function run(command, args, { cwd, env = {}, timeout = 30_000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, env: childEnv(env), stdio: ['ignore', 'pipe', 'pipe'], timeout });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (chunk) => (stdout += chunk));
    child.stderr.setEncoding('utf8').on('data', (chunk) => (stderr += chunk));
    child.on('error', reject);
    child.on('close', (status, signal) => resolve({ status, signal, stdout, stderr, output: stdout + stderr }));
  });
}

// Hex sha256 of a file or a Buffer, with the global Web Crypto API.
export async function sha256(fileOrBytes) {
  const bytes = typeof fileOrBytes === 'string' ? readFileSync(fileOrBytes) : fileOrBytes;
  return Buffer.from(await crypto.subtle.digest('SHA-256', bytes)).toString('hex');
}
