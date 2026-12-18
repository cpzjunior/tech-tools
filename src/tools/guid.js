// Geração de GUIDs (UUIDs) conforme a RFC 9562.
// Não depende da página: funciona em navegadores e no Node.js.

export const MAX_COUNT = 1000;

const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));

function toGuid(bytes, version) {
  bytes[6] = (bytes[6] & 0x0f) | (version << 4);
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variante da RFC 9562
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

/** GUID v4: 122 bits aleatórios. */
export const guidV4 = () => toGuid(randomBytes(16), 4);

/**
 * Cria um gerador de GUIDs v7: 48 bits de horário (ms), 12 de contador e 62 aleatórios.
 * O contador mantém a ordem dentro do mesmo milissegundo ou se o relógio voltar.
 */
export function createGuidV7(now = Date.now) {
  let time = -1;
  let counter = 0;

  return () => {
    const bytes = randomBytes(16);
    const current = now();
    // Começa na metade inferior da faixa, para sobrar espaço para incrementos.
    const seed = ((bytes[6] & 0x07) << 8) | bytes[7];

    if (current > time) {
      time = current;
      counter = seed;
    } else if (++counter > 0xfff) {
      time += 1;
      counter = seed;
    }

    let rest = time;
    for (let i = 5; i >= 0; i--) {
      bytes[i] = rest % 256;
      rest = Math.floor(rest / 256);
    }
    bytes[6] = counter >> 8;
    bytes[7] = counter & 0xff;
    return toGuid(bytes, 7);
  };
}

export const guidV7 = createGuidV7();

/** Converte a entrada em um inteiro entre 1 e MAX_COUNT. */
export function clampCount(value) {
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) ? Math.min(Math.max(n, 1), MAX_COUNT) : 1;
}

/** Gera uma lista de GUIDs da versão 4 ou 7. */
export function generateGuids({ version = 4, count = 1 } = {}) {
  const next = { 4: guidV4, 7: guidV7 }[version];
  if (!next) throw new RangeError(`Unsupported GUID version: ${version}`);
  return Array.from({ length: clampCount(count) }, () => next());
}

/** Aplica as opções de formato a um GUID em minúsculas e com hifens. */
export function formatGuid(guid, { uppercase = false, hyphens = true, braces = false } = {}) {
  let out = hyphens ? guid : guid.replaceAll('-', '');
  if (uppercase) out = out.toUpperCase();
  return braces ? `{${out}}` : out;
}
