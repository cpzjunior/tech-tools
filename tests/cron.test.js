import test from 'node:test';
import assert from 'node:assert/strict';
import { SYSTEMS, compareSystems, convertCron, meaningOf, nextRuns, parseCron } from '../src/tools/cron.js';

const FROM = Date.UTC(2026, 11, 18, 12); // sexta-feira
const runs = (text, system, { zone = 'UTC', from = FROM, count = 3 } = {}) =>
  nextRuns(parseCron(text, system), { zone, from, count }).map(({ ms, note }) => new Date(ms).toISOString().slice(0, 16) + (note ? ` ${note}` : ''));
const failure = (text, system) => {
  try {
    parseCron(text, system);
  } catch (error) {
    return error.code;
  }
  return null;
};

test('os exemplos de cada sistema significam o mesmo', () => {
  const meanings = Object.entries(SYSTEMS).map(([system, { example }]) => meaningOf(parseCron(example, system)));
  assert.equal(new Set(meanings).size, 1);
});

test('domingo: 0 ou 7 no Linux, 1 na AWS e no Quartz, 0 no Azure', () => {
  for (const [text, system] of [['0 9 * * 0', 'linux'], ['0 9 * * 7', 'linux'], ['0 9 ? * 1 *', 'aws'], ['0 0 9 ? * 1', 'quartz'], ['0 0 9 * * 0', 'azure']]) {
    assert.deepEqual(runs(text, system, { count: 1 }), ['2026-12-20T09:00'], system);
  }
  assert.equal(failure('0 9 ? * 0 *', 'aws'), 'field');
  assert.equal(failure('0 0 9 * * 7', 'azure'), 'field');
});

test('dia do mês e da semana juntos: OU no Linux, E no Azure, proibido na AWS e no Quartz', () => {
  assert.deepEqual(runs('0 0 1 * 1', 'linux'), ['2026-12-21T00:00', '2026-12-28T00:00', '2027-01-01T00:00']);
  assert.deepEqual(runs('0 0 1 * 1', 'azure'), ['2027-02-01T00:00', '2027-03-01T00:00', '2027-11-01T00:00']);
  assert.equal(failure('0 0 1 * 1 *', 'aws'), 'question');
  assert.equal(failure('0 0 * * * *', 'aws'), 'question');
  assert.equal(failure('0 0 0 1 * 1', 'quartz'), 'question');
  assert.equal(failure('0 0 ? * ? *', 'aws'), 'twoQuestions');
  // Com * no começo, o Linux passa a exigir os dois: dias ímpares que caem na segunda.
  assert.deepEqual(runs('0 0 */2 * 1', 'linux'), ['2026-12-21T00:00', '2027-01-11T00:00', '2027-01-25T00:00']);
});

test('número de campos', () => {
  assert.equal(failure('0 9 * * * *', 'linux'), 'fields');
  assert.equal(failure('0 9 * * *', 'aws'), 'fields');
  assert.equal(failure('0 9 * * ?', 'quartz'), 'fields');
  assert.equal(failure('* * * * * * *', 'azure'), 'fields');
  assert.deepEqual(runs('30 9 * * *', 'azure', { count: 1 }), ['2026-12-19T09:30']);
  assert.deepEqual(runs('0 0 9 1 1 ? 2030', 'quartz'), ['2030-01-01T09:00']);
});

test('Linux: atalhos, comando e sintaxe', () => {
  assert.equal(meaningOf(parseCron('@weekly', 'linux')), meaningOf(parseCron('0 0 * * SUN', 'linux')));
  const line = parseCron('0 5 * * 1 /usr/bin/backup --all', 'linux');
  assert.deepEqual([line.expression, line.warnings], ['0 5 * * 1', ['command']]);
  assert.equal(failure('@reboot', 'linux'), 'reboot');
  assert.equal(failure('~ 5 * * *', 'linux'), 'random');
  for (const text of ['5/15 * * * *', '60 * * * *', '* 24 * * *', '* * 0 * *', '* * * 13 *', '*/0 * * * *', '* * * * FRI-MON', '* * L * *', '* * ? * *', '* * * * 1#2', 'a * * * *', '1,,2 * * * *', '* * * January *']) {
    assert.equal(failure(text, 'linux'), 'field', text);
  }
  assert.deepEqual(parseCron('0 0 * * SAT-SUN', 'linux').fields.dow.values, [0, 6]);
});

test('AWS: invólucro, passos e intervalos', () => {
  assert.equal(meaningOf(parseCron('cron(0 10 * * ? *)', 'aws')), meaningOf(parseCron('0 10 * * *', 'linux')));
  assert.deepEqual(parseCron('5/15 * * * ? *', 'aws').fields.minute.values, [5, 20, 35, 50]);
  assert.equal(failure('0 0 ? * 2/2 *', 'aws'), 'field');
  assert.equal(failure('rate(5 minutes)', 'aws'), 'interval');
  assert.equal(failure('0 0 ? * 3#1,6#3 *', 'aws'), 'field');
  assert.deepEqual(parseCron('0 0 LW * ? *', 'aws').warnings, ['undocumented']);
  assert.deepEqual(parseCron('0 0 ? * FRI-MON *', 'aws').warnings, ['undocumented']);
  assert.deepEqual(parseCron('0 0 ? * MON-FRI *', 'aws').warnings, []);
});

test('L, W e #', () => {
  assert.deepEqual(runs('0 0 L * ? *', 'aws'), ['2026-12-31T00:00', '2027-01-31T00:00', '2027-02-28T00:00']);
  assert.deepEqual(runs('0 0 ? * 6L *', 'aws'), ['2026-12-25T00:00', '2027-01-29T00:00', '2027-02-26T00:00']);
  assert.deepEqual(runs('0 0 ? * 3#2 *', 'aws'), ['2027-01-12T00:00', '2027-02-09T00:00', '2027-03-09T00:00']);
  assert.deepEqual(runs('0 0 ? * L *', 'aws', { count: 1 }), ['2026-12-19T00:00']);
  assert.deepEqual(runs('0 0 0 LW * ?', 'quartz'), ['2026-12-31T00:00', '2027-01-29T00:00', '2027-02-26T00:00']);
  assert.deepEqual(runs('0 0 0 1W * ?', 'quartz'), ['2027-01-01T00:00', '2027-02-01T00:00', '2027-03-01T00:00']);
  assert.deepEqual(runs('0 0 0 L-3 * ?', 'quartz', { count: 2 }), ['2026-12-28T00:00', '2027-01-28T00:00']);
  assert.equal(failure('0 0 0 ? * MON/2', 'quartz'), 'field');
});

test('Azure: nomes completos e extremos trocados', () => {
  assert.equal(meaningOf(parseCron('0 0 9 * January Monday', 'azure')), meaningOf(parseCron('0 9 * 1 1', 'linux')));
  assert.deepEqual(parseCron('0 0 9 * * FRI-MON', 'azure').fields.dow.values, [1, 2, 3, 4, 5]);
  assert.equal(failure('01:00:00', 'azure'), 'interval');
});

test('horário de verão', () => {
  const zone = 'America/Los_Angeles';
  const spring = { zone, from: Date.UTC(2026, 2, 7, 20), count: 1 };
  const autumn = { zone, from: Date.UTC(2026, 9, 31, 20), count: 1 };
  assert.deepEqual(runs('30 2 * * *', 'linux', spring), ['2026-03-08T10:30 gap']);
  assert.deepEqual(runs('30 2 * * ? *', 'aws', spring), ['2026-03-09T09:30']);
  assert.deepEqual(runs('30 1 * * *', 'linux', autumn), ['2026-11-01T08:30 overlap']);
  assert.deepEqual(runs('30 1 * * ? *', 'aws', autumn), ['2026-11-01T09:30']);
  assert.deepEqual(runs('0 * * * *', 'linux', { zone, from: Date.UTC(2026, 10, 1, 7, 30) }), ['2026-11-01T08:00', '2026-11-01T09:00', '2026-11-01T10:00']);
});

test('expressões que nunca rodam', () => {
  assert.deepEqual(runs('0 0 31 2 *', 'linux'), []);
  assert.deepEqual(runs('0 0 1 1 ? 2020', 'aws'), []);
  assert.equal(runs('0 0 29 2 *', 'linux', { count: 1 })[0], '2028-02-29T00:00');
});

test('equivalentes em outros sistemas', () => {
  const convert = (text, from, to) => convertCron(parseCron(text, from), to);
  assert.equal(convert('30 9 * * 1-5', 'linux', 'aws'), '30 9 ? * MON-FRI *');
  assert.equal(convert('30 9 * * 1-5', 'linux', 'quartz'), '0 30 9 ? * MON-FRI');
  assert.equal(convert('30 9 ? * 2-6 *', 'aws', 'linux'), '30 9 * * MON-FRI');
  assert.equal(convert('0 0 */5 * * *', 'azure', 'aws'), '0 */5 * * ? *');
  assert.equal(convert('0 0 1 * 1', 'linux', 'aws'), null);
  assert.equal(convert('0 0 1 * 1', 'linux', 'azure'), null);
  assert.equal(convert('0 0 L * ? *', 'aws', 'linux'), null);
  assert.equal(convert('30 * * * * *', 'azure', 'linux'), null);
});

test('conversões rodam nos mesmos horários', () => {
  let seed = 9;
  const random = (max) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * max);
  const field = (low, high) => {
    const value = () => low + random(high - low + 1);
    return ['*', String(value()), `*/${2 + random(6)}`, `${value()},${value()}`, [value(), value()].sort((a, b) => a - b).join('-')][random(5)];
  };
  for (let i = 0; i < 1500; i++) {
    const text = [field(0, 59), field(0, 23), field(1, 28), field(1, 12), field(0, 6)].join(' ');
    const cron = parseCron(text, 'linux');
    const expected = nextRuns(cron, { from: FROM, count: 5 });
    for (const system of Object.keys(SYSTEMS)) {
      const other = convertCron(cron, system);
      if (other) assert.deepEqual(nextRuns(parseCron(other, system), { from: FROM, count: 5 }), expected, `${text} → ${system}: ${other}`);
    }
  }
});

test('o mesmo texto em outros sistemas', () => {
  const statuses = (text, system) => Object.fromEntries(compareSystems(text, system).map((row) => [row.system, row.status]));
  assert.deepEqual(statuses('0 0 1 * 1', 'linux'), { aws: 'invalid', quartz: 'invalid', azure: 'different' });
  assert.deepEqual(statuses('*/5 * * * *', 'linux'), { aws: 'invalid', quartz: 'invalid', azure: 'same' });
  assert.deepEqual(statuses('0 9 * * *', 'aws'), { linux: 'valid', quartz: 'invalid', azure: 'valid' });
});
