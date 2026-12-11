// End-to-end checks on the built site in headless Chromium: on each page and viewport
// width, every client:load island hydrates, every rendered image loads, and the page
// throws no errors. One build, one server and one browser for the whole file. Every case
// skips when Chromium is not installed.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { buildSite, removeBuild } from '../helpers/build.mjs';
import { startServer } from '../helpers/static-server.mjs';
import { connect, launch, openPage, skipReason } from '../helpers/browser.mjs';

const skip = skipReason() ?? false;

const PAGES = ['/', '/brand-collaborations/', '/youtube/', '/no-such-page/'];
const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];
const NOT_FOUND_TITLE = 'Page not found | LUCY PORTFOLIO®';

// Every case opens its page as a returning visitor in the same tab with the light theme
// saved. The bootstrap in src/layouts/Base.astro defaults to dark whatever
// prefers-color-scheme says, and in a fresh tab it plays the intro over the homepage. This
// runs before the page's own scripts, so the bootstrap skips the intro and picks light,
// whatever an earlier case left in localStorage (one browser serves the whole file).
const RETURNING_LIGHT_VISITOR = `sessionStorage.setItem('lucy-intro-seen', '1');
localStorage.setItem('lucy-studio-theme', 'light');`;

const WAIT = 10_000;
const POLL = 100;
const SCROLL_STEP_WAIT = 150;
// Guards against a page that keeps growing while it is scrolled.
const MAX_SCROLL_STEPS = 200;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Polls `check` until it returns a truthy value or `ms` runs out; resolves with the last value.
async function waitFor(check, ms = WAIT) {
  const deadline = Date.now() + ms;
  let value = await check();
  while (!value && Date.now() < deadline) {
    await sleep(POLL);
    value = await check();
  }
  return value;
}

let dir;
let server;
let browser;
let client;

before(async () => {
  if (skip) return;
  dir = await buildSite();
  server = await startServer(dir);
  browser = await launch();
  client = await connect(browser.wsUrl);
});

after(async () => {
  client?.close();
  await browser?.close();
  await server?.close();
  removeBuild(dir);
});

const UNHYDRATED = `document.querySelectorAll('astro-island[ssr][client="load"]').length`;

// Scrolls to the bottom one viewport at a time, so lazy images start loading, then back
// to the top. One evaluate per step keeps each DevTools call short.
async function scrollThrough(page) {
  for (let step = 0; step < MAX_SCROLL_STEPS; step += 1) {
    const atBottom = await page.evaluate(`(() => {
      window.scrollBy(0, window.innerHeight);
      return window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
    })()`);
    await sleep(SCROLL_STEP_WAIT);
    if (atBottom) break;
  }
  await page.evaluate('window.scrollTo(0, 0)');
  await sleep(SCROLL_STEP_WAIT);
}

// The src of every rendered image that has not loaded (still loading, or broken).
// Hero wall tiles are left out. They are lazy images inside lanes with overflow: hidden, and
// the track scrolls through each lane, so most tiles sit outside their lane's box at any
// moment. Chromium loads a lazy image only once it intersects the viewport after clipping, so
// those tiles are correctly not loaded yet. HERO_LANES_WITHOUT_IMAGE checks the wall instead.
const PENDING_IMAGES = `[...document.images]
  .filter((img) => !img.closest('.hero-wall-track'))
  .filter((img) => img.getClientRects().length > 0)
  .filter((img) => !(img.complete && img.naturalWidth > 0))
  .map((img) => img.currentSrc || img.src)`;

// The class of every displayed hero wall lane with no loaded tile. Lanes hidden at this width
// have no box and are skipped. Only the home page has a hero wall.
const HERO_LANES_WITHOUT_IMAGE = `[...document.querySelectorAll('.hero-wall-lane')]
  .filter((lane) => lane.getClientRects().length > 0)
  .filter((lane) => ![...lane.querySelectorAll('img')].some((img) => img.complete && img.naturalWidth > 0))
  .map((lane) => lane.className)`;

const describeErrors = (errors) =>
  errors.map((error) => `${error.type}: ${error.text}${error.url ? ` (${error.url}:${error.line})` : ''}`).join('\n');

test('pages hydrate, load their images and throw no errors (light theme)', async (t) => {
  for (const pagePath of PAGES) {
    for (const { width, height } of VIEWPORTS) {
      await t.test(`${pagePath} @ ${width}`, { skip, timeout: 60_000 }, async () => {
        const page = await openPage(client, `${server.url}${pagePath}`, {
          width,
          height,
          reducedMotion: false,
          colorScheme: 'light',
          initScript: RETURNING_LIGHT_VISITOR,
        });
        try {
          assert.equal(await page.evaluate('document.documentElement.dataset.theme'), 'light', 'page is not in the light theme');

          const hydrated = await waitFor(async () => (await page.evaluate(UNHYDRATED)) === 0);
          assert.ok(
            hydrated,
            `${await page.evaluate(UNHYDRATED)} client:load island(s) still unhydrated after ${WAIT} ms`
          );

          await scrollThrough(page);
          let pending = [];
          await waitFor(async () => {
            pending = await page.evaluate(PENDING_IMAGES);
            return pending.length === 0;
          });
          assert.deepEqual(pending, [], `rendered images not loaded after ${WAIT} ms:\n${pending.join('\n')}`);

          let emptyLanes = [];
          await waitFor(async () => {
            emptyLanes = await page.evaluate(HERO_LANES_WITHOUT_IMAGE);
            return emptyLanes.length === 0;
          });
          assert.deepEqual(emptyLanes, [], `hero wall lanes with no loaded tile after ${WAIT} ms:\n${emptyLanes.join('\n')}`);

          if (pagePath === '/no-such-page/') {
            assert.equal(await page.evaluate('document.title'), NOT_FOUND_TITLE);
          }

          assert.equal(page.errors.length, 0, `page errors:\n${describeErrors(page.errors)}`);
        } finally {
          await page.close();
        }
      });
    }
  }
});
