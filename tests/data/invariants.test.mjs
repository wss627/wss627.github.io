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
  // In app/data.js `category` is display text for the project modal on every project that
  // has it; lib/projects.js reads `category` as a slug only for CMS rows.
  category: known(
    [
      'donut-postcard',
      'cafe-humble',
      'mushroom-farm',
      'shiny-handmade',
      'ietaiwan-podcast',
      'lucy-heading-to-the-world',
      'kilmainham-gaol-books',
      'organic-content-growth',
      'retail-product-and-campaign-design',
      'investor-website-redesign',
      'travel-campaign-content',
    ].map((slug) => `projects ${slug}`),
    'category is display text for the modal, not a portfolioCategories slug'
  ),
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

// Image paths in an entry, as { field, src }. The fields, from reading app/data.js and the
// islands that render them: cover_url, cover_url_light, modal_cover_url, gallery[].src,
// reels_gallery[].src and ecommerce_showcase.products[].images[].src.
function imagePaths(entry) {
  const out = [];
  for (const field of ['cover_url', 'cover_url_light', 'modal_cover_url']) {
    if (entry[field] !== undefined) out.push({ field, src: entry[field] });
  }
  for (const field of ['gallery', 'reels_gallery']) {
    (entry[field] ?? []).forEach((image, i) => out.push({ field: `${field}[${i}].src`, src: image?.src }));
  }
  (entry.ecommerce_showcase?.products ?? []).forEach((product, i) => {
    (product.images ?? []).forEach((image, j) => {
      out.push({ field: `ecommerce_showcase.products[${i}].images[${j}].src`, src: image?.src });
    });
  });
  return out;
}

const publicDir = path.join(root, 'public');

// Why a site path does not name a file under public/, or null when it does.
function missingImage(src) {
  if (typeof src !== 'string' || !src.startsWith('/')) return 'is not a site path starting with /';
  const file = path.join(publicDir, src);
  if (!file.startsWith(publicDir + path.sep)) return 'points outside public/';
  if (!existsSync(file) || !statSync(file).isFile()) return `has no file at public${src}`;
  return null;
}

const IMAGE_EXT = /\.(avif|gif|jpe?g|png|svg|webp)$/i;

test('images: every image path in the data is a file under public/', async (t) => {
  const lists = ['youtubeFeaturedVideos', 'featuredBrandCollaborations', 'projects'];
  for (const { entry, name } of entriesOf(lists)) {
    await t.test(name, () => {
      const problems = imagePaths(entry)
        .map(({ field, src }) => [field, src, missingImage(src)])
        .filter(([, , why]) => why)
        .map(([field, src, why]) => `${field} ${src} ${why}`);
      assert.deepEqual(problems, []);
    });
  }
  // imageDimensions is keyed by image path; a key with no file is a stale size entry.
  for (const src of Object.keys(data.imageDimensions)) {
    await t.test(`imageDimensions ${src}`, () => {
      assert.equal(missingImage(src), null, `imageDimensions key ${src} ${missingImage(src)}`);
    });
  }
  // A new image field must be added to imagePaths() above, or its paths go unchecked.
  await t.test('every image-like string sits in a field this rule checks', () => {
    const checked = new Set(entriesOf(lists).flatMap(({ entry }) => imagePaths(entry).map(({ src }) => src)));
    const unchecked = [];
    const walk = (value, where) => {
      if (typeof value === 'string') {
        if (IMAGE_EXT.test(value) && !checked.has(value)) unchecked.push(`${where} ${value}`);
      } else if (Array.isArray(value)) {
        value.forEach((item, i) => walk(item, `${where}[${i}]`));
      } else if (value && typeof value === 'object') {
        for (const [key, item] of Object.entries(value)) walk(item, `${where}.${key}`);
      }
    };
    for (const [exported, value] of Object.entries(data)) {
      if (exported !== 'imageDimensions' && typeof value !== 'function') walk(value, exported);
    }
    assert.deepEqual(unchecked, []);
  });
});

test('categories: every projects[].categories value, and category when present, is a portfolioCategories slug', async (t) => {
  const slugs = data.portfolioCategories.map((category) => category.slug);
  for (const { list, entry, name } of entriesOf(['projects'])) {
    await t.test(name, async (t) => {
      await t.test('categories', () => {
        assert.ok(Array.isArray(entry.categories) && entry.categories.length > 0, 'categories is not a non-empty array');
        for (const value of entry.categories) assert.ok(slugs.includes(value), `categories value "${value}" is not a slug`);
      });
      if (entry.category !== undefined) {
        await t.test('category', { todo: todoFor('category', list, entry) }, () => {
          assert.ok(slugs.includes(entry.category), `category "${entry.category}" is not a slug`);
        });
      }
    });
  }
});

test('view_count: every featuredBrandCollaborations entry has a positive integer view_count', async (t) => {
  for (const { entry, name } of entriesOf(['featuredBrandCollaborations'])) {
    await t.test(name, () => {
      assert.ok(Number.isSafeInteger(entry.view_count) && entry.view_count > 0, `view_count ${entry.view_count} is not a positive integer`);
    });
  }
});

// Every YouTube id in the data, with where it was found: the id field of the YouTube lists,
// and every string that extractYouTubeVideoId() (the site's rule) reads an id from.
function youtubeIds() {
  const found = new Map();
  const add = (id, where) => found.set(id, [...(found.get(id) ?? []), where]);
  for (const list of ['youtubeFeaturedVideos', 'youtubeLatestVideos']) {
    data[list].forEach((video, i) => add(video.id, `${list}[${i}].id`));
  }
  const walk = (value, where) => {
    if (typeof value === 'string') {
      const id = extractYouTubeVideoId(value);
      if (id) add(id, where);
    } else if (Array.isArray(value)) {
      value.forEach((item, i) => walk(item, `${where}[${i}]`));
    } else if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) walk(item, `${where}.${key}`);
    }
  };
  for (const [exported, value] of Object.entries(data)) {
    if (typeof value !== 'function') walk(value, exported);
  }
  return found;
}

test('youtube thumbnails: every YouTube id has src/assets/youtube/<id>.jpg and a manifest.json entry', async (t) => {
  const thumbDir = path.join(root, 'src/assets/youtube');
  const manifest = JSON.parse(readFileSync(path.join(thumbDir, 'manifest.json'), 'utf8'));
  const ids = youtubeIds();
  await t.test('the data holds YouTube ids to check', () => assert.ok(ids.size > 0));
  for (const [id, where] of ids) {
    await t.test(`${id} (${where.join(', ')})`, () => {
      assert.match(String(id), /^[\w-]{11}$/, 'id is not an 11-character YouTube id');
      const file = path.join(thumbDir, `${id}.jpg`);
      assert.ok(existsSync(file) && statSync(file).isFile(), `no thumbnail at src/assets/youtube/${id}.jpg`);
      const items = (manifest.items ?? []).filter((item) => item.id === id);
      assert.equal(items.length, 1, `manifest.json has ${items.length} entries for ${id}`);
      assert.equal(items[0].file, `${id}.jpg`, 'manifest.json entry names another file');
    });
  }
});

// True when value is YYYY-MM-DD and names a day on the calendar (no 2026-02-30).
function isCalendarDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

test('isCalendarDate: accepts real days and rejects bad shapes and impossible days', () => {
  for (const good of ['2026-11-30', '2024-02-29', '2026-12-31']) assert.ok(isCalendarDate(good), good);
  for (const bad of ['2026-02-29', '2026-02-30', '2026-13-01', '2026-00-10', '2026-04-31', '2026-1-05', '2026-11-30T00:00:00Z', '', undefined]) {
    assert.ok(!isCalendarDate(bad), String(bad));
  }
});

test('published_at: each youtubeLatestVideos.published_at is a YYYY-MM-DD calendar date', async (t) => {
  for (const { entry, name } of entriesOf(['youtubeLatestVideos'])) {
    await t.test(name, () => {
      assert.ok(isCalendarDate(entry.published_at), `published_at ${entry.published_at} is not a YYYY-MM-DD calendar date`);
    });
  }
});

test('youtubeLastUpdatedIso: is a YYYY-MM-DD calendar date', () => {
  assert.ok(isCalendarDate(data.youtubeLastUpdatedIso), `youtubeLastUpdatedIso ${data.youtubeLastUpdatedIso} is not a YYYY-MM-DD calendar date`);
});
