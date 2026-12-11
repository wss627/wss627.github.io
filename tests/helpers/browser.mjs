// Headless Chromium for e2e tests, driven over the DevTools protocol with Node's global
// WebSocket and fetch. No dependencies. Tests call skipReason() first and skip when it is
// not null, so machines without Chromium still run the rest of the suite.
import { spawn } from 'node:child_process';
import { accessSync, constants, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

// Upper bound for every wait in this file.
const MAX_WAIT = 10_000;
const POLL = 100;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isExecutableFile(file) {
  try {
    if (!statSync(file).isFile()) return false;
    accessSync(file, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

// CHROME_BIN when it names an executable file, else `chromium` on PATH, else null.
export function findBrowser() {
  const fromEnv = process.env.CHROME_BIN;
  if (fromEnv && isExecutableFile(fromEnv)) return fromEnv;
  for (const dir of (process.env.PATH ?? '').split(path.delimiter)) {
    if (!dir) continue;
    const candidate = path.join(dir, 'chromium');
    if (isExecutableFile(candidate)) return candidate;
  }
  return null;
}

export function skipReason() {
  return findBrowser() === null ? 'chromium not installed' : null;
}

// Rejects with an error naming `what` when `promise` does not settle within `ms`.
function withTimeout(promise, ms, what) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms} ms waiting for ${what}`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Starts headless Chromium on a free port and resolves with the browser WebSocket URL.
// close() kills the process and removes its temporary profile directory.
export async function launch({ bin = findBrowser() } = {}) {
  if (!bin) throw new Error('chromium not installed: set CHROME_BIN or put chromium on PATH');
  const dataDir = mkdtempSync(path.join(tmpdir(), 'lucy-chromium-'));
  const child = spawn(
    bin,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--remote-debugging-address=127.0.0.1',
      '--remote-debugging-port=0',
      `--user-data-dir=${dataDir}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  );
  let stderr = '';
  child.stderr.setEncoding('utf8').on('data', (chunk) => (stderr = (stderr + chunk).slice(-4000)));
  let exitInfo = null;
  const exited = new Promise((resolve) => {
    child.once('error', (error) => resolve((exitInfo = { error })));
    child.once('exit', (code, signal) => resolve((exitInfo = { code, signal })));
  });
  // A test that forgets close() must not leave Chromium running after Node exits.
  const killOnExit = () => child.kill('SIGKILL');
  process.once('exit', killOnExit);

  let closed = false;
  const close = async () => {
    if (closed) return;
    closed = true;
    process.removeListener('exit', killOnExit);
    if (!exitInfo) {
      child.kill('SIGTERM');
      await withTimeout(exited, 5_000, 'chromium to exit after SIGTERM').catch(async () => {
        child.kill('SIGKILL');
        await withTimeout(exited, 5_000, 'chromium to exit after SIGKILL').catch(() => {});
      });
    }
    rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 });
  };

  try {
    const portFile = path.join(dataDir, 'DevToolsActivePort');
    const deadline = Date.now() + MAX_WAIT;
    let lines = null;
    while (!lines) {
      if (exitInfo) {
        const how = exitInfo.error ? exitInfo.error.message : `code ${exitInfo.code}, signal ${exitInfo.signal}`;
        throw new Error(`chromium exited (${how}) before writing ${portFile}\n${stderr}`);
      }
      try {
        const found = readFileSync(portFile, 'utf8').split('\n');
        if (/^\d+$/.test(found[0]?.trim() ?? '')) lines = found.map((line) => line.trim());
      } catch {
        // Not written yet.
      }
      if (lines) break;
      if (Date.now() >= deadline) {
        throw new Error(`timed out after ${MAX_WAIT} ms waiting for ${portFile}\n${stderr}`);
      }
      await sleep(POLL);
    }
    const [port, wsPath] = lines;
    let wsUrl;
    if (wsPath?.startsWith('/devtools/browser/')) {
      wsUrl = `ws://127.0.0.1:${port}${wsPath}`;
    } else {
      const versionUrl = `http://127.0.0.1:${port}/json/version`;
      const res = await fetch(versionUrl, { signal: AbortSignal.timeout(MAX_WAIT) }).catch((error) => {
        throw new Error(`could not read ${versionUrl}: ${error.message}`);
      });
      ({ webSocketDebuggerUrl: wsUrl } = await res.json());
      if (!wsUrl) throw new Error(`${versionUrl} has no webSocketDebuggerUrl`);
    }
    return { wsUrl, close };
  } catch (error) {
    await close();
    throw error;
  }
}

// A DevTools protocol client. send() resolves with the command result; waitForEvent()
// resolves with the params of the next matching event; on() subscribes until the returned
// function is called. A sessionId of undefined matches events from any session.
export async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  try {
    await withTimeout(
      new Promise((resolve, reject) => {
        ws.addEventListener('open', resolve, { once: true });
        ws.addEventListener('error', () => reject(new Error(`could not open DevTools WebSocket ${wsUrl}`)), {
          once: true,
        });
      }),
      MAX_WAIT,
      `DevTools WebSocket ${wsUrl} to open`
    );
  } catch (error) {
    ws.close();
    throw error;
  }

  let seq = 0;
  const pending = new Map();
  const listeners = new Set();

  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id !== undefined) {
      const waiter = pending.get(message.id);
      if (!waiter) return;
      pending.delete(message.id);
      if (message.error) waiter.reject(new Error(`${waiter.method} failed: ${message.error.message}`));
      else waiter.resolve(message.result);
      return;
    }
    for (const listener of [...listeners]) {
      if (listener.method !== message.method) continue;
      if (listener.sessionId !== undefined && listener.sessionId !== message.sessionId) continue;
      listener.fn(message.params ?? {});
    }
  });
  ws.addEventListener('close', () => {
    for (const waiter of pending.values()) {
      waiter.reject(new Error(`DevTools connection closed while waiting for a reply to ${waiter.method}`));
    }
    pending.clear();
  });

  function send(method, params = {}, sessionId) {
    if (ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error(`DevTools connection is not open; cannot send ${method}`));
    }
    const id = ++seq;
    const reply = new Promise((resolve, reject) => pending.set(id, { method, resolve, reject }));
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    return withTimeout(reply, MAX_WAIT, `a reply to ${method}`).finally(() => pending.delete(id));
  }

  function on(method, sessionId, fn) {
    const listener = { method, sessionId, fn };
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function waitForEvent(method, sessionId, timeoutMs = MAX_WAIT) {
    const ms = Math.min(timeoutMs, MAX_WAIT);
    let off;
    const event = new Promise((resolve) => {
      off = on(method, sessionId, (params) => {
        off();
        resolve(params);
      });
    });
    const what = `event ${method}${sessionId ? ` on session ${sessionId}` : ''}`;
    return withTimeout(event, ms, what).finally(() => off());
  }

  return { send, on, waitForEvent, close: () => ws.close() };
}

function describeArg(arg) {
  if (arg.value !== undefined) return typeof arg.value === 'string' ? arg.value : JSON.stringify(arg.value);
  return arg.unserializableValue ?? arg.description ?? arg.type;
}

function motionValue(reducedMotion) {
  if (typeof reducedMotion === 'string') return reducedMotion;
  return reducedMotion ? 'reduce' : 'no-preference';
}

// Opens `url` in a new tab with the given viewport and media features and waits for its
// load event. reducedMotion: true, false, or a prefers-reduced-motion value; colorScheme:
// 'light' or 'dark'. Media features left undefined keep the browser default. initScript:
// JavaScript source that runs in every new document of the tab before the page's own
// scripts, for example to set sessionStorage or localStorage; left undefined, nothing runs.
export async function openPage(client, url, { width = 1440, height = 900, reducedMotion, colorScheme, initScript } = {}) {
  const { targetId } = await client.send('Target.createTarget', { url: 'about:blank' });
  const offs = [];
  const errors = [];
  const close = async () => {
    for (const off of offs.splice(0)) off();
    await client.send('Target.closeTarget', { targetId }).catch(() => {});
  };

  try {
    const { sessionId } = await client.send('Target.attachToTarget', { targetId, flatten: true });
    offs.push(
      client.on('Runtime.exceptionThrown', sessionId, ({ exceptionDetails: details = {} }) => {
        errors.push({
          type: 'exception',
          text: details.exception?.description ?? details.text ?? 'unknown exception',
          url: details.url,
          line: details.lineNumber,
        });
      }),
      client.on('Runtime.consoleAPICalled', sessionId, ({ type, args = [] }) => {
        if (type === 'error') errors.push({ type: 'console.error', text: args.map(describeArg).join(' ') });
      })
    );
    await client.send('Page.enable', {}, sessionId);
    await client.send('Runtime.enable', {}, sessionId);
    await client.send(
      'Emulation.setDeviceMetricsOverride',
      { width, height, deviceScaleFactor: 1, mobile: false },
      sessionId
    );
    const features = [];
    if (reducedMotion !== undefined) {
      features.push({ name: 'prefers-reduced-motion', value: motionValue(reducedMotion) });
    }
    if (colorScheme !== undefined) features.push({ name: 'prefers-color-scheme', value: colorScheme });
    if (features.length) await client.send('Emulation.setEmulatedMedia', { features }, sessionId);
    if (initScript !== undefined) {
      await client.send('Page.addScriptToEvaluateOnNewDocument', { source: initScript }, sessionId);
    }

    // Subscribe before navigating so a fast load event is not missed.
    const loaded = client.waitForEvent('Page.loadEventFired', sessionId, MAX_WAIT);
    loaded.catch(() => {});
    const navigation = await client.send('Page.navigate', { url }, sessionId);
    if (navigation.errorText) throw new Error(`navigation to ${url} failed: ${navigation.errorText}`);
    await loaded.catch((error) => {
      throw new Error(`${error.message} (loading ${url})`);
    });

    async function evaluate(expression) {
      const result = await client.send(
        'Runtime.evaluate',
        { expression, awaitPromise: true, returnByValue: true },
        sessionId
      );
      if (result.exceptionDetails) {
        const details = result.exceptionDetails;
        throw new Error(`evaluate failed: ${details.exception?.description ?? details.text}`);
      }
      return result.result.value;
    }

    return { sessionId, evaluate, errors, close };
  } catch (error) {
    await close();
    throw error;
  }
}
