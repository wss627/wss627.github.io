#!/usr/bin/env node
// Refreshes the YouTube data the static site reads, as a step before the build. The build
// itself never goes online: it only reads the committed files this script writes.
//
//   src/data/youtube.json        view counts and the date the /youtube page shows
//   src/assets/youtube/<id>.jpg  local thumbnails, plus their entries in manifest.json
//
// Video ids come from app/data.js: every YouTube URL in any export, and the `id` fields
// of the YouTube and brand collaboration exports. View counts are fetched for the ids the
// site shows a count for (the YouTube links in featuredBrandCollaborations), with the
// same watch-page regex and headers as lib/youtube.js. A failed fetch keeps that id's
// previous entry. When no count changed, the file is left byte-identical.
//
// Requests go one at a time, each with a 10 s timeout. Redirects are not followed, so no
// request leaves the two YouTube hosts.
//
// Environment (for tests only):
//   YOUTUBE_WATCH_BASE  default https://www.youtube.com
//   YOUTUBE_THUMB_BASE  default https://img.youtube.com
//
// Exit codes: 0 at least one count fetched, or nothing to fetch; 3 every count fetch
// failed (the file is left as it was); 2 usage error.
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { extractYouTubeVideoId } from '../src/lib/youtube-ids.js';

const ROOT = new URL('../', import.meta.url);
const DATA_FILE = new URL('src/data/youtube.json', ROOT);
const THUMB_DIR = new URL('src/assets/youtube/', ROOT);
const MANIFEST_FILE = new URL('manifest.json', THUMB_DIR);

const TIMEOUT_MS = 10_000;
const MAX_THUMB_BYTES = 2 * 1024 * 1024;
const VALID_ID = /^[A-Za-z0-9_-]+$/;
// Same headers and regex as fetchYouTubeViewCount() in lib/youtube.js.
const WATCH_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
};
const CHANNEL_HEADERS = { ...WATCH_HEADERS, Cookie: 'SOCS=CAI' };
const VIEW_COUNT = /"videoDetails":\{[\s\S]*?"viewCount":"(\d+)"/;
const SUBSCRIBER_PATTERNS = [
  /"content":"([\d.,]+\s*[KMB]?)\s+subscribers?"/i,
  /"subscriberCountText":\{[^}]*?"simpleText":"([\d.,]+\s*[KMB]?)\s+subscribers?"/i,
  /"accessibilityLabel":"([\d.,]+\s*(?:thousand|million|billion|[KMB])?)\s+subscribers?"/i,
];

const USAGE = `usage: node scripts/refresh-youtube.mjs

Fetches YouTube view counts into src/data/youtube.json and downloads any missing
thumbnail into src/assets/youtube/. Takes no arguments.
Exit codes: 0 ok or nothing to fetch, 3 every count fetch failed, 2 usage error.`;

function log(message) {
  console.log(`refresh-youtube: ${message}`);
}

function warn(message) {
  console.error(`refresh-youtube: ${message}`);
}

function usageError(message) {
  warn(message);
  process.exit(2);
}

function baseUrl(name, fallback) {
  const raw = process.env[name] || fallback;
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    usageError(`${name} is not a URL: ${raw}`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    usageError(`${name} must be an http or https URL: ${raw}`);
  }
  return raw.replace(/\/+$/, '');
}

// Every id app/data.js refers to: YouTube URLs anywhere in its exports, plus the `id`
// fields of the YouTube and brand collaboration exports.
function collectIds(data) {
  const ids = new Set();
  const visit = (value) => {
    if (typeof value === 'string') {
      const id = extractYouTubeVideoId(value);
      if (id) ids.add(id);
    } else if (Array.isArray(value)) {
      value.forEach(visit);
    } else if (value && typeof value === 'object') {
      Object.values(value).forEach(visit);
    }
  };
  visit(Object.values(data));
  for (const name of ['youtubeFeaturedVideos', 'youtubeLatestVideos', 'featuredBrandCollaborations']) {
    for (const item of data[name] || []) {
      if (typeof item?.id === 'string' && item.id) ids.add(item.id);
    }
  }
  return [...ids].sort();
}

// The ids the site shows a view count for: the YouTube links in
// featuredBrandCollaborations, as in resolveBrandCollabViewCounts() in lib/youtube.js.
function countIdsOf(data) {
  const ids = [];
  for (const item of data.featuredBrandCollaborations || []) {
    const id = extractYouTubeVideoId(item?.url);
    if (id && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

function keepSafeIds(ids) {
  return ids.filter((id) => {
    if (VALID_ID.test(id)) return true;
    warn(`skipping malformed video id ${JSON.stringify(id)}`);
    return false;
  });
}

async function readTextOrNull(url) {
  try {
    return await readFile(url, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

async function exists(url) {
  try {
    await stat(url);
    return true;
  } catch (err) {
    if (err.code === 'ENOENT') return false;
    throw err;
  }
}

// Write next to the target, then rename, so a crash never leaves a half-written file.
async function writeAtomic(url, content) {
  const tmp = new URL(`${url.href}.tmp-${process.pid}`);
  await writeFile(tmp, content);
  await rename(tmp, url);
}

function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sortKeys(value[key])]));
  }
  return value;
}

function serialize(value) {
  return `${JSON.stringify(sortKeys(value), null, 2)}\n`;
}

function isoSeconds(date = new Date()) {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

function reason(err) {
  if (err?.name === 'TimeoutError' || err?.name === 'AbortError') return `timed out after ${TIMEOUT_MS / 1000} s`;
  return err?.cause?.code || err?.message || String(err);
}

async function get(url, headers = {}) {
  const response = await fetch(url, { headers, redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (response.status >= 300 && response.status < 400) {
    throw new Error(`HTTP ${response.status} redirect to ${response.headers.get('location') || '(none)'}, not followed`);
  }
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}

function parseSubscriberToken(rawToken) {
  const cleaned = String(rawToken || '').trim().replace(/,/g, '');
  const match = cleaned.match(/^(\d+(?:\.\d+)?)\s*(thousand|million|billion|[KMB])?$/i);
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isFinite(num) || num <= 0) return null;
  const unitRaw = (match[2] || '').toLowerCase();
  const multipliers = {
    '': 1,
    k: 1_000,
    thousand: 1_000,
    m: 1_000_000,
    million: 1_000_000,
    b: 1_000_000_000,
    billion: 1_000_000_000,
  };
  const suffixMap = { '': '', k: 'K', thousand: 'K', m: 'M', million: 'M', b: 'B', billion: 'B' };
  const mult = multipliers[unitRaw];
  if (!mult) return null;
  const subscribers = Math.round(num * mult);
  if (!Number.isSafeInteger(subscribers) || subscribers <= 0) return null;
  const subscribersText = `${match[1]}${suffixMap[unitRaw]}`;
  return { subscribers, subscribersText };
}

function channelPathOf(youtubeUrl) {
  if (typeof youtubeUrl !== 'string' || !youtubeUrl) return null;
  try {
    const parsed = new URL(youtubeUrl);
    if (parsed.pathname && parsed.pathname !== '/') return parsed.pathname;
  } catch {
    return null;
  }
  return null;
}

async function fetchChannelSubscribers(watchBase, channelPath) {
  const response = await get(`${watchBase}${channelPath}`, CHANNEL_HEADERS);
  const html = await response.text();
  for (const pattern of SUBSCRIBER_PATTERNS) {
    const match = html.match(pattern);
    if (match) {
      const parsed = parseSubscriberToken(match[1]);
      if (parsed) return parsed;
    }
  }
  throw new Error('no subscriber count in the channel page');
}

async function fetchViews(watchBase, id) {
  const response = await get(`${watchBase}/watch?v=${encodeURIComponent(id)}`, WATCH_HEADERS);
  const match = (await response.text()).match(VIEW_COUNT);
  const views = match ? Number(match[1]) : NaN;
  if (!Number.isSafeInteger(views) || views <= 0) throw new Error('no view count in the watch page');
  return views;
}

function isJpeg(bytes) {
  return (
    bytes.length > 4 &&
    bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff &&
    bytes[bytes.length - 2] === 0xff && bytes[bytes.length - 1] === 0xd9
  );
}

async function fetchThumb(source) {
  const response = await get(source);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_THUMB_BYTES) throw new Error(`${bytes.length} bytes, over the ${MAX_THUMB_BYTES} byte limit`);
  if (!isJpeg(bytes)) throw new Error(`not a JPEG (${response.headers.get('content-type') || 'no content type'})`);
  return bytes;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 1 && (args[0] === '-h' || args[0] === '--help')) {
    console.log(USAGE);
    return 0;
  }
  if (args.length > 0) {
    console.error(USAGE);
    return 2;
  }
  const watchBase = baseUrl('YOUTUBE_WATCH_BASE', 'https://www.youtube.com');
  const thumbBase = baseUrl('YOUTUBE_THUMB_BASE', 'https://img.youtube.com');

  const data = await import(new URL('app/data.js', ROOT).href);
  const ids = keepSafeIds(collectIds(data));
  const countIds = keepSafeIds(countIdsOf(data));
  log(`${ids.length} video ids in app/data.js: ${ids.join(' ')}`);
  log(`${countIds.length} with view counts: ${countIds.join(' ')}`);

  const previousText = await readTextOrNull(DATA_FILE);
  let previous = { counts: {}, updated: null };
  if (previousText !== null) {
    try {
      previous = JSON.parse(previousText);
    } catch (err) {
      usageError(`src/data/youtube.json is not valid JSON (${err.message}); fix or restore it first`);
    }
    if (!previous || typeof previous.counts !== 'object' || previous.counts === null || Array.isArray(previous.counts)) {
      usageError('src/data/youtube.json has no "counts" object; fix or restore it first');
    }
  }

  // View counts. An entry is replaced only when its number differs from the stored one,
  // or when it has never been fetched (the seed has fetched: null), so `fetched` is the
  // time the shown number was first seen. A failed fetch keeps the previous entry.
  const counts = { ...previous.counts };
  let ok = 0;
  let failed = 0;
  let changed = false;
  for (const id of countIds) {
    try {
      const views = await fetchViews(watchBase, id);
      ok += 1;
      const before = counts[id];
      if (!before || before.views !== views || !before.fetched) {
        counts[id] = { views, fetched: isoSeconds() };
        changed = true;
      }
    } catch (err) {
      failed += 1;
      warn(`${id}: view count fetch failed (${reason(err)}); kept previous`);
    }
  }

  // Channel subscribers (e.g. /@wss627). A failed fetch keeps previous.channel so the
  // build and tests stay resilient even when the channel page is unavailable.
  let channel = previous.channel && typeof previous.channel === 'object' ? { ...previous.channel } : undefined;
  const channelPath = channelPathOf(data.youtubeUrl);
  if (channelPath) {
    try {
      const { subscribers, subscribersText } = await fetchChannelSubscribers(watchBase, channelPath);
      if (
        !channel ||
        channel.subscribers !== subscribers ||
        channel.subscribersText !== subscribersText ||
        !channel.fetched
      ) {
        channel = { subscribers, subscribersText, fetched: isoSeconds() };
        changed = true;
      }
      log(`channel ${channelPath}: ${subscribersText} (${subscribers}) subscribers`);
    } catch (err) {
      warn(`channel ${channelPath}: subscriber fetch failed (${reason(err)}); kept previous`);
    }
  }

  // `updated` is the UTC date of the last successful run that changed a count. A run that
  // finds only the numbers already stored, or fetches nothing, leaves the file
  // byte-identical, so a local run with no news leaves nothing to commit. Scheduled runs
  // refresh inside the CI runner for that build only and never commit (scripts/ci-build.sh).
  let fileState = 'unchanged';
  if (changed) {
    const nextData = { ...previous, counts, updated: isoSeconds().slice(0, 10) };
    if (channel) nextData.channel = channel;
    const text = serialize(nextData);
    if (text !== previousText) {
      await mkdir(new URL('.', DATA_FILE), { recursive: true });
      await writeAtomic(DATA_FILE, text);
      fileState = 'changed';
    }
  }

  // Thumbnails: download hqdefault.jpg for any id with no local file.
  let newThumbs = 0;
  let manifest = null;
  for (const id of ids) {
    const file = `${id}.jpg`;
    if (await exists(new URL(file, THUMB_DIR))) continue;
    const source = `${thumbBase}/vi/${encodeURIComponent(id)}/hqdefault.jpg`;
    try {
      const bytes = await fetchThumb(source);
      if (!manifest) manifest = JSON.parse(await readFile(MANIFEST_FILE, 'utf8'));
      await writeAtomic(new URL(file, THUMB_DIR), bytes);
      const entry = {
        id,
        file,
        source,
        bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        fetched: isoSeconds(),
      };
      manifest.items = [...(manifest.items || []).filter((item) => item.id !== id), entry].sort((a, b) =>
        a.id < b.id ? -1 : a.id > b.id ? 1 : 0
      );
      await writeAtomic(MANIFEST_FILE, `${JSON.stringify(manifest, null, 2)}\n`);
      newThumbs += 1;
      log(`${id}: new thumbnail, ${bytes.length} bytes`);
    } catch (err) {
      warn(`${id}: thumbnail download failed (${reason(err)}); the build fails until src/assets/youtube/${file} exists`);
    }
  }

  log(`${ok} ok, ${failed} failed (kept previous), ${newThumbs} new thumbnails, file ${fileState}`);
  return countIds.length > 0 && ok === 0 ? 3 : 0;
}

process.exitCode = await main();
