// Executa a expressão fora da página, para que possa ser interrompida se travar.
import { runRegex } from './tools/regex.js';

addEventListener('message', ({ data }) => {
  try {
    postMessage({ id: data.id, result: runRegex(data) });
  } catch (error) {
    postMessage({ id: data.id, error: { code: error.code ?? 'pattern' } });
  }
});
