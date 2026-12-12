// Content Security Policy checks on the built site, without a browser. GitHub Pages sends
// no response headers, so the policy is a <meta http-equiv="content-security-policy"> tag
// in every page. A meta policy only governs what follows it in the document, so the tag
// must come before the first <script> and <style>. The site is built once for this file,
// with one subtest per built .html file.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { buildSite, decodeHtml, readPage, removeBuild } from '../helpers/build.mjs';

let dir;
let pages = [];
before(async () => {
  dir = await buildSite();
  pages = readdirSync(dir, { recursive: true })
    .map((file) => file.split('\\').join('/'))
    .filter((file) => file.endsWith('.html'))
    .sort();
});
after(() => removeBuild(dir));

// A start tag, with quoted attribute values that may hold ">" or "/".
const START_TAG = /<([a-zA-Z][\w:-]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*\/?>/g;
const ATTR = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
// A <script> or <style> element with its raw text. The text of these elements is not
// HTML-decoded by the browser, so its bytes are what the CSP hash covers.
const RAW_TEXT = /<(script|style)\b((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*>([\s\S]*?)<\/\1\s*>/gi;
const COMMENT = /<!--[\s\S]*?-->/g;

// The attributes of a tag as { lowercased name: decoded value }; the first one wins.
function attributesOf(source) {
  const attributes = {};
  for (const match of source.matchAll(ATTR)) {
    const name = match[1].toLowerCase();
    if (!(name in attributes)) attributes[name] = decodeHtml(match[2] ?? match[3] ?? match[4] ?? '');
  }
  return attributes;
}

const sha256 = (text) => `'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`;

// Every CSP meta tag of a page, as { index, content }.
function cspMetas(html) {
  const found = [];
  for (const match of html.replace(COMMENT, (comment) => ' '.repeat(comment.length)).matchAll(START_TAG)) {
    if (match[1].toLowerCase() !== 'meta') continue;
    const attributes = attributesOf(match[2]);
    if ((attributes['http-equiv'] ?? '').toLowerCase() !== 'content-security-policy') continue;
    found.push({ index: match.index, content: attributes.content ?? '' });
  }
  return found;
}

// A policy string as a Map of directive name to its source list. Fails on a directive
// named twice: browsers keep the first and ignore the rest, which hides mistakes.
function parsePolicy(content) {
  const policy = new Map();
  for (const part of content.split(';')) {
    const [name, ...sources] = part.trim().split(/\s+/).filter(Boolean);
    if (!name) continue;
    const key = name.toLowerCase();
    assert.ok(!policy.has(key), `directive ${key} appears twice in the policy`);
    policy.set(key, sources);
  }
  return policy;
}

// The sources a policy may hold: this origin, data: and blob: URLs, hashes, and
// 'unsafe-inline' for style attributes only (checked separately).
const HASH = /^'sha(256|384|512)-[A-Za-z0-9+/]+={0,2}'$/;
const PLAIN_SOURCES = new Set(["'self'", "'none'", 'data:', 'blob:']);

test('every built page carries one Content Security Policy that allows its inline code', async (t) => {
  assert.ok(pages.length > 0, 'the build has no .html file');
  for (const page of pages) {
    await t.test(page, () => {
      const html = readPage(dir, page);
      const metas = cspMetas(html);
      assert.equal(metas.length, 1, `expected exactly one CSP meta tag, found ${metas.length}`);
      const [meta] = metas;

      const headEnd = html.search(/<\/head\s*>/i);
      assert.ok(headEnd > 0, 'page has no </head>');
      assert.ok(meta.index < headEnd, 'the CSP meta tag is not inside <head>');
      const firstCode = html.search(/<(?:script|style)\b/i);
      if (firstCode >= 0) {
        assert.ok(
          meta.index < firstCode,
          `the CSP meta tag (offset ${meta.index}) comes after the first <script> or <style> (offset ${firstCode})`
        );
      }

      const policy = parsePolicy(meta.content);
      assert.deepEqual(policy.get('default-src'), ["'self'"], "default-src must be 'self'");
      assert.deepEqual(policy.get('object-src'), ["'none'"], "object-src must be 'none'");
      assert.deepEqual(policy.get('base-uri'), ["'self'"], "base-uri must be 'self'");
      for (const ignored of ['frame-ancestors', 'report-uri', 'sandbox']) {
        assert.ok(!policy.has(ignored), `${ignored} has no effect in a meta policy`);
      }

      for (const [name, sources] of policy) {
        for (const source of sources) {
          if (name === 'style-src-attr' && source === "'unsafe-inline'") continue;
          assert.ok(
            PLAIN_SOURCES.has(source) || HASH.test(source),
            `${name} holds ${source}; only 'self', 'none', data:, blob: and hashes are allowed`
          );
        }
      }

      const scriptSrc = policy.get('script-src');
      assert.ok(scriptSrc, 'the policy has no script-src');
      for (const name of ['script-src', 'script-src-elem', 'script-src-attr']) {
        for (const unsafe of ["'unsafe-inline'", "'unsafe-eval'"]) {
          assert.ok(!(policy.get(name) ?? []).includes(unsafe), `${name} must not hold ${unsafe}`);
        }
      }
      const styleSrc = policy.get('style-src');
      assert.ok(styleSrc, 'the policy has no style-src');
      assert.ok(!styleSrc.includes("'unsafe-inline'"), "style-src must not hold 'unsafe-inline'");

      // A browser uses script-src-elem / style-src-elem for elements when the policy has
      // one, and does not fall back to script-src / style-src. Check both.
      const scriptLists = [['script-src', scriptSrc]];
      if (policy.has('script-src-elem')) scriptLists.push(['script-src-elem', policy.get('script-src-elem')]);
      const styleLists = [['style-src', styleSrc]];
      if (policy.has('style-src-elem')) styleLists.push(['style-src-elem', policy.get('style-src-elem')]);

      let inlineScripts = 0;
      let styles = 0;
      for (const match of html.matchAll(RAW_TEXT)) {
        const tag = match[1].toLowerCase();
        const attributes = attributesOf(match[2]);
        const body = match[3];
        const where = `<${tag}> at offset ${match.index} (${JSON.stringify(body.slice(0, 40))}...)`;
        if (tag === 'script' && 'src' in attributes) {
          assert.match(attributes.src, /^\/(?!\/)/, `script src ${attributes.src} is not a path on this site`);
          for (const [name, sources] of scriptLists) {
            assert.ok(sources.includes("'self'"), `${name} lacks 'self' for ${attributes.src}`);
          }
          continue;
        }
        const hash = sha256(body);
        if (tag === 'script') {
          inlineScripts += 1;
          for (const [name, sources] of scriptLists) {
            assert.ok(sources.includes(hash), `${name} lacks ${hash} for the inline ${where}`);
          }
        } else {
          styles += 1;
          for (const [name, sources] of styleLists) {
            assert.ok(sources.includes(hash), `${name} lacks ${hash} for the ${where}`);
          }
        }
      }
      // Every page has the theme bootstrap script and the scroll-restoring style.
      assert.ok(inlineScripts > 0, 'found no inline <script>; the page or this parser changed');
      assert.ok(styles > 0, 'found no <style>; the page or this parser changed');

      // style= and on*= attributes, outside scripts, styles and comments.
      const markup = html.replace(RAW_TEXT, '').replace(COMMENT, '');
      let styleAttributes = 0;
      for (const match of markup.matchAll(START_TAG)) {
        const attributes = attributesOf(match[2]);
        if ('style' in attributes) styleAttributes += 1;
        const handler = Object.keys(attributes).find((name) => /^on[a-z]+$/.test(name));
        assert.ok(!handler, `<${match[1]}> has an inline ${handler} handler, which the policy blocks`);
      }
      if (styleAttributes > 0) {
        assert.ok(
          policy.has('style-src-attr'),
          `the page has ${styleAttributes} style= attribute(s) but the policy has no style-src-attr`
        );
      }
    });
  }
});
