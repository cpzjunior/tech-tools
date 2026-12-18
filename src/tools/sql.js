// Formatação de SQL. Só muda espaços, quebras de linha e, se pedido, a caixa das palavras-chave.
// Não valida a consulta: um comando com erro de digitação pode ser formatado normalmente.

import { formatDialect, mysql, plsql, postgresql, sql, sqlite, transactsql } from 'sql-formatter';
import { FormatError } from './json.js';

export const MAX_LENGTH = 100_000;
export const DIALECTS = { sql, transactsql, postgresql, mysql, sqlite, plsql };

// Compara ignorando espaços e caixa, as únicas mudanças permitidas.
const essence = (text) => text.replace(/\s+/g, '').toLowerCase();

/**
 * Formata um ou mais comandos SQL.
 * - dialect: uma chave de DIALECTS
 * - keywordCase: 'preserve', 'upper' ou 'lower'
 */
export function formatSql(text, { dialect = 'sql', keywordCase = 'preserve', indent = 2 } = {}) {
  if (text.length > MAX_LENGTH) throw new FormatError('tooLong');
  if (!text.trim()) return '';
  if (!Object.hasOwn(DIALECTS, dialect)) throw new RangeError(`Unsupported dialect: ${dialect}`);

  let output;
  try {
    output = formatDialect(text, {
      dialect: DIALECTS[dialect],
      keywordCase,
      dataTypeCase: keywordCase,
      tabWidth: indent,
    });
  } catch (error) {
    const [, line, column] = /at line (\d+) column (\d+)/.exec(error.message) ?? [];
    throw new FormatError('syntax', line ? { line: Number(line), column: Number(column) } : undefined);
  }
  if (essence(output) !== essence(text)) throw new FormatError('changed');
  return output;
}
