import test from 'node:test';
import assert from 'node:assert/strict';
import { detectDelimiter, isFormula, looksLikeCsv, parseCsv, writeCsv } from '../src/tools/csv.js';
import { convert, detectFormat } from '../src/tools/json-yaml.js';

const to = (target, text, options) => convert(text, { to: target, ...options });
const failure = (text, options) => {
  try {
    convert(text, options);
  } catch (error) {
    return [error.code, error.line, error.column];
  }
  return null;
};

test('leitura: aspas, quebras de linha, células vazias e delimitadores', () => {
  assert.deepEqual(parseCsv('a,b\r\n"1,5","x ""y""\nz"\r\n,\r\n\r\n').rows, [['a', 'b'], ['1,5', 'x "y"\nz'], ['', '']]);
  assert.deepEqual(parseCsv('a;b\n1,5;2').rows, [['a', 'b'], ['1,5', '2']]);
  assert.deepEqual(parseCsv('sep=;\na;b\n1;2').rows, [['a', 'b'], ['1', '2']]);
  assert.equal(detectDelimiter('a\tb,c\n1\t2'), '\t');
  assert.deepEqual(failure('a,b\n1,"x', { from: 'csv' }), ['quote', 2, 3]);
  assert.deepEqual(failure('a,b\n"x"y,2', { from: 'csv' }), ['quote', 2, 4]);
});

test('detecção não confunde YAML, JSON e texto', () => {
  assert.equal(detectFormat('nome,idade\nAna,30'), 'csv');
  assert.equal(detectFormat('nome;nota\nAna;7,5\n\n'), 'csv');
  for (const text of ['a: 1, 2\nb: 3, 4', '- a, b\n- c, d', '# x, y\na: 1', 'frase com, vírgula', 'on: [push, pull]\njobs: {a, b}', 'a, b\nc']) {
    assert.equal(detectFormat(text), 'yaml', text);
  }
  assert.equal(detectFormat('[1,\n2]'), 'json');
  assert.equal(looksLikeCsv('x'.repeat(50_000)), false);
});

test('CSV → JSON: tudo é texto por padrão', () => {
  const text = 'cpf,valor,cep\n01234567890,1.50,01310-100';
  assert.equal(to('compact', text).output, '[{"cpf":"01234567890","valor":"1.50","cep":"01310-100"}]');
  assert.equal(to('compact', text, { numbers: true }).output, '[{"cpf":"01234567890","valor":1.50,"cep":"01310-100"}]');
  assert.equal(to('compact', 'a,b\n1,2', { header: false }).output, '[["a","b"],["1","2"]]');
});

test('números: só converte o que não perde nada', () => {
  const cells = ['0', '-1', '10', '1.50', '123456789012345', '007', '-0', '+5', '1e5', '1.', '.5', '1234567890123456', '1,5', ' 1', ''];
  const { output } = to('compact', `n,x\n${cells.map((cell) => `"${cell}",`).join('\n')}`, { numbers: true });
  assert.deepEqual(output.match(/"n":("[^"]*"|[^,]*)/g).map((item) => item.slice(4)), ['0', '-1', '10', '1.50', '123456789012345', ...cells.slice(5).map((cell) => `"${cell}"`)]);
});

test('colunas repetidas, vazias ou a mais', () => {
  assert.deepEqual(to('compact', 'a,a,\n1,2,3'), { output: '[{"a":"1","a_2":"2","column_3":"3"}]', from: 'csv', warnings: ['renamed'] });
  assert.deepEqual(to('compact', 'a,b\n1\n1,2,3', { from: 'csv' }), { output: '[{"a":"1","b":"","column_3":""},{"a":"1","b":"2","column_3":"3"}]', from: 'csv', warnings: ['columns'] });
  assert.equal(to('compact', '__proto__,b\n1,2').output, '[{"__proto__":"1","b":"2"}]');
});

test('JSON e YAML → CSV', () => {
  const text = '[{"id":12345678901234567890,"n":"a;b","e":{"rua":"x","n":1.0}},{"id":2,"tags":["a",1],"v":null,"ok":true}]';
  assert.deepEqual(to('csv', text, { delimiter: ';' }), {
    output: 'id;n;e.rua;e.n;tags;v;ok\n12345678901234567890;"a;b";x;1.0;;;\n2;;;;"[""a"",1]";;true',
    from: 'json',
    warnings: ['nested'],
  });
  assert.equal(to('csv', '- {a: 1, b: x}\n- {a: 2}').output, 'a,b\n1,x\n2,');
  assert.equal(to('csv', '{"a":1,"b":2}').output, 'a,b\n1,2');
  assert.equal(to('csv', '[[1,"x"],[2,"y"]]').output, '1,x\n2,y');
  assert.equal(to('csv', '["a","b"]').output, 'a\nb');
  assert.equal(to('csv', '[]').output, '');
  assert.equal(failure('[{"a":1},2]', { to: 'csv' })[0], 'mixed');
});

test('fórmulas são neutralizadas por padrão', () => {
  for (const text of ['=1+1', '=HYPERLINK("http://x")', '+cmd|x', '-cmd', '@SUM(A1)', '\t=1', ' =1', '＝1', '-1+cmd|x']) assert.equal(isFormula(text), true, text);
  for (const text of ['-5', '+55 (11) 1234-5678', '-1.234,56', 'a=1', '', 'x@y.com', '5-3']) assert.equal(isFormula(text), false, text);
  const text = '[{"a":"=1+1","b":"-5"}]';
  assert.deepEqual(to('csv', text), { output: "a,b\n'=1+1,-5", from: 'json', warnings: ['neutralized'] });
  assert.deepEqual(to('csv', text, { neutralize: false }), { output: 'a,b\n=1+1,-5', from: 'json', warnings: ['formulas'] });
  assert.deepEqual(to('same', 'a;b\n@x;1'), { output: "a;b\n'@x;1", from: 'csv', warnings: ['neutralized'] });
});

test('escrever e ler devolve as mesmas células', () => {
  let seed = 5;
  const random = (max) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * max);
  const values = ['', 'a', '"', '""', 'a,b', 'a;b', 'a\tb', 'l1\nl2', 'l1\r\nl2', ' x ', '=1', "'", '007', 'ção 😀', ','];
  for (let round = 0; round < 3000; round++) {
    const width = 2 + random(4);
    const rows = Array.from({ length: 2 + random(4) }, () => Array.from({ length: width }, () => values[random(values.length)]));
    const delimiter = [',', ';', '\t'][random(3)];
    const { output } = writeCsv(rows, { delimiter, neutralize: false });
    assert.deepEqual(parseCsv(`sep=${delimiter}\n${output}`).rows, rows, output);
  }
});
