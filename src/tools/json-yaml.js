// Formatação, validação e conversão de JSON, YAML 1.2 e CSV.
// Os números são copiados do texto original, sem passar pelo arredondamento do JavaScript.

import { Document, Pair, Scalar, YAMLMap, YAMLSeq, isAlias, isMap, isScalar, isSeq, parseAllDocuments, visit } from 'yaml';
import { looksLikeCsv, parseCsv, rowsToTokens, tokensToRows, writeCsv } from './csv.js';
import { FormatError, positionAt, printJson, tokenizeJson } from './json.js';

export const MAX_LENGTH = 500_000;
const MAX_OUTPUT = 5_000_000;
const MAX_DEPTH = 100;
const FOLD_WIDTH = 80;

// Escreve cada número como estava na origem e só requebra linhas nos blocos que já eram dobrados (>).
const customTags = (tags) =>
  tags.map((tag) => {
    if (typeof tag !== 'object' || !tag.stringify) return tag;
    const { stringify } = tag;
    if (/:(int|float)$/.test(tag.tag)) {
      return { ...tag, stringify: (item, ...rest) => item.source ?? stringify(item, ...rest) };
    }
    if (!tag.tag.endsWith(':str')) return tag;
    return {
      ...tag,
      stringify: (item, ctx, ...rest) =>
        stringify(
          item,
          item.type === 'BLOCK_FOLDED' ? { ...ctx, options: { ...ctx.options, lineWidth: FOLD_WIDTH } } : ctx,
          ...rest
        ),
    };
  });

/** Detecta o formato. Texto iniciado por { ou [ é tratado como JSON, para que erros de JSON sejam apontados. */
export function detectFormat(text) {
  if (/^\s*[{[]/.test(text)) return 'json';
  try {
    tokenizeJson(text);
    return 'json';
  } catch {
    return looksLikeCsv(text) ? 'csv' : 'yaml';
  }
}

/** Monta um documento YAML a partir dos tokens de um JSON. */
function jsonToYaml(tokens, indent) {
  const stack = [];
  let root;
  const add = (node) => {
    const parent = stack.at(-1);
    if (!parent) root = node;
    else if (isSeq(parent.node)) parent.node.items.push(node);
    else if (!parent.key) parent.key = node;
    else {
      parent.node.items.push(new Pair(parent.key, node));
      parent.key = null;
    }
  };
  for (const token of tokens) {
    if (token === '{' || token === '[') {
      const node = token === '{' ? new YAMLMap() : new YAMLSeq();
      add(node);
      stack.push({ node, key: null });
    } else if (token === '}' || token === ']') stack.pop();
    else if (token !== ',' && token !== ':') {
      const scalar = new Scalar(JSON.parse(token));
      if (typeof scalar.value === 'number') scalar.source = token;
      add(scalar);
    }
  }
  // compat: põe entre aspas textos como "no" e "on", que leitores de YAML 1.1 entendem como booleanos.
  const doc = new Document(null, { customTags, compat: 'yaml-1.1' });
  doc.contents = root;
  return doc.toString({ indent, lineWidth: 0, flowCollectionPadding: false });
}

function parseYaml(text) {
  let docs;
  try {
    docs = parseAllDocuments(text, { customTags, intAsBigInt: true, prettyErrors: true, logLevel: 'silent' });
  } catch (error) {
    if (error instanceof RangeError) throw new FormatError('tooDeep');
    throw error;
  }
  for (const doc of docs) {
    const error = doc.errors[0];
    if (!error) continue;
    const code = { DUPLICATE_KEY: 'duplicateKey', TAB_AS_INDENT: 'tab' }[error.code] ?? 'syntax';
    const { line, col: column } = error.linePos?.[0] ?? {};
    throw new FormatError(code, { line, column });
  }
  for (const doc of docs) {
    for (const [alias, target] of aliasTargets(doc)) {
      if (!target) throw new FormatError('alias', positionAt(text, alias.range[0]));
    }
  }
  return docs;
}

/** Relaciona cada alias (*nome) à última âncora (&nome) definida antes dele. */
function aliasTargets(doc) {
  const targets = new Map();
  const anchors = new Map();
  visit(doc, (_, node) => {
    if (isAlias(node)) targets.set(node, anchors.get(node.source));
    else if (node?.anchor) anchors.set(node.anchor, node);
  });
  return targets;
}

function hasComments(docs) {
  let found = false;
  const check = (item) => {
    if (item && (item.comment || item.commentBefore)) found = true;
    return found ? visit.BREAK : undefined;
  };
  for (const doc of docs) {
    check(doc);
    visit(doc, (_, node) => check(node));
  }
  return found;
}

/** Escreve um número do YAML como número JSON, preservando todos os dígitos. */
function numberToJson({ value, source = String(value) }) {
  const [, sign, int, , fraction, exponent = ''] = /^([-+]?)(\d*)(\.(\d*))?([eE][-+]?\d+)?$/.exec(source) ?? [];
  if (int || fraction) {
    const digits = int.replace(/^0+(?=\d)/, '') || '0';
    return `${sign === '-' ? '-' : ''}${digits}${fraction ? `.${fraction}` : ''}${exponent}`;
  }
  if (typeof value === 'bigint') return String(value); // hexadecimal e octal
  return Number.isFinite(value) ? String(value) : null;
}

/** Converte um documento YAML em tokens JSON, expandindo aliases e chaves de mesclagem (<<). */
function yamlToTokens(doc, text, budget, tokens) {
  const targets = aliasTargets(doc);
  const open = new Set();
  const fail = (code, node) => {
    throw new FormatError(code, node?.range ? positionAt(text, node.range[0]) : undefined);
  };
  const push = (token) => {
    budget.left -= token.length;
    if (budget.left < 0) fail('tooBig');
    tokens.push(token);
  };
  const resolve = (node) => (isAlias(node) ? targets.get(node) : node);

  const scalar = (node) => {
    const value = node?.value ?? null;
    if (typeof value === 'number' || typeof value === 'bigint') return numberToJson(node) ?? fail('number', node);
    if (value === null || typeof value === 'boolean') return String(value);
    return JSON.stringify(typeof value === 'string' ? value : (node.source ?? String(value)));
  };

  const keyOf = (node) => {
    const key = resolve(node);
    if (key && !isScalar(key)) fail('complexKey', key);
    if (typeof key?.value === 'string') return JSON.stringify(key.value);
    return JSON.stringify(key?.source || String(key?.value ?? null));
  };

  // Chaves próprias prevalecem sobre as mescladas; entre as mescladas, vale a primeira.
  const entries = (map, depth = 0) => {
    if (depth > MAX_DEPTH) fail('circular', map);
    const own = new Map();
    const merged = new Map();
    for (const { key, value } of map.items) {
      if (--budget.left < 0) fail('tooBig');
      const source = resolve(value);
      const sources = isSeq(source) ? source.items.map(resolve) : [source];
      if (isScalar(key) && key.type === 'PLAIN' && key.value === '<<' && sources.every(isMap)) {
        for (const item of sources) {
          for (const [name, entry] of entries(item, depth + 1)) if (!merged.has(name)) merged.set(name, entry);
        }
      } else {
        const name = keyOf(key);
        if (own.has(name)) fail('duplicateKey', key);
        own.set(name, value);
      }
    }
    for (const [name, entry] of merged) if (!own.has(name)) own.set(name, entry);
    return own;
  };

  const write = (raw) => {
    const node = resolve(raw);
    if (!isMap(node) && !isSeq(node)) return push(scalar(node));
    if (open.has(node)) fail('circular', raw);
    if (open.size >= MAX_DEPTH) fail('tooDeep', node);
    open.add(node);
    if (isMap(node)) {
      push('{');
      let first = true;
      for (const [name, value] of entries(node)) {
        if (!first) push(',');
        first = false;
        push(name);
        push(':');
        write(value);
      }
      push('}');
    } else {
      push('[');
      node.items.forEach((item, i) => {
        if (i) push(',');
        write(item);
      });
      push(']');
    }
    open.delete(node);
  };
  write(doc.contents);
}

function printYaml(docs, indent) {
  return docs
    .map((doc, i) => {
      if (i > 0) doc.directives.docStart = true;
      const text = doc.toString({ indent, lineWidth: 0, flowCollectionPadding: false });
      // Um documento com diretivas (%YAML) só pode vir depois do fim explícito (...) do anterior.
      return i < docs.length - 1 && docs[i + 1].directives.yaml.explicit && !/\n\.\.\.\n$/.test(text)
        ? `${text}...\n`
        : text;
    })
    .join('');
}

/** Escreve tokens JSON em outro formato. */
function printTokens(tokens, target, { indent, delimiter, neutralize }, warnings) {
  if (target === 'yaml') return jsonToYaml(tokens, indent);
  if (target !== 'csv') return printJson(tokens, target === 'compact' ? 0 : indent);
  const { rows, warnings: lost } = tokensToRows(tokens);
  const { output, formulas } = writeCsv(rows, { delimiter, neutralize });
  warnings.push(...lost);
  if (formulas) warnings.push(neutralize ? 'neutralized' : 'formulas');
  return output;
}

/**
 * Formata ou converte um texto.
 * - from: 'auto', 'json', 'yaml' ou 'csv'
 * - to: 'same', 'json', 'compact', 'yaml' ou 'csv'
 * - header e numbers: leitura de CSV; delimiter e neutralize: escrita de CSV (ver csv.js)
 * Devolve { output, from, warnings } ou lança FormatError. Os avisos são chaves de messages.warnings em src/i18n.js.
 */
export function convert(input, { from = 'auto', to = 'same', indent = 2, header = true, numbers = false, delimiter = ',', neutralize = true } = {}) {
  if (input.length > MAX_LENGTH) throw new FormatError('tooLong');
  const text = input.replace(/^\ufeff/, '');
  if (!text.trim()) return { output: '', from: null, warnings: [] };

  const source = from === 'auto' ? detectFormat(text) : from;
  const target = to === 'same' ? source : to;
  const warnings = [];
  const options = { indent, delimiter, neutralize };

  if (source === 'csv') {
    const csv = parseCsv(text);
    if (target === 'csv') {
      const { output, formulas } = writeCsv(csv.rows, { delimiter: to === 'same' ? csv.delimiter : delimiter, neutralize });
      if (csv.rows.some((row) => row.length !== csv.rows[0].length)) warnings.push('columns');
      if (formulas) warnings.push(neutralize ? 'neutralized' : 'formulas');
      return { output, from: source, warnings };
    }
    const { tokens, warnings: changed } = rowsToTokens(csv.rows, { header, numbers });
    warnings.push(...changed);
    return { output: printTokens(tokens, target, options, warnings), from: source, warnings };
  }

  if (source === 'json') {
    const { tokens, depth, duplicate } = tokenizeJson(text);
    if (target !== 'compact' && depth > MAX_DEPTH) throw new FormatError('tooDeep');
    if (duplicate) {
      if (target === 'yaml' || target === 'csv') throw new FormatError('duplicateKey', duplicate);
      warnings.push('duplicateKey');
    }
    return { output: printTokens(tokens, target, options, warnings), from: source, warnings };
  }

  const docs = parseYaml(text);
  if (!docs.length) return { output: target === 'yaml' ? text : '', from: source, warnings };
  try {
    if (target === 'yaml') return { output: printYaml(docs, indent), from: source, warnings };

    const budget = { left: MAX_OUTPUT };
    const tokens = docs.length > 1 ? ['['] : [];
    docs.forEach((doc, i) => {
      if (i) tokens.push(',');
      yamlToTokens(doc, text, budget, tokens);
    });
    if (docs.length > 1) {
      tokens.push(']');
      warnings.push('documents');
    }
    if (hasComments(docs)) warnings.push('comments');
    if (docs.some((doc) => doc.warnings.length)) warnings.push('tags');
    return { output: printTokens(tokens, target, options, warnings), from: source, warnings };
  } catch (error) {
    if (error instanceof RangeError) throw new FormatError('tooDeep');
    throw error;
  }
}
