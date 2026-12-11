import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { heroWall, workProjects, collabViewCounts } from '../../src/lib/home.js';
import { projects, featuredBrandCollaborations } from '../../app/data.js';
import { extractYouTubeVideoId } from '../../src/lib/youtube-ids.js';

// The rules below are read from src/lib/home.js; the data is app/data.js as it is now.
const pinnedOrder = ['donut-postcard', 'cafe-humble', 'mushroom-farm', 'shiny-handmade'];
const collabWallCovers = {
  '/projects/brand-collaborations/toko-vs-speak-cover.jpg': '/projects/brand-collaborations/wall-toko.jpg',
  '/projects/brand-collaborations/lccnet-cover.jpg': '/projects/brand-collaborations/wall-lccnet.jpg',
  '/projects/brand-collaborations/skyscanner-cover.jpg': '/projects/brand-collaborations/wall-skyscanner.jpg',
  '/projects/brand-collaborations/coupang-cover.jpg': '/projects/brand-collaborations/wall-coupang.jpg',
};
const laneThreeGraphicSlugs = [
  'wall-default-3-2',
  'wall-default-3-3',
  'wall-default-3-4',
  'wall-default-3-1',
  'wall-default-3-5',
  'wall-default-3-6',
];
const pad = (index) => String(index + 1).padStart(2, '0');

test('heroWall: three lanes and totalProjects equal to the data.js project count', () => {
  const { wallColumns, totalProjects } = heroWall();
  assert.equal(wallColumns.length, 3);
  for (const lane of wallColumns) assert.ok(Array.isArray(lane) && lane.length > 0);
  assert.equal(totalProjects, projects.length);
});

test('heroWall: every tile has a slug, a title and a graphic or cover, and slugs are unique per lane', () => {
  for (const lane of heroWall().wallColumns) {
    const slugs = lane.map((tile) => tile.slug);
    assert.equal(new Set(slugs).size, slugs.length);
    for (const tile of lane) {
      assert.equal(typeof tile.slug, 'string');
      assert.equal(typeof tile.title, 'string');
      assert.ok(tile.graphic || tile.cover_url, tile.slug);
    }
  }
});

test('heroWall lane 1: graphic-design & pinned branding projects (excluding metric posters), at most 6', () => {
  const [lane] = heroWall().wallColumns;
  const excluded = new Set(['retail-product-and-campaign-design', 'investor-website-redesign']);
  const eligible = projects.filter(
    (p) => !excluded.has(p.slug) && (p.categories?.includes('graphic-design') || pinnedOrder.includes(p.slug))
  );
  assert.equal(lane.length, Math.min(6, eligible.length));
  for (const tile of lane) {
    assert.ok(!excluded.has(tile.slug), tile.slug);
    assert.ok(tile.categories?.includes('graphic-design') || pinnedOrder.includes(tile.slug), tile.slug);
  }
});

test('heroWall lane 1: pinned slugs come first in pinned order, the rest keep data.js order', () => {
  const [lane] = heroWall().wallColumns;
  const slugs = lane.map((tile) => tile.slug);
  const pinned = slugs.filter((slug) => pinnedOrder.includes(slug));
  assert.deepEqual(slugs.slice(0, pinned.length), pinned, 'pinned tiles lead the lane');
  assert.deepEqual(pinned, pinnedOrder.filter((slug) => pinned.includes(slug)));
  const dataOrder = projects.map((p) => p.slug);
  const rest = slugs.slice(pinned.length);
  assert.deepEqual(rest, [...rest].sort((a, b) => dataOrder.indexOf(a) - dataOrder.indexOf(b)));
});

test('heroWall lane 1: cafe-humble and mushroom-farm replace the +90% and +40% metric covers', () => {
  const slugs = heroWall().wallColumns[0].map((tile) => tile.slug);
  assert.ok(slugs.includes('cafe-humble'));
  assert.ok(slugs.includes('mushroom-farm'));
  assert.ok(!slugs.includes('retail-product-and-campaign-design'));
  assert.ok(!slugs.includes('investor-website-redesign'));
});

test('heroWall lanes 1 and 2: n is renumbered 01, 02, ... by position', () => {
  const [laneOne, laneTwo] = heroWall().wallColumns;
  for (const lane of [laneOne, laneTwo]) {
    assert.deepEqual(lane.map((tile) => tile.n), lane.map((_, index) => pad(index)));
  }
});

test('heroWall lane 1: the two digital-marketing wall covers replace cover_url and add cover_url_light', () => {
  const lane = heroWall().wallColumns[0];
  const covers = {
    'retail-product-and-campaign-design': 'california-umbrella-cover',
    'investor-website-redesign': 'capital-futures-cover',
  };
  for (const [slug, name] of Object.entries(covers)) {
    const tile = lane.find((t) => t.slug === slug);
    if (!tile) continue;
    assert.equal(tile.cover_url, `/projects/digital-marketing/${name}.jpg`);
    assert.equal(tile.cover_url_light, `/projects/digital-marketing/${name}-light.jpg`);
  }
  for (const tile of lane.filter((t) => !(t.slug in covers) && t.slug !== 'gojess-website-visuals')) {
    const source = projects.find((p) => p.slug === tile.slug);
    assert.equal(tile.cover_url, source.cover_url, tile.slug);
  }
  const gojess = lane.find((t) => t.slug === 'gojess-website-visuals');
  if (gojess) assert.equal(gojess.cover_url, '/projects/graphic-design/gojess/00-website-preview.jpg');
});

test('heroWall: data.js projects are not mutated', () => {
  const before = JSON.stringify(projects);
  heroWall();
  workProjects();
  assert.equal(JSON.stringify(projects), before);
});

test('heroWall lane 2: six tiles, the media projects first with their wall overrides', () => {
  const lane = heroWall().wallColumns[1];
  assert.equal(lane.length, 6);
  const hasIetaiwan = projects.some((p) => p.slug === 'ietaiwan-podcast');
  const hasLucy = projects.some((p) => p.slug === 'lucy-heading-to-the-world');
  const expectedHead = [
    ...(hasIetaiwan ? ['ietaiwan-podcast'] : []),
    'ietaiwan-podcast-social-feed',
    ...(hasLucy ? ['lucy-heading-to-the-world'] : []),
    'lucy-youtube-channel-wall',
  ];
  assert.deepEqual(lane.slice(0, expectedHead.length).map((t) => t.slug), expectedHead);
  for (const tile of lane.slice(expectedHead.length)) assert.match(tile.slug, /^wall-default-2-\d$/);

  const ietaiwan = lane.find((t) => t.slug === 'ietaiwan-podcast');
  if (ietaiwan) {
    assert.equal(ietaiwan.cover_url, '/projects/social-media/ietaiwan-podcast-logo.png');
    assert.equal(ietaiwan.cover_fit, 'contain');
    assert.equal(ietaiwan.cover_bg, '#050505');
  }
  const lucy = lane.find((t) => t.slug === 'lucy-heading-to-the-world');
  if (lucy) {
    assert.equal(lucy.cover_url, '/projects/social-media/lucy-heading-to-the-world-cover.jpg');
    assert.equal(lucy.cover_fit, undefined);
    assert.equal(lucy.cover_position, 'center 60%');
    assert.equal(lucy.wall_mask, 'blue-bl');
  }
});

test('heroWall lane 3: brand-collab tiles only for items with a known wall cover, then italki', () => {
  const lane = heroWall().wallColumns[2];
  const withWallCover = featuredBrandCollaborations.filter((item) => collabWallCovers[item.cover_url]);
  const collabTiles = lane.filter((t) => t.slug.startsWith('wall-collab-'));
  assert.deepEqual(
    collabTiles.map((t) => t.slug),
    [...withWallCover.map((_, index) => `wall-collab-${index + 1}`), 'wall-collab-italki']
  );
  for (const [index, item] of withWallCover.entries()) {
    const tile = collabTiles[index];
    assert.equal(tile.title, item.title);
    assert.equal(tile.client, item.brand);
    assert.equal(tile.graphic, item.graphic);
    assert.equal(tile.cover_url, collabWallCovers[item.cover_url]);
  }
  for (const tile of collabTiles) {
    assert.equal(tile.href, '/brand-collaborations');
    assert.equal(tile.cover_position, 'center center');
  }
  const skipped = featuredBrandCollaborations.filter((item) => !collabWallCovers[item.cover_url]);
  for (const item of skipped) assert.ok(!collabTiles.some((t) => t.title === item.title), item.title);
});

test('heroWall lane 3: collab tiles and graphics alternate, starting with a collab tile', () => {
  const lane = heroWall().wallColumns[2];
  const collabTiles = lane.filter((t) => t.slug.startsWith('wall-collab-'));
  const graphics = lane.filter((t) => !t.slug.startsWith('wall-collab-'));
  assert.deepEqual(graphics.map((t) => t.slug), laneThreeGraphicSlugs);
  assert.equal(lane.length, collabTiles.length + graphics.length);

  const expected = [];
  for (let i = 0; i < Math.max(collabTiles.length, graphics.length); i += 1) {
    if (collabTiles[i]) expected.push(collabTiles[i].slug);
    if (graphics[i]) expected.push(graphics[i].slug);
  }
  assert.deepEqual(lane.map((t) => t.slug), expected);
  assert.ok(lane[0].slug.startsWith('wall-collab-'));
});

test('workProjects: every data.js project, in data.js order, with its own fields kept', () => {
  const list = workProjects();
  assert.deepEqual(list.map((p) => p.slug), projects.map((p) => p.slug));
  for (const [index, item] of list.entries()) {
    const source = projects[index];
    for (const key of Object.keys(source)) {
      if (['url', 'external', 'media_ratio'].includes(key)) continue;
      assert.deepEqual(item[key], source[key], `${item.slug}.${key}`);
    }
    assert.equal(item.n, source.n);
  }
});

test('workProjects: url is the project url or null', () => {
  for (const [index, item] of workProjects().entries()) {
    assert.equal(item.url, projects[index].url || null, item.slug);
  }
});

test('workProjects: external is the boolean from data.js, else true only for an http(s) url', () => {
  for (const [index, item] of workProjects().entries()) {
    const source = projects[index];
    assert.equal(typeof item.external, 'boolean', item.slug);
    const expected = typeof source.external === 'boolean' ? source.external : /^https?:\/\//i.test(source.url || '');
    assert.equal(item.external, expected, item.slug);
  }
});

test('workProjects: a site-relative url is not external', () => {
  for (const item of workProjects()) {
    if (typeof item.url === 'string' && item.url.startsWith('/')) assert.equal(item.external, false, item.slug);
  }
});

test('workProjects: media_ratio is kept, or follows landscape, portrait, square by position', () => {
  const byPosition = ['landscape', 'portrait', 'square'];
  for (const [index, item] of workProjects().entries()) {
    const expected = projects[index].media_ratio || byPosition[index % 3];
    assert.equal(item.media_ratio, expected, item.slug);
  }
});

test('collabViewCounts: one entry per brand-collaboration url', () => {
  const counts = collabViewCounts();
  assert.deepEqual(Object.keys(counts).sort(), [...new Set(featuredBrandCollaborations.map((i) => i.url))].sort());
});

test('collabViewCounts: refreshed YouTube counts win, every other link keeps the data.js view_count', () => {
  const refreshed = JSON.parse(readFileSync(new URL('../../src/data/youtube.json', import.meta.url), 'utf8')).counts ?? {};
  const counts = collabViewCounts();
  for (const item of featuredBrandCollaborations) {
    const views = refreshed[extractYouTubeVideoId(item.url)]?.views;
    const expected = Number.isSafeInteger(views) && views > 0 ? views : Number(item.view_count);
    assert.equal(counts[item.url], expected, item.url);
  }
});

test('collabViewCounts: every value is a number or null', () => {
  for (const [url, value] of Object.entries(collabViewCounts())) {
    assert.ok(value === null || Number.isFinite(value), url);
  }
});
