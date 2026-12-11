// The gate after `astro build`. Checks dist/ and the source tree, prints one line per
// problem and a summary, and exits 1 on any problem. Schema checks (missing fields, a bad
// YouTube id, a missing cover image) already fail the build itself.

// Outside origins a built page may load files from (scripts, styles, images, frames,
// preconnect). One entry per origin, for example 'https://www.youtube-nocookie.com'.
// Plain <a> links to https pages are always fine and need no entry here.
const OUTSIDE_REQUEST_ALLOWLIST = [];

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname, relative, resolve } from 'node:path';
import { execSync } from 'node:child_process';

const DIST = 'dist';
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif']);
// Pages may load files only from their own origin. These hosts may appear as plain links.
const LINK_ONLY_OK = /^https:\/\//;
const problems = [];
const base = (process.env.BASE_PATH || '/').replace(/\/?$/, '/');

function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

if (!existsSync(DIST)) {
  console.error('verify: dist/ is missing; run the build first');
  process.exit(2);
}
const files = walk(DIST);
const htmlFiles = files.filter((f) => f.endsWith('.html'));

function existsInDist(urlPath) {
  let p = decodeURI(urlPath.split('#')[0].split('?')[0]);
  if (!p.startsWith(base)) return false;
  p = join(DIST, p.slice(base.length));
  return existsSync(p) && (statSync(p).isFile() || existsSync(join(p, 'index.html')));
}

let links = 0;
for (const f of htmlFiles) {
  const html = readFileSync(f, 'utf8');
  const where = relative(DIST, f);
  for (const m of html.matchAll(/<(a|link|script|img|source|iframe|video|audio)\b[^>]*?\s(href|src|srcset)="([^"]*)"/gi)) {
    const [, tag, attr, raw] = m;
    const values = attr.toLowerCase() === 'srcset' ? raw.split(',').map((s) => s.trim().split(/\s+/)[0]) : [raw];
    for (const v of values) {
      if (!v || v.startsWith('#') || v.startsWith('data:') || v.startsWith('mailto:') || v.startsWith('tel:')) continue;
      if (/^https?:\/\//.test(v)) {
        const linkOnly = tag.toLowerCase() === 'a' || (tag.toLowerCase() === 'link' && /rel="(canonical|me)"/.test(m[0]));
        if (!linkOnly && !OUTSIDE_REQUEST_ALLOWLIST.includes(new URL(v).origin)) problems.push(`outside request: ${where} <${tag} ${attr}="${v}">`);
        else if (!LINK_ONLY_OK.test(v)) problems.push(`insecure link: ${where} ${v}`);
        continue;
      }
      if (v.startsWith('/')) {
        links++;
        if (!existsInDist(v)) problems.push(`broken link: ${where} -> ${v}`);
      }
    }
  }
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    if (!/\salt="/.test(m[0])) problems.push(`image without alt: ${where}`);
  }
}

const sourceImages = existsSync('src') ? walk('src').concat(existsSync('public') ? walk('public') : []) : [];
let images = 0;
for (const f of sourceImages) {
  if (!IMAGE_EXT.has(extname(f).toLowerCase())) continue;
  images++;
  const size = statSync(f).size;
  if (size > MAX_IMAGE_BYTES) problems.push(`image too large: ${f} is ${(size / 1048576).toFixed(1)} MB (limit 2 MB)`);
}

// Sitemap: every <loc> is an absolute https URL in the trailing-slash form that maps to a
// built <path>/index.html under the base path, and every built index.html is listed unless
// it has a robots noindex meta tag. The 404 page is dist/404.html, not an index.html, so it
// is never expected in the list.
function isNoindex(html) {
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (/\sname=["']?robots["'\s/>]/i.test(tag) && /\scontent=["'][^"']*\bnoindex\b/i.test(tag)) return true;
  }
  return false;
}

const SITEMAP = join(DIST, 'sitemap.xml');
let sitemapUrls = 0;
if (!existsSync(SITEMAP)) {
  problems.push('sitemap: dist/sitemap.xml is missing');
} else {
  const listed = new Set();
  for (const [, raw] of readFileSync(SITEMAP, 'utf8').matchAll(/<loc>\s*([^<]*?)\s*<\/loc>/g)) {
    sitemapUrls++;
    const loc = raw.replace(/&amp;/g, '&');
    let url;
    try {
      url = new URL(loc);
    } catch {
      problems.push(`sitemap: not an absolute URL: ${loc}`);
      continue;
    }
    if (url.protocol !== 'https:') problems.push(`sitemap: not https: ${loc}`);
    if (url.search || url.hash) problems.push(`sitemap: URL has a query or fragment: ${loc}`);
    const path = decodeURI(url.pathname);
    if (!path.startsWith(base) || !path.endsWith('/')) {
      problems.push(`sitemap: URL is not a trailing-slash path under ${base}: ${loc}`);
      continue;
    }
    const page = join(DIST, path.slice(base.length), 'index.html');
    if (!existsSync(page)) problems.push(`sitemap: no built page for ${loc}`);
    else listed.add(page);
  }
  for (const f of htmlFiles) {
    if (!/(^|[\\/])index\.html$/.test(f) || listed.has(f)) continue;
    // A page that asks search engines not to index it does not belong in the sitemap.
    if (isNoindex(readFileSync(f, 'utf8'))) continue;
    problems.push(`sitemap: built page not listed: ${relative(DIST, f)}`);
  }
}

// Private patterns: one pattern per line in .private-patterns (never committed). The
// pre-commit hook reads the same file with grep -E, so a pattern may use only the syntax that
// node RegExp, GNU grep and BSD grep read the same way (the rules are in
// .private-patterns.example). Both sides match each line of a file on its own, so ^ and $ mean
// the start and end of a line. Problems name a pattern only by its line number in the file.

// A backslash may make one of these characters literal, and nothing else.
const ESCAPABLE = new Set('.^$|()?*+{}[]\\');

function sameRangeClass(a, b) {
  return [/^[0-9]$/, /^[a-z]$/, /^[A-Z]$/].some((r) => r.test(a) && r.test(b));
}

// Returns the index of the ']' that closes the bracket expression opened at p[start], or -1
// when the expression is outside the shared subset.
function bracketEnd(p, start) {
  let i = start + 1;
  if (p[i] === '^') i++;
  const items = [];
  for (; i < p.length; i++) {
    const c = p[i];
    // A leading ']' is a literal in grep but closes an empty class in RegExp.
    if (c === ']') return items.length ? i : -1;
    // No escapes, no [:class:] [=x=] [.x.] forms, ASCII only (grep may read bytes).
    if (c === '\\' || c === '[' || c < ' ' || c > '~') return -1;
    if (c === '-' && items.length && p[i + 1] !== ']') {
      const a = items[items.length - 1];
      const b = p[i + 1];
      // Ranges only inside 0-9, a-z or A-Z, in order, and never chained like a-c-e.
      if (a.length !== 1 || !sameRangeClass(a, b) || a > b) return -1;
      items[items.length - 1] = `${a}-${b}`;
      i++;
      continue;
    }
    items.push(c);
  }
  return -1;
}

function inSharedSubset(p) {
  let depth = 0;
  let canRepeat = false; // the item before may take a quantifier
  let emptyBranch = true; // nothing yet since the start, a '(' or a '|'
  for (let i = 0; i < p.length; i++) {
    const c = p[i];
    if (c === '\\') {
      if (!ESCAPABLE.has(p[++i])) return false;
      canRepeat = true;
      emptyBranch = false;
    } else if (c === '(') {
      depth++;
      canRepeat = false;
      emptyBranch = true;
    } else if (c === ')') {
      if (depth === 0 || emptyBranch) return false;
      depth--;
      canRepeat = true;
    } else if (c === '|') {
      if (emptyBranch) return false;
      canRepeat = false;
      emptyBranch = true;
    } else if (c === '?' || c === '*' || c === '+') {
      // Also rejects (?, lazy *? and stacked quantifiers.
      if (!canRepeat) return false;
      canRepeat = false;
    } else if (c === '{') {
      const m = /^\{(\d{1,3})(?:,(\d{1,3}))?\}/.exec(p.slice(i));
      if (!canRepeat || !m) return false;
      const lo = Number(m[1]);
      const hi = m[2] === undefined ? lo : Number(m[2]);
      if (lo > hi || hi > 255) return false;
      i += m[0].length - 1;
      canRepeat = false;
    } else if (c === '}' || c === ']') {
      return false;
    } else if (c === '[') {
      i = bracketEnd(p, i);
      if (i < 0) return false;
      canRepeat = true;
      emptyBranch = false;
    } else if (c === '^' || c === '$') {
      canRepeat = false;
      emptyBranch = false;
    } else if (c === '.') {
      canRepeat = true;
      emptyBranch = false;
    } else {
      if (c < ' ' || c === '\x7f') return false;
      // grep without a UTF-8 locale reads a non-ASCII character as several bytes, so a
      // quantifier after one would repeat only its last byte.
      canRepeat = c < '\x7f';
      emptyBranch = false;
    }
  }
  return depth === 0 && !emptyBranch;
}

// PRIVATE_PATTERNS_FILE names the pattern file when it is not .private-patterns in the tree,
// for example the CI secret mounted read-only outside the checkout.
const patternsFile = process.env.PRIVATE_PATTERNS_FILE || '.private-patterns';
if (process.env.PRIVATE_PATTERNS_FILE && !existsSync(patternsFile)) {
  console.error('verify: PRIVATE_PATTERNS_FILE is set but that file does not exist');
  process.exit(2);
}
let privateChecked = 'skipped (no .private-patterns file)';
if (existsSync(patternsFile)) {
  const patterns = [];
  let rejected = 0;
  readFileSync(patternsFile, 'utf8').split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    if (!inSharedSubset(line)) {
      problems.push(`private pattern #${i + 1}: unsupported syntax`);
      rejected++;
      return;
    }
    // A RegExp SyntaxError quotes the whole pattern, so never let it reach the output.
    let re;
    try {
      re = new RegExp(line, 'i');
    } catch {
      problems.push(`private pattern #${i + 1}: invalid`);
      rejected++;
      return;
    }
    patterns.push({ n: i + 1, re });
  });
  let tracked = [];
  try {
    tracked = execSync('git ls-files -co --exclude-standard', { encoding: 'utf8' }).split('\n').filter(Boolean);
  } catch {
    tracked = walk('.').filter((f) => !/^(node_modules|dist|\.git|\.astro|shots)\//.test(f));
  }
  tracked.push(...htmlFiles);
  let hits = 0;
  for (const f of tracked) {
    if (f === '.private-patterns' || resolve(f) === resolve(patternsFile) || !existsSync(f) || statSync(f).size > 5 * 1048576) continue;
    if (IMAGE_EXT.has(extname(f).toLowerCase())) continue;
    const lines = readFileSync(f, 'utf8').split('\n');
    for (const { n, re } of patterns) {
      if (lines.some((l) => re.test(l))) {
        hits++;
        problems.push(`private pattern #${n} found in ${f}`);
      }
    }
  }
  privateChecked = `${patterns.length + rejected} patterns${rejected ? `, ${rejected} rejected` : ''}, ${hits} hits`;
}

for (const p of problems) console.log(p);
console.log(`verify: ${htmlFiles.length} pages, ${links} internal links, ${images} source images, ${sitemapUrls} sitemap URLs, private check ${privateChecked}, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
