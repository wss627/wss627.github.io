// Prints the pages to screenshot, one per line as "<name> <path>".
//   node scripts/pages.mjs          the Astro site; path is relative to the base path
//   node scripts/pages.mjs legacy   the old Next.js site; path is absolute
// The Astro list grows as pages are ported. Both lists read the first project and category
// slugs from app/data.js at run time, so they follow the data without edits here.
// The project page is the home page modal deep link (/?project=), because /projects/<slug>
// only exists with Supabase and renders a 404 without it.
// Category shots end in #work, so the capture shows the filtered grid, not the hero.
const mode = process.argv[2] || 'site';

const first = (list) => (Array.isArray(list) && list.length ? list[0].slug : '');

// Adds the /?project= modal and /?category= filter deep links. `home` is the home page path.
async function addDeepLinks(pages, home) {
  const { projects, portfolioCategories } = await import(new URL('../app/data.js', import.meta.url));
  const slug = first(projects);
  if (slug) pages.push([`project-${slug}`, `${home}?project=${encodeURIComponent(slug)}`]);
  else console.error('pages: app/data.js has no projects; skipping the project modal');
  const category = first(portfolioCategories);
  if (category) pages.push([`category-${category}`, `${home}?category=${encodeURIComponent(category)}#work`]);
  else console.error('pages: app/data.js has no portfolioCategories; skipping the category filter');
  return pages;
}

// Paths are relative to the base path, so the home page is ''.
async function site() {
  return addDeepLinks(
    [
      ['home', ''],
      ['brand-collaborations', 'brand-collaborations/'],
      ['youtube', 'youtube/'],
      ['404', 'this-page-does-not-exist/'], // any missing path is answered by 404.html
    ],
    ''
  );
}

async function legacy() {
  return addDeepLinks(
    [
      ['home', '/'],
      ['brand-collaborations', '/brand-collaborations'],
      ['youtube', '/youtube'],
    ],
    '/'
  );
}

let pages;
if (mode === 'site') pages = await site();
else if (mode === 'legacy') pages = await legacy();
else {
  console.error('usage: node scripts/pages.mjs [legacy]');
  process.exit(2);
}
process.stdout.write(pages.map(([name, path]) => `${name} ${path}`).join('\n') + '\n');
