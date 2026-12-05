// YouTube video id from a watch, youtu.be, shorts, embed or live URL; null for anything
// else (channel pages, other sites, non-URLs). Same rules as extractYouTubeVideoId() in
// lib/youtube.js, which stays with the old site. Plain JS with no imports, so both the
// Astro pages and scripts/refresh-youtube.mjs can use it.
export function extractYouTubeVideoId(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname === 'youtu.be') {
      return parsed.pathname.split('/').filter(Boolean)[0] || null;
    }
    if (parsed.hostname === 'youtube.com' || parsed.hostname.endsWith('.youtube.com')) {
      if (parsed.pathname === '/watch') {
        return parsed.searchParams.get('v');
      }
      const match = parsed.pathname.match(/^\/(?:shorts|embed|live)\/([^/?#]+)/);
      if (match) return match[1];
    }
  } catch {
    return null;
  }
  return null;
}
