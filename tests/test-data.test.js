import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_COUNT, checkDocument, checkDocuments, cnpjDigits, cpfDigits, generateRecords, printRecords } from '../src/tools/test-data.js';

test('dígitos de exemplos conhecidos', () => {
  assert.equal(cpfDigits('111444777'), '35');
  assert.equal(cpfDigits('123456789'), '09');
  assert.equal(cnpjDigits('112223330001'), '81');
  assert.equal(cnpjDigits('12ABC34501DE'), '35'); // exemplo da Receita Federal
  assert.equal(cnpjDigits('00000000E08G'), '12'); // primeiro CNPJ alfanumérico emitido
});

test('pessoas: sempre com Teste no nome e CPF correto', () => {
  const people = generateRecords({ count: MAX_COUNT });
  assert.equal(people.length, MAX_COUNT);
  for (const { nome, cpf } of people) {
    assert.match(nome, /^\p{L}+ \p{L}+ Teste$/u);
    assert.deepEqual(checkDocument(cpf).type + checkDocument(cpf).status, 'CPFok');
  }
});

test('empresas: numérico, alfanumérico, filial e matriz', () => {
  for (const alphanumeric of [false, true]) {
    for (const branch of ['0001', '9999']) {
      for (const { razaoSocial, cnpj } of generateRecords({ kind: 'company', count: 300, alphanumeric, branch })) {
        assert.match(razaoSocial, / Teste (Ltda\.|S\.A\.)$/);
        assert.equal(cnpj.slice(8, 12), branch);
        assert.equal(/[A-Z]/.test(cnpj), alphanumeric);
        assert.equal(checkDocument(cnpj).status, 'ok');
      }
    }
  }
});

test('quantidade', () => {
  for (const [count, expected] of [['', 1], [0, 1], ['3', 3], [9999, MAX_COUNT]]) assert.equal(generateRecords({ count }).length, expected);
});

test('saídas', () => {
  const people = [{ nome: 'Ana Lima Teste', cpf: '12345678909' }];
  assert.equal(printRecords(people), 'Ana Lima Teste\t123.456.789-09');
  assert.equal(printRecords(people, { format: 'csv', punctuation: false }), 'nome,cpf\nAna Lima Teste,12345678909');
  assert.deepEqual(JSON.parse(printRecords(people, { format: 'json' })), [{ nome: 'Ana Lima Teste', cpf: '123.456.789-09' }]);
  const companies = [{ razaoSocial: 'Padaria Modelo Teste S.A.', cnpj: '12ABC34501DE35' }];
  assert.equal(printRecords(companies, { format: 'csv' }), 'razaoSocial,cnpj\nPadaria Modelo Teste S.A.,12.ABC.345/01DE-35');
});

test('validação', () => {
  assert.deepEqual(checkDocument('123.456.789-00'), { type: 'CPF', status: 'digits', expected: '09' });
  assert.deepEqual(checkDocument('12.abc.345/01de-35'), { type: 'CNPJ', status: 'ok', expected: '35' });
  assert.equal(checkDocument('111.111.111-11').status, 'repeated');
  assert.equal(checkDocument('00.000.000/0000-00').status, 'repeated');
  for (const text of ['123', '1234567890A', '12ABC34501DE3X', 'ação']) assert.equal(checkDocument(text).status, 'format');
  assert.deepEqual(checkDocuments('12345678909\r\n\n 1 ').map((r) => [r.text, r.status]), [['12345678909', 'ok'], ['1', 'format']]);
});
