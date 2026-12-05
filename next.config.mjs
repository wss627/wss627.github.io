// The empty root pages/ directory is deliberate. Without it, Next.js uses src/pages as
// its Pages Router and tries to build the Astro endpoints there (sitemap.xml.js,
// robots.txt.js), which fails. A root pages/ wins over src/pages. Remove both when
// the legacy Next.js site is retired.
/** @type {import('next').NextConfig} */
const nextConfig = {};
export default nextConfig;
