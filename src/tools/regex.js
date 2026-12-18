// Teste e explicação de expressões regulares do JavaScript.
// runRegex pode demorar indefinidamente com certas expressões: a página o executa em um Worker e o interrompe.

import { RegExpParser } from '@eslint-community/regexpp';
import { FormatError } from './json.js';

export const FLAGS = ['g', 'i', 'm', 's', 'u', 'v', 'y'];
export const MAX_LENGTH = 200_000;
export const MAX_MATCHES = 1000;
const MAX_OUTPUT = 1_000_000;

// Sintaxe de outras linguagens que o JavaScript recusa ou interpreta de outra forma.
const FOREIGN = /\(\?[imnsx-]+\)|\(\?>|\(\?P[<=>]|\(\?#|\(\?\(|\\[AZzGhRK]|[*+?}]\+|\[\[:\w+:\]\]/;

const parser = new RegExpParser();
const parse = (pattern, flags) =>
  parser.parsePattern(pattern, 0, pattern.length, { unicode: flags.includes('u'), unicodeSets: flags.includes('v') });

/**
 * Confere a expressão. Lança FormatError com `code` e `column` (a partir de 1):
 * 'flags' (u e v juntas), 'foreign' (sintaxe de outra linguagem) ou 'pattern'.
 */
export function checkPattern(pattern, flags = '') {
  if (flags.includes('u') && flags.includes('v')) throw new FormatError('flags');
  try {
    new RegExp(pattern, flags);
  } catch {
    let column;
    try {
      parse(pattern, flags);
    } catch (error) {
      column = error.index + 1;
    }
    throw new FormatError(FOREIGN.test(pattern) ? 'foreign' : 'pattern', column && { line: 1, column });
  }
}

/** Indica sintaxe aceita pelo JavaScript, mas com outro sentido em .NET, PCRE ou Python, como \A e \Z. */
export const hasForeignSyntax = (pattern) => FOREIGN.test(pattern.replace(/\\\\/g, ''));

/**
 * Executa a expressão. Devolve { total, matches, output }:
 * matches tem até MAX_MATCHES itens { index, text, groups: [{ name, text }] }; output é o texto substituído ou null.
 */
export function runRegex({ pattern, flags = '', text, replacement = null }) {
  if (text.length > MAX_LENGTH) throw new FormatError('tooLong');
  const regex = new RegExp(pattern, flags);
  const matches = [];
  let total = 0;
  let size = text.length;
  const names = [];
  if (pattern.includes('(?<')) {
    for (const group of groupsOf(parse(pattern, flags))) names.push(group.name);
  }

  const record = (match) => {
    total++;
    size += replacement?.length ?? 0;
    if (matches.length >= MAX_MATCHES) return;
    matches.push({
      index: match.index,
      text: match[0],
      groups: match.slice(1).map((value, i) => ({ name: names[i] ?? null, text: value ?? null })),
    });
  };

  if (flags.includes('g')) for (const match of text.matchAll(regex)) record(match);
  else {
    const match = regex.exec(text);
    if (match) record(match);
  }

  let output = null;
  if (replacement !== null) {
    if (size > MAX_OUTPUT) throw new FormatError('tooBig');
    regex.lastIndex = 0;
    output = text.replace(regex, replacement);
    if (output.length > MAX_OUTPUT) throw new FormatError('tooBig');
  }
  return { total, matches, output };
}

/** Divide o texto em trechos { text, match }, em que match é o número do resultado (a partir de 1) ou 0. */
export function splitByMatches(text, matches) {
  const parts = [];
  let at = 0;
  matches.forEach(({ index, text: found }, i) => {
    if (index > at) parts.push({ text: text.slice(at, index), match: 0 });
    parts.push({ text: found, match: i + 1 });
    at = index + found.length;
  });
  if (at < text.length) parts.push({ text: text.slice(at), match: 0 });
  return parts;
}

function* groupsOf(node) {
  if (node.type === 'CapturingGroup') yield node;
  for (const child of node.alternatives ?? node.elements ?? (node.element ? [node.element] : [])) yield* groupsOf(child);
}

const CHARACTER_SETS = { digit: 'digit', space: 'space', word: 'wordChar' };
const capital = (code) => `not${code[0].toUpperCase()}${code.slice(1)}`;
const negated = (node, code) => (node.negate ? capital(code) : code);

function repeatOf({ min, max, greedy }) {
  let code = 'between';
  if (min === max) code = 'exactly';
  else if (max === Infinity) code = min === 0 ? 'zeroOrMore' : min === 1 ? 'oneOrMore' : 'atLeast';
  else if (min === 0 && max === 1) code = 'optional';
  return { code, min, max, lazy: !greedy };
}

/**
 * Explica a expressão como uma árvore de { code, raw, values, repeat, items, children }.
 * - code: chave do texto em src/i18n.js (tools.regex.messages.explain)
 * - items: conteúdo de uma classe, como em [a-z_]; children: conteúdo de um grupo
 */
export function explainRegex(pattern, flags = '') {
  const tree = parse(pattern, flags);
  const numbers = new Map([...groupsOf(tree)].map((group, i) => [group, i + 1]));

  const describe = (node) => {
    const { raw } = node;
    const is = (code, values = {}, rest = {}) => ({ code, raw, values, ...rest });
    switch (node.type) {
      case 'Character':
        return is('text', { text: raw });
      case 'CharacterSet':
        if (node.kind === 'any') return is(flags.includes('s') ? 'anyWithBreaks' : 'any');
        if (node.kind === 'property') return is(negated(node, 'property'), { name: raw.slice(3, -1) });
        return is(negated(node, CHARACTER_SETS[node.kind]));
      case 'CharacterClass':
        return is(negated(node, 'class'), {}, { items: node.elements.map(describe) });
      case 'CharacterClassRange':
        return is('range', { from: node.min.raw, to: node.max.raw });
      case 'Assertion':
        if (node.kind === 'start' || node.kind === 'end') return is(flags.includes('m') ? `${node.kind}Line` : node.kind);
        if (node.kind === 'word') return is(negated(node, 'boundary'));
        return is(negated(node, node.kind), {}, { children: alternatives(node) });
      case 'Backreference':
        return is('backreference', { name: String(node.ref) });
      case 'CapturingGroup':
        return is(node.name ? 'named' : 'group', { number: numbers.get(node), name: node.name }, { children: alternatives(node) });
      case 'Group':
        return is(node.modifiers ? 'modifiers' : 'nonCapturing', { name: node.modifiers?.raw }, { children: alternatives(node) });
      case 'Quantifier':
        return { ...describe(node.element), raw, repeat: repeatOf(node) };
      default:
        return is('other'); // operações entre conjuntos da flag v
    }
  };

  const sequence = ({ elements }) => {
    const out = [];
    for (const element of elements) {
      const previous = out.at(-1);
      // Letras seguidas viram um texto só.
      if (element.type === 'Character' && previous?.code === 'text' && !previous.repeat) {
        previous.raw += element.raw;
        previous.values.text = previous.raw;
      } else out.push(describe(element));
    }
    return out;
  };

  const alternatives = (node) =>
    node.alternatives.length === 1
      ? sequence(node.alternatives[0])
      : node.alternatives.map((option, i) => ({ code: 'option', raw: option.raw, values: { number: i + 1 }, children: sequence(option) }));

  return alternatives(tree);
}
