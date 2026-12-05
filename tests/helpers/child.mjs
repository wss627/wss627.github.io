// Runs an ES module snippet in a fresh Node process from the repository root, with the
// Vite shim loaded, and returns what the snippet printed as JSON. Use it when a test needs
// a different environment (BASE_URL) or extra loader hooks, since a module is evaluated
// only once per process.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const repoRoot = fileURLToPath(new URL('../../', import.meta.url));
const shim = fileURLToPath(new URL('./vite-shim.mjs', import.meta.url));

// env: values to set; a value of undefined removes the variable from the child.
// imports: extra --import modules, registered after the shim (so their hooks run first).
export function runModule(code, { env = {}, imports = [] } = {}) {
  const childEnv = { ...process.env };
  delete childEnv.NODE_TEST_CONTEXT;
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) delete childEnv[key];
    else childEnv[key] = value;
  }
  const args = ['--import', shim, ...imports.flatMap((path) => ['--import', path]), '--input-type=module', '--eval', code];
  const result = spawnSync(process.execPath, args, { cwd: repoRoot, env: childEnv, encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`child process exited with ${result.status}:\n${result.stderr}`);
  }
  return JSON.parse(result.stdout);
}
