// Build-time schema validator for app/data.js.
// Enforces the unified portfolio data format:
//   1. Every project, brand collaboration and category has a unique kebab-case slug.
//   2. Links are classified as 'work', 'channel', or 'site'; only 'work' links must be
//      unique across entries.
//   3. Projects use `categories` (valid category slugs) for filtering and
//      `discipline_label` (never `category`) for modal display text.
//   4. Dates, YouTube ids, image paths and view counts match their expected formats.

export const LINK_KINDS = new Set(['work', 'channel', 'site']);

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const YOUTUBE_ID_RE = /^[\w-]{11}$/;
const HTTP_URL_RE = /^https?:\/\/.+/;

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function isSitePath(value) {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//');
}

// True when value is YYYY-MM-DD and names a real calendar day (rejects 2026-02-30).
export function isCalendarDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

// Comparison form of a link: drops YouTube t= timestamp and trailing slashes.
export function linkKey(url) {
  const parsed = new URL(url, 'https://site.invalid');
  const host = parsed.hostname;
  if ((host === 'youtu.be' || host === 'youtube.com' || host.endsWith('.youtube.com')) && parsed.searchParams.has('t')) {
    parsed.searchParams.delete('t');
  }
  if (parsed.pathname.length > 1) parsed.pathname = parsed.pathname.replace(/\/+$/, '');
  return parsed.href;
}

function isChannelUrl(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname;
    if (host === 'youtube.com' || host.endsWith('.youtube.com')) {
      return /^\/(@[^/]+|channel\/[^/]+)\/?$/.test(parsed.pathname);
    }
  } catch {
    return false;
  }
  return false;
}

// Extract every link from an entry along with its link kind ('work' | 'channel' | 'site').
export function classifyLinks(entry) {
  const out = [];
  if (entry.url !== undefined) {
    out.push({
      field: 'url',
      url: entry.url,
      kind: isSitePath(entry.url) ? 'site' : 'work',
    });
  }
  if (entry.video_url !== undefined) {
    out.push({ field: 'video_url', url: entry.video_url, kind: 'work' });
  }
  (entry.video_urls ?? []).forEach((url, i) => {
    out.push({ field: `video_urls[${i}]`, url, kind: 'work' });
  });
  (entry.external_videos ?? []).forEach((url, i) => {
    out.push({
      field: `external_videos[${i}]`,
      url,
      kind: isChannelUrl(url) ? 'channel' : 'work',
    });
  });
  (entry.links ?? []).forEach((link, i) => {
    out.push({ field: `links[${i}].url`, url: link?.url, kind: link?.kind, explicitKind: true });
  });
  (entry.reels_gallery ?? []).forEach((reel, i) => {
    if (reel?.url !== undefined) {
      out.push({ field: `reels_gallery[${i}].url`, url: reel.url, kind: 'work' });
    }
  });
  (entry.ecommerce_showcase?.products ?? []).forEach((product, i) => {
    (product?.links ?? []).forEach((link, j) => {
      out.push({
        field: `ecommerce_showcase.products[${i}].links[${j}].url`,
        url: link?.url,
        kind: link?.kind,
        explicitKind: true,
      });
    });
  });
  return out;
}

function validateLinkItem(errors, prefix, link) {
  if (!link || typeof link !== 'object') {
    errors.push(`${prefix} must be an object`);
    return;
  }
  if (!isNonEmptyString(link.label)) errors.push(`${prefix}.label must be a non-empty string`);
  if (!isNonEmptyString(link.url)) errors.push(`${prefix}.url must be a non-empty string`);
  if (!LINK_KINDS.has(link.kind)) {
    errors.push(`${prefix}.kind must be one of work, channel, site (got ${JSON.stringify(link.kind)})`);
    return;
  }
  if (link.kind === 'site' && !isSitePath(link.url)) {
    errors.push(`${prefix}.url "${link.url}" has kind "site" but is not a site path starting with /`);
  }
  if ((link.kind === 'work' || link.kind === 'channel') && !HTTP_URL_RE.test(link.url)) {
    errors.push(`${prefix}.url "${link.url}" has kind "${link.kind}" but is not an http(s) URL`);
  }
}

export function validatePortfolioData(data) {
  const errors = [];

  if (!data || typeof data !== 'object') {
    return ['data module must be an object'];
  }

  // 1. portfolioCategories
  const categorySlugs = new Set();
  if (!Array.isArray(data.portfolioCategories) || data.portfolioCategories.length === 0) {
    errors.push('portfolioCategories must be a non-empty array');
  } else {
    data.portfolioCategories.forEach((cat, i) => {
      const p = `portfolioCategories[${i}]`;
      if (!isNonEmptyString(cat?.slug) || !SLUG_RE.test(cat.slug)) {
        errors.push(`${p}.slug "${cat?.slug}" must be a kebab-case slug`);
      } else if (categorySlugs.has(cat.slug)) {
        errors.push(`${p}.slug "${cat.slug}" is duplicated`);
      } else {
        categorySlugs.add(cat.slug);
      }
      if (!isNonEmptyString(cat?.label)) {
        errors.push(`${p}.label must be a non-empty string`);
      }
    });
  }

  // 2. Slugs unique across projects and featuredBrandCollaborations
  const workSlugs = new Map();
  const registerSlug = (slug, owner) => {
    if (!isNonEmptyString(slug) || !SLUG_RE.test(slug)) {
      errors.push(`${owner}.slug "${slug}" must be a kebab-case slug`);
      return;
    }
    if (workSlugs.has(slug)) {
      errors.push(`${owner}.slug "${slug}" is already used by ${workSlugs.get(slug)}`);
    } else {
      workSlugs.set(slug, owner);
    }
  };

  // 3. projects
  if (!Array.isArray(data.projects) || data.projects.length === 0) {
    errors.push('projects must be a non-empty array');
  } else {
    data.projects.forEach((project, i) => {
      const p = `projects[${i}] (${project?.slug ?? 'no-slug'})`;
      registerSlug(project?.slug, `projects[${i}]`);
      if (!isNonEmptyString(project?.title)) errors.push(`${p}.title must be a non-empty string`);
      if (!Array.isArray(project?.categories) || project.categories.length === 0) {
        errors.push(`${p}.categories must be a non-empty array`);
      } else {
        for (const cat of project.categories) {
          if (!categorySlugs.has(cat)) {
            errors.push(`${p}.categories contains unknown category slug "${cat}"`);
          }
        }
      }
      if (project?.category !== undefined) {
        errors.push(`${p}.category is deprecated; use discipline_label for display text and categories for slugs`);
      }
      if (project?.discipline_label !== undefined && !isNonEmptyString(project.discipline_label)) {
        errors.push(`${p}.discipline_label must be a non-empty string when present`);
      }
      for (const field of ['cover_url', 'cover_url_light', 'modal_cover_url']) {
        if (project?.[field] !== undefined && !isSitePath(project[field])) {
          errors.push(`${p}.${field} "${project[field]}" must be a site path starting with /`);
        }
      }
      if (project?.links !== undefined) {
        if (!Array.isArray(project.links)) {
          errors.push(`${p}.links must be an array`);
        } else {
          project.links.forEach((link, j) => validateLinkItem(errors, `${p}.links[${j}]`, link));
        }
      }
      if (project?.gallery !== undefined) {
        if (!Array.isArray(project.gallery)) {
          errors.push(`${p}.gallery must be an array`);
        } else {
          project.gallery.forEach((item, j) => {
            if (!isSitePath(item?.src)) errors.push(`${p}.gallery[${j}].src must be a site path starting with /`);
            if (!isNonEmptyString(item?.caption)) errors.push(`${p}.gallery[${j}].caption must be a non-empty string`);
          });
        }
      }
      if (project?.reels_gallery !== undefined) {
        if (!Array.isArray(project.reels_gallery)) {
          errors.push(`${p}.reels_gallery must be an array`);
        } else {
          project.reels_gallery.forEach((reel, j) => {
            if (!isSitePath(reel?.src)) errors.push(`${p}.reels_gallery[${j}].src must be a site path starting with /`);
            if (!isNonEmptyString(reel?.caption)) errors.push(`${p}.reels_gallery[${j}].caption must be a non-empty string`);
            if (reel?.url !== undefined && !HTTP_URL_RE.test(reel.url)) {
              errors.push(`${p}.reels_gallery[${j}].url must be an http(s) URL`);
            }
          });
        }
      }
      if (project?.ecommerce_showcase !== undefined) {
        const products = project.ecommerce_showcase?.products;
        if (!Array.isArray(products) || products.length === 0) {
          errors.push(`${p}.ecommerce_showcase.products must be a non-empty array`);
        } else {
          products.forEach((product, j) => {
            (product?.links ?? []).forEach((link, k) => {
              validateLinkItem(errors, `${p}.ecommerce_showcase.products[${j}].links[${k}]`, link);
            });
            (product?.images ?? []).forEach((img, k) => {
              if (!isSitePath(img?.src)) {
                errors.push(`${p}.ecommerce_showcase.products[${j}].images[${k}].src must be a site path starting with /`);
              }
            });
          });
        }
      }
    });
  }

  // 4. featuredBrandCollaborations
  if (!Array.isArray(data.featuredBrandCollaborations) || data.featuredBrandCollaborations.length === 0) {
    errors.push('featuredBrandCollaborations must be a non-empty array');
  } else {
    data.featuredBrandCollaborations.forEach((item, i) => {
      const p = `featuredBrandCollaborations[${i}] (${item?.slug ?? 'no-slug'})`;
      registerSlug(item?.slug, `featuredBrandCollaborations[${i}]`);
      if (!isNonEmptyString(item?.title)) errors.push(`${p}.title must be a non-empty string`);
      if (!isNonEmptyString(item?.brand)) errors.push(`${p}.brand must be a non-empty string`);
      if (!HTTP_URL_RE.test(item?.url ?? '')) errors.push(`${p}.url "${item?.url}" must be an http(s) URL`);
      if (!isSitePath(item?.cover_url)) errors.push(`${p}.cover_url "${item?.cover_url}" must be a site path starting with /`);
      if (!Number.isSafeInteger(item?.view_count) || item.view_count <= 0) {
        errors.push(`${p}.view_count "${item?.view_count}" must be a positive integer`);
      }
    });
  }

  // 5. youtubeFeaturedVideos & youtubeLatestVideos & youtubeLastUpdatedIso
  if (!Array.isArray(data.youtubeFeaturedVideos) || data.youtubeFeaturedVideos.length === 0) {
    errors.push('youtubeFeaturedVideos must be a non-empty array');
  } else {
    data.youtubeFeaturedVideos.forEach((video, i) => {
      const p = `youtubeFeaturedVideos[${i}]`;
      if (!YOUTUBE_ID_RE.test(video?.id ?? '')) errors.push(`${p}.id "${video?.id}" must be an 11-character YouTube id`);
      if (!HTTP_URL_RE.test(video?.url ?? '')) errors.push(`${p}.url "${video?.url}" must be an http(s) URL`);
      if (!isSitePath(video?.cover_url)) errors.push(`${p}.cover_url "${video?.cover_url}" must be a site path starting with /`);
      if (!isNonEmptyString(video?.title)) errors.push(`${p}.title must be a non-empty string`);
    });
  }

  if (!Array.isArray(data.youtubeLatestVideos) || data.youtubeLatestVideos.length === 0) {
    errors.push('youtubeLatestVideos must be a non-empty array');
  } else {
    data.youtubeLatestVideos.forEach((video, i) => {
      const p = `youtubeLatestVideos[${i}]`;
      if (!YOUTUBE_ID_RE.test(video?.id ?? '')) errors.push(`${p}.id "${video?.id}" must be an 11-character YouTube id`);
      if (!isNonEmptyString(video?.title)) errors.push(`${p}.title must be a non-empty string`);
      if (!isCalendarDate(video?.published_at)) {
        errors.push(`${p}.published_at "${video?.published_at}" must be a YYYY-MM-DD calendar date`);
      }
    });
  }

  if (!isCalendarDate(data.youtubeLastUpdatedIso)) {
    errors.push(`youtubeLastUpdatedIso "${data.youtubeLastUpdatedIso}" must be a YYYY-MM-DD calendar date`);
  }

  // 6. Unique 'work' links across youtubeFeaturedVideos, featuredBrandCollaborations, and projects
  const workOwners = new Map();
  const linkLists = ['youtubeFeaturedVideos', 'featuredBrandCollaborations', 'projects'];
  for (const list of linkLists) {
    if (!Array.isArray(data[list])) continue;
    data[list].forEach((entry, i) => {
      const owner = `${list}[${i}] ${entry?.slug ?? entry?.id ?? entry?.url}`;
      for (const { field, url, kind } of classifyLinks(entry)) {
        if (kind !== 'work' || !isNonEmptyString(url)) continue;
        let key;
        try {
          key = linkKey(url);
        } catch {
          errors.push(`${owner}.${field} "${url}" is not a valid URL`);
          continue;
        }
        const prev = workOwners.get(key);
        if (prev && prev !== owner) {
          errors.push(`${owner}.${field} "${url}" duplicates work link already owned by ${prev}`);
        } else {
          workOwners.set(key, owner);
        }
      }
    });
  }

  return errors;
}

export function assertValidPortfolioData(data) {
  const errors = validatePortfolioData(data);
  if (errors.length > 0) {
    throw new Error(`Invalid portfolio data in app/data.js:\n- ${errors.join('\n- ')}`);
  }
}
