import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_LENGTH, OPERATIONS, PRESETS, applySteps, measure, splitWords, unescape } from '../src/tools/text.js';

const run = (text, id, params, options) => applySteps(text, [{ id, params }], { lang: 'pt-BR', ...options });

test('ordenar', () => {
  assert.equal(run('item 10\nitem 2\nÉgua\nárvore\nZebra', 'sort'), 'árvore\nÉgua\nitem 2\nitem 10\nZebra');
  assert.equal(run('a\nc\nb', 'sort', { order: 'desc' }), 'c\nb\na');
  assert.equal(run('aaa\nb\ncc', 'sort', { order: 'shortest' }), 'b\ncc\naaa');
  assert.equal(run('b\naaa\ncc', 'sort', { order: 'longest' }), 'aaa\ncc\nb');
  assert.equal(run('a\nc\nb', 'sort', { order: 'reverse' }), 'b\nc\na');
  const list = Array.from({ length: 50 }, (_, i) => String(i)).join('\n');
  assert.equal(applySteps(list, [{ id: 'sort', params: { order: 'shuffle' } }, { id: 'sort' }]), list);
});

test('linhas', () => {
  assert.equal(run('a\nA\na\n', 'unique'), 'a\nA');
  assert.equal(run('a\nA\na', 'unique', { ignoreCase: true }), 'a');
  assert.equal(run('a\n \n\nb', 'removeEmpty'), 'a\nb');
  assert.equal(run('  a   b \r\nc', 'trim'), 'a   b\nc');
  assert.equal(run('  a \t  b ', 'trim', { spaces: 'all' }), 'a b');
  assert.equal(run('Erro 1\nok\nerro 2', 'filter', { contains: 'ERRO' }), 'Erro 1\nerro 2');
  assert.equal(run('Erro 1\nok', 'filter', { contains: 'Erro', action: 'remove' }), 'ok');
  assert.equal(run('a\nb', 'filter'), 'a\nb');
  assert.equal(run('a\nb', 'number', { start: '9', after: ')\\t' }), '9)\ta\n10)\tb');
  assert.equal(run('b\na\nb', 'count'), '2\tb\n1\ta');
});

test('formato', () => {
  assert.equal(run('a;b\nc', 'split', { delimiter: ';' }), 'a\nb\nc');
  assert.equal(run('a\tb', 'split', { delimiter: '\\t' }), 'a\nb');
  assert.equal(run('a\nb', 'join'), 'a, b');
  assert.equal(run('a\nb', 'join', { delimiter: ',\\n' }), 'a,\nb');
  assert.equal(run("d'água", 'quote'), "'d''água'");
  assert.equal(run('a "b" \\', 'quote', { quotes: 'json' }), '"a \\"b\\" \\\\"');
  assert.equal(run('a "b"', 'quote', { quotes: 'csv' }), '"a ""b"""');
  assert.equal(run('a\nb', 'wrap', { prefix: '<li>', suffix: '</li>' }), '<li>a</li>\n<li>b</li>');
});

test('maiúsculas, minúsculas e identificadores', () => {
  const cases = {
    upper: 'OLÁ, MUNDO XMLHTTP',
    lower: 'olá, mundo xmlhttp',
    title: 'Olá, Mundo Xmlhttp',
    sentence: 'Olá, mundo xmlhttp',
    camel: 'oláMundoXmlHttp',
    pascal: 'OláMundoXmlHttp',
    snake: 'olá_mundo_xml_http',
    kebab: 'olá-mundo-xml-http',
    constant: 'OLÁ_MUNDO_XML_HTTP',
  };
  assert.deepEqual(Object.keys(cases), OPERATIONS.case.params.style);
  for (const [style, expected] of Object.entries(cases)) assert.equal(run('olá, Mundo XMLHttp', 'case', { style }), expected);
  assert.equal(run("it's d'água. ok? ¿sim", 'case', { style: 'sentence' }), "It's d'água. Ok? ¿Sim");
  assert.equal(run("it's ok", 'case', { style: 'title' }), "It's Ok");
  assert.deepEqual(splitWords('user_id userId2Name HTTPServer'), ['user', 'id', 'user', 'Id2', 'Name', 'HTTP', 'Server']);
});

test('remover acentos só muda letras latinas', () => {
  assert.equal(run('Ação ñ İ й हिन्दी 한국', 'removeAccents'), 'Acao n I й हिन्दी 한국');
});

test('substituir trata tudo como texto comum', () => {
  assert.equal(run('a.b.c $1', 'replace', { find: '.', replacement: '$&' }), 'a$&b$&c $1');
  assert.equal(run('a\nb', 'replace', { find: '\\n', replacement: '-' }), 'a-b');
  assert.equal(run('a-b', 'replace', { find: '-', replacement: '\\n' }), 'a\nb');
  assert.equal(run('Ação AÇÃO', 'replace', { find: 'ação', replacement: 'x', ignoreCase: true }), 'x x');
  assert.equal(run('a', 'replace', { find: '', replacement: 'x' }), 'a');
  for (const char of '\\^$.*+?()[]{}|/-#&~ 😀') {
    assert.equal(run(`a${char}b`, 'replace', { find: char === '\\' ? '\\\\' : char, replacement: '_' }), 'a_b', char);
  }
  assert.equal(unescape('\\\\n \\n \\x'), '\\n \n \\x');
});

test('comparar listas', () => {
  const compare = (show, ignoreCase) => run('a\nb\nb \n\nC', 'compare', { show, ignoreCase }, { second: 'b\r\nc\nd\n' });
  assert.equal(compare('both'), 'b');
  assert.equal(compare('both', true), 'b\nC');
  assert.equal(compare('onlyFirst'), 'a\nC');
  assert.equal(compare('onlySecond'), 'c\nd');
  assert.equal(compare('either', true), 'a\nb\nC\nd');
});

test('etapas em sequência', () => {
  assert.equal(applySteps(" maçã\nbanana\n\nmaçã\nd'água\n", PRESETS.sqlIn), "IN ('maçã', 'banana', 'd''água')");
  assert.equal(applySteps('b \n\na\nb', PRESETS.clean), 'a\nb');
  assert.equal(applySteps('a\r\nb\n', []), 'a\r\nb\n');
});

test('entrada vazia não gera resultado', () => {
  for (const id of Object.keys(OPERATIONS)) assert.equal(run('', id), '', id);
});

test('limites', () => {
  const code = (fn) => {
    try {
      fn();
    } catch (error) {
      return error.code;
    }
    return null;
  };
  const big = 'a\n'.repeat(MAX_LENGTH / 2);
  const long = 'x'.repeat(1000);
  assert.equal(code(() => run(`${big}a`, 'trim')), 'tooLong');
  assert.equal(code(() => run('a', 'compare', {}, { second: `${big}a` })), 'tooLong');
  assert.equal(code(() => run(big, 'replace', { find: 'a', replacement: long })), 'tooBig');
  assert.equal(code(() => run(big, 'wrap', { prefix: long })), 'tooBig');
  assert.equal(code(() => run(big, 'join', { delimiter: long })), 'tooBig');
  assert.equal(code(() => run(big, 'number', { after: long })), 'tooBig');
});

test('contagem', () => {
  assert.deepEqual(measure("Olá, d'água 😀\nguarda-chuva 2\n"), { lines: 2, words: 4, characters: 29 });
  assert.deepEqual(measure(''), { lines: 0, words: 0, characters: 0 });
});
