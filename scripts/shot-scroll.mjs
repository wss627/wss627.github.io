// Takes one screenshot of a page scrolled to an in-page anchor, for scripts/shots.sh.
//   node scripts/shot-scroll.mjs <url#id> <out.png> <width,height> <light|dark>
//
// Why not `chromium --screenshot`: with a #fragment, the CLI run jumps to the anchor while
// the page loads and captures under --virtual-time-budget. Those shots came out as one flat
// colour, the page background (--paper), on both sites and in both themes, with no header,
// text or borders. Shots at the top of a page were fine. Hidden content does not explain
// it: the grid's only entrance animation is off under reduced motion, and the header and
// borders would still show. So the capture itself is the problem, not the page.
// This script drives Chromium over --remote-debugging-port instead. It loads the URL
// without the fragment, waits in real time for fonts and hydration, scrolls to the anchor
// in steps (so scroll listeners and IntersectionObservers fire as for a visitor), waits
// for painted frames, then calls Page.captureScreenshot.
// It launches Chromium with the same flags as the CLI shots, so the theme and motion
// settings match. No dependencies: Node's built-in WebSocket and fetch.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const LOAD_TIMEOUT_MS = 30000;
const SETTLE_MS = 2000; // after load and fonts: island hydration and ?category= effects
const AFTER_SCROLL_MS = 800; // longer than the sticky header's 220 ms idle reveal
const TOTAL_TIMEOUT_MS = 90000;

const [url, out, size, theme] = process.argv.slice(2);
if (!url || !out || !/^\d+,\d+$/.test(size || '') || !['light', 'dark'].includes(theme)) {
  console.error('usage: node scripts/shot-scroll.mjs <url#id> <out.png> <width,height> <light|dark>');
  process.exit(2);
}
const page = new URL(url);
const anchor = decodeURIComponent(page.hash.slice(1));
if (!anchor) {
  console.error(`shot-scroll: ${url} has no #id to scroll to`);
  process.exit(2);
}
page.hash = '';

const profile = mkdtempSync(join(tmpdir(), 'shot-scroll-'));
const chrome = spawn(
  process.env.CHROME_BIN || 'chromium',
  [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--user-data-dir=${profile}`,
    '--force-prefers-reduced-motion',
    ...(theme === 'dark' ? ['--force-dark-mode'] : []),
    `--window-size=${size}`,
    '--remote-debugging-port=0',
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'pipe'] }
);
let chromeLog = '';
chrome.stderr.on('data', (chunk) => {
  chromeLog = (chromeLog + chunk).slice(-4000);
});
const chromeExited = new Promise((resolve) => chrome.once('exit', resolve));
chrome.once('error', (error) => fail(`could not start Chromium: ${error.message}`));

let cleaned = false;
async function cleanup() {
  if (cleaned) return;
  cleaned = true;
  if (chrome.exitCode === null && chrome.signalCode === null) {
    chrome.kill('SIGTERM');
    await Promise.race([chromeExited, sleep(5000)]);
  }
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
}

async function fail(message) {
  console.error(`shot-scroll: ${message}`);
  await cleanup();
  process.exit(1);
}

// With --remote-debugging-port=0, Chromium picks a free port and writes it to the first
// line of DevToolsActivePort in the profile.
async function devtoolsPort() {
  const file = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 300; i += 1) {
    if (chrome.exitCode !== null) throw new Error(`Chromium exited with ${chrome.exitCode}:\n${chromeLog}`);
    if (existsSync(file)) {
      const port = readFileSync(file, 'utf8').split('\n')[0].trim();
      if (/^\d+$/.test(port)) return port;
    }
    await sleep(100);
  }
  throw new Error(`Chromium did not open a DevTools port:\n${chromeLog}`);
}

async function pageSocketUrl(port) {
  for (let i = 0; i < 50; i += 1) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const target = targets.find((item) => item.type === 'page' && item.webSocketDebuggerUrl);
      if (target) return target.webSocketDebuggerUrl;
    } catch {
      // DevTools HTTP endpoint not ready yet.
    }
    await sleep(100);
  }
  throw new Error('Chromium has no page target');
}

function connect(socketUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(socketUrl);
    const pending = new Map();
    const listeners = new Map();
    let nextId = 0;
    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.id !== undefined) {
        const call = pending.get(message.id);
        if (!call) return;
        pending.delete(message.id);
        if (message.error) call.reject(new Error(`${call.method}: ${message.error.message}`));
        else call.resolve(message.result);
      } else if (message.method) {
        for (const listener of [...(listeners.get(message.method) || [])]) listener(message.params);
      }
    };
    ws.onerror = () => reject(new Error(`could not connect to ${socketUrl}`));
    ws.onclose = () => {
      for (const call of pending.values()) call.reject(new Error('DevTools connection closed'));
      pending.clear();
    };
    ws.onopen = () =>
      resolve({
        send(method, params = {}) {
          nextId += 1;
          const id = nextId;
          ws.send(JSON.stringify({ id, method, params }));
          return new Promise((res, rej) => pending.set(id, { resolve: res, reject: rej, method }));
        },
        once(method) {
          return new Promise((res) => {
            const set = listeners.get(method) || new Set();
            const listener = (params) => {
              set.delete(listener);
              res(params);
            };
            set.add(listener);
            listeners.set(method, set);
          });
        },
        close() {
          ws.close();
        },
      });
  });
}

function withTimeout(promise, ms, message) {
  return Promise.race([promise, sleep(ms).then(() => Promise.reject(new Error(message)))]);
}

async function evaluate(cdp, expression) {
  const { result, exceptionDetails } = await cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (exceptionDetails) {
    throw new Error(`page script failed: ${exceptionDetails.exception?.description || exceptionDetails.text}`);
  }
  return result.value;
}

// Runs in the page. Waits for fonts, then for client:load islands (Astro drops their
// `ssr` attribute once hydrated; the Next.js site has none), then a fixed settle time.
const settleScript = `(async () => {
  await document.fonts.ready;
  const until = Date.now() + 10000;
  while (document.querySelector('astro-island[ssr][client="load"]') && Date.now() < until) {
    await new Promise((r) => setTimeout(r, 50));
  }
  await new Promise((r) => setTimeout(r, ${SETTLE_MS}));
})()`;

// Runs in the page. Scrolls toward the anchor in steps of 60% of the viewport, waiting
// two frames per step, then lands with scrollIntoView, which honours scroll-padding-top
// the same way a #fragment jump does. Returns the final scrollY, or null with no anchor.
const scrollScript = (id) => `(async (id) => {
  const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const el = document.getElementById(id);
  if (!el) return null;
  const root = document.documentElement;
  const pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
  const goal = () => Math.max(0, Math.min(el.getBoundingClientRect().top + scrollY - pad, root.scrollHeight - innerHeight));
  const step = Math.max(200, Math.round(innerHeight * 0.6));
  for (let i = 0; i < 200 && Math.abs(goal() - scrollY) > 1; i += 1) {
    const before = scrollY;
    const g = goal();
    window.scrollTo({ top: scrollY < g ? Math.min(g, scrollY + step) : Math.max(g, scrollY - step), behavior: 'instant' });
    await frames();
    await new Promise((r) => setTimeout(r, 120));
    if (scrollY === before) break;
  }
  el.scrollIntoView({ block: 'start', behavior: 'instant' });
  await new Promise((r) => setTimeout(r, ${AFTER_SCROLL_MS}));
  await frames();
  return scrollY;
})(${JSON.stringify(id)})`;

async function main() {
  const cdp = await connect(await pageSocketUrl(await devtoolsPort()));
  await cdp.send('Page.enable');
  const loaded = cdp.once('Page.loadEventFired');
  const navigation = await cdp.send('Page.navigate', { url: page.href });
  if (navigation.errorText) throw new Error(`could not load ${page.href}: ${navigation.errorText}`);
  await withTimeout(loaded, LOAD_TIMEOUT_MS, `${page.href} did not finish loading`);
  await evaluate(cdp, settleScript);
  const y = await evaluate(cdp, scrollScript(anchor));
  if (y === null) throw new Error(`${page.href} has no element with id="${anchor}"`);
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    fromSurface: true,
    captureBeyondViewport: false,
  });
  writeFileSync(out, Buffer.from(data, 'base64'));
  cdp.close();
}

const timer = setTimeout(() => fail(`no screenshot after ${TOTAL_TIMEOUT_MS / 1000} s`), TOTAL_TIMEOUT_MS);
try {
  await main();
} catch (error) {
  clearTimeout(timer);
  await fail(error.message);
}
clearTimeout(timer);
await cleanup();
