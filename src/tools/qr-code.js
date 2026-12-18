// Conteúdo, desenho e leitura de QR Codes.
// Não depende da página: funciona em navegadores e no Node.js.

import encodeQR from 'qr';
import { FormatError } from './json.js';

export const LEVELS = ['low', 'medium', 'quartile', 'high'];
const BORDER = 4; // margem mínima da norma, em módulos

const escapeWifi = (text) => text.replace(/([\\;,:"])/g, '\\$1');
const escapeCard = (text) => text.replace(/([\\;,])/g, '\\$1').replace(/\r\n|[\r\n]/g, '\\n');

/**
 * Monta o texto do QR Code.
 * - 'text': { text }
 * - 'wifi': { ssid, security: 'WPA' | 'WEP' | 'nopass', password, hidden }
 * - 'contact': { name, organization, title, phone, email, url } em vCard 3.0
 * Devolve '' enquanto faltar o campo principal.
 */
export function buildContent(type, fields) {
  if (type === 'wifi') {
    const { ssid = '', security = 'WPA', password = '', hidden = false } = fields;
    if (!ssid) return '';
    const secret = security === 'nopass' ? '' : `P:${escapeWifi(password)};`;
    return `WIFI:T:${security};S:${escapeWifi(ssid)};${secret}${hidden ? 'H:true;' : ''};`;
  }
  if (type === 'contact') {
    const values = Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, escapeCard(String(value ?? '').trim())]));
    if (!values.name) return '';
    const lines = [
      ['ORG', values.organization],
      ['TITLE', values.title],
      ['TEL', values.phone],
      ['EMAIL', values.email],
      ['URL', values.url],
    ].filter(([, value]) => value);
    return ['BEGIN:VCARD', 'VERSION:3.0', `N:;${values.name};;;`, `FN:${values.name}`, ...lines.map((line) => line.join(':')), 'END:VCARD'].join('\r\n');
  }
  return fields.text ?? '';
}

/** Codifica o texto em uma matriz de módulos (true = escuro), já com a margem. */
export function createMatrix(text, level = 'medium') {
  try {
    return encodeQR(text, 'raw', { ecc: level, border: BORDER });
  } catch {
    throw new FormatError('tooLong');
  }
}

/** Contorno dos módulos escuros, para o atributo d de um <path> com um módulo por unidade. */
export function matrixToPath(matrix) {
  let path = '';
  matrix.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (!row[x]) continue;
      const start = x;
      while (row[x + 1]) x++;
      path += `M${start} ${y}h${x - start + 1}v1h-${x - start + 1}z`;
    }
  });
  return path;
}

const isColor = (color) => /^#[\da-f]{6}$/i.test(color);

/** Escreve a matriz como um arquivo SVG. */
export function matrixToSvg(matrix, { dark = '#000000', light = '#ffffff', size = 512 } = {}) {
  if (!isColor(dark) || !isColor(light)) throw new FormatError('color');
  const n = matrix.length;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges">` +
    `<path fill="${light}" d="M0 0h${n}v${n}H0z"/><path fill="${dark}" d="${matrixToPath(matrix)}"/></svg>`
  );
}

function luminance(color) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const value = parseInt(color.slice(i, i + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Avalia as cores para leitura: 'ok', 'inverted' (fundo mais escuro que os módulos) ou 'low' (pouco contraste). */
export function checkColors(dark, light) {
  const [a, b] = [luminance(dark), luminance(light)];
  if ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 4) return 'low';
  return a > b ? 'inverted' : 'ok';
}
