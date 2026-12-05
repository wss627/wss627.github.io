// Loaded with `node --import ./tests/helpers/vite-shim.mjs`. Registers the test-only hooks
// in vite-hooks.mjs so plain Node can import src/lib modules that rely on Vite behaviour.
import { register } from 'node:module';

register('./vite-hooks.mjs', import.meta.url);
