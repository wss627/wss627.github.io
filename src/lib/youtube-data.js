// View counts and the "updated" date from src/data/youtube.json, which
// scripts/refresh-youtube.mjs writes before the build. The build only reads the file and
// never goes online. Any id or field the file lacks falls back to app/data.js, so the
// pages render the data.js values when the file holds the seed.
import refreshed from '../data/youtube.json';
import { youtubeLastUpdatedIso } from '../../app/data.js';
import { extractYouTubeVideoId } from './youtube-ids.js';

const counts = refreshed && typeof refreshed.counts === 'object' && refreshed.counts !== null ? refreshed.counts : {};

// The count to show for a URL: the refreshed number for a YouTube video id when it is a
// positive integer, or else the fallback (the data.js view_count) converted the way the
// Phase 3 collabViewCounts() did, or null.
export function viewCountFor(url, fallback) {
  const id = extractYouTubeVideoId(url);
  const views = id ? counts[id]?.views : undefined;
  if (Number.isSafeInteger(views) && views > 0) return views;
  if (fallback === null || fallback === undefined || fallback === '') return null;
  const numeric = Number(fallback);
  return Number.isFinite(numeric) ? numeric : null;
}

// The date the /youtube page shows as "UPDATED", as YYYY-MM-DD.
export function youtubeUpdatedIso() {
  const updated = refreshed?.updated;
  return typeof updated === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(updated) ? updated : youtubeLastUpdatedIso;
}

const FALLBACK_SUBSCRIBERS = { count: 9300, display: '9.3K+' };

// One decimal at most, rounded down so the "+" stays truthful (9,330 -> "9.3K+").
function formatSubscribersDisplay(count) {
  const oneDecimal = (value) => (Math.floor(value * 10) / 10).toFixed(1).replace(/\.0$/, '');
  if (count >= 1_000_000) return `${oneDecimal(count / 1_000_000)}M+`;
  if (count >= 1_000) return `${oneDecimal(count / 1_000)}K+`;
  return String(count);
}

// Live channel subscriber count refreshed into src/data/youtube.json by scripts/refresh-youtube.mjs.
export function youtubeSubscribers() {
  const channel = refreshed && typeof refreshed.channel === 'object' && refreshed.channel !== null ? refreshed.channel : null;
  const count = channel?.subscribers;
  if (!Number.isSafeInteger(count) || count <= 0) {
    return FALLBACK_SUBSCRIBERS;
  }
  return {
    count,
    display: formatSubscribersDisplay(count),
  };
}
