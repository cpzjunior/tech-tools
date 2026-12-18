import test from 'node:test';
import assert from 'node:assert/strict';
import { DIALECTS, MAX_LENGTH, formatSql } from '../src/tools/sql.js';

const codeOf = (text, options) => {
  try {
    formatSql(text, options);
  } catch (error) {
    return [error.code, error.line, error.column];
  }
  return null;
};

test('formata uma consulta', () => {
  assert.equal(
    formatSql("select u.id,count(*) n from users u where u.name='a  b' group by u.id", { keywordCase: 'upper' }),
    "SELECT\n  u.id,\n  count(*) n\nFROM\n  users u\nWHERE\n  u.name = 'a  b'\nGROUP BY\n  u.id"
  );
  assert.equal(formatSql('select 1', { indent: 4 }), 'select\n    1');
  assert.equal(formatSql('SELECT 1', { keywordCase: 'lower' }), 'select\n  1');
});

test('preserva textos, comentários e identificadores em todos os dialetos', () => {
  const text = "select A, 'It''s  -- x' /* c  c */ from T -- fim  aqui\nwhere B = 'ção;' ; select 2";
  for (const dialect of Object.keys(DIALECTS)) {
    const output = formatSql(text, { dialect, keywordCase: 'upper' });
    for (const part of ["'It''s  -- x'", '/* c  c */', '-- fim  aqui\n', "'ção;'"]) assert.ok(output.includes(part), `${dialect}: ${part}`);
    assert.equal(formatSql(output, { dialect, keywordCase: 'upper' }), output);
  }
});

test('sintaxe própria de cada dialeto', () => {
  assert.match(formatSql('select top 10 [Order Id], @x from dbo.T with (nolock)', { dialect: 'transactsql' }), /\[Order Id\]/);
  assert.match(formatSql("select d->>'a' from t where s = $$ a  b $$ and x = $1", { dialect: 'postgresql' }), /\$\$ a {2}b \$\$/);
  assert.match(formatSql('select `a b` from t # fim', { dialect: 'mysql' }), /`a b`/);
  assert.match(formatSql("select q'[it's]' from dual where a = :b", { dialect: 'plsql' }), /q'\[it's\]'/);
});

test('erros', () => {
  assert.deepEqual(codeOf("select 'abc"), ['syntax', 1, 8]);
  assert.equal(codeOf('select (1')[0], 'syntax');
  assert.equal(codeOf(' '.repeat(MAX_LENGTH + 1))[0], 'tooLong');
  assert.throws(() => formatSql('select 1', { dialect: 'constructor' }), RangeError);
  assert.equal(formatSql(' \n'), '');
});
