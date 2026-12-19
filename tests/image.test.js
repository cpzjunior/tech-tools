import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_BYTES, checkLimits, hasMetadata, inspectImage, makeZip, outputType, planImage, safeName } from '../src/tools/image.js';
import { makePdf, placeImage } from '../src/tools/pdf.js';

const bytes = (...parts) => Uint8Array.from(parts.flatMap((part) => (typeof part === 'string' ? [...part].map((c) => c.charCodeAt(0)) : part)));
const u32 = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const u16 = (n) => [n >> 8, n & 255];
const segment = (marker, body) => [0xff, marker, ...u16(body.length + 2), ...body];
const text = (value) => [...value].map((c) => c.charCodeAt(0));
const SOF = segment(0xc0, [8, ...u16(30), ...u16(40), 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
const jpeg = (...segments) => bytes([0xff, 0xd8], ...segments, SOF, segment(0xda, [3, 1, 0, 2, 0, 3, 0, 0, 63, 0]), [0, 0xff, 0xd9]);
const chunk = (type, body) => [...u32(body.length), ...text(type), ...body, 0, 0, 0, 0];
const png = (width, height, ...chunks) => bytes('\x89PNG\r\n\x1a\n', chunk('IHDR', [...u32(width), ...u32(height), 8, 6, 0, 0, 0]), ...chunks, chunk('IEND', []));
const code = (fn) => {
  try {
    fn();
  } catch (error) {
    return error.code;
  }
  return null;
};

test('identifica pelo conteúdo', () => {
  assert.deepEqual(inspectImage(png(5, 7)), { type: 'image/png', width: 5, height: 7 });
  assert.deepEqual(inspectImage(jpeg(segment(0xe1, text('Exif\0\0...')))), { type: 'image/jpeg', width: 40, height: 30 });
  assert.deepEqual(inspectImage(bytes('GIF89a', [9, 0, 8, 0], Array(10).fill(0))), { type: 'image/gif', width: 9, height: 8 });
  assert.deepEqual(inspectImage(bytes('RIFF', [0, 0, 0, 0], 'WEBPVP8X', [10, 0, 0, 0], [0, 0, 0, 0], [99, 0, 0], [49, 0, 0])), { type: 'image/webp', width: 100, height: 50 });
  assert.deepEqual(inspectImage(bytes([0, 0, 0, 20], 'ftypavif', [0, 0, 0, 0], 'mif1', [0, 0, 0, 20], 'ispe', [0, 0, 0, 0], u32(64), u32(32))), { type: 'image/avif', width: 64, height: 32 });
});

test('recusa o que não pode abrir com segurança', () => {
  assert.equal(code(() => inspectImage(bytes([0, 0, 0, 24], 'ftypheic', [0, 0, 0, 0], 'mif1heic'))), 'heic');
  assert.equal(code(() => inspectImage(bytes('<?xml version="1.0"?><svg onload="x()"/>'))), 'svg');
  assert.equal(code(() => inspectImage(bytes('<svg xmlns="x">'))), 'svg');
  assert.equal(code(() => inspectImage(bytes('%PDF-1.4'))), 'unknown');
  assert.equal(code(() => inspectImage(bytes(''))), 'unknown');
  assert.equal(code(() => inspectImage(png(5, 7).slice(0, 18))), 'unreadable');
  assert.equal(code(() => inspectImage(bytes([0xff, 0xd8, 0xff, 0xe1, 0xff]))), 'unreadable');
  assert.equal(code(() => inspectImage(png(0, 7))), 'unreadable');
  assert.equal(code(() => checkLimits({ bytes: 100, ...inspectImage(png(60_000, 60_000)) })), 'tooManyPixels');
  assert.equal(code(() => checkLimits({ bytes: MAX_BYTES + 1 })), 'tooHeavy');
});

test('recorte e tamanho', () => {
  const plan = (options) => Object.values(planImage({ width: 400, height: 300 }, options));
  assert.deepEqual(plan(), [0, 0, 400, 300, 400, 300]);
  assert.deepEqual(plan({ ratio: '1:1' }), [50, 0, 300, 300, 300, 300]);
  assert.deepEqual(plan({ ratio: '1:1', focus: 'end', resize: 'side', value: 150 }), [100, 0, 300, 300, 150, 150]);
  assert.deepEqual(plan({ ratio: '16:9', focus: 'start' }), [0, 0, 400, 225, 400, 225]);
  assert.deepEqual(plan({ resize: 'percent', value: '50' }), [0, 0, 400, 300, 200, 150]);
  assert.deepEqual(plan({ resize: 'side', value: 9000 }), [0, 0, 400, 300, 400, 300]);
  assert.deepEqual(plan({ resize: 'side', value: '' }), [0, 0, 400, 300, 400, 300]);
  assert.deepEqual(Object.values(planImage({ width: 1000, height: 1 }, { resize: 'side', value: 10 })).slice(-2), [10, 1]);
});

test('formato de saída', () => {
  assert.equal(outputType('image/webp', 'same'), 'image/webp');
  assert.equal(outputType('image/gif', 'same'), 'image/png');
  assert.equal(outputType('image/gif', 'image/jpeg'), 'image/jpeg');
});

test('encontra metadados', () => {
  const profile = segment(0xe2, text('ICC_PROFILE\0\x01\x01'));
  assert.equal(hasMetadata(jpeg(segment(0xe0, text('JFIF\0')), profile)), false);
  for (const marker of [0xe1, 0xed, 0xfe]) assert.equal(hasMetadata(jpeg(segment(0xe0, text('JFIF\0')), segment(marker, text('x')))), true);
  assert.equal(hasMetadata(jpeg(segment(0xe2, text('MPF\0.........')))), true);
  assert.equal(hasMetadata(png(1, 1, chunk('IDAT', [1, 2]))), false);
  for (const type of ['eXIf', 'tEXt', 'iTXt']) assert.equal(hasMetadata(png(1, 1, chunk('IDAT', [1]), chunk(type, text('x')))), true);
  const webp = (type) => bytes('RIFF', [0, 0, 0, 0], 'WEBP', 'VP8 ', [3, 0, 0, 0], [1, 2, 3, 0], type, [2, 0, 0, 0, 1, 2]);
  assert.equal(hasMetadata(webp('EXIF')), true);
  assert.equal(hasMetadata(webp('ALPH')), false);
});

test('nomes de arquivo', () => {
  const used = new Set();
  assert.equal(safeName('férias.HEIC.png', 'jpg', used), 'férias.HEIC.jpg');
  assert.equal(safeName('foto.png', 'jpg', used), 'foto.jpg');
  assert.equal(safeName('FOTO.gif', 'jpg', used), 'FOTO (2).jpg');
  assert.equal(safeName('../../a\\b:c\u202e.png', 'jpg'), '_.._a_b_c_.jpg');
  assert.equal(safeName('.png', 'jpg'), 'image.jpg');
  assert.equal(safeName('con.png', 'jpg'), '_con.jpg');
});

test('ZIP', () => {
  const zip = makeZip([{ name: 'á.jpg', bytes: bytes('123456789') }, { name: 'b.jpg', bytes: bytes('') }]);
  const data = new DataView(zip.buffer);
  assert.equal(data.getUint32(14, true), 0xcbf43926); // CRC conhecido de "123456789"
  assert.equal(data.getUint32(zip.length - 6, true), 30 + 6 + 9 + 30 + 5);
  assert.equal(data.getUint16(zip.length - 12, true), 2);
});

test('PDF: posições, páginas e nenhum metadado', () => {
  const image = { bytes: bytes([0xff, 0xd8, 0xff, 0xd9]), width: 400, height: 300 };
  const pdf = Buffer.from(makePdf([image, image], { page: 'image' })).toString('latin1');
  assert.match(pdf, /^%PDF-1\.4/);
  assert.match(pdf, /\/MediaBox \[0 0 300 225\]/);
  assert.doesNotMatch(pdf, /\/(Info|CreationDate|Author|Producer|JavaScript|JS|URI|OpenAction|ID)\b/);
  const start = Number(/startxref\n(\d+)/.exec(pdf)[1]);
  assert.equal(pdf.slice(start, start + 4), 'xref');
  [...pdf.slice(start).matchAll(/(\d{10}) 00000 n/g)].forEach(([, offset], i) => assert.equal(pdf.slice(Number(offset)).startsWith(`${i + 1} 0 obj`), true));
  const a4 = placeImage({ width: 4000, height: 3000 }, 'a4');
  assert.ok(a4.pageWidth > a4.pageHeight && a4.x >= 28 && a4.y >= 28 && Math.abs(a4.width / a4.height - 4 / 3) < 1e-9);
  assert.equal(placeImage({ width: 100, height: 100 }, 'a4').width, 75);
  assert.equal(placeImage({ width: 40_000, height: 10 }, 'image').pageWidth, 14_400);
});
