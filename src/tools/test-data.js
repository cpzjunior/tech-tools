// Pessoas e empresas brasileiras fictícias, e validação de CPF e CNPJ (numérico e alfanumérico).
// Não depende da página: funciona em navegadores e no Node.js.

import { FormatError } from './json.js';

export const MAX_COUNT = 1000;
const MAX_LENGTH = 200_000;

// "Teste" faz parte de todo nome gerado, de propósito: ninguém deve confundir estes dados com reais.
const MARK = 'Teste';
const FIRST_NAMES = 'Ana Antônio Beatriz Bruno Camila Carlos Cecília Daniel Débora Eduardo Elisa Fábio Fernanda Gabriel Helena Igor Inês João José Júlia Laura Lucas Luíza Márcia Marcos Maria Miguel Natália Otávio Patrícia Paulo Rafael Renata Rodrigo Sílvia Sofia Tiago Valéria Vicente Vitória'.split(' ');
const LAST_NAMES = 'Almeida Alves Araújo Barbosa Cardoso Carvalho Castro Costa Dias Fernandes Ferreira Gomes Gonçalves Lima Lopes Martins Melo Mendes Moreira Nascimento Nunes Oliveira Pereira Pinto Ramos Ribeiro Rocha Rodrigues Santos Silva Soares Souza Teixeira Vieira'.split(' ');
const BUSINESSES = ['Academia', 'Auto Peças', 'Clínica', 'Comércio', 'Construtora', 'Consultoria', 'Distribuidora', 'Editora', 'Escola', 'Farmácia', 'Gráfica', 'Hotel', 'Indústria', 'Livraria', 'Mercado', 'Oficina', 'Padaria', 'Papelaria', 'Restaurante', 'Tecnologia', 'Transportadora'];
const BRANDS = ['Amostra', 'Exemplo', 'Fictícia', 'Imaginária', 'Modelo', 'Simulada'];
const COMPANY_TYPES = ['Ltda.', 'S.A.'];

// Sem vogais, para não formar palavras.
const LETTERS = 'BCDFGHJKLMNPQRSTVWXYZ';
const DIGITS = '0123456789';

function randomInt(max) {
  const limit = Math.floor(2 ** 32 / max) * max;
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer);
  while (buffer[0] >= limit);
  return buffer[0] % max;
}
const pick = (list) => list[randomInt(list.length)];
const randomChars = (alphabet, length) => Array.from({ length }, () => pick(alphabet)).join('');
const isRepeated = (text) => /^(.)\1*$/.test(text);

// Módulo 11: cada caractere vale seu código ASCII menos 48 (0 a 9 para dígitos, 17 a 42 para letras).
function checkDigit(text, weights) {
  const sum = [...text].reduce((total, char, i) => total + (char.charCodeAt(0) - 48) * weights[i], 0);
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

/** Calcula os dois dígitos de um CPF a partir dos 9 primeiros. */
export function cpfDigits(base) {
  const first = checkDigit(base, [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  return `${first}${checkDigit(base + first, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2])}`;
}

/** Calcula os dois dígitos de um CNPJ, numérico ou alfanumérico, a partir das 12 primeiras posições. */
export function cnpjDigits(base) {
  const first = checkDigit(base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return `${first}${checkDigit(base + first, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])}`;
}

export const formatCpf = (cpf) => cpf.replace(/^(.{3})(.{3})(.{3})(.{2})$/, '$1.$2.$3-$4');
export const formatCnpj = (cnpj) => cnpj.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5');

export function generateCpf() {
  let base;
  do base = randomChars(DIGITS, 9);
  while (isRepeated(base));
  return base + cpfDigits(base);
}

/**
 * - alphanumeric: usa letras e números na raiz (formato em vigor desde julho de 2026)
 * - branch: '9999' para filial, que quase nenhuma empresa real usa, ou '0001' para matriz
 */
export function generateCnpj({ alphanumeric = false, branch = '9999' } = {}) {
  let root;
  do root = randomChars(alphanumeric ? DIGITS + LETTERS : DIGITS, 8);
  while (isRepeated(root) || /[A-Z]/.test(root) !== alphanumeric);
  return root + branch + cnpjDigits(root + branch);
}

/** Gera registros fictícios: { nome, cpf } ou { razaoSocial, cnpj }, sem pontuação nos números. */
export function generateRecords({ kind = 'person', count = 1, ...cnpjOptions } = {}) {
  const total = Math.min(Math.max(Math.trunc(Number(count)) || 1, 1), MAX_COUNT);
  return Array.from({ length: total }, () =>
    kind === 'person'
      ? { nome: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)} ${MARK}`, cpf: generateCpf() }
      : { razaoSocial: `${pick(BUSINESSES)} ${pick(BRANDS)} ${MARK} ${pick(COMPANY_TYPES)}`, cnpj: generateCnpj(cnpjOptions) }
  );
}

/** Escreve os registros em 'text' (separado por tabulação), 'csv' ou 'json'. */
export function printRecords(records, { format = 'text', punctuation = true } = {}) {
  const rows = records.map((record) => ({
    ...record,
    ...(punctuation && record.cpf && { cpf: formatCpf(record.cpf) }),
    ...(punctuation && record.cnpj && { cnpj: formatCnpj(record.cnpj) }),
  }));
  if (format === 'json') return JSON.stringify(rows, null, 2);
  if (format === 'csv') return [Object.keys(rows[0]), ...rows.map(Object.values)].map((row) => row.join(',')).join('\n');
  return rows.map((row) => Object.values(row).join('\t')).join('\n');
}

/**
 * Confere o formato e os dígitos de um CPF ou CNPJ, com ou sem pontuação. Não consulta nenhum cadastro.
 * Devolve { type, status, expected }: status é 'ok', 'digits' (dígitos errados), 'repeated' ou 'format'.
 */
export function checkDocument(text) {
  const value = text.replace(/[\s.\-/]/g, '').toUpperCase();
  const type = /^\d{11}$/.test(value) ? 'CPF' : /^[\dA-Z]{12}\d{2}$/.test(value) ? 'CNPJ' : null;
  if (!type) return { type, status: 'format' };
  if (isRepeated(value)) return { type, status: 'repeated' };
  const expected = type === 'CPF' ? cpfDigits(value.slice(0, 9)) : cnpjDigits(value.slice(0, 12));
  return { type, status: value.endsWith(expected) ? 'ok' : 'digits', expected };
}

/** Confere um documento por linha, ignorando linhas vazias. Devolve [{ text, type, status, expected }]. */
export function checkDocuments(text) {
  if (text.length > MAX_LENGTH) throw new FormatError('tooLong');
  return text
    .split(/[\r\n;,\t]+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({ text: line, ...checkDocument(line) }));
}
