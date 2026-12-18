// Operações sobre texto e listas, aplicadas em sequência. Uma lista é um texto com um item por linha.
// Não depende da página: funciona em navegadores e no Node.js.

import { FormatError } from './json.js';

export const MAX_LENGTH = 500_000;
const MAX_OUTPUT = 5_000_000;

const guard = (size) => {
  if (size > MAX_OUTPUT) throw new FormatError('tooBig');
};
const totalLength = (lines) => lines.reduce((sum, line) => sum + line.length + 1, 0);

/** Divide em linhas. A quebra no final do texto não conta como uma linha vazia a mais. */
export const toLines = (text) => (text ? text.replace(/(?:\r\n|[\r\n])$/, '').split(/\r\n|[\r\n]/) : []);

/** Interpreta \n, \t e \\ em um campo de uma linha só. */
export const unescape = (text) => text.replace(/\\([nt\\])/g, (_, char) => ({ n: '\n', t: '\t', '\\': '\\' })[char]);

const fold = (ignoreCase) => (ignoreCase ? (line) => line.toLowerCase() : (line) => line);
const capitalize = (word) => word.replace(/\p{L}/u, (letter) => letter.toUpperCase());

/** Separa palavras em qualquer estilo: "texto comum", snake_case, camelCase ou XMLHttp. */
export const splitWords = (text) =>
  text
    .replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];

const joinWords = (separator, change) => (line) => splitWords(line).map((word, i) => change(word.toLowerCase(), i)).join(separator);

const CASES = {
  upper: (line) => line.toUpperCase(),
  lower: (line) => line.toLowerCase(),
  title: (line) => line.toLowerCase().replace(/[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}]+)*/gu, capitalize),
  sentence: (line) => line.toLowerCase().replace(/(^|[.!?…]\s+)([^\p{L}\p{N}]{0,3})(\p{L})/gu, (_, start, marks, letter) => start + marks + letter.toUpperCase()),
  camel: joinWords('', (word, i) => (i ? capitalize(word) : word)),
  pascal: joinWords('', capitalize),
  snake: joinWords('_', (word) => word),
  kebab: joinWords('-', (word) => word),
  constant: joinWords('_', (word) => word.toUpperCase()),
};

const QUOTES = {
  sql: (line) => `'${line.replaceAll("'", "''")}'`,
  json: (line) => JSON.stringify(line),
  csv: (line) => `"${line.replaceAll('"', '""')}"`,
};

function shuffle(lines) {
  const out = [...lines];
  const random = new Uint32Array(1);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor((crypto.getRandomValues(random)[0] / 2 ** 32) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function unique(lines, key) {
  const seen = new Set();
  return lines.filter((line) => {
    const id = key(line);
    return !seen.has(id) && seen.add(id);
  });
}

function replace(text, find, replacement, ignoreCase) {
  if (!find) return text;
  const pattern = new RegExp(find.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&'), ignoreCase ? 'giu' : 'gu');
  let matches = 0;
  for (const _ of text.matchAll(pattern)) matches++;
  guard(text.length + matches * replacement.length);
  return text.replace(pattern, () => replacement);
}

/**
 * Operações disponíveis, na ordem em que aparecem na página.
 * - params: lista de valores (o primeiro é o padrão), texto, número ou false (caixa de seleção)
 * - run: recebe as linhas, os parâmetros e { second, lang }; devolve as novas linhas
 */
export const OPERATIONS = {
  sort: {
    group: 'lines',
    params: { order: ['asc', 'desc', 'shortest', 'longest', 'reverse', 'shuffle'] },
    run(lines, { order }, { lang }) {
      if (order === 'reverse') return lines.toReversed();
      if (order === 'shuffle') return shuffle(lines);
      if (order === 'shortest') return lines.toSorted((a, b) => a.length - b.length);
      if (order === 'longest') return lines.toSorted((a, b) => b.length - a.length);
      const { compare } = new Intl.Collator(lang, { numeric: true }); // item 2 antes de item 10
      return lines.toSorted(order === 'desc' ? (a, b) => compare(b, a) : compare);
    },
  },
  unique: {
    group: 'lines',
    params: { ignoreCase: false },
    run: (lines, { ignoreCase }) => unique(lines, fold(ignoreCase)),
  },
  removeEmpty: { group: 'lines', params: {}, run: (lines) => lines.filter((line) => line.trim()) },
  trim: {
    group: 'lines',
    params: { spaces: ['ends', 'all'] },
    run: (lines, { spaces }) => lines.map((line) => (spaces === 'all' ? line.trim().replace(/\s+/g, ' ') : line.trim())),
  },
  filter: {
    group: 'lines',
    params: { action: ['keep', 'remove'], contains: '', ignoreCase: true },
    run(lines, { action, contains, ignoreCase }) {
      if (!contains) return lines;
      const key = fold(ignoreCase);
      const wanted = key(contains);
      return lines.filter((line) => key(line).includes(wanted) === (action === 'keep'));
    },
  },
  number: {
    group: 'lines',
    params: { start: 1, after: '. ' },
    run: (lines, { start, after }) => {
      guard(totalLength(lines) + lines.length * (after.length + 16));
      const first = Math.trunc(Number(start)) || 0;
      return lines.map((line, i) => `${first + i}${unescape(after)}${line}`);
    },
  },
  count: {
    group: 'lines',
    params: {},
    run(lines) {
      const counts = new Map();
      for (const line of lines) counts.set(line, (counts.get(line) ?? 0) + 1);
      return [...counts].sort((a, b) => b[1] - a[1]).map(([line, count]) => `${count}\t${line}`);
    },
  },
  split: {
    group: 'format',
    params: { delimiter: ',' },
    run(lines, { delimiter }) {
      const separator = unescape(delimiter);
      return separator ? lines.flatMap((line) => line.split(separator)) : lines;
    },
  },
  join: {
    group: 'format',
    params: { delimiter: ', ' },
    run(lines, { delimiter }) {
      const separator = unescape(delimiter);
      guard(totalLength(lines) + lines.length * separator.length);
      return lines.length ? lines.join(separator).split('\n') : lines;
    },
  },
  quote: {
    group: 'format',
    params: { quotes: ['sql', 'json', 'csv'] },
    run: (lines, { quotes }) => lines.map(QUOTES[quotes]),
  },
  wrap: {
    group: 'format',
    params: { prefix: '', suffix: '' },
    run(lines, { prefix, suffix }) {
      const [before, after] = [unescape(prefix), unescape(suffix)];
      guard(totalLength(lines) + lines.length * (before.length + after.length));
      return lines.flatMap((line) => `${before}${line}${after}`.split('\n'));
    },
  },
  case: {
    group: 'text',
    params: { style: ['upper', 'lower', 'title', 'sentence', 'camel', 'pascal', 'snake', 'kebab', 'constant'] },
    run: (lines, { style }) => lines.map(CASES[style]),
  },
  removeAccents: {
    group: 'text',
    params: {},
    // Só em letras latinas: em outros alfabetos, o sinal muda a letra.
    run: (lines) => lines.map((line) => line.normalize('NFD').replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFC')),
  },
  replace: {
    group: 'text',
    params: { find: '', replacement: '', ignoreCase: false },
    run: (lines, { find, replacement, ignoreCase }) =>
      lines.length ? replace(lines.join('\n'), unescape(find), unescape(replacement), ignoreCase).split('\n') : lines,
  },
  compare: {
    group: 'lists',
    params: { show: ['both', 'onlyFirst', 'onlySecond', 'either'], ignoreCase: false },
    // Ignora linhas vazias, repetidas e espaços nas pontas.
    run(lines, { show, ignoreCase }, { second }) {
      const normalize = fold(ignoreCase);
      const key = (line) => normalize(line.trim());
      const filled = (list) => unique(list.filter((line) => line.trim()), key);
      const [a, b] = [filled(lines), filled(toLines(second))];
      if (show === 'either') return unique([...a, ...b], key);
      const other = new Set((show === 'onlySecond' ? a : b).map(key));
      return (show === 'onlySecond' ? b : a).filter((line) => other.has(key(line)) === (show === 'both'));
    },
  },
};

/** Sequências prontas para tarefas comuns. */
export const PRESETS = {
  clean: [{ id: 'trim' }, { id: 'removeEmpty' }, { id: 'unique' }, { id: 'sort' }],
  sqlIn: [
    { id: 'trim' },
    { id: 'removeEmpty' },
    { id: 'unique' },
    { id: 'quote' },
    { id: 'join' },
    { id: 'wrap', params: { prefix: 'IN (', suffix: ')' } },
  ],
};

/** Valores iniciais dos parâmetros de uma operação. */
export const defaultParams = (id) =>
  Object.fromEntries(Object.entries(OPERATIONS[id].params).map(([name, value]) => [name, Array.isArray(value) ? value[0] : value]));

/** Aplica as etapas ao texto, na ordem. Cada etapa é { id, params }; parâmetros ausentes usam o padrão. */
export function applySteps(text, steps, { second = '', lang = 'en' } = {}) {
  if (text.length > MAX_LENGTH || second.length > MAX_LENGTH) throw new FormatError('tooLong');
  if (!steps.length) return text;
  let lines = toLines(text);
  for (const { id, params } of steps) {
    lines = OPERATIONS[id].run(lines, { ...defaultParams(id), ...params }, { second, lang });
  }
  const output = lines.join('\n');
  guard(output.length);
  return output;
}

/** Conta linhas, palavras e caracteres. */
export function measure(text) {
  let characters = 0;
  for (const _ of text) characters++;
  return {
    lines: toLines(text).length,
    words: text.match(/[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu)?.length ?? 0,
    characters,
  };
}
