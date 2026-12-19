// Leitura e escrita de CSV (RFC 4180), com vírgula, ponto e vírgula ou tabulação.
// Todo valor é texto: nada é convertido ou arredondado, a menos que se peça.
// Não depende da página: funciona em navegadores e no Node.js.

import { FormatError, positionAt } from './json.js';

export const DELIMITERS = [',', ';', '\t'];

// Planilhas executam células que começam com estes caracteres. Os de largura inteira também valem em algumas.
const FORMULA = /^[\s]*[=+\-@\uff1d\uff0b\uff0d\uff20]|^[\t\r]/;
const PLAIN_NUMBER = /^[\d\s().,+-]*$/; // -5 ou +55 (11) 1234-5678

/** Indica se uma planilha poderia executar o texto como fórmula. */
export const isFormula = (text) => FORMULA.test(text) && !(PLAIN_NUMBER.test(text) && /\d/.test(text));

/** Número que o JSON representa exatamente: sem zero à esquerda e com até 15 dígitos. */
const isSafeNumber = (text) => /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(text) && text.replace(/\D/g, '').length <= 15 && text !== '-0';

function split(text, delimiter) {
  const rows = [];
  let row = [];
  let at = 0;
  for (;;) {
    let cell;
    if (text[at] === '"') {
      const start = at;
      let value = '';
      for (;;) {
        const end = text.indexOf('"', at + 1);
        if (end < 0) throw new FormatError('quote', positionAt(text, start));
        value += text.slice(at + 1, end);
        at = end + 1;
        if (text[at] !== '"') break;
        value += '"'; // aspas duplicadas
      }
      if (at < text.length && text[at] !== delimiter && text[at] !== '\n' && text[at] !== '\r') throw new FormatError('quote', positionAt(text, at));
      cell = value;
    } else {
      const start = at;
      while (at < text.length && text[at] !== delimiter && text[at] !== '\n' && text[at] !== '\r') at++;
      cell = text.slice(start, at);
    }
    row.push(cell);
    if (text[at] === delimiter) {
      at++;
      continue;
    }
    rows.push(row);
    row = [];
    if (text[at] === '\r' && text[at + 1] === '\n') at++;
    at++;
    if (at >= text.length) return rows;
  }
}

/** Escolhe o delimitador que divide mais linhas na mesma quantidade de células. */
export function detectDelimiter(text) {
  const declared = /^sep=(.)\r?\n/i.exec(text)?.[1]; // usado pelo Excel
  if (DELIMITERS.includes(declared)) return declared;
  let best = { delimiter: null, score: 0 };
  // Só o começo, sem uma linha cortada no fim.
  const sample = text.length > 20_000 ? text.slice(0, 20_000).replace(/[^\n]*$/, '') : text;
  for (const delimiter of DELIMITERS) {
    let rows;
    try {
      rows = split(sample, delimiter);
    } catch {
      continue;
    }
    const width = rows[0].length;
    if (width < 2) continue;
    const score = rows.filter((row) => row.length === width).length / rows.length + width / 1e6;
    if (score > best.score) best = { delimiter, score };
  }
  return best.delimiter;
}

/** Indica se o texto parece CSV, e não YAML: duas linhas ou mais, com o mesmo número de colunas. */
export function looksLikeCsv(text) {
  if (/^sep=.\r?\n/i.test(text)) return true;
  if (/^\s*(?:#|-\s|---|%)/.test(text) || /^[\w"' \t.-]+:(?:\s|$)/m.test(text.slice(0, 20_000))) return false;
  const delimiter = detectDelimiter(text);
  if (!delimiter) return false;
  try {
    const rows = split(text.slice(0, 20_000).replace(/[^\n]*$/, (last) => (text.length > 20_000 ? '' : last)), delimiter);
    return rows.length > 1 && rows.every((row) => row.length === rows[0].length || (row.length === 1 && !row[0].trim()));
  } catch {
    return false;
  }
}

/** Lê um CSV. Linhas vazias são ignoradas. Devolve { rows, delimiter }. */
export function parseCsv(text) {
  const delimiter = detectDelimiter(text) ?? ',';
  const body = text.replace(/^sep=.\r?\n/i, '');
  return { rows: split(body, delimiter).filter((row) => row.length > 1 || row[0].trim()), delimiter };
}

/** Escreve um CSV. Com neutralize, um apóstrofo impede que planilhas executem fórmulas. Devolve { output, formulas }. */
export function writeCsv(rows, { delimiter = ',', neutralize = true } = {}) {
  let formulas = 0;
  const write = (text) => {
    let value = text;
    if (isFormula(text)) {
      formulas++;
      if (neutralize) value = `'${text}`;
    }
    return /["\r\n]|^\s|\s$/.test(value) || value.includes(delimiter) ? `"${value.replaceAll('"', '""')}"` : value;
  };
  // Uma célula vazia sozinha precisa de aspas para não parecer uma linha em branco.
  const output = rows.map((row) => (row.length === 1 && !row[0] ? '""' : row.map(write).join(delimiter))).join('\n');
  return { output, formulas };
}

/**
 * Converte as linhas em tokens JSON: lista de objetos ou, sem cabeçalho, lista de listas.
 * - numbers: escreve como número o que não perde nada com isso
 * Devolve { tokens, warnings }: 'columns' se alguma linha tem outro número de células, 'renamed' se houve nomes de coluna vazios ou repetidos.
 */
export function rowsToTokens(rows, { header = true, numbers = false } = {}) {
  const warnings = [];
  const value = (cell) => (numbers && isSafeNumber(cell) ? cell : JSON.stringify(cell));
  const list = (items) => ['[', ...items.flatMap((item, i) => (i ? [',', ...item] : item)), ']'];
  const width = Math.max(0, ...rows.map((row) => row.length));
  if (rows.some((row) => row.length !== rows[0].length)) warnings.push('columns');
  if (!header) return { tokens: list(rows.map((row) => list(row.map((cell) => [value(cell)])))), warnings };

  const used = new Set();
  const names = Array.from({ length: width }, (_, i) => {
    const wanted = rows[0][i]?.trim() || `column_${i + 1}`;
    let name = wanted;
    for (let n = 2; used.has(name); n++) name = `${wanted}_${n}`;
    used.add(name);
    if (i < rows[0].length && name !== rows[0][i].trim() && !warnings.includes('renamed')) warnings.push('renamed');
    return JSON.stringify(name);
  });
  const tokens = list(
    rows.slice(1).map((row) => ['{', ...names.flatMap((name, i) => [...(i ? [','] : []), name, ':', value(row[i] ?? '')]), '}'])
  );
  return { tokens, warnings };
}

/**
 * Converte tokens JSON em linhas. Aceita uma lista de objetos, de listas ou de valores, ou um objeto só.
 * Objetos internos viram colunas "pai.filho"; listas internas ficam como JSON em uma célula.
 * Devolve { rows, warnings }: 'nested' se havia estruturas internas.
 */
export function tokensToRows(tokens) {
  const warnings = new Set();
  let at = 0;
  const skip = () => {
    const start = at;
    let depth = 0;
    do {
      const token = tokens[at++];
      if (token === '{' || token === '[') depth++;
      else if (token === '}' || token === ']') depth--;
    } while (depth);
    return tokens.slice(start, at).join('');
  };
  const scalar = (token) => (token === 'null' ? '' : token[0] === '"' ? JSON.parse(token) : token);

  const readObject = (prefix, out) => {
    at++;
    while (tokens[at] !== '}') {
      const key = prefix + JSON.parse(tokens[at]);
      at += 2;
      if (tokens[at] === '{' && tokens[at + 1] !== '}') {
        warnings.add('nested');
        readObject(`${key}.`, out);
      } else if (tokens[at] === '[' || tokens[at] === '{') {
        warnings.add('nested');
        out.set(key, skip());
      } else out.set(key, scalar(tokens[at++]));
      if (tokens[at] === ',') at++;
    }
    at++;
    return out;
  };
  const readItem = () => {
    if (tokens[at] === '{') return readObject('', new Map());
    if (tokens[at] !== '[') return [scalar(tokens[at++])];
    at++;
    const cells = [];
    while (tokens[at] !== ']') {
      if (tokens[at] === '{' || tokens[at] === '[') {
        warnings.add('nested');
        cells.push(skip());
      } else cells.push(scalar(tokens[at++]));
      if (tokens[at] === ',') at++;
    }
    at++;
    return cells;
  };

  const items = [];
  if (tokens[0] === '[') {
    at++;
    while (tokens[at] !== ']') {
      items.push(readItem());
      if (tokens[at] === ',') at++;
    }
  } else items.push(readItem());

  const objects = items.filter((item) => item instanceof Map);
  if (!objects.length) return { rows: items, warnings: [...warnings] };
  if (objects.length < items.length) throw new FormatError('mixed');
  const names = [...new Set(objects.flatMap((item) => [...item.keys()]))];
  return { rows: [names, ...objects.map((item) => names.map((name) => item.get(name) ?? ''))], warnings: [...warnings] };
}
