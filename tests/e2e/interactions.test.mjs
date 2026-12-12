// End-to-end interaction tests on the built site in headless Chromium: the portfolio filter
// and project modal, the theme switcher, the smooth scroll to About, the hero wall motion
// and the view counters. Clicks, hovers and keys go through the DevTools Input domain, so
// the page gets real events. One build, one server and one browser for the whole file.
// Every case skips when Chromium is not installed.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as data from '../../app/data.js';
import { extractYouTubeVideoId } from '../../src/lib/youtube-ids.js';
import refreshed from '../../src/data/youtube.json' with { type: 'json' };
import { buildSite, removeBuild } from '../helpers/build.mjs';
import { startServer } from '../helpers/static-server.mjs';
import { connect, launch, openPage, skipReason } from '../helpers/browser.mjs';

const skip = skipReason() ?? false;

const DESKTOP = { width: 1440, height: 900 };
const CASE_TIMEOUT = 60_000;

const WAIT = 10_000;
const POLL = 100;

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

const describeErrors = (errors) =>
  errors.map((error) => `${error.type}: ${error.text}${error.url ? ` (${error.url}:${error.line})` : ''}`).join('\n');

const INTRO_SEEN_KEY = 'lucy-intro-seen';
const THEME_KEY = 'lucy-studio-theme';

// Scripts for openPage's initScript, which runs before the page's own scripts. The bootstrap
// in src/layouts/Base.astro skips the homepage intro when the tab has seen it, and uses the
// saved theme (dark when none is saved, whatever prefers-color-scheme says). One browser
// serves the whole file, so localStorage carries over from one case to the next.
const INTRO_SEEN = `sessionStorage.setItem(${JSON.stringify(INTRO_SEEN_KEY)}, '1');`;
// A returning visitor in the same tab with the light theme saved.
const RETURNING_LIGHT_VISITOR = `${INTRO_SEEN}
localStorage.setItem(${JSON.stringify(THEME_KEY)}, 'light');`;
// A returning visitor in the same tab who never chose a theme.
const RETURNING_VISITOR_NO_THEME = `${INTRO_SEEN}
localStorage.removeItem(${JSON.stringify(THEME_KEY)});`;

// Opens `pagePath` (desktop, a returning visitor with the light theme saved, motion allowed
// unless `options` says otherwise), waits until every client:load island has hydrated, runs
// `fn`, and then checks that the page threw no errors.
async function withPage(pagePath, options, fn) {
  const page = await openPage(client, `${server.url}${pagePath}`, {
    ...DESKTOP,
    reducedMotion: false,
    colorScheme: 'light',
    initScript: RETURNING_LIGHT_VISITOR,
    ...options,
  });
  try {
    const hydrated = await waitFor(async () => (await page.evaluate(UNHYDRATED)) === 0);
    assert.ok(hydrated, `${await page.evaluate(UNHYDRATED)} client:load island(s) still unhydrated after ${WAIT} ms`);
    await fn(page);
    assert.equal(page.errors.length, 0, `page errors:\n${describeErrors(page.errors)}`);
  } finally {
    await page.close();
  }
}

// Scrolls the element that `elementExpr` evaluates to into the middle of the viewport, with
// no smooth scrolling, and returns the viewport point at its centre, whether that point hits
// the element (or a descendant), and what it hits. Null when there is no such element.
async function centreOf(page, elementExpr) {
  return page.evaluate(`(() => {
    const el = ${elementExpr};
    if (!el) return null;
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const rect = el.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const hit = document.elementFromPoint(x, y);
    return { x, y, hits: Boolean(hit && el.contains(hit)), hit: hit ? hit.outerHTML.slice(0, 160) : null };
  })()`);
}

async function mouse(page, type, x, y, extra = {}) {
  await client.send('Input.dispatchMouseEvent', { type, x, y, ...extra }, page.sessionId);
}

// A left click at a viewport point: move, press, release.
async function clickAt(page, x, y) {
  await mouse(page, 'mouseMoved', x, y);
  await mouse(page, 'mousePressed', x, y, { button: 'left', buttons: 1, clickCount: 1 });
  await mouse(page, 'mouseReleased', x, y, { button: 'left', buttons: 0, clickCount: 1 });
}

// Scrolls the element into view and clicks its centre. Fails when something else covers it.
async function click(page, elementExpr, what) {
  const point = await centreOf(page, elementExpr);
  assert.ok(point, `no ${what} on the page`);
  assert.ok(point.hits, `${what} is covered at its centre by ${point.hit}`);
  await clickAt(page, point.x, point.y);
}

async function pressEscape(page) {
  const key = { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 };
  await client.send('Input.dispatchKeyEvent', { type: 'keyDown', ...key }, page.sessionId);
  await client.send('Input.dispatchKeyEvent', { type: 'keyUp', ...key }, page.sessionId);
}

const queryParam = (name) => `new URL(location.href).searchParams.get(${JSON.stringify(name)})`;

// --- Portfolio grid: category filter and project modal (src/islands/portfolio-grid.jsx) ---

const filterButton = (label) =>
  `[...document.querySelectorAll('.portfolio-filters[role="group"] button')].find((button) => button.textContent.trim() === ${JSON.stringify(label)})`;
const ALL_BUTTON_LABEL = 'All Projects';

// The data-slug of every rendered project card, sorted.
const RENDERED_CARD_SLUGS = `[...document.querySelectorAll('article.editorial-project[data-slug]')]
  .filter((card) => card.getClientRects().length > 0)
  .map((card) => card.dataset.slug)
  .sort()`;

const slugsIn = (category) =>
  data.projects.filter((project) => project.categories?.includes(category)).map((project) => project.slug).sort();
const ALL_SLUGS = data.projects.map((project) => project.slug).sort();

const DIALOG = `document.querySelector('[role="dialog"][aria-modal="true"][aria-labelledby="project-modal-title"]')`;
const DIALOG_TITLE = `document.querySelector('#project-modal-title')?.textContent.trim() ?? null`;
const DIALOG_OPEN = `Boolean(${DIALOG})`;
const CLOSE_BUTTON = `document.querySelector('button[aria-label="Close project details"]')`;
const BACKDROP = `document.querySelector('.project-modal-backdrop')`;

const MODAL_SLUG = 'donut-postcard';
const MODAL_PROJECT = data.projects.find((project) => project.slug === MODAL_SLUG);
const MODAL_TRIGGER = `document.querySelector('article.editorial-project[data-slug="${MODAL_SLUG}"] button.is-modal-trigger')`;

// Waits for the dialog to open and checks that it shows MODAL_PROJECT.
async function expectModalOpen(page) {
  assert.ok(await waitFor(() => page.evaluate(DIALOG_OPEN)), `dialog did not open within ${WAIT} ms`);
  assert.equal(await page.evaluate(DIALOG_TITLE), MODAL_PROJECT.title);
}

async function expectModalClosed(page, how) {
  const closed = await waitFor(async () => !(await page.evaluate(DIALOG_OPEN)));
  assert.ok(closed, `dialog still open ${WAIT} ms after ${how}`);
}

test('portfolio grid: category filter and project modal (1440x900)', async (t) => {
  await t.test('category filter: graphic-design, then All', { skip, timeout: CASE_TIMEOUT }, async () => {
    const category = 'graphic-design';
    const { label } = data.portfolioCategories.find((item) => item.slug === category);
    const expected = slugsIn(category);
    assert.ok(expected.length > 0, `app/data.js has no ${category} projects`);

    await withPage('/', {}, async (page) => {
      await click(page, filterButton(label), `"${label}" filter button`);
      const pressed = await waitFor(
        async () => (await page.evaluate(`${filterButton(label)}?.getAttribute('aria-pressed')`)) === 'true'
      );
      assert.ok(pressed, `"${label}" button is not aria-pressed="true"`);
      let slugs = [];
      await waitFor(async () => {
        slugs = await page.evaluate(RENDERED_CARD_SLUGS);
        return JSON.stringify(slugs) === JSON.stringify(expected);
      });
      assert.deepEqual(slugs, expected, `rendered cards after filtering by ${category}`);
      assert.equal(await page.evaluate(queryParam('category')), category);

      await click(page, filterButton(ALL_BUTTON_LABEL), `"${ALL_BUTTON_LABEL}" filter button`);
      await waitFor(async () => {
        slugs = await page.evaluate(RENDERED_CARD_SLUGS);
        return JSON.stringify(slugs) === JSON.stringify(ALL_SLUGS);
      });
      assert.deepEqual(slugs, ALL_SLUGS, 'rendered cards after choosing All');
      assert.equal(await page.evaluate(`${filterButton(ALL_BUTTON_LABEL)}?.getAttribute('aria-pressed')`), 'true');
      assert.equal(await page.evaluate(queryParam('category')), null, 'category is still in the URL');
    });
  });

  await t.test(`deep link ?project=${MODAL_SLUG} opens the dialog; Esc closes it`, { skip, timeout: CASE_TIMEOUT }, async () => {
    assert.ok(MODAL_PROJECT, `app/data.js has no project ${MODAL_SLUG}`);
    await withPage(`/?project=${MODAL_SLUG}`, {}, async (page) => {
      await expectModalOpen(page);
      await pressEscape(page);
      await expectModalClosed(page, 'Esc');
      assert.equal(await page.evaluate(queryParam('project')), null, 'project is still in the URL');
    });
  });

  await t.test('close button and backdrop close the dialog', { skip, timeout: CASE_TIMEOUT }, async () => {
    assert.ok(MODAL_PROJECT, `app/data.js has no project ${MODAL_SLUG}`);
    await withPage('/', {}, async (page) => {
      await click(page, MODAL_TRIGGER, `${MODAL_SLUG} card`);
      await expectModalOpen(page);
      await click(page, CLOSE_BUTTON, 'close button');
      await expectModalClosed(page, 'clicking the close button');

      await click(page, MODAL_TRIGGER, `${MODAL_SLUG} card`);
      await expectModalOpen(page);
      // A point on the backdrop halfway between the viewport's left edge and the dialog box.
      const point = await page.evaluate(`(() => {
        const box = ${DIALOG}.getBoundingClientRect();
        const x = box.left / 2;
        const y = window.innerHeight / 2;
        return { x, y, onBackdrop: document.elementFromPoint(x, y) === ${BACKDROP} };
      })()`);
      assert.ok(point.onBackdrop, `(${point.x}, ${point.y}) is not on the bare backdrop`);
      await clickAt(page, point.x, point.y);
      await expectModalClosed(page, 'clicking the backdrop');
    });
  });
});

// --- Theme switcher (src/islands/theme-switcher.jsx) and header About link ---

const themeButton = (mode) =>
  `document.querySelector('.theme-switcher[role="group"] button[aria-label="Use ${mode} mode"]')`;
// Both CvDownloadLink islands on the home page (src/islands/cv-download-link.jsx).
const CV_LINK_HREFS = `[...document.querySelectorAll('a[download="shao-shiuan-lucy-wang-cv-2026.pdf"]')].map((link) => link.getAttribute('href'))`;
const CV_HREF = {
  dark: '/shao-shiuan-lucy-wang-cv-2026.pdf?v=20261212',
  light: '/shao-shiuan-lucy-wang-cv-2026-light.pdf?v=20261212',
};
const RELOAD_MARKER = '__interactionsNoReload';

const ABOUT_LINK = `document.querySelector('.topbar nav a[href="#about"]')`;
const SCROLL_SETTLE_WAIT = 5_000;
const SCROLL_SAMPLE_GAP = 300;
const SCROLL_TOLERANCE = 4;

test('theme switcher and header navigation (1440x900)', async (t) => {
  await t.test('theme: light to dark and back, with CV links and storage', { skip, timeout: CASE_TIMEOUT }, async () => {
    await withPage('/', {}, async (page) => {
      try {
        assert.equal(await page.evaluate('document.documentElement.dataset.theme'), 'light', 'page did not start in light');
        await page.evaluate(`window.${RELOAD_MARKER} = true`);

        for (const mode of ['dark', 'light']) {
          await click(page, themeButton(mode), `"Use ${mode} mode" button`);
          const state = async () =>
            page.evaluate(`({
              theme: document.documentElement.dataset.theme,
              stored: localStorage.getItem(${JSON.stringify(THEME_KEY)}),
              cvHrefs: ${CV_LINK_HREFS},
            })`);
          const expected = { theme: mode, stored: mode, cvHrefs: [CV_HREF[mode], CV_HREF[mode]] };
          let seen;
          await waitFor(async () => {
            seen = await state();
            return JSON.stringify(seen) === JSON.stringify(expected);
          });
          assert.deepEqual(seen, expected, `state after clicking "Use ${mode} mode"`);
        }

        assert.equal(await page.evaluate(`window.${RELOAD_MARKER} === true`), true, 'the page reloaded');
      } finally {
        // Tabs share localStorage; leave no saved theme for the cases after this one.
        await page.evaluate(`localStorage.removeItem(${JSON.stringify(THEME_KEY)})`).catch(() => {});
      }
    });
  });

  // The bootstrap in src/layouts/Base.astro no longer follows prefers-color-scheme: with no
  // saved theme the site opens dark.
  await t.test('no saved theme: /youtube/ opens dark although the system prefers light', { skip, timeout: CASE_TIMEOUT }, async () => {
    await withPage('/youtube/', { colorScheme: 'light', initScript: RETURNING_VISITOR_NO_THEME }, async (page) => {
      assert.equal(
        await page.evaluate(`matchMedia('(prefers-color-scheme: light)').matches`),
        true,
        'prefers-color-scheme is not light'
      );
      assert.equal(await page.evaluate(`localStorage.getItem(${JSON.stringify(THEME_KEY)})`), null, 'a theme is saved');
      assert.equal(await page.evaluate('document.documentElement.dataset.theme'), 'dark', 'page did not open in dark');
    });
  });

  await t.test('header About link scrolls smoothly to #about', { skip, timeout: CASE_TIMEOUT }, async () => {
    await withPage('/', {}, async (page) => {
      const point = await centreOf(page, ABOUT_LINK);
      assert.ok(point, 'no About link in the header');
      assert.ok(point.hits, `About link is covered at its centre by ${point.hit}`);
      // Record every scroll position the page reports, from before the click on.
      const start = await page.evaluate(`(() => {
        window.__scrollSamples = [];
        window.addEventListener('scroll', () => window.__scrollSamples.push(window.scrollY), { passive: true });
        return window.scrollY;
      })()`);
      await clickAt(page, point.x, point.y);

      const deadline = Date.now() + SCROLL_SETTLE_WAIT;
      let settled = false;
      let end;
      while (!settled && Date.now() < deadline) {
        const first = await page.evaluate('window.scrollY');
        await sleep(SCROLL_SAMPLE_GAP);
        end = await page.evaluate('window.scrollY');
        settled = first === end;
      }
      assert.ok(settled, `scrollY still moving ${SCROLL_SETTLE_WAIT} ms after the click (last ${end})`);

      const { top, padding } = await page.evaluate(`({
        top: document.querySelector('#about').getBoundingClientRect().top,
        padding: parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
      })`);
      assert.ok(Number.isFinite(padding), 'scroll-padding-top is not a length');
      assert.ok(
        Math.abs(top - padding) <= SCROLL_TOLERANCE,
        `#about top is ${top} px, expected ${padding} ± ${SCROLL_TOLERANCE} px (scroll-padding-top)`
      );

      const samples = await page.evaluate('window.__scrollSamples');
      const low = Math.min(start, end);
      const high = Math.max(start, end);
      assert.ok(
        samples.some((y) => y > low && y < high),
        `no scroll position strictly between ${start} and ${end}; samples: ${JSON.stringify(samples)}`
      );
    });
  });
});

// --- Hero wall motion (src/components/HeroWallStage.astro, app/portfolio-theme.css) ---

const WALL_ANIMATION = 'portfolio-wall-rise';
const MOTION_SAMPLE_GAP = 500;
const FIRST_DISPLAYED_LANE = `[...document.querySelectorAll('.hero-wall-lane')].find((lane) => lane.getClientRects().length > 0)`;
const FIRST_DISPLAYED_TRACK = `${FIRST_DISPLAYED_LANE}?.querySelector('.hero-wall-track')`;
const TRACK_STATE = `(() => {
  const track = ${FIRST_DISPLAYED_TRACK};
  if (!track) return null;
  const animation = track.getAnimations().find((item) => item.animationName === ${JSON.stringify(WALL_ANIMATION)});
  return { playState: animation?.playState ?? null, transform: getComputedStyle(track).transform };
})()`;
const RUNNING_TRACKS = `[...document.querySelectorAll('.hero-wall-track')]
  .filter((track) => track.getAnimations().some((animation) => animation.playState === 'running')).length`;
const ALL_TRACK_TRANSFORMS = `[...document.querySelectorAll('.hero-wall-track')].map((track) => getComputedStyle(track).transform)`;

test('hero wall motion (1440x900)', async (t) => {
  await t.test('motion allowed: the first lane moves and pauses on hover', { skip, timeout: CASE_TIMEOUT }, async () => {
    await withPage('/', { reducedMotion: false }, async (page) => {
      const first = await page.evaluate(TRACK_STATE);
      assert.ok(first, 'no displayed .hero-wall-track');
      assert.equal(first.playState, 'running', `${WALL_ANIMATION} is not running on the first displayed track`);
      await sleep(MOTION_SAMPLE_GAP);
      const second = await page.evaluate(TRACK_STATE);
      assert.notEqual(second.transform, first.transform, `transform did not change in ${MOTION_SAMPLE_GAP} ms`);

      const point = await centreOf(page, FIRST_DISPLAYED_LANE);
      assert.ok(point.hits, `first lane is covered at its centre by ${point.hit}`);
      await mouse(page, 'mouseMoved', point.x, point.y);
      let state;
      await waitFor(async () => {
        state = await page.evaluate(TRACK_STATE);
        return state?.playState === 'paused';
      });
      assert.equal(state?.playState, 'paused', 'animation did not pause while the lane is hovered');
    });
  });

  await t.test('reduced motion: no lane moves', { skip, timeout: CASE_TIMEOUT }, async () => {
    await withPage('/', { reducedMotion: true }, async (page) => {
      assert.ok(await page.evaluate(`document.querySelectorAll('.hero-wall-track').length > 0`), 'no .hero-wall-track');
      assert.equal(await page.evaluate(RUNNING_TRACKS), 0, '.hero-wall-track(s) with a running animation');
      const first = await page.evaluate(ALL_TRACK_TRANSFORMS);
      await sleep(MOTION_SAMPLE_GAP);
      const second = await page.evaluate(ALL_TRACK_TRANSFORMS);
      assert.deepEqual(second, first, `a track transform changed in ${MOTION_SAMPLE_GAP} ms`);
    });
  });
});

// --- View counters on /brand-collaborations/ (src/islands/view-counter.jsx) ---

// Copied from tests/integration/pages.test.mjs (expectedCount), which does not export it.
// The count a collaboration card shows: the refreshed YouTube views when the file holds
// the entry's video id, else the entry's own view_count; en-US grouping plus "+".
function expectedCount(entry) {
  const id = extractYouTubeVideoId(entry.url);
  const views = id ? refreshed.counts?.[id]?.views : undefined;
  return `${(views ?? entry.view_count).toLocaleString('en-US')}+`;
}

const COUNTS = `[...document.querySelectorAll('.collab-reel-count')]`;
const MOTION_COUNT_WAIT = 5_000;
const REDUCED_COUNT_WAIT = 500;
// A counter is done when its text has not changed for this long.
const COUNT_STABLE = 300;

// Scrolls count `index` to the middle of the viewport and starts recording its text: every
// value it takes and when it or its island last changed. The static HTML already shows the
// final count, so the cases also wait for the count's island to hydrate. Hydration removes
// the island's ssr attribute, which counts as a change, so "quiet for COUNT_STABLE ms"
// is measured from hydration at the earliest, after the count-up would have started.
const watchCount = (index) => `(() => {
  const count = ${COUNTS}[${index}];
  const island = count.closest('astro-island');
  const record = { texts: [], lastChange: performance.now() };
  window.__countRecords = window.__countRecords ?? {};
  window.__countRecords[${index}] = record;
  new MutationObserver(() => {
    const text = ${COUNTS}[${index}].textContent;
    if (record.texts.at(-1) !== text) record.texts.push(text);
    record.lastChange = performance.now();
  }).observe(island ?? count, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['ssr'],
  });
  count.scrollIntoView({ block: 'center', behavior: 'instant' });
  return true;
})()`;
const countState = (index) => `(() => {
  const count = ${COUNTS}[${index}];
  const record = window.__countRecords[${index}];
  return {
    text: count.textContent,
    hydrated: !count.closest('astro-island')?.hasAttribute('ssr'),
    texts: record.texts,
    quietFor: performance.now() - record.lastChange,
  };
})()`;

test('brand collaborations view counters (1440x900)', async (t) => {
  const expected = data.featuredBrandCollaborations.map(expectedCount);

  await t.test('motion allowed: each count ends on its final value within 5 s', { skip, timeout: CASE_TIMEOUT }, async () => {
    await withPage('/brand-collaborations/', { reducedMotion: false }, async (page) => {
      assert.equal(await page.evaluate(`${COUNTS}.length`), expected.length, 'one .collab-reel-count per entry');
      for (const [index, want] of expected.entries()) {
        await page.evaluate(watchCount(index));
        let state;
        await waitFor(async () => {
          state = await page.evaluate(countState(index));
          return state.hydrated && state.text === want && state.quietFor >= COUNT_STABLE;
        }, MOTION_COUNT_WAIT);
        assert.ok(state.hydrated, `count ${index}: island not hydrated ${MOTION_COUNT_WAIT} ms after scrolling to it`);
        assert.equal(state.text, want, `count ${index} ${MOTION_COUNT_WAIT} ms after scrolling to it`);
        assert.ok(state.quietFor >= COUNT_STABLE, `count ${index} still changing; texts: ${JSON.stringify(state.texts)}`);
      }
    });
  });

  await t.test('reduced motion: each count shows its final value at once', { skip, timeout: CASE_TIMEOUT }, async () => {
    await withPage('/brand-collaborations/', { reducedMotion: true }, async (page) => {
      assert.equal(await page.evaluate(`${COUNTS}.length`), expected.length, 'one .collab-reel-count per entry');
      for (const [index, want] of expected.entries()) {
        await page.evaluate(watchCount(index));
        let state;
        await waitFor(async () => {
          state = await page.evaluate(countState(index));
          return state.text === want;
        }, REDUCED_COUNT_WAIT);
        assert.equal(state.text, want, `count ${index} ${REDUCED_COUNT_WAIT} ms after scrolling to it`);
        // Through hydration the text must never leave the final value (no count-up from 0).
        await waitFor(async () => {
          state = await page.evaluate(countState(index));
          return state.hydrated && state.quietFor >= COUNT_STABLE;
        });
        assert.ok(state.hydrated, `count ${index}: island not hydrated ${WAIT} ms after scrolling to it`);
        assert.deepEqual(
          state.texts.filter((text) => text !== want),
          [],
          `count ${index} showed other values under reduced motion`
        );
      }
    });
  });
});
