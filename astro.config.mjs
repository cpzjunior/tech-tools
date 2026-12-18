import { defineConfig } from 'astro/config';
import { ADDRESS, CONFIG, pendingFields } from './src/config.js';

const pending = pendingFields(CONFIG, ADDRESS);
if (pending.length) {
  // No GitHub Actions, este formato aparece como aviso no resumo do deploy.
  const prefix = process.env.GITHUB_ACTIONS ? '::warning file=src/config.js::' : '';
  console.log(`${prefix}This fork still uses the original project's values in src/config.js: ${pending.join(', ')}`);
}

export default defineConfig({
  site: ADDRESS.site,
  base: ADDRESS.base,
  trailingSlash: 'always',
  // Nada embutido no HTML: a CSP só aceita scripts e estilos vindos de arquivos do próprio site.
  build: { inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0 } },
});
