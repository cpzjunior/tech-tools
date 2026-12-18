// Títulos para URL (slugs) e codificação de URLs (RFC 3986).
// Não depende da página: funciona em navegadores e no Node.js.

import { FormatError, positionAt } from './json.js';

export const MAX_LENGTH = 500_000;

// Letras que a normalização Unicode não decompõe.
const LETTERS = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', đ: 'd', ð: 'd', þ: 'th', ł: 'l', ħ: 'h', ı: 'i' };

const LANGUAGES = {
  en: {
    and: 'and',
    percent: 'percent',
    short: 'a an and as at by for from in is of on or the to with',
  },
  es: {
    and: 'y',
    percent: 'por ciento',
    short: 'a al con de del e el en la las lo los o para por que se su un una unas unos y',
  },
  it: {
    and: 'e',
    percent: 'per cento',
    short: 'a ad ai al alla alle allo che con d da dal dalla dei del della delle di e ed gli i il in l la le lo nel nella o per su un una uno',
  },
  'pt-BR': {
    and: 'e',
    percent: 'por cento',
    short: 'a ao aos as com d da das de do dos e em na nas no nos o os ou para pela pelo por que um uma umas uns',
  },
};

/**
 * Transforma um título em parte de URL.
 * - lang: idioma do título, para &, %, apóstrofos e palavras curtas
 * - separator: '-' ou '_'
 * - maxLength: tamanho máximo, sem cortar palavras; 0 não limita
 * - dropShort: remove artigos, preposições e conjunções
 * Devolve { slug, lossy }: `lossy` indica letras de outros alfabetos, que foram descartadas.
 */
export function slugify(title, { lang = 'en', separator = '-', maxLength = 0, dropShort = false } = {}) {
  const { and, percent, short } = LANGUAGES[lang];
  const text = title
    .toLowerCase()
    .replace(/[™®©]/g, '')
    .replace(/(^|\s)c#/g, '$1csharp')
    .replace(/(^|\s)c\+\+/g, '$1cpp')
    .replace(/(^|\s)\.net\b/g, '$1dotnet')
    .replace(/&/g, ` ${and} `)
    .replace(/(\d)\s?%/g, `$1 ${percent} `)
    .replace(/['’]/g, lang === 'en' ? '' : ' ') // it's → its; l'uomo → l-uomo
    .replace(/[ßæœøđðþłħı]/g, (letter) => LETTERS[letter])
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '');

  let words = text.match(/[a-z0-9]+/g) ?? [];
  if (dropShort) {
    const drop = new Set(short.split(' '));
    const kept = words.filter((word) => !drop.has(word));
    if (kept.length) words = kept;
  }

  let slug = words.join(separator);
  if (maxLength > 0 && slug.length > maxLength) {
    const end = slug.lastIndexOf(separator, maxLength);
    slug = slug.slice(0, end > 0 ? end : maxLength);
  }
  return { slug, lossy: /(?![a-z])\p{L}/u.test(text) };
}

/** Codifica um trecho, como o valor de um parâmetro: todos os caracteres reservados são convertidos. */
export function encodePart(text) {
  return encodeURIComponent(text.toWellFormed?.() ?? text).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

/** Codifica uma URL inteira: mantém a estrutura (: / ? & = #) e o que já estava codificado. */
export function encodeWhole(text) {
  return encodeURI(text.toWellFormed?.() ?? text).replace(/%25([\da-f]{2})/gi, '%$1');
}

/** Decodifica %XX. Com plusAsSpace, + vira espaço, como em formulários. */
export function decodeUrl(text, { plusAsSpace = false } = {}) {
  const source = plusAsSpace ? text.replaceAll('+', ' ') : text;
  return source.replace(/(?:%[\da-f]{2})+|%/gi, (run, offset) => {
    try {
      return decodeURIComponent(run);
    } catch {
      throw new FormatError('percent', positionAt(text, offset));
    }
  });
}

/**
 * Processa cada linha do texto em separado.
 * - mode: 'slug', 'part', 'whole' ou 'decode'
 * Devolve { output, lossy }, com os números das linhas que perderam letras.
 */
export function convertUrl(text, { mode = 'slug', plusAsSpace = false, ...options } = {}) {
  if (text.length > MAX_LENGTH) throw new FormatError('tooLong');
  if (mode === 'decode') return { output: decodeUrl(text, { plusAsSpace }), lossy: [] };
  const lossy = [];
  const output = text.split(/\r\n|[\r\n]/).map((line, i) => {
    if (mode === 'part') return encodePart(line);
    if (mode === 'whole') return encodeWhole(line.trim());
    const result = slugify(line, options);
    if (result.lossy) lossy.push(i + 1);
    return result.slug;
  });
  return { output: output.join('\n'), lossy };
}
