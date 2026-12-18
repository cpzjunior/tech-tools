import test from 'node:test';
import assert from 'node:assert/strict';
import decodeQR from 'qr/decode.js';
import { LEVELS, buildContent, checkColors, createMatrix, matrixToPath, matrixToSvg } from '../src/tools/qr-code.js';

function read(matrix, scale = 4) {
  const size = matrix.length * scale;
  const data = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (matrix[Math.floor(y / scale)][Math.floor(x / scale)]) data.fill(0, (y * size + x) * 4, (y * size + x) * 4 + 3);
    }
  }
  return decodeQR({ width: size, height: size, data });
}

test('o que é gerado pode ser lido', () => {
  for (const level of LEVELS) {
    for (const text of ['https://cpzjunior.github.io/tech-tools/', 'Ação 😀', '12345', 'ABC-123', 'x'.repeat(700)]) {
      assert.equal(read(createMatrix(text, level)), text, `${level} ${text.slice(0, 20)}`);
    }
  }
});

test('Wi-Fi', () => {
  assert.equal(buildContent('wifi', { ssid: 'Casa;5G', password: 'a"b\\c:d', hidden: true }), 'WIFI:T:WPA;S:Casa\\;5G;P:a\\"b\\\\c\\:d;H:true;;');
  assert.equal(buildContent('wifi', { ssid: 'Café', security: 'nopass', password: 'x' }), 'WIFI:T:nopass;S:Café;;');
  assert.equal(buildContent('wifi', { password: 'x' }), '');
});

test('contato', () => {
  assert.equal(
    buildContent('contact', { name: 'Ana Lima, Teste', phone: '+55 11 0000-0000', email: ' ', url: 'https://x.com' }),
    'BEGIN:VCARD\r\nVERSION:3.0\r\nN:;Ana Lima\\, Teste;;;\r\nFN:Ana Lima\\, Teste\r\nTEL:+55 11 0000-0000\r\nURL:https://x.com\r\nEND:VCARD'
  );
  assert.equal(buildContent('contact', { name: ' ', phone: '1' }), '');
  assert.ok(!buildContent('contact', { name: 'a\nEND:VCARD' }).includes('a\nEND'));
});

test('desenho', () => {
  assert.equal(matrixToPath([[true, true, false], [false, false, true]]), 'M0 0h2v1h-2zM2 1h1v1h-1z');
  const svg = matrixToSvg(createMatrix('a'), { dark: '#112233', size: 300 });
  assert.match(svg, /^<svg [^>]*width="300"[^>]*viewBox="0 0 29 29"/);
  assert.throws(() => matrixToSvg([[true]], { dark: '"><script>' }), { code: 'color' });
});

test('limite e cores', () => {
  assert.throws(() => createMatrix('a'.repeat(3000)), { code: 'tooLong' });
  assert.equal(checkColors('#000000', '#ffffff'), 'ok');
  assert.equal(checkColors('#ffffff', '#000000'), 'inverted');
  assert.equal(checkColors('#777777', '#999999'), 'low');
});
