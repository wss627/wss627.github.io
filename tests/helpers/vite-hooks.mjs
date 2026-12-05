// Test-only module hooks that let plain Node import the src/ modules written for Vite.
// They act only on file: URLs inside the repository's src/ directory, never node_modules,
// and write nothing to disk:
// - a .json file imported without `with { type: 'json' }` loads as `export default <json>`;
// - a .js file whose source reads import.meta.env gets
//   `import.meta.env = { BASE_URL: process.env.BASE_URL ?? '/' };` prepended (on the same
//   line, so stack traces keep their line numbers).
// Everything else goes to the next loader unchanged.
import { readFile } from 'node:fs/promises';

const srcHref = new URL('../../src/', import.meta.url).href;
const envPrelude = "import.meta.env = { BASE_URL: process.env.BASE_URL ?? '/' };";

function inSrc(url) {
  return url.startsWith(srcHref) && !url.includes('/node_modules/');
}

export async function load(url, context, nextLoad) {
  if (!inSrc(url)) return nextLoad(url, context);
  const { pathname } = new URL(url);

  if (pathname.endsWith('.json') && context.importAttributes?.type !== 'json') {
    const text = await readFile(new URL(url), 'utf8');
    return { format: 'module', shortCircuit: true, source: `export default ${text}` };
  }

  if (pathname.endsWith('.js')) {
    const text = await readFile(new URL(url), 'utf8');
    if (text.includes('import.meta.env')) {
      return { format: 'module', shortCircuit: true, source: envPrelude + text };
    }
  }

  return nextLoad(url, context);
}
