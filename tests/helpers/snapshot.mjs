// Page snapshots: pageView() turns a built HTML page into a stable plain-text view, and
// matchSnapshot() compares that view with tests/snapshots/<name>.txt. The view keeps what a
// visitor and a crawler get from the page, in document order, and leaves out markup, scripts
// and island props, so a rewrite of the data or the components that renders the same content
// gives the same view. String and regex parsing only; no dependency.
//
// The view holds:
//   [title] [description] [canonical] [robots]   from <head>; "(none)" when absent
//   one line per block element                   the visible text of <body>, whitespace
//                                                collapsed, &amp; &lt; &gt; &quot; &#39;
//                                                &nbsp; decoded (&nbsp; counts as a space)
//   [a] <href>                                   every <a href>, after the text line of the
//   [img] <src> alt="<alt>"                      block it sits in; (no alt) when absent
// Values that change on purpose are masked: /_astro/<name>.<hash>.<ext> becomes
// /_astro/<name>.<ext>, the text of every collab-reel-count element becomes <count>, and
// "UPDATED <a date>" becomes "UPDATED <date>". A refresh-youtube run never changes a view.
//
// UPDATE_SNAPSHOTS=1 writes the snapshot files instead of comparing; read the diff before
// committing them.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { repoRoot } from './child.mjs';

export const snapshotDir = path.join(repoRoot, 'tests', 'snapshots');

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };
// One pass, so &amp;lt; stays &lt; instead of becoming <.
const decode = (text) => text.replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (entity) => ENTITIES[entity]);
// \s includes U+00A0, so a decoded &nbsp; collapses into a plain space.
const collapse = (text) => text.replace(/\s+/g, ' ').trim();

// Elements that start and end a line of text. Everything else (a, span, strong, button,
// astro-island...) is inline and joins the text around it; <br> counts as a space.
const BLOCKS = new Set(
  (
    'address article aside blockquote body caption dd details dialog div dl dt fieldset ' +
    'figcaption figure footer form h1 h2 h3 h4 h5 h6 header hgroup hr legend li main nav ol ' +
    'option p pre section summary table tbody td tfoot th thead tr ul'
  ).split(' ')
);

// A start or end tag, with quoted attribute values that may hold ">" or "/".
const TAG = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*\/?>/g;
const ATTR = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
// Comments and elements whose content is never shown. One alternation, so whichever starts
// first wins (a script that contains "<!--", or a comment that contains "<script").
const HIDDEN = /<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const ASTRO_HASH = /\/_astro\/([\w.@-]+?)\.[\w-]+\.([A-Za-z0-9]+)(?![\w.-])/g;
const COUNT = /(<([a-zA-Z][\w-]*)\b[^>]*\sclass\s*=\s*"(?:[^"]*\s)?collab-reel-count(?:\s[^"]*)?"[^>]*>)[\s\S]*?(<\/\2\s*>)/g;
const UPDATED = /\bUPDATED\s+(?:\d{1,2}\s+[A-Za-z]+\.?\s+\d{4}|\d{4}-\d{2}-\d{2})\b/g;

// The attributes of a tag as { lowercased name: decoded value }; the first one wins.
function attributesOf(source) {
  const attributes = {};
  for (const match of source.matchAll(ATTR)) {
    const name = match[1].toLowerCase();
    if (!(name in attributes)) attributes[name] = decode(match[2] ?? match[3] ?? match[4] ?? '');
  }
  return attributes;
}

function headLines(head) {
  const title = head.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i);
  const found = { description: undefined, canonical: undefined, robots: undefined };
  for (const match of head.matchAll(TAG)) {
    if (match[1]) continue;
    const tag = match[2].toLowerCase();
    const attributes = attributesOf(match[3]);
    if (tag === 'meta' && attributes.name === 'description') found.description ??= attributes.content;
    if (tag === 'meta' && attributes.name === 'robots') found.robots ??= attributes.content;
    if (tag === 'link' && attributes.rel === 'canonical') found.canonical ??= attributes.href;
  }
  const show = (value) => (value === undefined ? '(none)' : collapse(value));
  return [
    `[title] ${show(title ? decode(title[1]) : undefined)}`,
    `[description] ${show(found.description)}`,
    `[canonical] ${show(found.canonical)}`,
    `[robots] ${show(found.robots)}`,
  ];
}

function bodyLines(body) {
  const lines = [];
  let text = '';
  let pending = []; // [a] and [img] lines of the current block, written after its text
  const flush = () => {
    const line = collapse(decode(text)).replace(UPDATED, 'UPDATED <date>');
    if (line) lines.push(line);
    lines.push(...pending);
    text = '';
    pending = [];
  };
  let last = 0;
  for (const match of body.matchAll(TAG)) {
    text += body.slice(last, match.index);
    last = match.index + match[0].length;
    const tag = match[2].toLowerCase();
    if (BLOCKS.has(tag)) {
      flush();
      continue;
    }
    if (match[1]) continue;
    if (tag === 'br') {
      text += ' ';
    } else if (tag === 'a') {
      const attributes = attributesOf(match[3]);
      if ('href' in attributes) pending.push(`[a] ${attributes.href.trim()}`);
    } else if (tag === 'img') {
      const attributes = attributesOf(match[3]);
      const alt = 'alt' in attributes ? `alt="${collapse(attributes.alt)}"` : '(no alt)';
      pending.push(`[img] ${(attributes.src ?? '').trim()} ${alt}`);
    }
  }
  text += body.slice(last);
  flush();
  return lines;
}

// The stable text view of a built HTML page, ending in a newline.
export function pageView(html) {
  const page = html.replace(ASTRO_HASH, '/_astro/$1.$2').replace(COUNT, '$1&lt;count&gt;$3').replace(HIDDEN, '');
  const head = page.match(/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i)?.[1] ?? '';
  const bodyStart = page.search(/<body\b/i);
  const bodyEnd = page.search(/<\/body\s*>/i);
  const body = bodyStart < 0 ? '' : page.slice(bodyStart, bodyEnd > bodyStart ? bodyEnd : undefined);
  return `${[...headLines(head), ...bodyLines(body)].join('\n')}\n`;
}

// The lines that differ between two line lists, as "- <n>: <line>" (only in the snapshot)
// and "+ <n>: <line>" (only in the page), with 1-based line numbers. A longest common
// subsequence over the lines that differ, so one inserted line shows as one line.
function differingLines(expected, actual) {
  let start = 0;
  while (start < expected.length && start < actual.length && expected[start] === actual[start]) start++;
  let endE = expected.length;
  let endA = actual.length;
  while (endE > start && endA > start && expected[endE - 1] === actual[endA - 1]) {
    endE--;
    endA--;
  }
  const x = expected.slice(start, endE);
  const y = actual.slice(start, endA);
  const removed = (i) => `- ${start + i + 1}: ${x[i]}`;
  const added = (j) => `+ ${start + j + 1}: ${y[j]}`;
  if (x.length * y.length > 25_000_000) {
    // Too large for the table; list the changed region as a whole.
    return [...x.map((_, i) => removed(i)), ...y.map((_, j) => added(j))];
  }
  const width = y.length + 1;
  const lcs = new Uint32Array((x.length + 1) * width);
  for (let i = x.length - 1; i >= 0; i--) {
    for (let j = y.length - 1; j >= 0; j--) {
      lcs[i * width + j] =
        x[i] === y[j] ? lcs[(i + 1) * width + j + 1] + 1 : Math.max(lcs[(i + 1) * width + j], lcs[i * width + j + 1]);
    }
  }
  const out = [];
  let i = 0;
  let j = 0;
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) {
      i++;
      j++;
    } else if (i < x.length && (j === y.length || lcs[(i + 1) * width + j] >= lcs[i * width + j + 1])) {
      out.push(removed(i++));
    } else {
      out.push(added(j++));
    }
  }
  return out;
}

// Compares text with tests/snapshots/<name>.txt and fails with the first 20 differing
// lines. With UPDATE_SNAPSHOTS=1 it writes the file instead and passes. Without the file
// (and without UPDATE_SNAPSHOTS=1) it fails.
export function matchSnapshot(t, name, text) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) throw new Error(`bad snapshot name: ${name}`);
  const rel = `tests/snapshots/${name}.txt`;
  const file = path.join(snapshotDir, `${name}.txt`);
  const current = existsSync(file) ? readFileSync(file, 'utf8') : undefined;
  if (process.env.UPDATE_SNAPSHOTS === '1') {
    if (current === text) {
      t.diagnostic(`${rel} unchanged`);
    } else {
      mkdirSync(snapshotDir, { recursive: true });
      writeFileSync(file, text);
      t.diagnostic(`${rel} ${current === undefined ? 'written' : 'updated'}; read the diff before committing`);
    }
    return;
  }
  if (current === undefined) {
    assert.fail(`no snapshot ${rel}; run UPDATE_SNAPSHOTS=1 npm test to write it, then read it before committing`);
  }
  if (current === text) return;
  const diff = differingLines(current.split('\n'), text.split('\n'));
  assert.fail(
    `the page no longer matches ${rel} (${diff.length} differing lines; - snapshot, + page; first 20 below).\n` +
      'If the change is intended, run UPDATE_SNAPSHOTS=1 npm test and read the diff before committing.\n' +
      diff.slice(0, 20).join('\n')
  );
}
