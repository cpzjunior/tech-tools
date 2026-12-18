// Leitura e verificação de JWTs assinados (JWS compacto, RFC 7515 e RFC 7519).
// Não depende da página: funciona em navegadores e no Node.js. Não acessa a rede nem guarda dados.

export const MAX_LENGTH = 100_000;
const MAX_DEPTH = 100;

const HASH = { 256: 'SHA-256', 384: 'SHA-384', 512: 'SHA-512' };
const CURVE = { 256: 'P-256', 384: 'P-384', 512: 'P-521' };

/** Erro com um código estável em `code`, traduzido pela interface. */
export class JwtError extends Error {
  constructor(code) {
    super(code);
    this.name = 'JwtError';
    this.code = code;
  }
}

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

function decodeBase64Url(text) {
  if (!/^[\w-]*$/.test(text) || text.length % 4 === 1) throw new JwtError('encoding');
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

function decodePart(part) {
  const bytes = decodeBase64Url(part);
  let text;
  let value;
  try {
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new JwtError('encoding');
  }
  try {
    value = JSON.parse(text);
  } catch {
    throw new JwtError('json');
  }
  if (!isObject(value)) throw new JwtError('json');
  return { value, text: formatJson(text) };
}

/**
 * Indenta um JSON válido sem reescrever os valores: números grandes e chaves repetidas são preservados.
 * Caracteres invisíveis ou que invertem a direção do texto viram \uXXXX, para não disfarçar o conteúdo.
 */
export function formatJson(text) {
  const visible = text.replace(
    /[\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`
  );
  const tokens = visible.match(/"[^"\\]*(?:\\.[^"\\]*)*"|[^\s{}[\],:"]+|[{}[\],:]/g) ?? [];
  let out = '';
  let depth = 0;
  const line = () => `\n${'  '.repeat(depth)}`;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token === '{' || token === '[') {
      if (tokens[i + 1] === '}' || tokens[i + 1] === ']') {
        out += token + tokens[++i];
      } else {
        if (++depth > MAX_DEPTH) return visible; // indentar demais travaria a página
        out += token + line();
      }
    } else if (token === '}' || token === ']') {
      depth--;
      out += line() + token;
    } else if (token === ',') out += token + line();
    else if (token === ':') out += ': ';
    else out += token;
  }
  return out;
}

/** Decodifica um JWT. Não verifica a assinatura: o conteúdo ainda não é confiável. */
export function decodeJwt(input) {
  if (input.length > MAX_LENGTH) throw new JwtError('tooLong');
  const token = input.trim().replace(/^Bearer\s+/i, '').replace(/\s+/g, '');
  if (!token) throw new JwtError('empty');

  const parts = token.split('.');
  if (parts.length === 5) throw new JwtError('encrypted');
  if (parts.length !== 3) throw new JwtError('parts');

  const header = decodePart(parts[0]);
  const payload = decodePart(parts[1]);
  return {
    header: header.value,
    headerText: header.text,
    payload: payload.value,
    payloadText: payload.text,
    signature: decodeBase64Url(parts[2]),
    signed: new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
  };
}

function algorithmOf(alg) {
  if (typeof alg !== 'string') return null; // exec converteria ['HS256'] em texto
  const [, family, bits] = /^(HS|RS|PS|ES)(256|384|512)$/.exec(alg) ?? [];
  if (!family) return null;
  const hash = HASH[bits];
  return {
    HS: { secret: true, import: { name: 'HMAC', hash }, verify: { name: 'HMAC' } },
    RS: { import: { name: 'RSASSA-PKCS1-v1_5', hash }, verify: { name: 'RSASSA-PKCS1-v1_5' } },
    PS: { import: { name: 'RSA-PSS', hash }, verify: { name: 'RSA-PSS', saltLength: bits / 8 } },
    ES: { import: { name: 'ECDSA', namedCurve: CURVE[bits] }, verify: { name: 'ECDSA', hash } },
  }[family];
}

/** Indica se o algoritmo do token usa um segredo compartilhado (HS256, HS384 ou HS512). */
export const usesSecret = (alg) => Boolean(algorithmOf(alg)?.secret);

function parseJwk(text) {
  try {
    const value = JSON.parse(text);
    return isObject(value) && typeof value.kty === 'string' ? value : null;
  } catch {
    return null;
  }
}

async function importKey(text, alg, algorithm, base64) {
  const jwk = parseJwk(text);
  const load = (format, data) => crypto.subtle.importKey(format, data, algorithm.import, false, ['verify']);

  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text) || (jwk && 'd' in jwk)) throw new JwtError('privateKey');
  if (jwk && jwk.alg !== undefined && jwk.alg !== alg) throw new JwtError('wrongKey');

  if (algorithm.secret) {
    // Uma chave pública nunca vale como segredo: aceitá-la validaria tokens forjados.
    if (text.includes('-----BEGIN ') || (jwk && jwk.kty !== 'oct')) throw new JwtError('wrongKey');
    if (jwk) return load('jwk', { kty: 'oct', k: jwk.k });
    const secret = text.replace(/[\r\n]+$/, ''); // quebra de linha que costuma vir ao colar
    return load(
      'raw',
      base64
        ? decodeBase64Url(secret.trim().replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, ''))
        : new TextEncoder().encode(secret)
    );
  }

  if (jwk) {
    // Só os campos da chave: outros, como key_ops, não interferem.
    const { kty, n, e, crv, x, y } = jwk;
    return load('jwk', kty === 'RSA' ? { kty, n, e } : { kty, crv, x, y });
  }
  const pem = /^\s*-----BEGIN PUBLIC KEY-----([\w+/=\s]+)-----END PUBLIC KEY-----\s*$/.exec(text);
  if (!pem) throw new JwtError('badKey');
  return load('spki', Uint8Array.from(atob(pem[1].replace(/\s+/g, '')), (c) => c.charCodeAt(0)));
}

/**
 * Verifica a assinatura de um JWT decodificado por decodeJwt.
 * Devolve 'verified' ou o motivo: 'unverified' (sem chave), 'mismatch', 'none', 'unsupported',
 * 'critical', 'privateKey', 'wrongKey' ou 'badKey'. Não avalia exp e nbf: use readTimes.
 */
export async function verifyJwt({ header, signature, signed }, key = '', { base64 = false } = {}) {
  if (typeof header.alg === 'string' && header.alg.toLowerCase() === 'none') return 'none';
  const algorithm = algorithmOf(header.alg);
  if (!algorithm) return 'unsupported';
  if ('crit' in header) return 'critical'; // a RFC 7515 manda recusar extensões não reconhecidas
  if (!key.trim()) return 'unverified';

  let imported;
  try {
    imported = await importKey(key, header.alg, algorithm, base64);
  } catch (error) {
    return error instanceof JwtError && error.code !== 'encoding' ? error.code : 'badKey';
  }
  try {
    return (await crypto.subtle.verify(algorithm.verify, imported, signature, signed)) ? 'verified' : 'mismatch';
  } catch {
    return 'mismatch';
  }
}

/** Lê exp, nbf e iat. O estado é 'ok', 'expired', 'notYet' ou 'invalid'. */
export function readTimes(payload, now = Date.now()) {
  return ['exp', 'nbf', 'iat']
    .filter((claim) => Object.hasOwn(payload, claim))
    .map((claim) => {
      const value = payload[claim];
      const date = new Date(typeof value === 'number' ? value * 1000 : NaN);
      const time = date.getTime();
      let state = 'ok';
      if (Number.isNaN(time)) state = 'invalid';
      else if (claim === 'exp' && now >= time) state = 'expired';
      else if (claim === 'nbf' && now < time) state = 'notYet';
      return { claim, date, state };
    });
}
