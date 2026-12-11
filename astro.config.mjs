import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

// The deploy workflow sets SITE_URL and BASE_PATH. Locally both default to the
// production root site, so `./scripts/site preview` serves what Pages will serve.
export default defineConfig({
  site: process.env.SITE_URL || 'https://wss627.github.io',
  base: process.env.BASE_PATH || '/',
  integrations: [react()],
  trailingSlash: 'always',
  build: { format: 'directory' },
  // Hide Astro's floating dev toolbar during local `astro dev` (never shown in production)
  devToolbar: { enabled: false },
});
