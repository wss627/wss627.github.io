// Builds the Astro site once for an integration test file. Each build gets its own
// directory under <repo>/.test-build/ (ignored by git; os.tmpdir() fails with EXDEV), so
// test files that run in parallel never share or clobber output. Call buildSite() in
// before() and removeBuild() in after().
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { repoRoot } from './child.mjs';
import { run } from './fixture.mjs';

// The public URL the integration tests expect in canonical, og:url and the sitemap.
export const SITE_URL = 'https://wss627.github.io';

const buildRoot = path.join(repoRoot, '.test-build');

// Runs `astro build` from the repository root into a fresh .test-build/<unique> directory
// with SITE_URL set and BASE_PATH unset, and resolves with that directory.
export async function buildSite() {
  mkdirSync(buildRoot, { recursive: true });
  const dir = mkdtempSync(path.join(buildRoot, 'run-'));
  const result = await run('npx', ['astro', 'build', '--outDir', dir], {
    cwd: repoRoot,
    env: { SITE_URL, BASE_PATH: undefined },
    timeout: 120_000,
  });
  if (result.status !== 0) {
    removeBuild(dir);
    throw new Error(`astro build exited with ${result.status ?? result.signal}:\n${result.output}`);
  }
  return dir;
}

// Removes a directory made by buildSite(); refuses anything outside .test-build/.
export function removeBuild(dir) {
  if (!dir) return;
  if (!path.resolve(dir).startsWith(`${buildRoot}${path.sep}`)) {
    throw new Error(`refusing to remove ${dir}: not under ${buildRoot}`);
  }
  rmSync(dir, { recursive: true, force: true });
}

// The text of a built file, by its path relative to the build directory
// (for example 'index.html' or 'youtube/index.html').
export function readPage(dir, rel) {
  return readFileSync(path.join(dir, rel), 'utf8');
}

// HTML text or an attribute value decoded back to a plain string (named, decimal and hex
// character references).
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
export function decodeHtml(html) {
  return html.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (whole, name) => {
    if (name[0] === '#') {
      const hex = name[1] === 'x' || name[1] === 'X';
      return String.fromCodePoint(hex ? parseInt(name.slice(2), 16) : Number(name.slice(1)));
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}

// Every /_astro/<11-char YouTube id>.<hash>.jpg path a page mentions, in src attributes or
// in island props, as { id, path }. The hash is matched, never asserted.
export function youtubeThumbRefs(html) {
  const text = decodeHtml(html);
  return [...text.matchAll(/\/_astro\/([A-Za-z0-9_-]{11})\.[A-Za-z0-9_-]+\.jpg/g)].map((match) => ({ id: match[1], path: match[0] }));
}

// The file a root-relative `src` or `href` (such as /_astro/x.jpg) points to inside the
// build directory, with any query or fragment dropped. Throws for a URL with a host or one
// that would leave the build directory.
export function resolveSrc(dir, src) {
  if (!src.startsWith('/') || src.startsWith('//')) {
    throw new Error(`not a root-relative path: ${src}`);
  }
  const pathname = decodeURI(src.split(/[?#]/)[0]);
  const file = path.resolve(dir, `.${pathname}`);
  if (!file.startsWith(`${path.resolve(dir)}${path.sep}`)) {
    throw new Error(`${src} resolves outside the build directory`);
  }
  return file;
}

// True when resolveSrc(dir, src) names an existing file.
export function srcExists(dir, src) {
  return existsSync(resolveSrc(dir, src));
}
