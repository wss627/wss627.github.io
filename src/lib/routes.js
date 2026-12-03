// Internal page links for .astro files and islands. A path of the Next.js app that has no
// page here yet goes in PENDING: its links render as <a> without href, so dist/ has no
// broken links. Delete the path from PENDING when its page is ported. Every page is
// ported, so the set is empty.
const PENDING = new Set();

const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');

// pageHref('/brand-collaborations') -> '/brand-collaborations/' once ported, else undefined.
// Anything that is not a site path (https:, mailto:, #anchor) is returned unchanged.
export function pageHref(path) {
  if (typeof path !== 'string' || !path.startsWith('/')) return path;
  if (PENDING.has(path)) return undefined;
  return `${base}${path.replace(/^\//, '')}`.replace(/\/?$/, '/');
}
