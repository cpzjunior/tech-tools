// Leitura, explicação e comparação de expressões cron em quatro sistemas com regras diferentes.
// Fontes: crontab(5) e código do cronie (linux); guia do EventBridge (aws); CronExpression (quartz);
// NCrontab, usado pelo Azure Functions (azure).
// Não depende da página: funciona em navegadores e no Node.js.

import { instantsAt, localToInstant, offsetAt } from './dates.js';
import { FormatError } from './json.js';

const DAY = 86_400_000;
const MAX_DAYS = 366 * 40; // 29/02 em um dia da semana fixo pode levar 40 anos para se repetir
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const FULL_MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const FULL_WEEKDAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

const LIMITS = { second: [0, 59], minute: [0, 59], hour: [0, 23], dom: [1, 31], month: [1, 12], dow: [0, 6], year: [1970, 2199] };

/**
 * Regras de cada sistema.
 * - fields: campos, na ordem; optional: pode faltar no fim (year) ou no começo (second)
 * - sunday: número do domingo; question: um dos campos de dia precisa ser ?
 * - wrap: aceita intervalos que dão a volta, como FRI-MON; special: L, W e #
 * - bareStep: aceita "5/15", de 5 até o fim, de 15 em 15
 */
export const SYSTEMS = {
  linux: { fields: ['minute', 'hour', 'dom', 'month', 'dow'], sunday: 0, example: '30 9 * * MON-FRI' },
  aws: {
    fields: ['minute', 'hour', 'dom', 'month', 'dow', 'year'],
    sunday: 1, question: true, special: true, bareStep: true, wrap: true, example: '30 9 ? * MON-FRI *',
  },
  quartz: {
    fields: ['second', 'minute', 'hour', 'dom', 'month', 'dow', 'year'], optional: 'year', lastYear: 2099,
    sunday: 1, question: true, special: true, bareStep: true, wrap: true, example: '0 30 9 ? * MON-FRI',
  },
  azure: {
    fields: ['second', 'minute', 'hour', 'dom', 'month', 'dow'], optional: 'second',
    sunday: 0, bareStep: true, example: '0 30 9 * * MON-FRI',
  },
};

const SHORTCUTS = {
  '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *', '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *',
};

const span = (from, to, step = 1) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const isFull = (field) => !field.special && field.full;

class CronError extends FormatError {
  constructor(code, details = {}) {
    super(code);
    Object.assign(this, { details });
  }
}

function readNumber(text, name, system) {
  const rules = SYSTEMS[system];
  const names = name === 'month' ? [MONTHS, FULL_MONTHS] : name === 'dow' ? [WEEKDAYS, FULL_WEEKDAYS] : null;
  if (names && /^[a-z]{3,}$/i.test(text)) {
    const upper = text.toUpperCase();
    // Só o NCrontab aceita nomes completos.
    const index = system === 'azure' ? names[1].findIndex((full) => full.startsWith(upper)) : names[0].indexOf(upper);
    if (index < 0) return null;
    return name === 'month' ? index + 1 : index + rules.sunday;
  }
  return /^\d{1,4}$/.test(text) ? Number(text) : null;
}

/** Lê um campo. Dias da semana saem sempre de 0 (domingo) a 6. */
function readField(text, name, system) {
  const rules = SYSTEMS[system];
  let [low, high] = LIMITS[name];
  if (name === 'dow') [low, high] = system === 'linux' ? [0, 7] : [rules.sunday, rules.sunday + 6];
  if (name === 'year') high = rules.lastYear ?? high;
  const fail = (token = text) => {
    throw new CronError('field', { field: name, token, low, high });
  };
  const number = (token) => {
    const value = readNumber(token, name, system);
    return value === null || value < low || value > high ? fail(token) : value;
  };
  const weekday = (value) => (value - rules.sunday + 7) % 7;
  const field = { text, star: text.startsWith('*') || text === '?', values: [], full: false, special: null };

  if (text === '?') {
    if (!rules.question || (name !== 'dom' && name !== 'dow')) fail();
    return { ...field, question: true, values: span(...LIMITS[name]), full: true };
  }
  if (rules.special && name === 'dom' && /[LW]/i.test(text)) {
    const last = /^L(?:-(\d{1,2}))?(W?)$/i.exec(text);
    const nearest = /^(\d{1,2})W$/i.exec(text);
    if (last && Number(last[1] ?? 0) <= 30) field.special = { type: 'last', offset: Number(last[1] ?? 0), weekday: Boolean(last[2]) };
    else if (nearest) field.special = { type: 'nearest', day: number(nearest[1]) };
    else fail();
    return field;
  }
  if (rules.special && name === 'dow' && /#|L$/i.test(text)) {
    const nth = /^(\w+)#([1-5])$/.exec(text);
    const last = /^(\w+)L$/i.exec(text);
    if (nth) field.special = { type: 'nth', day: weekday(number(nth[1])), n: Number(nth[2]) };
    else if (/^L$/i.test(text)) field.values = [6]; // sozinho, é só o último dia da semana: sábado
    else if (last) field.special = { type: 'lastOf', day: weekday(number(last[1])) };
    else fail();
    return field;
  }

  const values = new Set();
  for (const part of text.split(',')) {
    const match = /^(\*|(\w+)(?:-(\w+))?)(?:\/(\d+))?$/.exec(part);
    if (!match) fail(part);
    const [, base, first, second, stepText] = match;
    const step = stepText === undefined ? 1 : Number(stepText);
    if (step < 1 || (system === 'quartz' && step > high) || (system === 'aws' && name === 'dow' && stepText !== undefined)) fail(part);
    // O Quartz não mistura nomes e números em um intervalo, e ignora o passo depois de um nome.
    const named = [first, second].filter((token) => /^[a-z]/i.test(token ?? '')).length;
    if (system === 'quartz' && named && (stepText !== undefined || (second !== undefined && named === 1))) fail(part);
    let from = low;
    let to = high;
    if (base !== '*') {
      from = number(first);
      if (second !== undefined) {
        to = number(second);
        // No cronie, SAT-SUN vale como 6-7. O NCrontab troca os extremos: FRI-MON vira MON-FRI.
        if (from > to && system === 'linux' && name === 'dow' && to === 0) to = 7;
        else if (from > to && system === 'azure') [from, to] = [to, from];
      } else if (stepText === undefined) to = from;
      else if (!rules.bareStep) fail(part);
    }
    if (from > to) {
      if (!rules.wrap || name === 'year') fail(part);
      const size = high - low + 1;
      for (const value of span(from, to + size, step)) values.add(value > high ? value - size : value);
    } else for (const value of span(from, to, step)) values.add(value);
  }
  field.values = [...new Set([...values].map((value) => (name === 'dow' ? weekday(value) : value)))].sort((a, b) => a - b);
  field.full = field.values.length === LIMITS[name][1] - LIMITS[name][0] + 1 || (name === 'year' && text === '*');
  return field;
}

/**
 * Lê uma expressão conforme as regras de um sistema.
 * Devolve { system, expression, fields, rule, warnings }: rule é 'or' quando basta o dia do mês OU o da semana coincidir.
 * Lança erros com `code` e `details`: 'empty', 'fields', 'field', 'question', 'twoQuestions', 'reboot', 'random' ou 'interval'.
 */
export function parseCron(input, system) {
  const rules = SYSTEMS[system];
  const warnings = [];
  let text = input.trim().replace(/^(["'])(.*)\1$/, '$2').trim();
  if (!text) throw new CronError('empty');
  if (text.length > 500) throw new CronError('fields', { expected: rules.fields.length, found: text.split(/\s+/).length });

  if (system === 'aws') {
    if (/^(rate|at)\(.*\)$/i.test(text)) throw new CronError('interval');
    text = text.replace(/^cron\((.*)\)$/i, '$1').trim();
  }
  if (system === 'azure' && /^(\d+\.)?\d+(:\d+){2,3}$/.test(text)) throw new CronError('interval');

  let tokens = text.split(/\s+/);
  if (system === 'linux') {
    const shortcut = tokens[0].toLowerCase();
    if (shortcut === '@reboot') throw new CronError('reboot');
    if (Object.hasOwn(SHORTCUTS, shortcut)) tokens = [...SHORTCUTS[shortcut].split(' '), ...tokens.slice(1)];
    // Linha completa do crontab: o que vem depois do quinto campo é o comando, se não parecer mais um campo.
    if (tokens.length > 5 && !/^(?:[\d*?LW#,/-]+|(?:[A-Z]{3}[,-]?)+)$/i.test(tokens[5])) {
      tokens = tokens.slice(0, 5);
      warnings.push('command');
    }
    if (tokens.slice(0, 5).some((token) => token.includes('~'))) throw new CronError('random');
  }

  let names = rules.fields;
  if (rules.optional && tokens.length === names.length - 1) names = names.filter((name) => name !== rules.optional);
  if (tokens.length !== names.length) {
    throw new CronError('fields', { expected: rules.optional ? `${rules.fields.length - 1}–${rules.fields.length}` : rules.fields.length, found: tokens.length });
  }

  const fields = Object.fromEntries(names.map((name, i) => [name, readField(tokens[i], name, system)]));
  fields.second ??= { text: '0', values: [0], full: false, special: null };
  fields.year ??= { text: '*', values: span(...LIMITS.year), full: true, special: null };

  const { dom, dow } = fields;
  if (rules.question) {
    if (dom.question && dow.question) throw new CronError('twoQuestions');
    if (!dom.question && !dow.question) throw new CronError('question');
  }
  if (system === 'aws' && (/^L[-W]/i.test(dom.text) || names.some((name) => /\w-\w/.test(fields[name].text) && wraps(fields[name].text, name)))) {
    warnings.push('undocumented');
  }
  // Com * no começo de um dos campos de dia, inclusive em */2, o cron do Linux exige os dois.
  const rule = system === 'linux' && !dom.star && !dow.star ? 'or' : 'and';
  return { system, expression: tokens.join(' '), fields, rule, warnings };
}

const wraps = (text, name) =>
  text.split(',').some((part) => {
    const [from, to] = part.split('/')[0].split('-').map((token) => readNumber(token, name, 'aws'));
    return to !== undefined && from > to;
  });

const weekdayOf = (days) => (((days + 4) % 7) + 7) % 7;
const daysInMonth = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Dia útil mais próximo, sem sair do mês. */
function nearestWeekday(day, firstWeekday, last) {
  const weekday = (firstWeekday + day - 1) % 7;
  if (weekday === 6) return day > 1 ? day - 1 : day + 2;
  if (weekday === 0) return day < last ? day + 1 : day - 2;
  return day;
}

function matchesDay({ fields: { dom, dow }, rule }, date) {
  const { day, last, weekday, firstWeekday } = date;
  const inMonth = () => {
    const { special } = dom;
    if (!special) return dom.values.includes(day);
    if (special.type === 'nearest') return special.day <= last && day === nearestWeekday(special.day, firstWeekday, last);
    const target = last - special.offset;
    return target >= 1 && day === (special.weekday ? nearestWeekday(target, firstWeekday, last) : target);
  };
  const inWeek = () => {
    const { special } = dow;
    if (!special) return dow.values.includes(weekday);
    if (special.day !== weekday) return false;
    return special.type === 'nth' ? Math.ceil(day / 7) === special.n : day + 7 > last;
  };
  return rule === 'or' ? inMonth() || inWeek() : inMonth() && inWeek();
}

/**
 * Próximas execuções a partir de um instante (ms), no fuso do agendador.
 * Devolve [{ ms, note }]. note: 'gap' (hora pulada pelo horário de verão) ou 'overlap' (hora repetida), quando o
 * comportamento depende do sistema. Na AWS ele é documentado: pula a primeira e usa a segunda ocorrência da outra.
 */
export function nextRuns(cron, { zone = 'UTC', from = Date.now(), count = 10 } = {}) {
  const { second, minute, hour, month, year } = cron.fields;
  const runs = [];
  const start = Math.floor((from + offsetAt(zone, from)) / DAY) - 1;
  const lastYear = year.full ? Infinity : year.values.at(-1);

  for (let days = start; days < start + MAX_DAYS && runs.length < count; days++) {
    const date = new Date(days * DAY);
    const [y, m, day] = [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
    if (y > lastYear) break;
    if (!month.values.includes(m) || !(year.full || year.values.includes(y))) {
      days += daysInMonth(y, m) - day; // pula o resto do mês
      continue;
    }
    const weekday = weekdayOf(days);
    if (!matchesDay(cron, { day, weekday, last: daysInMonth(y, m), firstWeekday: weekdayOf(days - day + 1) })) continue;

    // Sem mudança de horário no dia, basta somar a diferença para o UTC.
    const offset = offsetAt(zone, days * DAY - DAY / 2);
    const plain = offset === offsetAt(zone, days * DAY + 1.5 * DAY);
    const today = [];
    for (const h of hour.values) {
      for (const min of minute.values) {
        for (const s of second.values) {
          const local = days * DAY + ((h * 60 + min) * 60 + s) * 1000;
          if (plain) today.push({ ms: local - offset, note: null });
          else if (cron.system === 'aws') today.push(...instantsAt(local, zone).slice(-1).map((ms) => ({ ms, note: null })));
          else if (hour.full) today.push(...instantsAt(local, zone).map((ms) => ({ ms, note: null })));
          else today.push(localToInstant(local, zone));
        }
      }
    }
    runs.push(...today.filter(({ ms }) => ms > from).sort((a, b) => a.ms - b.ms));
  }
  return runs.slice(0, count);
}

/** Identifica o significado da expressão: duas com a mesma chave rodam sempre nos mesmos horários. */
export function meaningOf({ fields, rule }) {
  const { dom, dow } = fields;
  const part = (field) => (isFull(field) ? '*' : JSON.stringify(field.special ?? field.values));
  // Com um dos campos de dia livre, a regra "e" ou "ou" só importa se o "ou" liberar todos os dias.
  const free = rule === 'or' ? isFull(dom) || isFull(dow) : false;
  const days = free ? '*' : [part(dom), part(dow), isFull(dom) || isFull(dow) ? '' : rule].join();
  return [...['second', 'minute', 'hour', 'month', 'year'].map((name) => part(fields[name])), days].join(' ');
}

/** Escreve valores da forma mais curta: *, de n em n, intervalos ou lista. */
function writeValues(values, low, high, name = String) {
  if (values.length === high - low + 1) return '*';
  const step = values[1] - values[0];
  if (values.length > 2 && step > 1 && values[0] === low && values.at(-1) + step > high && values.every((value, i) => value === low + i * step)) {
    return `*/${step}`;
  }
  const parts = [];
  for (let i = 0; i < values.length; i++) {
    const first = i;
    while (values[i + 1] === values[i] + 1) i++;
    if (i - first >= 2) parts.push(`${name(values[first])}-${name(values[i])}`);
    else parts.push(...values.slice(first, i + 1).map(name));
  }
  return parts.join();
}

/** Reescreve a expressão para outro sistema, ou devolve null se ele não conseguir representá-la. */
export function convertCron(cron, system) {
  const rules = SYSTEMS[system];
  const write = (name, field) => {
    const { special } = field;
    if (special) {
      if (!rules.special) return null;
      if (special.type === 'last') return `L${special.offset ? `-${special.offset}` : ''}${special.weekday ? 'W' : ''}`;
      if (special.type === 'nearest') return `${special.day}W`;
      const day = special.day + rules.sunday;
      return special.type === 'nth' ? `${day}#${special.n}` : `${day}L`;
    }
    if (field.full) return '*';
    // Nomes evitam a diferença de numeração. Passos ficam de fora: a AWS não os aceita nos dias da semana.
    if (name === 'dow') return writeValues(field.values, 0, Infinity, (value) => WEEKDAYS[value]);
    return writeValues(field.values, ...LIMITS[name]);
  };
  const parts = Object.fromEntries(Object.entries(cron.fields).map(([name, field]) => [name, write(name, field)]));
  if (rules.question) {
    if (parts.dow === '*') parts.dow = '?';
    else if (parts.dom === '*') parts.dom = '?';
  }
  const names = system === 'quartz' && cron.fields.year.full ? rules.fields.filter((name) => name !== 'year') : rules.fields;
  if (names.some((name) => parts[name] === null)) return null;
  const text = names.map((name) => parts[name]).join(' ');
  try {
    return meaningOf(parseCron(text, system)) === meaningOf(cron) ? text : null;
  } catch {
    return null;
  }
}

/**
 * Compara o mesmo texto nos outros sistemas. Recebe também o texto, porque ele pode ser inválido no sistema escolhido.
 * Devolve [{ system, status, equivalent }]: status é 'same', 'different' ou 'invalid'.
 */
export function compareSystems(input, system) {
  const read = (name) => {
    try {
      return parseCron(input, name);
    } catch {
      return null;
    }
  };
  const chosen = read(system);
  return Object.keys(SYSTEMS)
    .filter((name) => name !== system)
    .map((name) => {
      const other = read(name);
      let status = 'invalid';
      if (other) status = chosen && meaningOf(other) === meaningOf(chosen) ? 'same' : chosen ? 'different' : 'valid';
      return { system: name, status, equivalent: chosen && convertCron(chosen, name) };
    });
}
