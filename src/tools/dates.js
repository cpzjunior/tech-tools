// Conversão de datas e timestamps, e cálculos com datas do calendário.
// Os instantes são guardados em nanossegundos (BigInt), para não perder precisão.
// Não depende da página: funciona em navegadores e no Node.js.

import { FormatError } from './json.js';

const DAY = 86_400_000;
const MAX_MS = 8_640_000_000_000_000n; // limite do Date do JavaScript
const UNITS = { s: 1_000_000_000n, ms: 1_000_000n, us: 1000n, ns: 1n };
const MAX_AMOUNT = 1_000_000;

const floorDiv = (a, b) => a / b - (a % b < 0n ? 1n : 0n);
const pad = (value, length = 2) => String(value).padStart(length, '0');
const invalid = () => new FormatError('date');

/** Dias desde 1970-01-01 de uma data do calendário. Lança erro se ela não existir, como 31/02. */
function dayNumber(year, month, day) {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) throw invalid();
  return date.getTime() / DAY;
}

const formatters = new Map();
/** Data e hora locais de um instante em um fuso. */
function partsIn(zone, ms) {
  if (!formatters.has(zone)) {
    formatters.set(
      zone,
      new Intl.DateTimeFormat('en-US', {
        timeZone: zone, calendar: 'gregory', numberingSystem: 'latn', hourCycle: 'h23', era: 'short',
        year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
      })
    );
  }
  const parts = Object.fromEntries(formatters.get(zone).formatToParts(ms).map(({ type, value }) => [type, value]));
  const year = parts.era.startsWith('B') ? 1 - Number(parts.year) : Number(parts.year);
  return { year, month: Number(parts.month), day: Number(parts.day), hour: Number(parts.hour), minute: Number(parts.minute), second: Number(parts.second) };
}

/** Diferença entre o fuso e o UTC, em milissegundos, em um instante. */
export function offsetAt(zone, ms) {
  const { year, month, day, hour, minute, second } = partsIn(zone, ms);
  const local = dayNumber(year, month, day) * DAY + ((hour * 60 + minute) * 60 + second) * 1000;
  return local - Math.floor(ms / 1000) * 1000;
}

/** Instantes em que o relógio de um fuso marca uma hora local: nenhum, um ou dois, por causa do horário de verão. */
export function instantsAt(localMs, zone) {
  const offsets = new Set([offsetAt(zone, localMs - DAY), offsetAt(zone, localMs + DAY)]);
  return [...offsets]
    .map((offset) => localMs - offset)
    .filter((ms) => ms + offsetAt(zone, ms) === localMs)
    .sort((a, b) => a - b);
}

/**
 * Converte data e hora locais em um instante.
 * note: 'gap' se a hora foi pulada pelo horário de verão (avança) ou 'overlap' se ela ocorreu duas vezes (usa a primeira).
 */
export function localToInstant(localMs, zone) {
  const [first, second] = instantsAt(localMs, zone);
  if (first === undefined) return { ms: localMs - offsetAt(zone, localMs - DAY), note: 'gap' };
  return { ms: first, note: second === undefined ? null : 'overlap' };
}

const ISO = /^([+-]\d{6}|\d{4})-(\d{1,2})-(\d{1,2})(?:(?:T|\s+)(.+))?$/i;
const SLASHED = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:,?\s+(.+))?$/;
const COMPACT = /^(1[6-9]\d\d|2\d\d\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/;
const RFC5322 = /^(?:[a-z]{3},?\s+)?(\d{1,2})[\s-]([a-z]{3})[\s-](\d{4})\s+(.+)$/i;
const TIME = /^(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9})\d*)?)?\s*([ap]\.?m\.?)?\s*(z|utc|gmt|[+-]\d{2}:?\d{2}|[+-]\d{2})?\s*(?:\[([\w/+-]+)\])?$/i;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function parseTime(text) {
  if (!text) return { ms: 0, ns: 0n };
  const match = TIME.exec(text.trim());
  if (!match) throw invalid();
  const [, h, m, s = '0', fraction = '', period, offset, zone] = match;
  let hour = Number(h);
  if (period) {
    if (hour < 1 || hour > 12) throw invalid();
    hour = (hour % 12) + (/^p/i.test(period) ? 12 : 0);
  }
  if (hour > 23 || Number(m) > 59 || Number(s) > 59) throw invalid();
  const result = { ms: ((hour * 60 + Number(m)) * 60 + Number(s)) * 1000, ns: BigInt(fraction.padEnd(9, '0')), zone };
  if (offset) {
    const [, sign, hours, minutes = '0'] = /^([+-])(\d{2}):?(\d{2})?$/.exec(offset) ?? [null, '+', '0'];
    if (Number(hours) > 23 || Number(minutes) > 59) throw invalid();
    result.offset = (sign === '-' ? -1 : 1) * (Number(hours) * 60 + Number(minutes)) * 60_000;
  }
  return result;
}

/**
 * Interpreta um timestamp ou uma data.
 * - unit: 'auto', 's', 'ms', 'us' ou 'ns', para números
 * - zone: fuso das datas sem fuso próprio
 * - monthFirst: lê 03/04/2026 como 4 de março
 * Devolve { ns, kind, unit, note }.
 */
export function parseInstant(input, { unit = 'auto', zone = 'UTC', monthFirst = false } = {}) {
  const text = input.trim();
  if (!text) throw new FormatError('empty');
  if (text.length > 200) throw invalid();

  let match = /^([+-]?)(\d+)(?:[.,](\d+))?$/.exec(text);
  if (match && !(unit === 'auto' && COMPACT.test(text))) {
    const [, sign, digits, fraction = ''] = match;
    const size = digits.replace(/^0+/, '').length;
    const read = unit === 'auto' ? (size <= 11 ? 's' : size <= 14 ? 'ms' : size <= 17 ? 'us' : 'ns') : unit;
    const scale = UNITS[read];
    const decimals = String(scale).length - 1;
    const ns = BigInt(digits) * scale + BigInt(fraction.slice(0, decimals).padEnd(decimals, '0') || '0');
    return { ns: inRange(sign === '-' ? -ns : ns), kind: 'timestamp', unit: read, note: null };
  }

  let date;
  let time;
  if ((match = COMPACT.exec(text))) date = match.slice(1, 4);
  else if ((match = ISO.exec(text))) [date, time] = [match.slice(1, 4), match[4]];
  else if ((match = SLASHED.exec(text))) {
    const [, a, b, year, rest] = match;
    [date, time] = [monthFirst ? [year, a, b] : [year, b, a], rest];
  } else if ((match = RFC5322.exec(text))) {
    const [, day, name, year, rest] = match;
    [date, time] = [[year, MONTHS.indexOf(name.toLowerCase()) + 1, day], rest];
  } else throw invalid();

  const { ms, ns, offset, zone: named } = parseTime(time);
  const local = dayNumber(...date.map(Number)) * DAY + ms;
  if (offset !== undefined) return { ns: inRange(BigInt(local - offset) * UNITS.ms + ns), kind: 'date', note: null };
  let instant;
  try {
    instant = localToInstant(local, named ?? zone);
  } catch (error) {
    throw error instanceof RangeError && named ? new FormatError('zone') : invalid();
  }
  return { ns: inRange(BigInt(instant.ms) * UNITS.ms + ns), kind: 'date', note: instant.note };
}

function inRange(ns) {
  const ms = floorDiv(ns, UNITS.ms);
  // Um ano de folga nas pontas, para que o fuso também caiba no limite.
  if (ms > MAX_MS - 31_536_000_000n || ms < -MAX_MS + 31_536_000_000n) throw new FormatError('range');
  return ns;
}

function formatOffset(offset) {
  const minutes = Math.abs(Math.trunc(offset / 60_000));
  return `${offset < 0 ? '-' : '+'}${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}
const formatYear = (year) => (year >= 0 && year <= 9999 ? pad(year, 4) : `${year < 0 ? '-' : '+'}${pad(Math.abs(year), 6)}`);

/** Semana ISO 8601: começa na segunda, e a semana 1 contém a primeira quinta-feira do ano. */
export function isoWeek(days) {
  const weekday = ((((days + 3) % 7) + 7) % 7) + 1; // 1 = segunda
  const thursday = new Date((days - weekday + 4) * DAY);
  const year = thursday.getUTCFullYear();
  return { year, week: Math.floor((thursday.getTime() / DAY - dayNumber(year, 1, 1)) / 7) + 1, weekday };
}

/** Escreve um instante em todos os formatos. */
export function describeInstant(ns, { zone = 'UTC', lang = 'en', now = Date.now() } = {}) {
  const ms = Number(floorDiv(ns, UNITS.ms));
  const { year, month, day, hour, minute, second } = partsIn(zone, ms);
  const days = dayNumber(year, month, day);
  const fraction = pad(ns - floorDiv(ns, UNITS.s) * UNITS.s, 9).replace(/(?:000)+$/, '');
  const decimals = fraction && `.${fraction}`;
  const utc = new Date(ms).toISOString().replace(/\.\d+Z$/, '');
  const week = isoWeek(days);

  const elapsed = (ms - now) / 1000;
  const [size, name] = [[31_556_952, 'year'], [2_629_746, 'month'], [86_400, 'day'], [3600, 'hour'], [60, 'minute'], [1, 'second']].find(
    ([seconds]) => Math.abs(elapsed) >= seconds
  ) ?? [1, 'second'];

  return {
    local: new Intl.DateTimeFormat(lang, { dateStyle: 'full', timeStyle: 'long', timeZone: zone }).format(ms),
    relative: new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }).format(Math.trunc(elapsed / size), name),
    isoLocal: `${formatYear(year)}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:${pad(second)}${decimals}${formatOffset(offsetAt(zone, ms))}`,
    isoUtc: `${utc}${decimals}Z`,
    s: String(floorDiv(ns, UNITS.s)),
    ms: String(floorDiv(ns, UNITS.ms)),
    us: String(floorDiv(ns, UNITS.us)),
    ns: String(ns),
    http: new Date(ms).toUTCString(),
    // DateTime.Ticks do .NET: intervalos de 100 ns desde o ano 1, até 9999.
    ticks: year >= 1 && year <= 9999 ? String(floorDiv(ns, 100n) + 621_355_968_000_000_000n) : null,
    week: `${formatYear(week.year)}-W${pad(week.week)}-${week.weekday}`,
    dayOfYear: String(days - dayNumber(year, 1, 1) + 1),
  };
}

/** Lê uma data AAAA-MM-DD como número de dias. */
export function parseDay(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) throw new FormatError(text ? 'date' : 'empty');
  return dayNumber(...match.slice(1).map(Number));
}
const dayParts = (days) => {
  const date = new Date(days * DAY);
  return [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
};
const isWeekend = (days) => isoWeek(days).weekday > 5;

/** Soma meses mantendo o dia, ou usa o último dia do mês: 31/01 + 1 mês = 28/02. */
function addMonths(days, months) {
  const [year, month, day] = dayParts(days);
  const index = year * 12 + month - 1 + months;
  const [y, m] = [Math.floor(index / 12), (((index % 12) + 12) % 12) + 1];
  const last = dayNumber(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1) - dayNumber(y, m, 1);
  return dayNumber(y, m, Math.min(day, last));
}

/** Dias de segunda a sexta no intervalo [start, end). */
function businessDays(start, end) {
  const weeks = Math.floor((end - start) / 7);
  let count = weeks * 5;
  for (let day = start + weeks * 7; day < end; day++) if (!isWeekend(day)) count++;
  return count;
}

/**
 * Diferença entre duas datas AAAA-MM-DD, em qualquer ordem. Por padrão, conta a data final e não a inicial.
 * Com includeBoth, conta as duas. Dias úteis são de segunda a sexta, sem considerar feriados.
 */
export function diffDates(from, to, { includeBoth = false } = {}) {
  const [start, end] = [parseDay(from), parseDay(to)].sort((a, b) => a - b);
  const days = end - start;
  let total = (dayParts(end)[0] - dayParts(start)[0]) * 12 + dayParts(end)[1] - dayParts(start)[1];
  if (addMonths(start, total) > end) total--;
  return {
    days: days + (includeBoth ? 1 : 0),
    business: businessDays(includeBoth ? start : start + 1, end + 1),
    weeks: Math.floor(days / 7),
    weekDays: days % 7,
    years: Math.floor(total / 12),
    months: total % 12,
    monthDays: end - addMonths(start, total),
  };
}

/** Soma (ou subtrai, se negativo) dias, dias úteis, semanas, meses ou anos. Devolve AAAA-MM-DD. */
export function addToDate(from, amount, unit) {
  const start = parseDay(from);
  const value = Number(amount);
  if (!Number.isInteger(value) || Math.abs(value) > MAX_AMOUNT) throw new FormatError('amount');
  let days = start;
  if (unit === 'days') days += value;
  else if (unit === 'weeks') days += value * 7;
  else if (unit === 'months') days = addMonths(start, value);
  else if (unit === 'years') days = addMonths(start, value * 12);
  else if (unit === 'business') {
    const step = Math.sign(value);
    days += Math.trunc(value / 5) * 7;
    if (value % 5 === 0 && step) while (isWeekend(days)) days -= step; // sábado + 5 dias úteis = sexta
    for (let left = Math.abs(value % 5); left > 0; ) {
      days += step;
      if (!isWeekend(days)) left--;
    }
  } else throw new RangeError(`Unsupported unit: ${unit}`);
  const [year, month, day] = dayParts(days);
  if (!(year >= 1 && year <= 9999)) throw new FormatError('range');
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}
