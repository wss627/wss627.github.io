// Data invariants on app/data.js: the rules enforced by the unified data format and
// build-time schema. Each rule is one test with one subtest per entry, so a failure names
// the entry. Paths resolve from this file, so a copy of the repository tests itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import * as data from '../../app/data.js';
import { LINK_KINDS, classifyLinks, isCalendarDate, linkKey, validatePortfolioData } from '../../src/lib/data-schema.js';
import { extractYouTubeVideoId } from '../../src/lib/youtube-ids.js';

const root = path.resolve(import.meta.dirname, '../..');

// An entry is named by its list, index and slug (or id, or url when it has neither).
const ident = (entry) => entry.slug ?? entry.id ?? entry.url;
const label = (list, index, entry) => `${list}[${index}] ${ident(entry)}`;
const entriesOf = (lists) => lists.flatMap((list) => data[list].map((entry, index) => ({ list, entry, name: label(list, index, entry) })));

test('schema: validatePortfolioData(data) passes with zero errors', () => {
  assert.deepEqual(validatePortfolioData(data), []);
});

test('slug: unique within each list, and across projects and featuredBrandCollaborations', async (t) => {
  for (const lists of [['projects', 'featuredBrandCollaborations'], ['portfolioCategories']]) {
    const entries = entriesOf(lists);
    const owners = new Map();
    for (const { entry, name } of entries) owners.set(entry.slug, [...(owners.get(entry.slug) ?? []), name]);
    for (const { entry, name } of entries) {
      await t.test(name, () => {
        assert.equal(typeof entry.slug, 'string', 'slug is missing');
        assert.notEqual(entry.slug.trim(), '', 'slug is empty');
        assert.deepEqual(owners.get(entry.slug), [name], `slug "${entry.slug}" is used by more than one entry`);
      });
    }
  }
});

test('links: each link is classified (work/channel/site) and every work link belongs to one entry', async (t) => {
  const entries = entriesOf(['youtubeFeaturedVideos', 'featuredBrandCollaborations', 'projects']);
  const workOwners = new Map();
  for (const { entry, name } of entries) {
    for (const { url, kind } of classifyLinks(entry)) {
      if (kind !== 'work' || typeof url !== 'string' || url === '') continue;
      const key = linkKey(url);
      workOwners.set(key, new Set([...(workOwners.get(key) ?? []), name]));
    }
  }
  for (const { entry, name } of entries) {
    await t.test(name, () => {
      const problems = [];
      for (const { field, url, kind } of classifyLinks(entry)) {
        if (typeof url !== 'string' || url === '') {
          problems.push(`${field} is not a non-empty string`);
          continue;
        }
        if (!LINK_KINDS.has(kind)) {
          problems.push(`${field} has invalid kind ${JSON.stringify(kind)}`);
          continue;
        }
        if (kind === 'work') {
          const others = [...workOwners.get(linkKey(url))].filter((owner) => owner !== name);
          if (others.length > 0) problems.push(`${field} ${url} is also a work link in ${others.join(', ')}`);
        }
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

test('categories: every projects[].categories value is a portfolioCategories slug, and display text uses discipline_label', async (t) => {
  const slugs = data.portfolioCategories.map((category) => category.slug);
  for (const { entry, name } of entriesOf(['projects'])) {
    await t.test(name, async (t) => {
      await t.test('categories', () => {
        assert.ok(Array.isArray(entry.categories) && entry.categories.length > 0, 'categories is not a non-empty array');
        for (const value of entry.categories) assert.ok(slugs.includes(value), `categories value "${value}" is not a slug`);
      });
      await t.test('no deprecated category field', () => {
        assert.equal(entry.category, undefined, 'category is deprecated; use discipline_label');
      });
      if (entry.discipline_label !== undefined) {
        await t.test('discipline_label', () => {
          assert.equal(typeof entry.discipline_label, 'string');
          assert.notEqual(entry.discipline_label.trim(), '');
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
