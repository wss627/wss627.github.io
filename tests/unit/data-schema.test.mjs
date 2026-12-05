import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as realData from '../../app/data.js';
import { assertValidPortfolioData, validatePortfolioData } from '../../src/lib/data-schema.js';

function cloneData() {
  return structuredClone({
    portfolioCategories: realData.portfolioCategories,
    projects: realData.projects,
    featuredBrandCollaborations: realData.featuredBrandCollaborations,
    youtubeFeaturedVideos: realData.youtubeFeaturedVideos,
    youtubeLatestVideos: realData.youtubeLatestVideos,
    youtubeLastUpdatedIso: realData.youtubeLastUpdatedIso,
  });
}

test('validatePortfolioData: accepts the real app/data.js module', () => {
  assert.deepEqual(validatePortfolioData(realData), []);
  assert.doesNotThrow(() => assertValidPortfolioData(realData));
});

test('validatePortfolioData: rejects missing or duplicate slugs across projects and collabs', () => {
  const missingSlug = cloneData();
  delete missingSlug.featuredBrandCollaborations[0].slug;
  assert.ok(validatePortfolioData(missingSlug).some((e) => e.includes('slug')));

  const dupSlug = cloneData();
  dupSlug.featuredBrandCollaborations[0].slug = dupSlug.projects[0].slug;
  assert.ok(validatePortfolioData(dupSlug).some((e) => e.includes('already used')));
});

test('validatePortfolioData: rejects deprecated category field and unknown category slugs', () => {
  const withDeprecated = cloneData();
  withDeprecated.projects[0].category = 'Illustration / Print';
  assert.ok(validatePortfolioData(withDeprecated).some((e) => e.includes('deprecated')));

  const badCategory = cloneData();
  badCategory.projects[0].categories = ['not-a-category'];
  assert.ok(validatePortfolioData(badCategory).some((e) => e.includes('unknown category slug')));
});

test('validatePortfolioData: rejects duplicate work links across entries, allows shared channel/site links', () => {
  const dupWork = cloneData();
  dupWork.projects[0].links = [
    { label: 'Duplicate work', url: dupWork.featuredBrandCollaborations[0].url, kind: 'work' },
  ];
  assert.ok(validatePortfolioData(dupWork).some((e) => e.includes('duplicates work link')));

  const badKind = cloneData();
  badKind.projects[0].links = [{ label: 'Missing kind', url: 'https://example.com' }];
  assert.ok(validatePortfolioData(badKind).some((e) => e.includes('.kind')));

  const siteUrlMismatch = cloneData();
  siteUrlMismatch.projects[0].links = [{ label: 'Bad site', url: 'https://example.com', kind: 'site' }];
  assert.ok(validatePortfolioData(siteUrlMismatch).some((e) => e.includes('kind "site"')));
});

test('assertValidPortfolioData: throws when data has schema errors', () => {
  const bad = cloneData();
  bad.youtubeLastUpdatedIso = '2026-02-30';
  assert.throws(() => assertValidPortfolioData(bad), /Invalid portfolio data/);
});
