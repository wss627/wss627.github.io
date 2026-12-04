// Static endpoint for dist/robots.txt: allow everything and point to the sitemap.

export function GET({ site }) {
  if (!site) throw new Error('robots.txt: set `site` in astro.config.mjs (SITE_URL)');
  const sitemap = new URL('sitemap.xml', new URL(import.meta.env.BASE_URL.replace(/\/?$/, '/'), site));
  const body = ['User-agent: *', 'Allow: /', `Sitemap: ${sitemap.href}`, ''].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
