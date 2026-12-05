// Static endpoint for dist/sitemap.xml. Lists every page in src/pages except the 404 page,
// as absolute URLs in the trailing-slash form the build writes (trailingSlash: 'always').
// Pages come from the file names, so a new page is listed without an edit here.
// scripts/verify.mjs checks this file against the pages actually built.

// Only the keys are used; the page modules are never loaded.
const pageFiles = Object.keys(import.meta.glob('./**/*.astro'));

// './index.astro' -> '', './youtube.astro' -> 'youtube/', './a/index.astro' -> 'a/'.
// Skips error pages, Astro's ignored _files and dynamic [param] routes.
function pagePath(file) {
  const name = file.replace(/^\.\//, '').replace(/\.astro$/, '');
  if (/(^|\/)(_|\[)/.test(name) || /^(404|500|intro-demo|cube-study)$/.test(name)) return null;
  if (name === 'index') return '';
  return `${name.replace(/\/index$/, '')}/`;
}

const escapeXml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function GET({ site }) {
  if (!site) throw new Error('sitemap.xml: set `site` in astro.config.mjs (SITE_URL)');
  const root = new URL(import.meta.env.BASE_URL.replace(/\/?$/, '/'), site);
  const urls = pageFiles
    .map(pagePath)
    .filter((p) => p !== null)
    .sort()
    .map((p) => `  <url><loc>${escapeXml(new URL(p, root).href)}</loc></url>`);
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
