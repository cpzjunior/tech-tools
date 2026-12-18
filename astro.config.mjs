import { defineConfig } from 'astro/config';
import { CONFIG } from './src/config.js';

export default defineConfig({
  site: CONFIG.site,
  base: CONFIG.base,
  trailingSlash: 'always',
  // Nada embutido no HTML: a CSP só aceita scripts e estilos vindos de arquivos do próprio site.
  build: { inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0 } },
});
