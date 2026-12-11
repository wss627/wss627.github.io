// End-to-end checks of the homepage intro fallbacks in headless Chromium, at 1440x900 with
// ?intro=1 (which forces the intro). When the intro cannot run (JavaScript off, no WebGL, or
// the overlay island's script blocked) the overlay must not cover the page, and the page must
// be visible and take clicks. A control case checks that the intro still plays when nothing
// is blocked. One build, one server and one browser for the whole file. Every case skips when
// Chromium is not installed.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { buildSite, readPage, removeBuild } from '../helpers/build.mjs';
import { startServer } from '../helpers/static-server.mjs';
import { connect, launch, openPage, skipReason } from '../helpers/browser.mjs';

const skip = skipReason() ?? false;

const DESKTOP = { width: 1440, height: 900 };
const CASE_TIMEOUT = 60_000;
const INTRO_URL = '/?intro=1';
// The Base.astro bootstrap skips the intro 6 s after load when the island has not started.
// Allow 2 s more for the page to settle.
const FALLBACK_WAIT = 8_000;
// three.js logs this with console.error before WebGLRenderer throws (three.module.js).
const THREE_WEBGL_ERROR = 'Error creating WebGL context';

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
let islandUrl;

before(async () => {
  if (skip) return;
  dir = await buildSite();
  // The overlay island's entry chunk, for example /_astro/PortfolioIntroOverlay.<hash>.js.
  islandUrl = readPage(dir, 'index.html').match(/component-url="(\/_astro\/PortfolioIntroOverlay\.[^"]+\.js)"/)?.[1];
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

const describeErrors = (errors) =>
  errors.map((error) => `${error.type}: ${error.text}${error.url ? ` (${error.url}:${error.line})` : ''}`).join('\n');

const INTRO_STATE = 'document.documentElement.dataset.intro ?? null';
const INTRO_STARTED = 'document.documentElement.dataset.introStarted ?? null';

// True when the homepage overlay is in the page and has a box.
const OVERLAY_DISPLAYED = `(() => {
  const el = document.querySelector('.intro-demo-root.is-homepage-overlay');
  return Boolean(el && getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0);
})()`;

// #main-content's effective opacity (its own times every ancestor's) and its visibility.
const MAIN_VISIBILITY = `(() => {
  const main = document.querySelector('#main-content');
  if (!main) return null;
  let opacity = 1;
  for (let el = main; el; el = el.parentElement) opacity *= Number(getComputedStyle(el).opacity);
  return { opacity, visibility: getComputedStyle(main).visibility };
})()`;

// Scrolls #main-content's centre to the middle of the viewport and returns that point.
// Also adds a one-time capture listener that records the click target and stops the click
// there, so a link or button under the point does not navigate or open anything.
const ARM_MAIN_CLICK = `(() => {
  const main = document.querySelector('#main-content');
  main.scrollIntoView({ block: 'center', behavior: 'instant' });
  window.__mainClicked = false;
  main.addEventListener('click', (event) => {
    window.__mainClicked = main.contains(event.target);
    event.preventDefault();
    event.stopPropagation();
  }, { capture: true, once: true });
  const rect = main.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
})()`;

const pageUsable = async (page) =>
  !(await page.evaluate(OVERLAY_DISPLAYED)) && (await page.evaluate(MAIN_VISIBILITY))?.opacity === 1;

// Opens a blank tab (robots.txt, a plain file with no scripts), runs `setup` with its session
// so DevTools overrides apply before the homepage loads, then navigates to INTRO_URL and waits
// for its load event. openPage navigates at once, so this order needs a second navigation.
async function openIntro(setup) {
  const page = await openPage(client, `${server.url}/robots.txt`, { ...DESKTOP, reducedMotion: false });
  try {
    await setup?.(page.sessionId);
    const loaded = client.waitForEvent('Page.loadEventFired', page.sessionId, WAIT);
    loaded.catch(() => {});
    const navigation = await client.send('Page.navigate', { url: `${server.url}${INTRO_URL}` }, page.sessionId);
    if (navigation.errorText) throw new Error(`navigation to ${INTRO_URL} failed: ${navigation.errorText}`);
    await loaded;
    return page;
  } catch (error) {
    await page.close();
    throw error;
  }
}

async function clickAt(page, x, y) {
  const send = (type, extra = {}) => client.send('Input.dispatchMouseEvent', { type, x, y, ...extra }, page.sessionId);
  await send('mouseMoved');
  await send('mousePressed', { button: 'left', buttons: 1, clickCount: 1 });
  await send('mouseReleased', { button: 'left', buttons: 0, clickCount: 1 });
}

// The end state of every fallback case: no overlay, the page visible, and a click at the
// centre of #main-content reaches it.
async function expectPageUsable(page) {
  assert.equal(await page.evaluate(OVERLAY_DISPLAYED), false, 'the intro overlay is still displayed');
  const main = await page.evaluate(MAIN_VISIBILITY);
  assert.ok(main, 'no #main-content on the page');
  assert.equal(main.opacity, 1, '#main-content (with its ancestors) is not at opacity 1');
  assert.equal(main.visibility, 'visible', '#main-content is not visible');
  const { x, y } = await page.evaluate(ARM_MAIN_CLICK);
  await clickAt(page, x, y);
  assert.ok(await waitFor(() => page.evaluate('window.__mainClicked === true'), 2_000), `a click at (${x}, ${y}) did not reach #main-content`);
}

test('homepage intro fallbacks (1440x900, ?intro=1)', async (t) => {
  await t.test('JavaScript off: the overlay is hidden and the page takes clicks', { skip, timeout: CASE_TIMEOUT }, async () => {
    const page = await openIntro((sessionId) =>
      client.send('Emulation.setScriptExecutionDisabled', { value: true }, sessionId)
    );
    try {
      // Turn scripts back on only so Runtime.evaluate can inspect the page. The page's own
      // scripts were skipped while it loaded and do not run again.
      await client.send('Emulation.setScriptExecutionDisabled', { value: false }, page.sessionId);
      assert.equal(await page.evaluate(INTRO_STATE), null, 'data-intro was set, so the bootstrap ran');
      await expectPageUsable(page);
    } finally {
      await page.close();
    }
  });

  await t.test('WebGL unavailable: the intro ends and the page takes clicks', { skip, timeout: CASE_TIMEOUT }, async () => {
    const page = await openIntro((sessionId) =>
      client.send(
        'Page.addScriptToEvaluateOnNewDocument',
        {
          source: `(() => {
            const getContext = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
              if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
              return getContext.call(this, type, ...rest);
            };
          })()`,
        },
        sessionId
      )
    );
    try {
      assert.ok(await waitFor(() => pageUsable(page)), `the page is not usable ${WAIT} ms after load`);
      assert.equal(await page.evaluate(INTRO_STATE), 'done');
      await expectPageUsable(page);
      const exceptions = page.errors.filter((error) => error.type === 'exception');
      assert.deepEqual(exceptions, [], `uncaught exceptions:\n${describeErrors(exceptions)}`);
      const otherErrors = page.errors.filter((error) => !error.text.includes(THREE_WEBGL_ERROR));
      assert.deepEqual(otherErrors, [], `console errors other than three.js's "${THREE_WEBGL_ERROR}":\n${describeErrors(otherErrors)}`);
    } finally {
      await page.close();
    }
  });

  await t.test('island script blocked: the page is usable within 8 s after load', { skip, timeout: CASE_TIMEOUT }, async () => {
    assert.ok(islandUrl, 'no PortfolioIntroOverlay component-url in the built index.html');
    const page = await openIntro(async (sessionId) => {
      await client.send('Network.enable', {}, sessionId);
      await client.send('Network.setBlockedURLs', { urls: [`${server.url}${islandUrl}`] }, sessionId);
    });
    try {
      assert.equal(await page.evaluate(INTRO_STARTED), null, `the island started although ${islandUrl} was blocked`);
      assert.ok(await waitFor(() => pageUsable(page), FALLBACK_WAIT), `the page is not usable ${FALLBACK_WAIT} ms after load`);
      assert.equal(await page.evaluate(INTRO_STATE), 'skip');
      await expectPageUsable(page);
    } finally {
      await page.close();
    }
  });

  await t.test('control: with nothing blocked the intro plays and the timer leaves it alone', { skip, timeout: CASE_TIMEOUT }, async () => {
    const page = await openIntro();
    const loadedAt = Date.now();
    try {
      assert.equal(await page.evaluate(INTRO_STATE), 'play');
      assert.equal(await page.evaluate(OVERLAY_DISPLAYED), true, 'the intro overlay is not displayed');
      assert.equal(await waitFor(() => page.evaluate(INTRO_STARTED)), '1', 'the island did not mark itself as started');
      // Past the 6 s fallback timer, a playing intro is still playing.
      await sleep(Math.max(0, loadedAt + 7_000 - Date.now()));
      assert.equal(await page.evaluate(INTRO_STATE), 'play', 'the intro stopped playing without a scroll');
      assert.equal(await page.evaluate(OVERLAY_DISPLAYED), true, 'the intro overlay disappeared');
      assert.equal(page.errors.length, 0, `page errors:\n${describeErrors(page.errors)}`);
    } finally {
      await page.close();
    }
  });
});
