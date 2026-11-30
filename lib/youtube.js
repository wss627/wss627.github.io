export function extractYouTubeVideoId(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname === "youtu.be") {
      return parsed.pathname.split("/").filter(Boolean)[0] || null;
    }
    if (parsed.hostname.endsWith("youtube.com")) {
      if (parsed.pathname === "/watch") {
        return parsed.searchParams.get("v");
      }
      const match = parsed.pathname.match(/^\/(?:shorts|embed|live)\/([^/?#]+)/);
      if (match) return match[1];
    }
  } catch {
    return null;
  }
  return null;
}

export async function fetchYouTubeViewCount(url, fallback = null) {
  const videoId = extractYouTubeVideoId(url);
  if (!videoId) return fallback;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const response = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
      next: { revalidate: 3600 },
      signal: controller.signal,
    });
    if (!response.ok) return fallback;
    const html = await response.text();
    const match = html.match(/"videoDetails":\{[\s\S]*?"viewCount":"(\d+)"/);
    if (match) {
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
  } catch {
    // Fall back gracefully if YouTube is slow or unreachable.
  } finally {
    clearTimeout(timer);
  }

  return fallback;
}

export async function resolveBrandCollabViewCounts(items) {
  const entries = await Promise.all(
    items.map(async (item) => {
      const fallback = Number.isFinite(Number(item.view_count)) ? Number(item.view_count) : null;
      const count = await fetchYouTubeViewCount(item.url, fallback);
      return [item.url, count];
    })
  );
  return Object.fromEntries(entries);
}
