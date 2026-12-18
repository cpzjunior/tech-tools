// Gera /theme.css com as cores de src/config.js.
import { CONFIG } from '../config.js';

export function GET() {
  const { scheme, ...colors } = CONFIG.colors;
  const vars = Object.entries(colors).map(([name, value]) => `  --${name}: ${value};`);
  return new Response(`:root {\n  color-scheme: ${scheme};\n${vars.join('\n')}\n}\n`, {
    headers: { 'Content-Type': 'text/css; charset=utf-8' },
  });
}
