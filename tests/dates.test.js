import test from 'node:test';
import assert from 'node:assert/strict';
import { addToDate, describeInstant, diffDates, isoWeek, offsetAt, parseDay, parseInstant } from '../src/tools/dates.js';

const SP = 'America/Sao_Paulo';
const NY = 'America/New_York';
const iso = (text, options) => describeInstant(parseInstant(text, options).ns).isoUtc;
const failure = (fn) => {
  try {
    fn();
  } catch (error) {
    return error.code;
  }
  return null;
};

test('timestamps: detecta a unidade e mantém a precisão', () => {
  for (const [text, unit] of [['1700000000', 's'], ['1700000000123', 'ms'], ['1700000000123456', 'us'], ['1700000000123456789', 'ns']]) {
    const read = parseInstant(text);
    assert.equal(read.unit, unit);
    assert.equal(describeInstant(read.ns)[unit], text);
  }
  assert.equal(iso('1700000000123456789'), '2023-11-14T22:13:20.123456789Z');
  assert.equal(iso('0'), '1970-01-01T00:00:00Z');
  assert.equal(iso('-1'), '1969-12-31T23:59:59Z');
  assert.equal(iso('-1.5'), '1969-12-31T23:59:58.500Z');
  assert.equal(iso('1700000000.25'), '2023-11-14T22:13:20.250Z');
  assert.equal(iso('1000', { unit: 'ms' }), '1970-01-01T00:00:01Z');
  assert.equal(iso('20261218', { unit: 's' }), '1970-08-23T12:06:58Z');
});

test('datas: formatos aceitos', () => {
  const expected = '2026-12-18T13:05:09Z';
  for (const text of [
    '2026-12-18T13:05:09Z', '2026-12-18 13:05:09 UTC', '2026-12-18T10:05:09-03:00', '2026-12-18T10:05:09-0300',
    '2026-12-18T10:05:09[America/Sao_Paulo]', '2026-12-18T10:05:09-03:00[America/Sao_Paulo]',
    'Fri, 18 Dec 2026 13:05:09 GMT', '18 Dec 2026 10:05:09 -0300', '18/12/2026 13:05:09', '18.12.2026 1:05:09 PM',
  ]) assert.equal(iso(text), expected, text);
  assert.equal(iso('12/18/2026', { monthFirst: true }), '2026-12-18T00:00:00Z');
  assert.equal(iso('20261218'), '2026-12-18T00:00:00Z');
  assert.equal(iso('2026-12-18', { zone: SP }), '2026-12-18T03:00:00Z');
  assert.equal(iso('2026-12-18T12:00:00.5Z'), '2026-12-18T12:00:00.500Z');
  assert.equal(iso('18/12/2026 12:00 am'), '2026-12-18T00:00:00Z');
});

test('entradas inválidas', () => {
  for (const text of ['31/02/2026', '2026-13-01', '2025-02-29', '2026-12-18T25:00', '2026-12-18 13:00 PM', 'ontem', '18 Foo 2026 10:00', '2026-12-18T10:00+99:00']) {
    assert.equal(failure(() => parseInstant(text)), 'date', text);
  }
  assert.equal(failure(() => parseInstant(' ')), 'empty');
  assert.equal(failure(() => parseInstant('2026-12-18T10:00[Nada/Aqui]')), 'zone');
  assert.equal(failure(() => parseInstant('9'.repeat(30))), 'range');
  assert.equal(failure(() => parseInstant('9'.repeat(16), { unit: 's' })), 'range');
});

test('horário de verão', () => {
  const read = (text, zone) => {
    const { ns, note } = parseInstant(text, { zone });
    return [describeInstant(ns, { zone }).isoLocal, note];
  };
  assert.deepEqual(read('2026-03-08 02:30', NY), ['2026-03-08T03:30:00-04:00', 'gap']);
  assert.deepEqual(read('2026-11-01 01:30', NY), ['2026-11-01T01:30:00-04:00', 'overlap']);
  assert.deepEqual(read('2026-11-01 03:00', NY), ['2026-11-01T03:00:00-05:00', null]);
  assert.deepEqual(read('2018-11-04 00:30', SP), ['2018-11-04T01:30:00-02:00', 'gap']);
  assert.deepEqual(read('2026-01-01 00:00', 'Asia/Kathmandu'), ['2026-01-01T00:00:00+05:45', null]);
  assert.equal(offsetAt(SP, 0), -3 * 3_600_000);
});

test('ida e volta em muitos instantes e fusos', () => {
  for (const zone of ['UTC', SP, NY, 'Australia/Lord_Howe', 'Asia/Kolkata', 'Pacific/Apia', 'Europe/London']) {
    for (let i = 0; i < 400; i++) {
      const ns = (BigInt(i) * 86_399_123n * 61n - 400_000_000_000n) * 1_000_000n;
      const text = describeInstant(ns, { zone }).isoLocal;
      if (!/[+-]\d\d:\d\d$/.test(text)) assert.fail(text);
      if (ns >= 0n) assert.equal(parseInstant(text).ns, ns, `${zone} ${text}`);
    }
  }
});

test('descrição completa', () => {
  const out = describeInstant(parseInstant('2026-12-18T13:05:09Z').ns, { zone: SP, lang: 'pt-BR', now: Date.UTC(2026, 11, 18, 15, 10) });
  assert.equal(out.isoLocal, '2026-12-18T10:05:09-03:00');
  assert.equal(out.http, 'Fri, 18 Dec 2026 13:05:09 GMT');
  assert.equal(out.ticks, '639331959090000000');
  assert.equal(out.week, '2026-W51-5');
  assert.equal(out.dayOfYear, '352');
  assert.equal(out.relative, 'há 2 horas');
  assert.match(out.local, /^sexta-feira, 18 de dezembro de 2026/);
  assert.equal(describeInstant(0n).ticks, '621355968000000000');
});

test('semana ISO nas viradas de ano', () => {
  const week = (text) => Object.values(isoWeek(parseDay(text))).join(' ');
  assert.equal(week('2021-01-03'), '2020 53 7');
  assert.equal(week('2024-12-30'), '2025 1 1');
  assert.equal(week('2026-01-01'), '2026 1 4');
  assert.equal(week('1969-12-29'), '1970 1 1');
});

test('diferença entre datas', () => {
  const diff = (from, to, options) => Object.values(diffDates(from, to, options));
  // dias, dias úteis, semanas + dias, anos + meses + dias
  assert.deepEqual(diff('2026-12-18', '2026-12-25'), [7, 5, 1, 0, 0, 0, 7]);
  assert.deepEqual(diff('2026-12-25', '2026-12-18'), [7, 5, 1, 0, 0, 0, 7]);
  assert.deepEqual(diff('2026-12-18', '2026-12-25', { includeBoth: true }), [8, 6, 1, 0, 0, 0, 7]);
  assert.deepEqual(diff('2024-02-29', '2025-02-28'), [365, 261, 52, 1, 1, 0, 0]);
  assert.deepEqual(diff('2026-01-31', '2026-03-01'), [29, 20, 4, 1, 0, 1, 1]);
  assert.deepEqual(diff('2026-01-01', '2026-01-01'), [0, 0, 0, 0, 0, 0, 0]);
});

test('somar e subtrair', () => {
  assert.equal(addToDate('2026-01-31', 1, 'months'), '2026-02-28');
  assert.equal(addToDate('2024-02-29', 1, 'years'), '2025-02-28');
  assert.equal(addToDate('2026-01-15', -1, 'months'), '2025-12-15');
  assert.equal(addToDate('2026-12-18', 14, 'days'), '2027-01-01');
  assert.equal(addToDate('2026-12-18', -2, 'weeks'), '2026-12-04');
  assert.equal(addToDate('2026-12-18', 1, 'business'), '2026-12-21');
  assert.equal(addToDate('2026-12-19', 5, 'business'), '2026-12-25');
  assert.equal(addToDate('2026-12-19', 0, 'business'), '2026-12-19');
  assert.equal(failure(() => addToDate('2026-12-18', 1.5, 'days')), 'amount');
  assert.equal(failure(() => addToDate('9999-12-31', 1, 'days')), 'range');
  assert.equal(failure(() => addToDate('', 1, 'days')), 'empty');
});

test('dias úteis: soma igual a avançar um dia por vez', () => {
  for (let start = 0; start < 7; start++) {
    const from = addToDate('2026-12-14', start, 'days');
    for (let n = -17; n <= 17; n++) {
      let day = from;
      for (let left = Math.abs(n); left > 0; ) {
        day = addToDate(day, Math.sign(n), 'days');
        if (isoWeek(parseDay(day)).weekday <= 5) left--;
      }
      assert.equal(addToDate(from, n, 'business'), day, `${from} ${n}`);
      if (n > 0) assert.equal(diffDates(from, day).business, n);
    }
  }
});
