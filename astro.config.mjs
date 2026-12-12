import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import { themeBootstrap } from './src/lib/theme-bootstrap.js';

const sha256 = (text) => `sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}`;

// Astro hashes the scripts and styles it processes, but not <script is:inline> or
// <style is:inline>, which reach the page as written. This hashes the literal body of
// each of those in src/**/*.astro. An is:inline element filled with set:html has no
// literal body; its text must come from a module that is hashed below (the theme bootstrap).
function inlineLiteralHashes() {
  const srcDir = fileURLToPath(new URL('./src/', import.meta.url));
  const hashes = { script: [], style: [] };
  for (const rel of readdirSync(srcDir, { recursive: true })) {
    if (!rel.endsWith('.astro')) continue;
    const source = readFileSync(path.join(srcDir, rel), 'utf8');
    for (const tag of source.matchAll(/<(script|style)\b([^>]*)>/g)) {
      const [whole, name, attributes] = tag;
      if (!/\bis:inline\b/.test(attributes)) continue;
      if (attributes.trimEnd().endsWith('/') || /\bset:(?:html|text)\b/.test(attributes)) continue;
      const start = tag.index + whole.length;
      const end = source.indexOf(`</${name}>`, start);
      if (end < 0) throw new Error(`csp: no </${name}> after the <${name} is:inline> in src/${rel}`);
      hashes[name].push(sha256(source.slice(start, end)));
    }
  }
  return hashes;
}

const inline = inlineLiteralHashes();
// Base.astro passes isHomePage to the bootstrap, so a page gets one of these two texts.
const bootstrapHashes = [sha256(themeBootstrap(true)), sha256(themeBootstrap(false))];

// GitHub Pages sends no response headers, so Astro writes the policy into each page as a
// <meta http-equiv="content-security-policy"> tag. Astro renders it with the rest of its
// head content, just before </head>, but a meta policy only covers what comes after it.
// This moves the tag up to follow <meta charset>, ahead of every <script> and <style>, and
// fails the build when a page does not have exactly one tag to move.
const CSP_META = /<meta http-equiv="content-security-policy" content="[^"]*">/g;
const CHARSET = '<meta charset="utf-8">';
function cspMetaFirst() {
  return {
    name: 'csp-meta-first',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const root = fileURLToPath(dir);
        for (const rel of readdirSync(root, { recursive: true })) {
          if (!rel.endsWith('.html')) continue;
          const file = path.join(root, rel);
          const html = readFileSync(file, 'utf8');
          const metas = [...html.matchAll(CSP_META)];
          if (metas.length !== 1) throw new Error(`csp: ${rel} has ${metas.length} CSP meta tags, expected 1`);
          const [meta] = metas;
          const at = html.indexOf(CHARSET);
          const firstCode = html.search(/<(?:script|style)\b/i);
          if (at < 0 || at > meta.index || (firstCode >= 0 && firstCode < at)) {
            throw new Error(`csp: ${rel} does not start <head> with ${CHARSET}`);
          }
          const insertAt = at + CHARSET.length;
          const moved =
            html.slice(0, insertAt) + meta[0] + html.slice(insertAt, meta.index) + html.slice(meta.index + meta[0].length);
          writeFileSync(file, moved);
        }
      },
    },
  };
}

// The deploy workflow sets SITE_URL and BASE_PATH. Locally both default to the
// production root site, so `./scripts/site preview` serves what Pages will serve.
export default defineConfig({
  site: process.env.SITE_URL || 'https://wss627.github.io',
  base: process.env.BASE_PATH || '/',
  integrations: [react(), cspMetaFirst()],
  trailingSlash: 'always',
  build: { format: 'directory' },
  // Hide Astro's floating dev toolbar during local `astro dev` (never shown in production)
  devToolbar: { enabled: false },
  // Content Security Policy. The site loads everything from its own origin, so default-src
  // 'self' covers images, fonts, media and module chunks. Scripts and <style> elements are
  // allowed by hash only: Astro adds the hashes of what it bundles, and this adds the
  // is:inline ones. style= attributes (React style props, the hero wall) need
  // style-src-attr 'unsafe-inline'. A meta policy ignores frame-ancestors, report-uri and
  // sandbox, so they are left out.
  security: {
    csp: {
      directives: ["default-src 'self'", "object-src 'none'", "base-uri 'self'"],
      scriptDirective: {
        hashes: [...bootstrapHashes, ...inline.script],
      },
      styleDirective: {
        resources: ["'self'", { resource: "'unsafe-inline'", kind: 'attribute' }],
        hashes: inline.style,
      },
    },
  },
});
