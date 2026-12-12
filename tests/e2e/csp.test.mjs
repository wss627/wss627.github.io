// End-to-end check of the Content Security Policy in headless Chromium: each page runs
// under its built <meta http-equiv="content-security-policy"> with no violation and no page
// error, 3 s after its load event. tests/integration/csp.test.mjs checks the policy text
// without a browser; this checks that the browser agrees. One build, one server and one
// browser for the whole file. Every case skips when Chromium is not installed.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { buildSite, removeBuild } from '../helpers/build.mjs';
import { startServer } from '../helpers/static-server.mjs';
import { connect, launch, openPage, skipReason } from '../helpers/browser.mjs';

const skip = skipReason() ?? false;

const PAGES = ['/', '/brand-collaborations/', '/youtube/', '/no-such-page/', '/intro-demo/', '/cube-study/'];
const DESKTOP = { width: 1440, height: 900 };
const SETTLE = 3_000;
const CASE_TIMEOUT = 60_000;
const WAIT = 10_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// As in tests/e2e/pages.test.mjs: a returning visitor in the same tab with the light theme
// saved, so the bootstrap skips the intro and picks light.
const RETURNING_LIGHT_VISITOR = `sessionStorage.setItem('lucy-intro-seen', '1');
localStorage.setItem('lucy-studio-theme', 'light');`;

// Records every securitypolicyviolation event of the document in window.__cspViolations.
// It runs before the page's own scripts, so it also sees violations in <head>.
const RECORD_VIOLATIONS = `window.__cspViolations = [];
document.addEventListener('securitypolicyviolation', (event) => {
  window.__cspViolations.push({
    directive: event.effectiveDirective,
    blocked: event.blockedURI,
    source: event.sourceFile,
    line: event.lineNumber,
    sample: event.sample,
  });
}, true);`;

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

const describeErrors = (errors) =>
  errors.map((error) => `${error.type}: ${error.text}${error.url ? ` (${error.url}:${error.line})` : ''}`).join('\n');

// Chromium also reports each violation as a Log entry ("Refused to ... because it violates
// the following Content Security Policy directive"). Collects those for a session.
function recordCspLog(sessionId) {
  const entries = [];
  const off = client.on('Log.entryAdded', sessionId, ({ entry = {} }) => {
    if (/Content Security Policy/i.test(entry.text ?? '')) entries.push(`${entry.source}: ${entry.text}`);
  });
  return { entries, off };
}

test('pages run under their CSP with no violation (returning visitor, light theme)', async (t) => {
  for (const pagePath of PAGES) {
    await t.test(pagePath, { skip, timeout: CASE_TIMEOUT }, async () => {
      const page = await openPage(client, `${server.url}${pagePath}`, {
        ...DESKTOP,
        reducedMotion: false,
        colorScheme: 'light',
        initScript: `${RETURNING_LIGHT_VISITOR}\n${RECORD_VIOLATIONS}`,
      });
      try {
        await sleep(SETTLE);
        assert.equal(
          await page.evaluate(`document.querySelectorAll('meta[http-equiv="content-security-policy"]').length`),
          1,
          'the page has no CSP meta tag'
        );
        const violations = await page.evaluate('window.__cspViolations');
        assert.deepEqual(violations, [], `CSP violations:\n${JSON.stringify(violations, null, 2)}`);
        assert.equal(page.errors.length, 0, `page errors:\n${describeErrors(page.errors)}`);
      } finally {
        await page.close();
      }
    });
  }
});

// The intro must play, so this case sets no init script: nothing is saved in sessionStorage
// or localStorage, and nothing runs before the page's scripts. Violations are read from the
// DevTools Log domain instead, which is enabled on a blank tab (robots.txt, a plain file)
// before the homepage loads, as in tests/e2e/intro-fallback.test.mjs.
test('/?intro=1 plays the intro under its CSP with no violation', { skip, timeout: CASE_TIMEOUT }, async () => {
  const page = await openPage(client, `${server.url}/robots.txt`, { ...DESKTOP, reducedMotion: false });
  const log = recordCspLog(page.sessionId);
  try {
    await client.send('Log.enable', {}, page.sessionId);
    const loaded = client.waitForEvent('Page.loadEventFired', page.sessionId, WAIT);
    loaded.catch(() => {});
    const navigation = await client.send('Page.navigate', { url: `${server.url}/?intro=1` }, page.sessionId);
    if (navigation.errorText) throw new Error(`navigation to /?intro=1 failed: ${navigation.errorText}`);
    await loaded;
    await sleep(SETTLE);
    assert.equal(await page.evaluate('document.documentElement.dataset.intro ?? null'), 'play', 'the intro is not playing');
    let started = await page.evaluate('document.documentElement.dataset.introStarted ?? null');
    for (const deadline = Date.now() + WAIT; started !== '1' && Date.now() < deadline; ) {
      await sleep(100);
      started = await page.evaluate('document.documentElement.dataset.introStarted ?? null');
    }
    assert.equal(started, '1', 'the intro island did not start');
    assert.deepEqual(log.entries, [], `CSP violations:\n${log.entries.join('\n')}`);
    assert.equal(page.errors.length, 0, `page errors:\n${describeErrors(page.errors)}`);
  } finally {
    log.off();
    await page.close();
  }
});
