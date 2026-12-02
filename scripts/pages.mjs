// Prints the pages to screenshot, one per line as "<name> <path>".
//   node scripts/pages.mjs          the Astro site; path is relative to the base path
//   node scripts/pages.mjs legacy   the old Next.js site; path is absolute
// The Astro list grows as pages are ported. The legacy list reads the first project
// slug from app/data.js at run time, so it follows the data without edits here.
const mode = process.argv[2] || 'site';

const site = [
  ['home', ''],
  ['404', 'this-page-does-not-exist/'], // any missing path is answered by 404.html
];

async function legacy() {
  const { projects } = await import(new URL('../app/data.js', import.meta.url));
  const pages = [
    ['home', '/'],
    ['brand-collaborations', '/brand-collaborations'],
    ['youtube', '/youtube'],
  ];
  const slug = Array.isArray(projects) && projects.length ? projects[0].slug : '';
  if (slug) pages.push([`projects-${slug}`, `/projects/${slug}`]);
  else console.error('pages: app/data.js has no projects; skipping the project page');
  return pages;
}

let pages;
if (mode === 'site') pages = site;
else if (mode === 'legacy') pages = await legacy();
else {
  console.error('usage: node scripts/pages.mjs [legacy]');
  process.exit(2);
}
process.stdout.write(pages.map(([name, path]) => `${name} ${path}`).join('\n') + '\n');
