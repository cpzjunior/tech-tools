import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_COUNT, clampCount, createGuidV7, formatGuid, generateGuids } from '../src/tools/guid.js';

const pattern = (v) => new RegExp(`^[0-9a-f]{8}-[0-9a-f]{4}-${v}[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`);
const timeOf = (guid) => parseInt(guid.replaceAll('-', '').slice(0, 12), 16);

for (const version of [4, 7]) {
  test(`v${version}: formato, versão, variante e unicidade`, () => {
    const guids = generateGuids({ version, count: MAX_COUNT });
    assert.equal(guids.length, MAX_COUNT);
    for (const g of guids) assert.match(g, pattern(version));
    assert.equal(new Set(guids).size, MAX_COUNT);
  });
}

test('v7: registra o horário de criação', () => {
  const before = Date.now();
  const time = timeOf(createGuidV7()());
  assert.ok(time >= before && time <= Date.now());
});

test('v7: codifica o horário do exemplo da RFC 9562', () => {
  assert.ok(createGuidV7(() => 0x017f22e279b0)().startsWith('017f22e2-79b0-7'));
});

test('v7: mantém a ordem no mesmo milissegundo, mesmo ao esgotar o contador', () => {
  const next = createGuidV7(() => 1_700_000_000_000);
  const guids = Array.from({ length: 10_000 }, next);
  assert.deepEqual(guids, [...guids].sort());
  assert.equal(new Set(guids).size, guids.length);
  for (const g of guids) assert.match(g, pattern(7));
});

test('v7: mantém a ordem se o relógio voltar', () => {
  const times = [2000, 1000, 1500, 2001];
  const next = createGuidV7(() => times.shift());
  const guids = [next(), next(), next(), next()];
  assert.deepEqual(guids, [...guids].sort());
});

test('quantidade fica entre 1 e o máximo', () => {
  for (const [input, expected] of [['', 1], ['abc', 1], [-5, 1], [0, 1], [2.9, 2], ['10', 10], [5000, MAX_COUNT]]) {
    assert.equal(clampCount(input), expected);
  }
});

test('versão não suportada gera erro', () => {
  assert.throws(() => generateGuids({ version: 1 }), RangeError);
});

test('formatos', () => {
  const g = '017f22e2-79b0-7cc3-98c4-dc0c0c07398f';
  assert.equal(formatGuid(g), g);
  assert.equal(formatGuid(g, { uppercase: true }), '017F22E2-79B0-7CC3-98C4-DC0C0C07398F');
  assert.equal(formatGuid(g, { hyphens: false }), '017f22e279b07cc398c4dc0c0c07398f');
  assert.equal(formatGuid(g, { braces: true }), `{${g}}`);
  assert.equal(
    formatGuid(g, { uppercase: true, hyphens: false, braces: true }),
    '{017F22E279B07CC398C4DC0C0C07398F}'
  );
});
