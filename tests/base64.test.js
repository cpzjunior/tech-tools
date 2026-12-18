import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_BYTES, bytesToText, decodeBase64, encodeBase64, guessExtension } from '../src/tools/base64.js';

const decodeText = (text) => bytesToText(decodeBase64(text));
const failure = (fn) => {
  try {
    fn();
  } catch (error) {
    return [error.code, error.line, error.column];
  }
  return null;
};

test('exemplos da RFC 4648', () => {
  const vectors = { '': '', f: 'Zg==', fo: 'Zm8=', foo: 'Zm9v', foob: 'Zm9vYg==', fooba: 'Zm9vYmE=', foobar: 'Zm9vYmFy' };
  for (const [text, base64] of Object.entries(vectors)) {
    assert.equal(encodeBase64(text), base64);
    assert.equal(decodeText(base64), text);
  }
});

test('acentos, emojis e variantes', () => {
  const text = 'Ação 😀 ÿÿ>>??';
  assert.equal(encodeBase64(text), Buffer.from(text).toString('base64'));
  for (const variant of ['standard', 'url', 'urlNoPadding']) assert.equal(decodeText(encodeBase64(text, variant)), text);
  assert.equal(encodeBase64(new Uint8Array([0xfb, 0xff]), 'url'), '-_8=');
  assert.equal(encodeBase64(new Uint8Array([0xfb, 0xff]), 'urlNoPadding'), '-_8');
});

test('bytes de todos os tamanhos e acima de um bloco', () => {
  for (const size of [0, 1, 2, 3, 4, 255, 0x8000 - 1, 0x8000, 0x8000 + 1, 100_000]) {
    const bytes = Uint8Array.from({ length: size }, (_, i) => (i * 31) & 255);
    assert.equal(encodeBase64(bytes), Buffer.from(bytes).toString('base64'));
    assert.deepEqual(decodeBase64(encodeBase64(bytes)), bytes);
  }
});

test('aceita data:, espaços, quebras de linha e falta de =', () => {
  assert.equal(decodeText(' data:text/plain;charset=utf-8;base64,Zm9v\r\n YmE '), 'fooba');
  assert.equal(decodeText('Zg='.slice(0, 2)), 'f');
  assert.equal(decodeText('Zg=\n='), 'f');
});

test('erros', () => {
  assert.deepEqual(failure(() => decodeBase64('Zm9v\nYm*y')), ['character', 2, 3]);
  assert.deepEqual(failure(() => decodeBase64('data:;base64,Zm9ç')), ['character', 1, 17]);
  assert.deepEqual(failure(() => decodeBase64('Zg==Zg==')), ['character', 1, 3]);
  for (const text of ['Z', 'Zm9vY', 'Zg=', 'Zm9v=', 'Zm9v====', '=']) assert.equal(failure(() => decodeBase64(text))?.[0], 'incomplete', text);
  assert.equal(failure(() => decodeText('/9j/'))[0], 'binary');
  assert.equal(failure(() => encodeBase64(new Uint8Array(MAX_BYTES + 1)))[0], 'tooLong');
});

test('limite de 10 MB', () => {
  const bytes = new Uint8Array(MAX_BYTES).fill(7);
  assert.equal(decodeBase64(encodeBase64(bytes)).length, MAX_BYTES);
});

test('extensão sugerida', () => {
  assert.equal(guessExtension(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d])), 'png');
  assert.equal(guessExtension(new TextEncoder().encode('%PDF-1.7')), 'pdf');
  assert.equal(guessExtension(new TextEncoder().encode('<script>')), 'txt');
  assert.equal(guessExtension(new Uint8Array([0xff, 0x00])), 'bin');
});
