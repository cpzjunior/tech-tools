import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_LENGTH, MAX_MATCHES, checkPattern, explainRegex, hasForeignSyntax, runRegex, splitByMatches } from '../src/tools/regex.js';

const failure = (fn) => {
  try {
    fn();
  } catch (error) {
    return [error.code, error.column];
  }
  return null;
};

test('resultados e grupos', () => {
  const { total, matches, output } = runRegex({ pattern: '(?<ano>\\d{4})-(\\d\\d)(x)?', flags: 'g', text: 'de 2026-12 a 2027-01', replacement: '$2/$<ano>' });
  assert.equal(total, 2);
  assert.deepEqual(matches[0], { index: 3, text: '2026-12', groups: [{ name: 'ano', text: '2026' }, { name: null, text: '12' }, { name: null, text: null }] });
  assert.equal(output, 'de 12/2026 a 01/2027');
});

test('sem a flag g, só o primeiro; vazios não travam', () => {
  assert.equal(runRegex({ pattern: 'a', text: 'aaa' }).total, 1);
  assert.equal(runRegex({ pattern: 'b', text: 'aaa' }).total, 0);
  assert.equal(runRegex({ pattern: '', flags: 'g', text: 'ab' }).total, 3);
  assert.equal(runRegex({ pattern: 'x*', flags: 'gu', text: '😀' }).total, 2);
  assert.equal(runRegex({ pattern: 'a', flags: 'y', text: 'ba', replacement: 'x' }).output, 'ba');
  assert.equal(runRegex({ pattern: 'a', text: 'a' }).output, null);
});

test('limites', () => {
  const many = runRegex({ pattern: '.', flags: 'g', text: 'a'.repeat(5000) });
  assert.deepEqual([many.total, many.matches.length], [5000, MAX_MATCHES]);
  assert.deepEqual(failure(() => runRegex({ pattern: 'a', text: 'a'.repeat(MAX_LENGTH + 1) })), ['tooLong', undefined]);
  assert.deepEqual(failure(() => runRegex({ pattern: 'a', flags: 'g', text: 'a'.repeat(5000), replacement: 'x'.repeat(1000) })), ['tooBig', undefined]);
});

test('trechos para destaque', () => {
  const text = 'a1b22';
  const parts = splitByMatches(text, runRegex({ pattern: '\\d+', flags: 'g', text }).matches);
  assert.deepEqual(parts, [{ text: 'a', match: 0 }, { text: '1', match: 1 }, { text: 'b', match: 0 }, { text: '22', match: 2 }]);
  assert.deepEqual(splitByMatches('ab', []), [{ text: 'ab', match: 0 }]);
});

test('erros na expressão', () => {
  assert.equal(failure(() => checkPattern('\\d+(a|b)', 'g')), null);
  assert.deepEqual(failure(() => checkPattern('abc(')), ['pattern', 5]);
  assert.deepEqual(failure(() => checkPattern('[z-a]')), ['pattern', 5]);
  assert.deepEqual(failure(() => checkPattern('a', 'uv')), ['flags', undefined]);
  for (const pattern of ['(?i)abc', '(?>a)', 'a++', '(?P<n>a)', '(?#x)']) assert.equal(failure(() => checkPattern(pattern))[0], 'foreign', pattern);
  assert.equal(hasForeignSyntax('\\Aabc\\Z'), true);
  assert.equal(hasForeignSyntax('\\Aabc'), true);
  assert.equal(hasForeignSyntax('\\\\Abc'), false);
  assert.equal(hasForeignSyntax('^a+?$'), false);
});

test('explicação', () => {
  const [start, year, text, quantified] = explainRegex('^(?<y>\\d{4})-ab(?:c|d)+?');
  assert.equal(start.code, 'start');
  assert.deepEqual([year.code, year.values.number, year.values.name], ['named', 1, 'y']);
  assert.deepEqual([year.children[0].code, year.children[0].repeat], ['digit', { code: 'exactly', min: 4, max: 4, lazy: false }]);
  assert.deepEqual([text.code, text.values.text], ['text', '-ab']);
  assert.deepEqual([quantified.code, quantified.repeat.code, quantified.repeat.lazy], ['nonCapturing', 'oneOrMore', true]);
  assert.deepEqual(quantified.children.map((c) => [c.code, c.children[0].values.text]), [['option', 'c'], ['option', 'd']]);

  const codes = (pattern, flags) => explainRegex(pattern, flags).map((node) => node.code);
  assert.deepEqual(codes('^.$\\b\\B\\D\\S\\W', 'ms'), ['startLine', 'anyWithBreaks', 'endLine', 'boundary', 'notBoundary', 'notDigit', 'notSpace', 'notWordChar']);
  assert.deepEqual(codes('(?=a)(?!a)(?<=a)(?<!a)'), ['lookahead', 'notLookahead', 'lookbehind', 'notLookbehind']);
  assert.deepEqual(codes('(a)\\1[^b-d]\\p{Lu}\\P{Lu}(?i:x)', 'u'), ['group', 'backreference', 'notClass', 'property', 'notProperty', 'modifiers']);
  assert.deepEqual(codes('[\\w--\\d]', 'v'), ['other']);
  assert.deepEqual(explainRegex('[a-z_]')[0].items.map((i) => i.code), ['range', 'text']);
  assert.deepEqual(['a?', 'a*', 'a+', 'a{2}', 'a{2,}', 'a{2,3}'].map((p) => explainRegex(p)[0].repeat.code), ['optional', 'zeroOrMore', 'oneOrMore', 'exactly', 'atLeast', 'between']);
  assert.deepEqual(explainRegex('abc*').map((n) => n.raw), ['ab', 'c*']);
});
