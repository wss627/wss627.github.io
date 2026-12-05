// Data invariants on app/data.js: the rules the unified data format will enforce. Each rule
// is one test with one subtest per entry, so a failure names the entry. A subtest marked
// todo is a known break in the current data, listed by entry in KNOWN; every other entry is
// held to the rule. Paths resolve from this file, so a copy of the repository tests itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import * as data from '../../app/data.js';
import { extractYouTubeVideoId } from '../../src/lib/youtube-ids.js';

const root = path.resolve(import.meta.dirname, '../..');

// An entry is named by its list, index and slug (or id, or url when it has neither).
const ident = (entry) => entry.slug ?? entry.id ?? entry.url;
const label = (list, index, entry) => `${list}[${index}] ${ident(entry)}`;
const entriesOf = (lists) => lists.flatMap((list) => data[list].map((entry, index) => ({ list, entry, name: label(list, index, entry) })));

// Known breaks: rule -> { '<list> <ident>': reason }.
const known = (keys, reason) => Object.fromEntries(keys.map((key) => [key, reason]));
const KNOWN = {
  slug: known(
    [
      'featuredBrandCollaborations https://www.youtube.com/watch?v=LQRo86vdEdU&t=6s',
      'featuredBrandCollaborations https://www.youtube.com/shorts/5qn7WHEp-4k',
      'featuredBrandCollaborations https://www.instagram.com/p/DbVOxPABjVA/',
      'featuredBrandCollaborations https://www.youtube.com/shorts/DuiyXhKGMzw',
      'featuredBrandCollaborations https://www.instagram.com/reel/DdGkYKCIbUh/',
      'featuredBrandCollaborations https://www.instagram.com/reel/DfZBSJNBm-D/',
      'featuredBrandCollaborations https://www.instagram.com/reel/DaNm0hyqc6s/',
      'featuredBrandCollaborations https://www.youtube.com/watch?v=V7lVeDnq1ms',
      'featuredBrandCollaborations https://youtu.be/g8bnEy-pCOA',
    ],
    'no slug yet; the brand-collaborations grid falls back to `${url}-${index}`'
  ),
  link: {
    'projects lucy-heading-to-the-world':
      'shares the YouTube and Instagram channel links with organic-content-growth',
    'projects toko-vs-speak': 'its url /brand-collaborations is also a link in organic-content-growth',
    'projects organic-content-growth':
      'shares the YouTube and Instagram channel links with lucy-heading-to-the-world, and /brand-collaborations with toko-vs-speak',
  },
};
const todoFor = (rule, list, entry) => KNOWN[rule]?.[`${list} ${ident(entry)}`];

test('slug: unique within each list, and across projects and featuredBrandCollaborations', async (t) => {
  for (const lists of [['projects', 'featuredBrandCollaborations'], ['portfolioCategories']]) {
    const entries = entriesOf(lists);
    const owners = new Map();
    for (const { entry, name } of entries) owners.set(entry.slug, [...(owners.get(entry.slug) ?? []), name]);
    for (const { list, entry, name } of entries) {
      await t.test(name, { todo: todoFor('slug', list, entry) }, () => {
        assert.equal(typeof entry.slug, 'string', 'slug is missing');
        assert.notEqual(entry.slug.trim(), '', 'slug is empty');
        assert.deepEqual(owners.get(entry.slug), [name], `slug "${entry.slug}" is used by more than one entry`);
      });
    }
  }
});

// Every link to a work in an entry, as { field, url }. Shapes, from the code that reads them:
// url and video_url are strings; video_urls and external_videos are string arrays
// (lib/projects.js, the islands); links and ecommerce_showcase.products[].links are
// [{ label, url }]; reels_gallery is [{ src, caption, url }].
function workLinks(entry) {
  const out = [];
  for (const field of ['url', 'video_url']) if (entry[field] !== undefined) out.push({ field, url: entry[field] });
  for (const field of ['video_urls', 'external_videos']) {
    (entry[field] ?? []).forEach((url, i) => out.push({ field: `${field}[${i}]`, url }));
  }
  (entry.links ?? []).forEach((link, i) => out.push({ field: `links[${i}].url`, url: link?.url }));
  (entry.reels_gallery ?? []).forEach((reel, i) => {
    if (reel.url !== undefined) out.push({ field: `reels_gallery[${i}].url`, url: reel.url });
  });
  (entry.ecommerce_showcase?.products ?? []).forEach((product, i) => {
    (product.links ?? []).forEach((link, j) => {
      out.push({ field: `ecommerce_showcase.products[${i}].links[${j}].url`, url: link?.url });
    });
  });
  return out;
}

// Comparison form of a link: a YouTube t= parameter and a trailing slash are dropped.
// Site paths such as /brand-collaborations resolve against a placeholder origin.
function linkKey(url) {
  const parsed = new URL(url, 'https://site.invalid');
  const host = parsed.hostname;
  if ((host === 'youtu.be' || host === 'youtube.com' || host.endsWith('.youtube.com')) && parsed.searchParams.has('t')) {
    parsed.searchParams.delete('t');
  }
  if (parsed.pathname.length > 1) parsed.pathname = parsed.pathname.replace(/\/+$/, '');
  return parsed.href;
}

test('links: each work link (url, video_urls, links, external_videos) belongs to one entry', async (t) => {
  const entries = entriesOf(['youtubeFeaturedVideos', 'featuredBrandCollaborations', 'projects']);
  const owners = new Map();
  for (const { entry, name } of entries) {
    for (const { url } of workLinks(entry)) {
      if (typeof url !== 'string' || url === '') continue;
      const key = linkKey(url);
      owners.set(key, new Set([...(owners.get(key) ?? []), name]));
    }
  }
  for (const { list, entry, name } of entries) {
    await t.test(name, { todo: todoFor('link', list, entry) }, () => {
      const problems = [];
      for (const { field, url } of workLinks(entry)) {
        if (typeof url !== 'string' || url === '') {
          problems.push(`${field} is not a non-empty string`);
          continue;
        }
        const others = [...owners.get(linkKey(url))].filter((owner) => owner !== name);
        if (others.length > 0) problems.push(`${field} ${url} is also a link in ${others.join(', ')}`);
      }
      assert.deepEqual(problems, []);
    });
  }
});
