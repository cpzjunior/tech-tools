import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_LENGTH, decodeJwt, formatJson, readTimes, usesSecret, verifyJwt } from '../src/tools/jwt.js';

const { subtle } = crypto;
const b64 = (data) => Buffer.from(data).toString('base64url');
const unsigned = (header, payload = { sub: '1' }) =>
  `${b64(JSON.stringify(header))}.${b64(typeof payload === 'string' ? payload : JSON.stringify(payload))}`;
const codeOf = (input) => {
  try {
    decodeJwt(input);
  } catch (error) {
    return error.code;
  }
  return null;
};
const pem = async (key) =>
  `-----BEGIN PUBLIC KEY-----\n${Buffer.from(await subtle.exportKey('spki', key)).toString('base64').replace(/(.{64})/g, '$1\n')}\n-----END PUBLIC KEY-----\n`;

async function hmacToken(secret, header = { alg: 'HS256' }) {
  const body = unsigned(header);
  const key = await subtle.importKey('raw', Buffer.from(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return `${body}.${b64(await subtle.sign('HMAC', key, Buffer.from(body)))}`;
}

async function asymmetricToken(alg) {
  const bits = alg.slice(2);
  const hash = `SHA-${bits}`;
  const rsa = { modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash };
  const [generate, sign] = {
    RS: [{ name: 'RSASSA-PKCS1-v1_5', ...rsa }, { name: 'RSASSA-PKCS1-v1_5' }],
    PS: [{ name: 'RSA-PSS', ...rsa }, { name: 'RSA-PSS', saltLength: bits / 8 }],
    ES: [{ name: 'ECDSA', namedCurve: { 256: 'P-256', 384: 'P-384', 512: 'P-521' }[bits] }, { name: 'ECDSA', hash }],
  }[alg.slice(0, 2)];
  const keys = await subtle.generateKey(generate, true, ['sign', 'verify']);
  const body = unsigned({ alg });
  return { token: `${body}.${b64(await subtle.sign(sign, keys.privateKey, Buffer.from(body)))}`, keys };
}

// RFC 7515, apêndices A.1 e A.3
const RFC_PAYLOAD = 'eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ';
const RFC_HS256 = `eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9.${RFC_PAYLOAD}.dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk`;
const RFC_SECRET = 'AyM1SysPpbyDfgZld3umj1qzKObwVMkoqQ-EstJQLr_T-1qS0gZH75aKtMN3Yj0iPS4hcgUuTwjAzZr1Z9CAow';
const RFC_ES256 = `eyJhbGciOiJFUzI1NiJ9.${RFC_PAYLOAD}.DtEhU3ljbEg8L38VWAfUAqOyKAM6-Xx-F4GawxaepmXFCgfTjDxw5djxLa8ISlSApmWQxfKTUJqPP3-Kg6NU1Q`;
const RFC_EC_JWK = { kty: 'EC', crv: 'P-256', x: 'f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU', y: 'x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0' };

test('RFC 7515 A.1: HS256 com segredo em Base64URL e em JWK', async () => {
  const jwt = decodeJwt(RFC_HS256);
  assert.equal(jwt.payload.iss, 'joe');
  assert.equal(await verifyJwt(jwt, RFC_SECRET, { base64: true }), 'verified');
  assert.equal(await verifyJwt(jwt, JSON.stringify({ kty: 'oct', k: RFC_SECRET })), 'verified');
  assert.equal(await verifyJwt(jwt, RFC_SECRET), 'mismatch');
});

test('RFC 7515 A.3: ES256 com JWK', async () => {
  assert.equal(await verifyJwt(decodeJwt(RFC_ES256), JSON.stringify(RFC_EC_JWK)), 'verified');
});

for (const bits of [256, 384, 512]) {
  test(`HS${bits}`, async () => {
    const body = unsigned({ alg: `HS${bits}` });
    const key = await subtle.importKey('raw', Buffer.from('ségrédo'), { name: 'HMAC', hash: `SHA-${bits}` }, false, ['sign']);
    const jwt = decodeJwt(`${body}.${b64(await subtle.sign('HMAC', key, Buffer.from(body)))}`);
    assert.equal(await verifyJwt(jwt, 'ségrédo\n'), 'verified');
    assert.equal(await verifyJwt(jwt, 'outro'), 'mismatch');
  });
  for (const family of ['RS', 'PS', 'ES']) {
    test(`${family}${bits}: PEM, JWK e chave de outro par`, async () => {
      const { token, keys } = await asymmetricToken(family + bits);
      const other = await asymmetricToken(family + bits);
      const jwt = decodeJwt(token);
      assert.equal(await verifyJwt(jwt, await pem(keys.publicKey)), 'verified');
      assert.equal(await verifyJwt(jwt, JSON.stringify(await subtle.exportKey('jwk', keys.publicKey))), 'verified');
      assert.equal(await verifyJwt(jwt, await pem(other.keys.publicKey)), 'mismatch');
      assert.equal(await verifyJwt(jwt, JSON.stringify(await subtle.exportKey('jwk', keys.privateKey))), 'privateKey');
    });
  }
}

test('token adulterado não é verificado', async () => {
  const [header, , signature] = (await hmacToken('s')).split('.');
  const forged = decodeJwt(`${header}.${b64('{"sub":"admin"}')}.${signature}`);
  assert.equal(await verifyJwt(forged, 's'), 'mismatch');
  assert.equal(await verifyJwt(decodeJwt(`${unsigned({ alg: 'HS256' })}.`), 's'), 'mismatch');
  assert.equal(await verifyJwt(decodeJwt(`${unsigned({ alg: 'HS256' })}.${signature.slice(0, 8)}`), 's'), 'mismatch');
});

test('confusão de algoritmo: chave pública não é aceita como segredo', async () => {
  const { keys } = await asymmetricToken('RS256');
  const publicPem = await pem(keys.publicKey);
  assert.equal(await verifyJwt(decodeJwt(await hmacToken(publicPem)), publicPem), 'wrongKey');
  const jwk = JSON.stringify(await subtle.exportKey('jwk', keys.publicKey).then(({ kty, n, e }) => ({ kty, n, e })));
  assert.equal(await verifyJwt(decodeJwt(await hmacToken(jwk)), jwk), 'wrongKey');
});

test('JWK de outro algoritmo é recusada', async () => {
  assert.equal(await verifyJwt(decodeJwt(RFC_ES256), JSON.stringify({ ...RFC_EC_JWK, alg: 'ES384' })), 'wrongKey');
});

test('none, algoritmos desconhecidos, crit e ausência de chave nunca são verificados', async () => {
  const check = (header, key) => verifyJwt(decodeJwt(`${unsigned(header)}.`), key);
  for (const alg of ['none', 'None', 'NONE']) assert.equal(await check({ alg }, 's'), 'none');
  for (const alg of [undefined, 1, ['HS256'], 'HS2560', 'hs256', 'constructor']) {
    assert.equal(await check({ alg }, 's'), 'unsupported', String(alg));
  }
  assert.equal(await verifyJwt(decodeJwt(await hmacToken('s', { alg: 'HS256', crit: ['x'], x: 1 })), 's'), 'critical');
  assert.equal(await check({ alg: 'HS256' }, ''), 'unverified');
  assert.equal(await check({ alg: 'HS256' }, ' \n'), 'unverified');
});

test('chaves malformadas ou privadas', async () => {
  const jwt = decodeJwt(RFC_ES256);
  assert.equal(await verifyJwt(jwt, 'texto'), 'badKey');
  assert.equal(await verifyJwt(jwt, '-----BEGIN PUBLIC KEY-----\nAAAA\n-----END PUBLIC KEY-----'), 'badKey');
  assert.equal(await verifyJwt(jwt, '-----BEGIN EC PRIVATE KEY-----\nAAAA\n-----END EC PRIVATE KEY-----'), 'privateKey');
  assert.equal(await verifyJwt(decodeJwt(RFC_HS256), 'não é base64', { base64: true }), 'badKey');
});

test('aceita Bearer, espaços e quebras de linha', () => {
  assert.equal(decodeJwt(`  bearer ${RFC_HS256.replace(/(.{40})/g, '$1\n')} `).payload.iss, 'joe');
});

test('entradas inválidas', () => {
  const header = b64('{"alg":"none"}');
  assert.equal(codeOf('  '), 'empty');
  assert.equal(codeOf('a'.repeat(MAX_LENGTH + 1)), 'tooLong');
  assert.equal(codeOf('a.b'), 'parts');
  assert.equal(codeOf('a.b.c.d.e'), 'encrypted');
  assert.equal(codeOf(`${header}.@@@.`), 'encoding');
  assert.equal(codeOf(`${header}.${b64([0xff, 0xfe])}.`), 'encoding');
  for (const payload of ['texto', '[]', 'null', '1']) assert.equal(codeOf(`${header}.${b64(payload)}.`), 'json');
});

test('formatação preserva números grandes, chaves repetidas e textos', () => {
  const { payloadText } = decodeJwt(`${unsigned({ alg: 'none' }, '{"id":12345678901234567890,"id":1.0,"a":[],"b":{"c":[1,"x, {\\"y\\": 1}"]}}')}.`);
  assert.equal(
    payloadText,
    '{\n  "id": 12345678901234567890,\n  "id": 1.0,\n  "a": [],\n  "b": {\n    "c": [\n      1,\n      "x, {\\"y\\": 1}"\n    ]\n  }\n}'
  );
});

test('formatação revela caracteres invisíveis e bidirecionais', () => {
  const text = formatJson('{"u":"a\u202eb\u200bc"}');
  assert.equal(text, '{\n  "u": "a\\u202eb\\u200bc"\n}');
  assert.deepEqual(JSON.parse(text), { u: 'a\u202eb\u200bc' });
});

test('aninhamento excessivo não é indentado', () => {
  const text = `${'['.repeat(5000)}1${']'.repeat(5000)}`;
  assert.equal(formatJson(text), text);
});

test('datas', () => {
  const states = (payload) => readTimes(payload, 1_000_000).map((t) => t.state);
  assert.deepEqual(states({ exp: 1001, nbf: 999, iat: 1 }), ['ok', 'ok', 'ok']);
  assert.deepEqual(states({ exp: 1000, nbf: 1001 }), ['expired', 'notYet']);
  assert.deepEqual(states({ exp: '1001', nbf: null, iat: 1e300 }), ['invalid', 'invalid', 'invalid']);
  assert.deepEqual(states({}), []);
});

test('usesSecret', () => {
  assert.equal(usesSecret('HS256'), true);
  assert.equal(usesSecret('RS256'), false);
  assert.equal(usesSecret(undefined), false);
});
