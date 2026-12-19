// Identificação, limites e contas de imagens. A conversão em si usa o canvas do navegador, em src/components/Image.astro.
// Não depende da página: funciona em navegadores e no Node.js.

import { FormatError } from './json.js';

export const MAX_FILES = 50;
export const MAX_BYTES = 50 * 1024 * 1024;
export const MAX_PIXELS = 64_000_000; // 64 megapixels ocupam cerca de 256 MB de memória
export const HEADER_BYTES = 4 * 1024 * 1024; // o tamanho da imagem está sempre no começo do arquivo

export const RATIOS = { original: null, '1:1': 1, '4:3': 4 / 3, '3:2': 3 / 2, '16:9': 16 / 9, '3:4': 3 / 4, '2:3': 2 / 3, '9:16': 9 / 16 };
export const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

const ascii = (bytes, at, length) => String.fromCharCode(...bytes.subarray(at, at + length));
const view = (bytes) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

function jpegSize(bytes) {
  const data = view(bytes);
  for (let at = 2; at + 9 < bytes.length; ) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    if (marker === 0xff) at++;
    // SOF0 a SOF15, menos DHT (C4), JPG (C8) e DAC (CC)
    else if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: data.getUint16(at + 5), width: data.getUint16(at + 7) };
    } else at += 2 + data.getUint16(at + 2);
  }
  return null;
}

function webpSize(bytes) {
  const data = view(bytes);
  const kind = ascii(bytes, 12, 4);
  const uint24 = (at) => bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16);
  if (kind === 'VP8X') return { width: uint24(24) + 1, height: uint24(27) + 1 };
  if (kind === 'VP8 ') return { width: data.getUint16(26, true) & 0x3fff, height: data.getUint16(28, true) & 0x3fff };
  if (kind === 'VP8L') {
    const bits = data.getUint32(21, true);
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  return null;
}

/** AVIF: o arquivo pode ter várias imagens internas; vale a maior. */
function avifSize(bytes) {
  const data = view(bytes);
  let size = null;
  for (let at = 4; at + 16 <= bytes.length; at++) {
    if (bytes[at] !== 0x69 || ascii(bytes, at, 4) !== 'ispe') continue;
    const [width, height] = [data.getUint32(at + 8), data.getUint32(at + 12)];
    if (!size || width * height > size.width * size.height) size = { width, height };
  }
  return size;
}

/**
 * Identifica uma imagem pelo conteúdo, sem confiar no nome nem no tipo informado.
 * Recebe o começo do arquivo. Devolve { type, width, height }, com o tamanho antes da rotação da câmera.
 * Lança FormatError: 'heic', 'svg', 'unknown' ou 'unreadable' (tamanho não encontrado).
 */
export function inspectImage(bytes) {
  let type = null;
  let size = null;
  try {
    if (ascii(bytes, 0, 8) === '\x89PNG\r\n\x1a\n') {
      type = 'image/png';
      if (ascii(bytes, 12, 4) === 'IHDR') size = { width: view(bytes).getUint32(16), height: view(bytes).getUint32(20) };
    } else if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      type = 'image/jpeg';
      size = jpegSize(bytes);
    } else if (/^GIF8[79]a$/.test(ascii(bytes, 0, 6))) {
      type = 'image/gif';
      size = { width: view(bytes).getUint16(6, true), height: view(bytes).getUint16(8, true) };
    } else if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') {
      type = 'image/webp';
      size = webpSize(bytes);
    } else if (ascii(bytes, 0, 2) === 'BM' && view(bytes).getUint32(14, true) >= 40) {
      type = 'image/bmp';
      size = { width: Math.abs(view(bytes).getInt32(18, true)), height: Math.abs(view(bytes).getInt32(22, true)) };
    } else if (ascii(bytes, 4, 4) === 'ftyp') {
      const brands = ascii(bytes, 8, Math.min(view(bytes).getUint32(0), 64) - 8);
      if (/avi[fs]/.test(brands)) {
        type = 'image/avif';
        size = avifSize(bytes);
      } else if (/hei[cxms]|hev[cxms]|mif1|msf1/.test(brands)) throw new FormatError('heic');
    } else if (/^\ufeff?\s*<(?:\?xml|!--|!doctype svg|svg)/i.test(new TextDecoder().decode(bytes.subarray(0, 512)))) {
      throw new FormatError('svg');
    }
  } catch (error) {
    if (error instanceof FormatError) throw error;
    throw new FormatError('unreadable'); // arquivo cortado
  }
  if (!type) throw new FormatError('unknown');
  if (!size?.width || !size.height) throw new FormatError('unreadable');
  return { type, ...size };
}

/** Recusa arquivos e imagens grandes demais, antes de abri-los. */
export function checkLimits({ bytes, width = 1, height = 1 }) {
  if (bytes > MAX_BYTES) throw new FormatError('tooHeavy');
  if (width * height > MAX_PIXELS) throw new FormatError('tooManyPixels');
}

/**
 * Calcula o recorte e o tamanho final. Nunca amplia a imagem.
 * - ratio: chave de RATIOS; focus: 'start', 'center' ou 'end', a parte mantida no corte
 * - resize: 'none', 'percent' (value: 1 a 100) ou 'side' (value: maior lado, em pixels)
 * Devolve { x, y, cropWidth, cropHeight, width, height }.
 */
export function planImage({ width, height }, { ratio = 'original', focus = 'center', resize = 'none', value = 0 } = {}) {
  const wanted = RATIOS[ratio];
  let [cropWidth, cropHeight] = [width, height];
  if (wanted && width / height > wanted) cropWidth = Math.max(1, Math.round(height * wanted));
  else if (wanted) cropHeight = Math.max(1, Math.round(width / wanted));
  const part = { start: 0, center: 0.5, end: 1 }[focus];
  const amount = Number(value);
  let scale = 1;
  if (amount > 0 && resize === 'percent') scale = amount / 100;
  else if (amount > 0 && resize === 'side') scale = amount / Math.max(cropWidth, cropHeight);
  scale = Math.min(scale, 1);
  return {
    x: Math.round((width - cropWidth) * part),
    y: Math.round((height - cropHeight) * part),
    cropWidth,
    cropHeight,
    width: Math.max(1, Math.round(cropWidth * scale)),
    height: Math.max(1, Math.round(cropHeight * scale)),
  };
}

/** Formato de saída. 'same' mantém JPG, PNG e WebP; os demais viram PNG, que não perde qualidade. */
export const outputType = (source, wanted) => (wanted !== 'same' ? wanted : EXTENSIONS[source] ? source : 'image/png');

/** Procura dados de câmera, localização, autoria ou texto em um JPG, PNG ou WebP. */
export function hasMetadata(bytes) {
  const data = view(bytes);
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    for (let at = 2; at + 4 <= bytes.length && bytes[at] === 0xff; ) {
      const marker = bytes[at + 1];
      if (marker === 0xda) return false; // começam os pixels
      // APP0 (JFIF), APP2 (perfil de cor) e APP14 (Adobe) não identificam ninguém
      if (marker === 0xfe || (marker >= 0xe1 && marker <= 0xef && marker !== 0xe2 && marker !== 0xee)) return true;
      if (marker === 0xe2 && ascii(bytes, at + 4, 11) !== 'ICC_PROFILE') return true;
      at += 2 + data.getUint16(at + 2);
    }
    return false;
  }
  if (ascii(bytes, 1, 3) === 'PNG') {
    for (let at = 8; at + 8 <= bytes.length; at += 12 + data.getUint32(at)) {
      if (['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME'].includes(ascii(bytes, at + 4, 4))) return true;
    }
    return false;
  }
  for (let at = 12; at + 8 <= bytes.length; at += 8 + data.getUint32(at + 4, true) + (data.getUint32(at + 4, true) % 2)) {
    if (['EXIF', 'XMP '].includes(ascii(bytes, at, 4))) return true;
  }
  return false;
}

/** Nome do arquivo de saída: sem caminho, caracteres de controle ou símbolos proibidos no Windows, e sem repetir. */
export function safeName(original, extension, used = new Set()) {
  const base =
    original
      .replace(/\.[^.]*$/, '')
      .normalize('NFC')
      .replace(/[\p{C}\\/:*?"<>|]/gu, '_')
      .replace(/^[\s.]+|[\s.]+$/g, '')
      .slice(0, 100) || 'image';
  const safe = /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(base) ? `_${base}` : base;
  let name = `${safe}.${extension}`;
  for (let i = 2; used.has(name.toLowerCase()); i++) name = `${safe} (${i}).${extension}`;
  used.add(name.toLowerCase());
  return name;
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Junta arquivos { name, bytes } em um ZIP sem compressão: imagens já são comprimidas. Não grava data nem autor. */
export function makeZip(files) {
  const parts = [];
  const directory = [];
  let offset = 0;
  for (const { name, bytes } of files) {
    const encoded = new TextEncoder().encode(name);
    // Do campo "versão" ao "tamanho do campo extra", igual nos dois cabeçalhos. 0x0800: nome em UTF-8; 0x21: 01/01/1980.
    const common = new DataView(new ArrayBuffer(26));
    [[0, 20], [2, 0x0800], [4, 0], [6, 0], [8, 0x21], [22, encoded.length], [24, 0]].forEach(([at, value]) => common.setUint16(at, value, true));
    [[10, crc32(bytes)], [14, bytes.length], [18, bytes.length]].forEach(([at, value]) => common.setUint32(at, value, true));
    const shared = new Uint8Array(common.buffer);

    const entry = new Uint8Array(46);
    entry.set([0x50, 0x4b, 1, 2, 20, 0]);
    entry.set(shared, 6);
    view(entry).setUint32(42, offset, true);
    directory.push(entry, encoded);

    parts.push(Uint8Array.of(0x50, 0x4b, 3, 4), shared, encoded, bytes);
    offset += 30 + encoded.length + bytes.length;
  }
  const size = directory.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  end.set([0x50, 0x4b, 5, 6]);
  view(end).setUint16(8, files.length, true);
  view(end).setUint16(10, files.length, true);
  view(end).setUint32(12, size, true);
  view(end).setUint32(16, offset, true);
  return joinBytes([...parts, ...directory, end]);
}

export function joinBytes(parts) {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
