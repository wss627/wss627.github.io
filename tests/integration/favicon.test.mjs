// Favicon and link-preview checks on the built site, without a browser. Every page uses
// public/favicon.png for the tab icon, and the one public/favicon.jpg for the home-screen
// icon and og:image. The site is built once for this file, with one subtest per built
// .html file.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { SITE_URL, buildSite, decodeHtml, readPage, removeBuild } from '../helpers/build.mjs';

// public/favicon.jpg: a 1254x1254 JPEG, shipped byte for byte.
const FAVICON_SHA256 = 'd12f4ae417ab20bf18c93ae262d5fc587ffc4c3bb22cd3090be167b0e5135b48';
const FAVICON_HREF = '/favicon.jpg';
// public/favicon.png: a 512x512 PNG with a transparent background, shipped byte for byte.
const ICON_SHA256 = '5baeedbc3f503c4653f79c23f5fc786bd8685d5b1f661b979e9a20bac0a8c883';
const ICON_HREF = '/favicon.png';

let dir;
let pages = [];
before(async () => {
  dir = await buildSite();
  pages = readdirSync(dir, { recursive: true })
    .map((file) => file.split('\\').join('/'))
    .filter((file) => file.endsWith('.html'))
    .sort();
});
after(() => removeBuild(dir));

// A start tag, with quoted attribute values that may hold ">" or "/".
const START_TAG = /<([a-zA-Z][\w:-]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*\/?>/g;
const ATTR = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
// Script and style text and comments may hold "<link" or "<meta" that is not markup.
const RAW_TEXT = /<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const COMMENT = /<!--[\s\S]*?-->/g;

// The attributes of a tag as { lowercased name: decoded value }; the first one wins.
function attributesOf(source) {
  const attributes = {};
  for (const match of source.matchAll(ATTR)) {
    const name = match[1].toLowerCase();
    if (!(name in attributes)) attributes[name] = decodeHtml(match[2] ?? match[3] ?? match[4] ?? '');
  }
  return attributes;
}

// The attributes of every <link> and <meta> of a page, as { links, metas }.
function headTags(html) {
  const links = [];
  const metas = [];
  for (const match of html.replace(RAW_TEXT, '').replace(COMMENT, '').matchAll(START_TAG)) {
    const tag = match[1].toLowerCase();
    if (tag === 'link') links.push(attributesOf(match[2]));
    if (tag === 'meta') metas.push(attributesOf(match[2]));
  }
  return { links, metas };
}

// The <link> elements whose rel list holds the given token.
const linksWithRel = (links, rel) => links.filter((link) => (link.rel ?? '').toLowerCase().split(/\s+/).includes(rel));

test('every built page links the favicon and the link-preview image', async (t) => {
  assert.ok(pages.length > 0, 'the build has no .html file');
  for (const page of pages) {
    await t.test(page, () => {
      const { links, metas } = headTags(readPage(dir, page));

      const icons = linksWithRel(links, 'icon');
      assert.equal(icons.length, 1, `expected exactly one <link rel="icon">, found ${icons.length}`);
      assert.equal(icons[0].type, 'image/png');
      assert.equal(icons[0].href, ICON_HREF);

      const touchIcons = linksWithRel(links, 'apple-touch-icon');
      assert.equal(touchIcons.length, 1, `expected exactly one <link rel="apple-touch-icon">, found ${touchIcons.length}`);
      assert.equal(touchIcons[0].href, FAVICON_HREF);

      // The content of the one <meta property="...">; fails when it is missing or repeated.
      const property = (name) => {
        const found = metas.filter((meta) => meta.property === name);
        assert.equal(found.length, 1, `expected exactly one <meta property="${name}">, found ${found.length}`);
        return found[0].content;
      };
      assert.equal(property('og:image'), `${SITE_URL}${FAVICON_HREF}`);
      assert.equal(property('og:image:type'), 'image/jpeg');
      assert.equal(property('og:image:width'), '1254');
      assert.equal(property('og:image:height'), '1254');
    });
  }
});

test('the built favicon.jpg is the original file, byte for byte', () => {
  const bytes = readFileSync(path.join(dir, 'favicon.jpg'));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), FAVICON_SHA256);
});

test('the built favicon.png is the original file, byte for byte', () => {
  const bytes = readFileSync(path.join(dir, 'favicon.png'));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), ICON_SHA256);
});
