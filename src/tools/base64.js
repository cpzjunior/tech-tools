// Codificação e decodificação de Base64 (RFC 4648), com texto em UTF-8 ou bytes.
// Não depende da página: funciona em navegadores e no Node.js.

import { FormatError, positionAt } from './json.js';

export const MAX_BYTES = 10 * 1024 * 1024;
const MAX_LENGTH = Math.ceil(MAX_BYTES / 3) * 4 + 500_000; // com folga para quebras de linha
const CHUNK = 0x8000;

/**
 * Codifica um texto ou um Uint8Array.
 * - variant: 'standard', 'url' (usa - e _) ou 'urlNoPadding' (também sem = no final)
 */
export function encodeBase64(data, variant = 'standard') {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  if (bytes.length > MAX_BYTES) throw new FormatError('tooLong');
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  const base64 = btoa(binary);
  if (variant === 'standard') return base64;
  const safe = base64.replaceAll('+', '-').replaceAll('/', '_');
  return variant === 'url' ? safe : safe.replace(/=+$/, '');
}

/**
 * Decodifica para Uint8Array. Aceita as duas variantes, com ou sem =, espaços, quebras de linha
 * e o prefixo de um endereço data:.
 */
export function decodeBase64(text) {
  if (text.length > MAX_LENGTH) throw new FormatError('tooLong');
  const start = /^\s*data:[^,]{0,1000};base64,/i.exec(text)?.[0].length ?? 0;
  const body = text.slice(start);
  let invalid = body.search(/[^\w\-+/=\s]/);
  const end = body.indexOf('=');
  if (invalid < 0 && end >= 0 && /[^\s=]/.test(body.slice(end))) invalid = end; // = só pode aparecer no final
  if (invalid >= 0) throw new FormatError('character', positionAt(text, start + invalid));

  const [, digits, padding] = /^([^=]*)(=*)$/.exec(body.replace(/\s+/g, ''));
  if (digits.length % 4 === 1 || (padding && (digits.length + padding.length) % 4) || padding.length > 2) {
    throw new FormatError('incomplete');
  }
  const binary = atob(digits.replaceAll('-', '+').replaceAll('_', '/'));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Interpreta os bytes como texto UTF-8. Lança 'binary' se não forem texto. */
export function bytesToText(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new FormatError('binary');
  }
}

const SIGNATURES = [
  ['png', [0x89, 0x50, 0x4e, 0x47]],
  ['jpg', [0xff, 0xd8, 0xff]],
  ['gif', [0x47, 0x49, 0x46, 0x38]],
  ['pdf', [0x25, 0x50, 0x44, 0x46]],
  ['zip', [0x50, 0x4b, 0x03, 0x04]],
];

/** Sugere a extensão para baixar o conteúdo: formatos comuns, 'txt' para texto ou 'bin'. */
export function guessExtension(bytes) {
  const known = SIGNATURES.find(([, signature]) => signature.every((byte, i) => bytes[i] === byte));
  if (known) return known[0];
  try {
    bytesToText(bytes);
    return 'txt';
  } catch {
    return 'bin';
  }
}
