import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_LENGTH, canonicalJson, compareTexts, compareWords, foldRows, matchItems, toUnified } from '../src/tools/diff.js';

const summary = (left, right, options) => {
  const { added, removed, changed } = compareTexts(left, right, options);
  return [added, removed, changed];
};
const types = (left, right, options) => compareTexts(left, right, options).rows.map((row) => row.type[0]).join('');

function randomizer(seed) {
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  return (max) => Math.floor(next() * max);
}

test('pares iguais: em ordem, corretos e no maior número possível', () => {
  const random = randomizer(3);
  const longest = (a, b) => {
    const table = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) table[i][j] = a[i - 1] === b[j - 1] ? table[i - 1][j - 1] + 1 : Math.max(table[i - 1][j], table[i][j - 1]);
    }
    return table[a.length][b.length];
  };
  for (let round = 0; round < 4000; round++) {
    const list = () => Array.from({ length: random(14) }, () => 'abcd'[random(4)]);
    const [a, b] = [list(), list()];
    const pairs = matchItems(a, b);
    let [i, j] = [-1, -1];
    for (const [x, y] of pairs) {
      assert.ok(x > i && y > j && a[x] === b[y], `${a} ${b}`);
      [i, j] = [x, y];
    }
    assert.equal(pairs.length, longest(a, b), `${a} ${b}`);
  }
});

test('as linhas do resultado reconstroem os dois textos', () => {
  const random = randomizer(8);
  for (let round = 0; round < 1000; round++) {
    const text = () => Array.from({ length: random(12) }, () => ['', 'a b', 'a c', 'x', 'longa linha um', 'longa linha dois'][random(6)]).join('\n');
    const [left, right] = [text(), text()];
    const { rows } = compareTexts(left, right);
    const side = (name) => rows.filter((row) => row[name]).map((row) => row[name].text).join('\n');
    assert.equal(side('left'), left.replace(/\n$/, ''));
    assert.equal(side('right'), right.replace(/\n$/, ''));
    for (const row of rows) for (const name of ['left', 'right']) if (row[name]?.parts) assert.equal(row[name].parts.map((p) => p.text).join(''), row[name].text);
  }
});

test('linhas mudadas, removidas e adicionadas', () => {
  assert.equal(types('um\ndois\ntres', 'um\ntres\nquatro'), 'srsa');
  assert.equal(types('porta: 80\nhost: a', 'porta: 81\nhost: a'), 'cs');
  assert.deepEqual(summary('a\nb', 'a\r\nb\r\n'), [0, 0, 0]);
  assert.deepEqual(summary('', 'a'), [1, 0, 0]);
  assert.deepEqual(summary('', ''), [0, 0, 0]);
  const [row] = compareTexts('limite = 10 MB', 'limite = 20 MB').rows;
  assert.deepEqual(row.right.parts, [{ text: 'limite = ', changed: false }, { text: '20', changed: true }, { text: ' MB', changed: false }]);
});

test('opções', () => {
  assert.deepEqual(summary('a  b ', 'a b'), [0, 0, 1]);
  assert.deepEqual(summary('a  b ', 'a b', { ignoreSpace: true }), [0, 0, 0]);
  assert.deepEqual(summary('Ação', 'AÇÃO', { ignoreCase: true }), [0, 0, 0]);
  assert.deepEqual(summary('a\n\n \nb', 'a\nb', { ignoreEmpty: true }), [0, 0, 0]);
  assert.equal(compareTexts('a\n\nb', 'a\nb', { ignoreEmpty: true }).rows[1].left.number, 3);
  assert.deepEqual(compareWords('a  x', 'a y', { ignoreSpace: true }).left, [{ text: 'a  ', changed: false }, { text: 'x', changed: true }]);
});

test('JSON: ignora formatação e ordem das chaves, mantém os números', () => {
  assert.deepEqual(summary('{"b":1,"a":[1,{"d":2,"c":3}]}', '{ "a": [1, {"c":3, "d":2}],\n"b": 1 }', { json: true }), [0, 0, 0]);
  assert.deepEqual(summary('[1,2]', '[2,1]', { json: true }), [1, 1, 0]);
  assert.equal(types('[1,2]', '[1,2,3]', { json: true }), 'sssas');
  assert.deepEqual(summary('{"a":1.0}', '{"a":1.00}', { json: true }), [0, 0, 1]);
  assert.equal(canonicalJson('{"b":12345678901234567890,"a":{},"B":[]}'), '{\n  "B": [],\n  "a": {},\n  "b": 12345678901234567890\n}');
  assert.throws(() => compareTexts('{}', '{\n"a":}', { json: true }), { code: 'syntax', side: 'right', line: 2, column: 5 });
});

test('blocos e formato unificado', () => {
  const left = Array.from({ length: 20 }, (_, i) => `linha ${i + 1}`);
  const right = left.with(9, 'outra coisa');
  right.push('fim');
  const { rows } = compareTexts(left.join('\n'), right.join('\n'));
  assert.deepEqual(foldRows(rows, 1).map((block) => block.hidden ?? block.rows.length), [8, 4, 8, 2]);
  assert.equal(toUnified(rows, 1), '--- a\n+++ b\n@@ -9,3 +9,3 @@\n linha 9\n-linha 10\n+outra coisa\n linha 11\n@@ -20 +20,2 @@\n linha 20\n+fim\n');
  assert.equal(toUnified(compareTexts('a', 'a').rows), '');
  assert.equal(toUnified(compareTexts('', 'a').rows), '--- a\n+++ b\n@@ -0,0 +1 @@\n+a\n');
});

test('limites e textos grandes', () => {
  assert.throws(() => compareTexts('a'.repeat(MAX_LENGTH + 1), ''), { code: 'tooLong' });
  const many = (prefix) => Array.from({ length: 12_000 }, (_, i) => `${prefix}${i}`).join('\n');
  const start = performance.now();
  assert.equal(compareTexts(many('a'), many('b')).rows.length > 0, true);
  const shuffled = Array.from({ length: 12_000 }, (_, i) => `x${(i * 7919) % 12_000}`).join('\n');
  compareTexts(many('x'), shuffled);
  assert.ok(performance.now() - start < 15_000);
});
