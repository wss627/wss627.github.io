// Function tests for scripts/verify.mjs, run against a small hand-made dist/ tree in a
// throwaway directory (no astro build). The tree is not a git repository, so the script
// lists files by walking the tree; GIT_CEILING_DIRECTORIES keeps git from finding a parent
// repository above the temp directory.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { makeFixture, run } from '../helpers/fixture.mjs';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MARKER = 'zq-private-marker-7731';

function page(title, body, head = '') {
  return `<!doctype html><html><head><title>${title}</title>${head}</head><body>${body}</body></html>\n`;
}

function sitemap(paths) {
  const urls = paths.map((p) => `<url><loc>https://example.com${p}</loc></url>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`;
}

// A clean tree: two built pages, a 404 page, a sitemap listing both pages, and empty src/
// and public/. A plain https link and a canonical link are fine and need no allowlist entry.
const CLEAN = {
  'dist/index.html': page(
    'Home',
    '<a href="/about/">About</a> <a href="https://www.youtube.com/@example">Channel</a>',
    '<link rel="canonical" href="https://example.com/">'
  ),
  'dist/about/index.html': page('About', '<a href="/">Home</a>'),
  'dist/404.html': page('Not found', '<a href="/">Home</a>'),
  'dist/sitemap.xml': sitemap(['/', '/about/']),
  'src/': '',
  'public/': '',
};

function tree(t, files = {}) {
  return makeFixture(t, { copy: ['scripts/verify.mjs'], files: { ...CLEAN, ...files } });
}

function verify(cwd, env = {}) {
  return run(process.execPath, ['scripts/verify.mjs'], { cwd, env: { GIT_CEILING_DIRECTORIES: tmpdir(), ...env } });
}

function lines(r) {
  return r.stdout.split('\n').filter(Boolean);
}

function summary(r) {
  return lines(r).find((l) => l.startsWith('verify: '));
}

// Every line verify printed before its summary line.
function problems(r) {
  return lines(r).filter((l) => !l.startsWith('verify: '));
}

function assertProblems(r, expected) {
  assert.equal(r.status, 1, r.output);
  assert.deepEqual(problems(r), expected, r.output);
  assert.match(summary(r), new RegExp(`, ${expected.length} problems$`), r.output);
}

test('verify: a clean tree exits 0 with 0 problems', async (t) => {
  const r = await verify(tree(t));
  assert.equal(r.status, 0, r.output);
  assert.deepEqual(problems(r), []);
  assert.equal(
    summary(r),
    'verify: 3 pages, 3 internal links, 0 source images, 2 sitemap URLs, private check skipped (no .private-patterns file), 0 problems'
  );
});

test('verify: a broken internal link is reported', async (t) => {
  const dir = tree(t, { 'dist/about/index.html': page('About', '<a href="/">Home</a> <a href="/missing/">Gone</a>') });
  assertProblems(await verify(dir), ['broken link: about/index.html -> /missing/']);
});

test('verify: an image the page loads but dist/ lacks is reported as a broken link', async (t) => {
  const dir = tree(t, { 'dist/about/index.html': page('About', '<a href="/">Home</a> <img src="/img/nope.png" alt="Nope">') });
  assertProblems(await verify(dir), ['broken link: about/index.html -> /img/nope.png']);
});

test('verify: an outside <script src> is reported', async (t) => {
  const dir = tree(t, {
    'dist/about/index.html': page('About', '<a href="/">Home</a>', '<script src="https://cdn.example.com/x.js"></script>'),
  });
  assertProblems(await verify(dir), ['outside request: about/index.html <script src="https://cdn.example.com/x.js">']);
});

test('verify: an outside <link rel="preconnect"> is reported', async (t) => {
  const dir = tree(t, {
    'dist/about/index.html': page('About', '<a href="/">Home</a>', '<link rel="preconnect" href="https://fonts.example.com">'),
  });
  assertProblems(await verify(dir), ['outside request: about/index.html <link href="https://fonts.example.com">']);
});

test('verify: a source image over 2 MB is reported, one of exactly 2 MB is not', async (t) => {
  const dir = tree(t, {
    'src/big.png': Buffer.alloc(MAX_IMAGE_BYTES + 1),
    'public/limit.jpg': Buffer.alloc(MAX_IMAGE_BYTES),
  });
  const r = await verify(dir);
  assertProblems(r, ['image too large: src/big.png is 2.0 MB (limit 2 MB)']);
  assert.match(summary(r), / 2 source images,/);
});

test('verify: a built page missing from the sitemap is reported', async (t) => {
  const dir = tree(t, { 'dist/sitemap.xml': sitemap(['/']) });
  assertProblems(await verify(dir), ['sitemap: built page not listed: about/index.html']);
});

test('verify: a noindex page missing from the sitemap is fine, a plain one is still reported', async (t) => {
  const dir = tree(t, {
    'dist/demo/index.html': page('Demo', '<a href="/">Home</a>', '<meta name="robots" content="noindex" />'),
    'dist/sitemap.xml': sitemap(['/']),
  });
  assertProblems(await verify(dir), ['sitemap: built page not listed: about/index.html']);
});

test('verify: a sitemap URL with no built page is reported', async (t) => {
  const dir = tree(t, { 'dist/sitemap.xml': sitemap(['/', '/about/', '/gone/']) });
  assertProblems(await verify(dir), ['sitemap: no built page for https://example.com/gone/']);
});

test('verify: a matching private pattern is reported by line number, case-insensitively', async (t) => {
  const dir = tree(t, {
    '.private-patterns': `# private names\n${MARKER}\n`,
    'notes.txt': `contact ${MARKER.toUpperCase()} here\n`,
  });
  const r = await verify(dir);
  assertProblems(r, ['private pattern #2 found in notes.txt']);
  assert.match(summary(r), /private check 1 patterns, 1 hits,/);
  assert.ok(!r.output.toLowerCase().includes(MARKER), 'the pattern text must not be printed');
});

test('verify: a private pattern that matches nothing passes', async (t) => {
  const dir = tree(t, { '.private-patterns': `${MARKER}\n`, 'notes.txt': 'nothing private here\n' });
  const r = await verify(dir);
  assert.equal(r.status, 0, r.output);
  assert.deepEqual(problems(r), []);
  assert.match(summary(r), /private check 1 patterns, 0 hits, 0 problems$/);
});

test('verify: \\s and abc(def patterns are rejected without printing them', async (t) => {
  const dir = tree(t, { '.private-patterns': '# comment\n\n  \\s  \nabc(def\n' });
  const r = await verify(dir);
  assertProblems(r, ['private pattern #3: unsupported syntax', 'private pattern #4: unsupported syntax']);
  assert.match(summary(r), /private check 2 patterns, 2 rejected, 0 hits,/);
  assert.ok(!r.output.includes('\\s'), 'the \\s pattern must not be printed');
  assert.ok(!r.output.includes('abc(def'), 'the abc(def pattern must not be printed');
});

test('verify: PRIVATE_PATTERNS_FILE outside the tree is read', async (t) => {
  const outside = makeFixture(t, { files: { 'patterns.txt': `${MARKER}\n` } });
  const dir = tree(t, { 'notes.txt': `${MARKER}\n` });
  const r = await verify(dir, { PRIVATE_PATTERNS_FILE: `${outside}/patterns.txt` });
  assertProblems(r, ['private pattern #1 found in notes.txt']);
});

test('verify: PRIVATE_PATTERNS_FILE naming a missing file exits 2', async (t) => {
  const outside = makeFixture(t);
  const r = await verify(tree(t), { PRIVATE_PATTERNS_FILE: `${outside}/missing.txt` });
  assert.equal(r.status, 2, r.output);
  assert.match(r.stderr, /^verify: PRIVATE_PATTERNS_FILE is set but that file does not exist$/m);
  assert.equal(r.stdout, '');
});
