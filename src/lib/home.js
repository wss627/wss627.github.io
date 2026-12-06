// Data for the home page islands and components, ported from Hero() and Work() in
// app/page.js. The Supabase project list (cmsProjects) is always [], as in Phase 2, but
// the code keeps the same steps so the result matches what the Next.js page renders
// without Supabase.
import * as data from '../../app/data.js';
import { assertValidPortfolioData } from './data-schema.js';
import { viewCountFor } from './youtube-data.js';

assertValidPortfolioData(data);

const { featuredBrandCollaborations, projects } = data;

const cmsProjects = [];

function withWallCovers(project, index) {
  return {
    ...project,
    ...(project.slug === 'retail-product-and-campaign-design'
      ? {
          cover_url: '/projects/digital-marketing/california-umbrella-cover.jpg',
          cover_url_light: '/projects/digital-marketing/california-umbrella-cover-light.jpg',
        }
      : project.slug === 'investor-website-redesign'
      ? {
          cover_url: '/projects/digital-marketing/capital-futures-cover.jpg',
          cover_url_light: '/projects/digital-marketing/capital-futures-cover-light.jpg',
        }
      : project.slug === 'gojess-website-visuals'
      ? {
          cover_url: '/projects/graphic-design/gojess/00-website-preview.jpg',
          cover_position: 'center top',
        }
      : {}),
    n: String(index + 1).padStart(2, '0'),
  };
}

// Hero(): the three lanes of the moving wall and the project count.
export function heroWall() {
  const managedSlugs = new Set(cmsProjects.map((project) => project.slug));
  const allProjects = [
    ...cmsProjects.map((project) => ({ ...project, graphic: project.title?.toUpperCase() })),
    ...projects.filter((project) => !managedSlugs.has(project.slug)),
  ];

  const graphicPinnedOrder = ['donut-postcard', 'cafe-humble', 'mushroom-farm', 'shiny-handmade'];
  const wallExcludedSlugs = new Set(['retail-product-and-campaign-design', 'investor-website-redesign']);
  const graphicDesignLane = allProjects
    .filter(
      (project) =>
        !wallExcludedSlugs.has(project.slug) &&
        (project.categories?.includes('graphic-design') || graphicPinnedOrder.includes(project.slug))
    )
    .sort((a, b) => {
      const rankA = graphicPinnedOrder.includes(a.slug) ? graphicPinnedOrder.indexOf(a.slug) : graphicPinnedOrder.length;
      const rankB = graphicPinnedOrder.includes(b.slug) ? graphicPinnedOrder.indexOf(b.slug) : graphicPinnedOrder.length;
      return rankA - rankB;
    })
    .slice(0, 6)
    .map(withWallCovers);

  const ietaiwanProject = allProjects.find((project) => project.slug === 'ietaiwan-podcast');
  const lucyPersonalMedia = allProjects.find((project) => project.slug === 'lucy-heading-to-the-world');
  const defaultLaneTwo = [
    ...(ietaiwanProject ? [{ ...ietaiwanProject, cover_url: '/projects/social-media/ietaiwan-podcast-logo.png', cover_fit: 'contain', cover_bg: '#050505' }] : []),
    {
      slug: 'ietaiwan-podcast-social-feed',
      title: 'ieTaiwan Podcast · Social Feed',
      client: 'SOCIAL MEDIA',
      cover_url: '/projects/social-media/ietaiwan-podcast-social-feed.jpg',
      graphic: 'PODCAST / FEED',
    },
    ...(lucyPersonalMedia ? [{ ...lucyPersonalMedia, cover_url: '/projects/social-media/lucy-heading-to-the-world-cover.jpg', cover_fit: undefined, cover_position: 'center 60%', wall_mask: 'blue-bl' }] : []),
    {
      slug: 'lucy-youtube-channel-wall',
      title: '萱頭 Head The World · YouTube Channel',
      client: 'YOUTUBE · @WSS627',
      cover_url: '/projects/youtube/youtube-channel-wall.jpg',
      graphic: 'YOUTUBE / WALL',
    },
    {
      slug: 'wall-default-2-1',
      title: 'Holiday Trees — iPad Illustrations',
      client: 'ILLUSTRATION',
      cover_url: '/projects/illustrations/christmas-ipad.jpg',
      cover_url_light: '/projects/illustrations/christmas-ipad-light.jpg',
      cover_position: 'center center',
      graphic: 'ILLUSTRATION',
      n: '01',
    },
    {
      slug: 'wall-default-2-2',
      title: 'Oránkid — Character Illustration',
      client: 'ILLUSTRATION',
      cover_url: '/projects/illustrations/orankid-bunny.jpg',
      cover_url_light: '/projects/illustrations/orankid-bunny-light.jpg',
      cover_position: 'center center',
      graphic: 'ILLUSTRATION',
      n: '02',
    },
    { slug: 'wall-default-2-3', title: 'Campaign Direction', client: 'STRATEGY', graphic: 'VISUAL / STORY', n: '03' },
    { slug: 'wall-default-2-4', title: 'Packaging & Print', client: 'PRINT MEDIA', graphic: 'FORM / CRAFT', n: '04' },
    { slug: 'wall-default-2-5', title: 'Art Direction', client: 'CREATIVE', graphic: 'COLOR / SHAPE', n: '05' },
    { slug: 'wall-default-2-6', title: 'Visual Systems', client: 'SYSTEMS', graphic: 'GRID / RHYTHM', n: '06' },
  ]
    .slice(0, 6)
    .map(withWallCovers);

  const brandCollabWallCovers = {
    '/projects/brand-collaborations/toko-vs-speak-cover.jpg': '/projects/brand-collaborations/wall-toko.jpg',
    '/projects/brand-collaborations/lccnet-cover.jpg': '/projects/brand-collaborations/wall-lccnet.jpg',
    '/projects/brand-collaborations/skyscanner-cover.jpg': '/projects/brand-collaborations/wall-skyscanner.jpg',
    '/projects/brand-collaborations/coupang-cover.jpg': '/projects/brand-collaborations/wall-coupang.jpg',
  };
  const brandCollabWallTiles = [
    ...featuredBrandCollaborations
      .filter((item) => Boolean(brandCollabWallCovers[item.cover_url]))
      .map((item, index) => ({
        slug: `wall-collab-${index + 1}`,
        title: item.title,
        client: item.brand,
        cover_url: brandCollabWallCovers[item.cover_url] || item.cover_url,
        cover_position: 'center center',
        graphic: item.graphic,
        href: '/brand-collaborations',
      })),
    {
      slug: 'wall-collab-italki',
      title: 'italki — 1-on-1 Online Language Learning',
      client: 'italki · Paid Partnership',
      cover_url: '/projects/brand-collaborations/wall-italki.jpg',
      cover_position: 'center center',
      graphic: 'ITALKI / PAID PARTNERSHIP',
      href: '/brand-collaborations',
    },
  ];

  const laneThreeGraphics = [
    { slug: 'wall-default-3-2', title: 'Creativity in Motion', client: 'CREATIVITY', graphic: 'CREATIVITY / MOTION', n: '02' },
    { slug: 'wall-default-3-3', title: 'Digital Marketing', client: 'DIGITAL', graphic: 'GROWTH / MEDIA', n: '03' },
    { slug: 'wall-default-3-4', title: 'Content Strategy', client: 'NARRATIVE', graphic: 'IDEA / VOICE', n: '04' },
    { slug: 'wall-default-3-1', title: 'Creative Direction', client: 'DESIGN', graphic: 'DESIGN / CRAFT', n: '01' },
    { slug: 'wall-default-3-5', title: 'Visual Storytelling', client: 'CREATOR', graphic: 'VISUAL / STORY', n: '05' },
    { slug: 'wall-default-3-6', title: 'Brand Partnerships', client: 'LUCY PORTFOLIO', graphic: 'BRAND / IMPACT', n: '06' },
  ];

  const defaultLaneThree = [];
  const maxLaneThreePairs = Math.max(brandCollabWallTiles.length, laneThreeGraphics.length);
  for (let i = 0; i < maxLaneThreePairs; i += 1) {
    if (brandCollabWallTiles[i]) defaultLaneThree.push(brandCollabWallTiles[i]);
    if (laneThreeGraphics[i]) defaultLaneThree.push(laneThreeGraphics[i]);
  }

  return { wallColumns: [graphicDesignLane, defaultLaneTwo, defaultLaneThree], totalProjects: allProjects.length };
}

// Work(): the project list the portfolio grid gets.
export function workProjects() {
  const cmsSlugs = new Set(cmsProjects.map((project) => project.slug));
  const remainingLegacy = projects.filter((project) => !cmsSlugs.has(project.slug)).map((project, index) => ({
    ...project,
    n: project.n,
    url: project.url || null,
    external: typeof project.external === 'boolean' ? project.external : Boolean(project.url && /^https?:\/\//i.test(project.url)),
    media_ratio: project.media_ratio || (index % 3 === 1 ? 'portrait' : index % 3 === 2 ? 'square' : 'landscape'),
  }));
  // With cmsProjects empty there are no managed projects to interleave, so the list is the
  // legacy queue in order, the same result as the Next.js loop.
  return remainingLegacy;
}

// resolveBrandCollabViewCounts() without the network, for the home page grid and the
// /brand-collaborations wall: YouTube counts come from src/data/youtube.json (written by
// scripts/refresh-youtube.mjs); any id it lacks, and every non-YouTube link, keeps the
// data.js value, the fallback the Next.js page used when YouTube could not be reached.
export function collabViewCounts() {
  return Object.fromEntries(featuredBrandCollaborations.map((item) => [item.url, viewCountFor(item.url, item.view_count)]));
}
