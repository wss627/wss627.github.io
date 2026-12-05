// Integration tests on the built site: each page renders the entries of app/data.js it is
// built from, and carries the head tags a crawler needs. The site is built once for this
// file. One test per page, with one subtest per entry, so a failure names the entry.
// Hashed asset names are never asserted: every src is resolved to a file in the build.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as data from '../../app/data.js';
import { extractYouTubeVideoId } from '../../src/lib/youtube-ids.js';
import refreshed from '../../src/data/youtube.json' with { type: 'json' };
import {
  SITE_URL,
  buildSite,
  decodeHtml as decode,
  readPage,
  removeBuild,
  srcExists,
  youtubeThumbRefs,
} from '../helpers/build.mjs';

let dir;
before(async () => {
  dir = await buildSite();
});
after(() => removeBuild(dir));

// Every src="..." value on a page, decoded.
const srcsOf = (html) => [...html.matchAll(/\ssrc="([^"]*)"/g)].map((match) => decode(match[1]));

// The /_astro/<id>.<hash>.jpg path a page uses for a YouTube id (in a src or in island
// props), or undefined.
const thumbFor = (html, id) => youtubeThumbRefs(html).find((ref) => ref.id === id)?.path;

const titleOf = (html) => decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '');
const canonicalOf = (html) => html.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
const ogUrlOf = (html) => html.match(/<meta property="og:url" content="([^"]*)"/)?.[1];

test('home: every project has its card, title and cover; featured thumbnails exist', async (t) => {
  const html = readPage(dir, 'index.html');
  assert.equal(data.projects.length, 12);
  for (const [index, project] of data.projects.entries()) {
    await t.test(`projects[${index}] ${project.slug}`, () => {
      const card = html.match(new RegExp(`<article\\b([^>]*)\\bdata-slug="${project.slug}"[^>]*>([\\s\\S]*?)</article>`));
      assert.ok(card, `no <article data-slug="${project.slug}">`);
      assert.match(card[1], /class="editorial-project\b/);
      const heading = card[2].match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/);
      assert.ok(heading, 'card has no <h3>');
      assert.equal(decode(heading[1]), project.title);
      // A card may carry a dark and a light cover; the one from cover_url must be there.
      const covers = [...card[2].matchAll(/<img\b[^>]*\bclass="(?:[^"]*\s)?editorial-project-cover(?:\s[^"]*)?"[^>]*>/g)];
      assert.ok(covers.length > 0, 'card has no img.editorial-project-cover');
      const srcs = covers.map((cover) => decode(cover[0].match(/\ssrc="([^"]*)"/)?.[1] ?? ''));
      assert.ok(srcs.includes(project.cover_url), `cover srcs ${JSON.stringify(srcs)} lack ${project.cover_url}`);
      assert.ok(srcExists(dir, project.cover_url), `${project.cover_url} is not in the build`);
    });
  }
  for (const [index, video] of data.youtubeFeaturedVideos.entries()) {
    await t.test(`youtubeFeaturedVideos[${index}] ${video.id} thumbnail`, () => {
      const src = thumbFor(html, video.id);
      assert.ok(src, `no /_astro/${video.id}.<hash>.jpg on the page`);
      assert.ok(srcExists(dir, src), `${src} is not in the build`);
    });
  }
});

// The count a collaboration card shows: the refreshed YouTube views when the file holds
// the entry's video id, else the entry's own view_count; en-US grouping plus "+".
function expectedCount(entry) {
  const id = extractYouTubeVideoId(entry.url);
  const views = id ? refreshed.counts?.[id]?.views : undefined;
  return `${(views ?? entry.view_count).toLocaleString('en-US')}+`;
}

test('brand-collaborations: every entry in order, with its href and its count', async (t) => {
  const html = readPage(dir, 'brand-collaborations/index.html');
  const counts = [...html.matchAll(/<strong class="collab-reel-count">([^<]*)<\/strong>/g)].map((match) => decode(match[1]));
  let cursor = 0;
  for (const [index, entry] of data.featuredBrandCollaborations.entries()) {
    await t.test(`featuredBrandCollaborations[${index}] ${entry.url}`, () => {
      const href = `href="${entry.url.replaceAll('&', '&amp;')}"`;
      const at = html.indexOf(href, cursor);
      assert.ok(at >= 0, `${href} not found after the previous entry`);
      cursor = at;
      assert.equal(counts[index], expectedCount(entry));
    });
  }
  await t.test('no /_astro/<id> thumbnails', () => {
    assert.deepEqual(youtubeThumbRefs(html), []);
  });
});

test('youtube: every latest and featured video has its title and an existing thumbnail', async (t) => {
  const html = readPage(dir, 'youtube/index.html');
  const text = decode(html);
  for (const [index, video] of data.youtubeLatestVideos.entries()) {
    await t.test(`youtubeLatestVideos[${index}] ${video.id}`, () => {
      assert.ok(text.includes(video.title), `title not on the page: ${video.title}`);
      const src = thumbFor(html, video.id);
      assert.ok(src, `no /_astro/${video.id}.<hash>.jpg on the page`);
      assert.ok(srcExists(dir, src), `${src} is not in the build`);
    });
  }
  for (const [index, video] of data.youtubeFeaturedVideos.entries()) {
    await t.test(`youtubeFeaturedVideos[${index}] ${video.id}`, () => {
      assert.ok(text.includes(video.title), `title not on the page: ${video.title}`);
      assert.ok(srcsOf(html).includes(video.cover_url), `no src="${video.cover_url}"`);
      assert.ok(srcExists(dir, video.cover_url), `${video.cover_url} is not in the build`);
    });
  }
  const srcs = srcsOf(html);
  for (const src of srcs) {
    await t.test(`src ${src}`, () => {
      assert.ok(!src.includes('img.youtube.com'), 'hotlinks img.youtube.com');
      assert.ok(srcExists(dir, src), `${src} is not in the build`);
    });
  }
});

const PAGES = [
  { file: 'index.html', url: `${SITE_URL}/`, title: 'Lucy Wang | LUCY PORTFOLIO® – Creative Portfolio' },
  {
    file: 'brand-collaborations/index.html',
    url: `${SITE_URL}/brand-collaborations/`,
    title: 'Brand Collaborations | LUCY PORTFOLIO® — Lucy Wang',
  },
  // Same title as the home page; the legacy app/youtube/page.js sets no metadata either.
  { file: 'youtube/index.html', url: `${SITE_URL}/youtube/`, title: 'Lucy Wang | LUCY PORTFOLIO® – Creative Portfolio' },
];

test('head: title, canonical and og:url on every page; 404 is noindex', async (t) => {
  for (const page of PAGES) {
    await t.test(page.file, () => {
      const html = readPage(dir, page.file);
      assert.equal(titleOf(html), page.title);
      assert.equal(canonicalOf(html), page.url);
      assert.equal(ogUrlOf(html), page.url);
    });
  }
  await t.test('404.html', () => {
    const html = readPage(dir, '404.html');
    assert.equal(titleOf(html), 'Page not found | LUCY PORTFOLIO®');
    assert.ok(html.includes('<meta name="robots" content="noindex">'), 'no <meta name="robots" content="noindex">');
    assert.equal(canonicalOf(html), undefined);
    assert.equal(ogUrlOf(html), undefined);
  });
});

test('sitemap.xml lists the three pages; robots.txt points to it', async (t) => {
  await t.test('sitemap.xml', () => {
    const locs = [...readPage(dir, 'sitemap.xml').matchAll(/<loc>([^<]*)<\/loc>/g)].map((match) => decode(match[1]));
    assert.deepEqual(locs.toSorted(), PAGES.map((page) => page.url).toSorted());
  });
  await t.test('robots.txt', () => {
    const lines = readPage(dir, 'robots.txt').split(/\r?\n/);
    assert.ok(lines.includes(`Sitemap: ${SITE_URL}/sitemap.xml`), lines.join('\n'));
  });
});
