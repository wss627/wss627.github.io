// The gate after `astro build`. Checks dist/ and the source tree, prints one line per
// problem and a summary, and exits 1 on any problem. Schema checks (missing fields, a bad
// YouTube id, a missing cover image) already fail the build itself.

// Outside origins a built page may load files from (scripts, styles, images, frames,
// preconnect). One entry per origin, for example 'https://www.youtube-nocookie.com'.
// Plain <a> links to https pages are always fine and need no entry here.
const OUTSIDE_REQUEST_ALLOWLIST = [];

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname, relative } from 'node:path';
import { execSync } from 'node:child_process';

const DIST = 'dist';
const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;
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
  if (size > MAX_IMAGE_BYTES) problems.push(`image too large: ${f} is ${(size / 1048576).toFixed(1)} MB (limit 1.5 MB)`);
}

// Private patterns: one regular expression per line in .private-patterns (never committed).
let privateChecked = 'skipped (no .private-patterns file)';
if (existsSync('.private-patterns')) {
  const patterns = readFileSync('.private-patterns', 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  let tracked = [];
  try {
    tracked = execSync('git ls-files -co --exclude-standard', { encoding: 'utf8' }).split('\n').filter(Boolean);
  } catch {
    tracked = walk('.').filter((f) => !/^(node_modules|dist|\.git|\.astro|shots)\//.test(f));
  }
  tracked.push(...htmlFiles);
  let hits = 0;
  for (const f of tracked) {
    if (f === '.private-patterns' || !existsSync(f) || statSync(f).size > 5 * 1048576) continue;
    if (IMAGE_EXT.has(extname(f).toLowerCase())) continue;
    const text = readFileSync(f, 'utf8');
    for (const p of patterns) {
      if (new RegExp(p, 'i').test(text)) {
        hits++;
        problems.push(`private pattern #${patterns.indexOf(p) + 1} found in ${f}`);
      }
    }
  }
  privateChecked = `${patterns.length} patterns, ${hits} hits`;
}

for (const p of problems) console.log(p);
console.log(`verify: ${htmlFiles.length} pages, ${links} internal links, ${images} source images, private check ${privateChecked}, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
