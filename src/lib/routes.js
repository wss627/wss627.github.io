// Internal page links for .astro files and islands. Pages of the Next.js app that are not
// ported yet are Phase 3b placeholders: their links render as <a> without href (the same
// placeholder Phase 2 uses for "Videos"), so dist/ has no broken links. Delete a path from
// PENDING when its page is ported.
const PENDING = new Set(['/youtube', '/brand-collaborations']);

const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');

// pageHref('/brand-collaborations') -> '/brand-collaborations/' once ported, else undefined.
// Anything that is not a site path (https:, mailto:, #anchor) is returned unchanged.
export function pageHref(path) {
  if (typeof path !== 'string' || !path.startsWith('/')) return path;
  if (PENDING.has(path)) return undefined;
  return `${base}${path.replace(/^\//, '')}`.replace(/\/?$/, '/');
}
