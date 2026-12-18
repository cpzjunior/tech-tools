import test from 'node:test';
import assert from 'node:assert/strict';
import { formatJson, tokenizeJson } from '../src/tools/json.js';
import { MAX_LENGTH, convert, detectFormat } from '../src/tools/json-yaml.js';

const to = (target, text, options) => convert(text, { to: target, ...options }).output;
const failure = (text, options) => {
  try {
    convert(text, options);
  } catch (error) {
    return [error.code, error.line, error.column];
  }
  return null;
};

// Gerador pseudoaleatório fixo: as falhas se repetem.
function randomizer(seed) {
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const pick = (list) => list[Math.floor(next() * list.length)];
  const strings = ['', 'a', 'no', 'on', 'null', '~', '1', '1.0', '0x1F', '1:30', '2026-01-01', ' x ', 'a: b', '# c', '- a', '<<', '*a', '&a', '!t',
    'l1\nl2', 'l1\n\n  l2\n', '\n', '\t', '"', "'", '\\', '---', '...', '{', '[', '%', '@', 'ção 😀', '\u202e', '\u0000', 'a '.repeat(80), '?', ':', '=', '|', '>'];
  const numbers = ['0', '-0', '1', '-12', '12345678901234567890', '1.0', '0.1234567890123456789', '1e400', '1E-7', '-2.50e+3'];
  const value = (depth) => {
    const kind = next();
    if (depth < 4 && kind < 0.25) return `[${Array.from({ length: next() * 4 }, () => value(depth + 1)).join(',')}]`;
    if (depth < 4 && kind < 0.55) {
      const keys = new Set(Array.from({ length: next() * 5 }, () => pick(strings)));
      return `{${[...keys].map((k) => `${JSON.stringify(k)}:${value(depth + 1)}`).join(',')}}`;
    }
    if (kind < 0.8) return JSON.stringify(pick(strings));
    return kind < 0.92 ? pick(numbers) : pick(['true', 'false', 'null']);
  };
  return { next, value };
}

test('valida JSON exatamente como JSON.parse', () => {
  const { next, value } = randomizer(7);
  const chars = '{}[],:"\\ \n\t01.eE+-truefalsn\u0001u';
  for (let i = 0; i < 20_000; i++) {
    let text = value(0);
    for (let n = Math.floor(next() * 3); n > 0; n--) {
      const at = Math.floor(next() * text.length);
      text = text.slice(0, at) + chars[Math.floor(next() * chars.length)] + text.slice(at + Math.floor(next() * 2));
    }
    const accepts = (fn) => {
      try {
        fn(text);
        return true;
      } catch {
        return false;
      }
    };
    assert.equal(accepts(tokenizeJson), accepts(JSON.parse), text);
  }
});

test('JSON → YAML → JSON devolve o mesmo conteúdo, com os mesmos números', () => {
  const { value } = randomizer(11);
  for (let i = 0; i < 3000; i++) {
    const json = value(0);
    for (const indent of [2, 4]) {
      const yaml = to('yaml', json, { from: 'json', indent });
      assert.equal(to('compact', yaml, { from: 'yaml' }), json, yaml);
      assert.equal(to('yaml', yaml, { from: 'yaml', indent }), yaml);
    }
  }
});

test('JSON: indenta e compacta sem alterar os valores', () => {
  const text = '{"id":12345678901234567890,"id2":1.0,"a":[],"b":{"c":[1,"x, {\\"y\\": 1}"]}}';
  assert.equal(
    to('same', text),
    '{\n  "id": 12345678901234567890,\n  "id2": 1.0,\n  "a": [],\n  "b": {\n    "c": [\n      1,\n      "x, {\\"y\\": 1}"\n    ]\n  }\n}'
  );
  assert.equal(to('json', '[1]', { indent: 4 }), '[\n    1\n]');
  assert.equal(to('compact', to('same', text)), text);
});

test('JSON: aponta linha e coluna do erro', () => {
  assert.deepEqual(failure('{\n  "a": 1,\n}'), ['syntax', 3, 1]);
  assert.deepEqual(failure("{'a': 1}"), ['syntax', 1, 2]);
  assert.deepEqual(failure('[1, 2'), ['unexpectedEnd', 1, 6]);
});

test('JSON: chave repetida gera aviso, ou erro ao converter para YAML', () => {
  const text = '{"a":1,\n"a":2}';
  assert.deepEqual(convert(text, { to: 'compact' }), { output: '{"a":1,"a":2}', from: 'json', warnings: ['duplicateKey'] });
  assert.deepEqual(failure(text, { to: 'yaml' }), ['duplicateKey', 2, 1]);
});

test('JSON → YAML: põe aspas em textos ambíguos', () => {
  assert.equal(to('yaml', '{"a":"no","on":"1","d":"2026-01-01"}'), 'a: "no"\n"on": "1"\nd: "2026-01-01"\n');
});

const YAML = `# topo
name: CI
on:   [push]   # gatilho
hex: 0x1F
float: 0.12345678901234567890
big: 1e400
no: no
single: 'x'
long: ${'palavra '.repeat(20)}fim
literal: |
  a
    b
folded: >
  uma
  linha
base: &b {k: 1}
ref:
    <<: *b
tag: !Ref Foo
list:
- a
# meio
-   b: 1
    c: 2
`;

test('YAML: formata mantendo comentários, números, aspas, âncoras e tags', () => {
  const output = to('same', YAML);
  assert.equal(
    output,
    YAML.replace('on:   [push]   #', 'on: [push] #')
      .replace('  uma\n  linha', '  uma linha')
      .replace('    <<', '  <<')
      .replace('- a\n# meio\n-   b: 1\n    c: 2', '  - a\n  # meio\n  - b: 1\n    c: 2')
  );
  assert.equal(to('same', output), output);
  assert.equal(to('compact', output, { from: 'yaml' }), to('compact', YAML, { from: 'yaml' }));
});

test('YAML → JSON: números', () => {
  assert.equal(
    to('compact', '[0x1F, 0o17, .5, +1.50, 5., 012, -0, 1e400, 12345678901234567890, 1_000]', { from: 'yaml' }),
    '[31,15,0.5,1.50,5,12,-0,1e400,12345678901234567890,"1_000"]'
  );
  assert.deepEqual(failure('a: 1\nb: .nan', { to: 'json' }), ['number', 2, 4]);
});

test('YAML → JSON: aliases, mesclagem e chaves', () => {
  assert.equal(to('compact', 'a: &a {x: 1, y: 2}\nb:\n  <<: *a\n  y: 3\nc: [*a]\n'), '{"a":{"x":1,"y":2},"b":{"y":3,"x":1},"c":[{"x":1,"y":2}]}');
  assert.equal(to('compact', 'x: &x {k: 1}\ny: &y {k: 2, z: 2}\nm: {<<: [*x, *y]}\n'), '{"x":{"k":1},"y":{"k":2,"z":2},"m":{"k":1,"z":2}}');
  assert.equal(to('compact', 'a: &n 1\nb: *n\nc: &n 2\nd: *n\n'), '{"a":1,"b":1,"c":2,"d":2}');
  assert.equal(to('compact', '1: a\ntrue: b\n"<<": c\n__proto__: d\n'), '{"1":"a","true":"b","<<":"c","__proto__":"d"}');
  assert.deepEqual(failure('1: a\n"1": b', { to: 'json' }), ['duplicateKey', 2, 1]);
  assert.deepEqual(failure('? [a]\n: 1', { to: 'json' }), ['complexKey', 1, 3]);
});

test('YAML → JSON: avisa o que se perde', () => {
  const warnings = (text) => convert(text, { to: 'json' }).warnings;
  assert.deepEqual(warnings('a: 1 # x'), ['comments']);
  assert.deepEqual(warnings('a: !Ref x'), ['tags']);
  assert.deepEqual(warnings('a: 1\n---\nb: 2'), ['documents']);
  assert.deepEqual(warnings('a: "# x"'), []);
  assert.equal(to('compact', 'a: 1\n---\nb: 2'), '[{"a":1},{"b":2}]');
});

test('YAML: vários documentos', () => {
  assert.equal(to('same', 'a:   1\n---\nb: 2\n'), 'a: 1\n---\nb: 2\n');
  const directives = '%YAML 1.1\n---\na: no\n...\n%YAML 1.2\n---\na: no\n';
  assert.equal(to('same', directives), directives);
  assert.equal(to('compact', directives), '[{"a":false},{"a":"no"}]');
});

test('YAML: aponta linha e coluna do erro', () => {
  assert.deepEqual(failure('a: 1\na: 2'), ['duplicateKey', 2, 1]);
  assert.deepEqual(failure('a:\n\tb: 1'), ['tab', 2, 1]);
  assert.deepEqual(failure('a: *x'), ['alias', 1, 4]);
  assert.equal(failure('a: "x')[0], 'syntax');
});

test('YAML malicioso é interrompido', () => {
  const list = (item) => Array(10).fill(item).join();
  let bomb = `a0: &a0 [${list('x')}]\n`;
  let merges = 'a0: &a0 {x: 1}\n';
  for (let i = 1; i < 30; i++) {
    bomb += `a${i}: &a${i} [${list(`*a${i - 1}`)}]\n`;
    merges += `a${i}: &a${i} {<<: [*a${i - 1}, *a${i - 1}, *a${i - 1}]}\n`;
  }
  assert.equal(failure(bomb, { to: 'json' })[0], 'tooBig');
  assert.equal(failure(merges, { to: 'json' })[0], 'tooBig');
  assert.equal(failure('a: &a [*a]', { to: 'json' })[0], 'circular');
  assert.equal(failure('a: &a {<<: *a}', { to: 'json' })[0], 'circular');
});

test('aninhamento e tamanho excessivos', () => {
  const nested = (n) => '['.repeat(n) + ']'.repeat(n);
  assert.equal(failure(nested(5000))[0], 'tooDeep');
  assert.equal(to('compact', nested(5000)), nested(5000));
  assert.equal(formatJson(nested(5000)), nested(5000));
  assert.ok(['tooDeep', 'syntax'].includes(failure(nested(100_000), { from: 'yaml', to: 'json' })[0]));
  assert.equal(failure(' '.repeat(MAX_LENGTH + 1))[0], 'tooLong');
});

test('detecção do formato e entradas vazias', () => {
  assert.equal(detectFormat(' {"a":1,}'), 'json');
  assert.equal(detectFormat('"a"'), 'json');
  assert.equal(detectFormat('a: 1'), 'yaml');
  assert.deepEqual(convert(' \n'), { output: '', from: null, warnings: [] });
  assert.equal(to('same', '\ufeff{}'), '{}');
  assert.equal(to('same', '# só comentário\n'), '# só comentário\n');
  assert.equal(to('json', '# só comentário\n'), '');
});
