// Cria um PDF com uma imagem JPG por página. Sem scripts, links, data, autor ou outros metadados.
// Não depende da página: funciona em navegadores e no Node.js.

import { joinBytes } from './image.js';

const A4 = [595.28, 841.89]; // em pontos: 1/72 de polegada
const MARGIN = 28.35; // 1 cm
const PIXEL = 0.75; // 96 pixels por polegada
const MAX_SIDE = 14_400; // limite do formato

const number = (value) => String(Math.round(value * 100) / 100);

/** Tamanho da página e posição da imagem. Em A4, a página acompanha a orientação da imagem, que nunca é ampliada. */
export function placeImage({ width, height }, page) {
  let [w, h] = [width * PIXEL, height * PIXEL];
  if (page !== 'a4') {
    const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
    [w, h] = [w * scale, h * scale];
    return { pageWidth: w, pageHeight: h, x: 0, y: 0, width: w, height: h };
  }
  const [pageWidth, pageHeight] = width > height ? [A4[1], A4[0]] : A4;
  const scale = Math.min(1, (pageWidth - 2 * MARGIN) / w, (pageHeight - 2 * MARGIN) / h);
  [w, h] = [w * scale, h * scale];
  return { pageWidth, pageHeight, x: (pageWidth - w) / 2, y: (pageHeight - h) / 2, width: w, height: h };
}

/**
 * - images: [{ bytes, width, height }], com JPGs coloridos (RGB), como os gerados pelo canvas
 * - page: 'a4' ou 'image' (página do tamanho da imagem)
 */
export function makePdf(images, { page = 'a4' } = {}) {
  const encode = (text) => new TextEncoder().encode(text);
  // %âãÏÓ: bytes altos que indicam um arquivo binário
  const parts = [encode('%PDF-1.4\n%'), Uint8Array.of(0xe2, 0xe3, 0xcf, 0xd3, 0x0a)];
  const offsets = [];
  let length = parts[0].length + parts[1].length;
  const add = (...chunks) => {
    offsets.push(length);
    for (const chunk of [encode(`${offsets.length} 0 obj\n`), ...chunks.map((c) => (typeof c === 'string' ? encode(c) : c)), encode('\nendobj\n')]) {
      parts.push(chunk);
      length += chunk.length;
    }
  };

  // Objetos: 1 catálogo, 2 lista de páginas e, para cada imagem, página, desenho e imagem.
  add('<< /Type /Catalog /Pages 2 0 R >>');
  add(`<< /Type /Pages /Count ${images.length} /Kids [${images.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  images.forEach((image, i) => {
    const place = placeImage(image, page);
    const [content, picture] = [4 + i * 3, 5 + i * 3];
    const draw = `q ${number(place.width)} 0 0 ${number(place.height)} ${number(place.x)} ${number(place.y)} cm /I Do Q`;
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${number(place.pageWidth)} ${number(place.pageHeight)}] /Contents ${content} 0 R /Resources << /XObject << /I ${picture} 0 R >> >> >>`);
    add(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
    add(
      `<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.bytes.length} >>\nstream\n`,
      image.bytes,
      '\nendstream'
    );
  });
  const table = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  parts.push(encode(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n${table}trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${length}\n%%EOF\n`));
  return joinBytes(parts);
}
