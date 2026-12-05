// End-to-end interaction tests on the built site in headless Chromium: the portfolio filter
// and project modal, the theme switcher, the smooth scroll to About, the hero wall motion
// and the view counters. Clicks, hovers and keys go through the DevTools Input domain, so
// the page gets real events. One build, one server and one browser for the whole file.
// Every case skips when Chromium is not installed.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as data from '../../app/data.js';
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

// Opens `pagePath` (desktop, light theme, motion allowed unless `options` says otherwise),
// waits until every client:load island has hydrated, runs `fn`, and then checks that the
// page threw no errors.
async function withPage(pagePath, options, fn) {
  const page = await openPage(client, `${server.url}${pagePath}`, {
    ...DESKTOP,
    reducedMotion: false,
    colorScheme: 'light',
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
