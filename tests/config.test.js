import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, ORIGIN, pendingFields, resolveAddress } from '../src/config.js';
import { LANGS, T } from '../src/i18n.js';
import { TOOLS } from '../src/tools/index.js';

const BLANK = { site: null, base: null, repo: null };
const ORIGINAL = { site: 'https://cpzjunior.github.io', base: '/tech-tools', repo: ORIGIN.repo, isFork: false };

test('projeto original, no GitHub Actions ou fora dele', () => {
  assert.deepEqual(resolveAddress(BLANK), ORIGINAL);
  assert.deepEqual(resolveAddress(BLANK, 'cpzjunior/tech-tools'), ORIGINAL);
  assert.deepEqual(resolveAddress(BLANK, 'Cpzjunior/tech-tools').isFork, false);
});

test('fork: endereço vem do repositório', () => {
  assert.deepEqual(resolveAddress(BLANK, 'Maria/Ferramentas'), {
    site: 'https://maria.github.io',
    base: '/Ferramentas',
    repo: 'https://github.com/Maria/Ferramentas',
    isFork: true,
  });
  assert.equal(resolveAddress(BLANK, 'Maria/maria.github.io').base, '/');
});

test('fork: domínio próprio', () => {
  const own = resolveAddress({ ...BLANK, site: 'https://tools.exemplo.com/' }, 'maria/tools');
  assert.deepEqual([own.site, own.base, own.isFork], ['https://tools.exemplo.com', '/', true]);
  assert.equal(resolveAddress({ ...BLANK, site: 'https://exemplo.com', base: '/tools' }, 'maria/x').base, '/tools');
  assert.equal(resolveAddress({ ...BLANK, site: 'https://maria.github.io' }, 'maria/x').base, '/x');
});

test('aviso de campos não personalizados', () => {
  const original = { author: ORIGIN.author, home: { en: 'https://cpzjunior.github.io/' } };
  assert.deepEqual(pendingFields(original, { isFork: false }), []);
  assert.deepEqual(pendingFields(original, { isFork: true }), ['author', 'home']);
  assert.deepEqual(pendingFields({ author: 'Maria', home: null }, { isFork: true }), []);
  assert.deepEqual(pendingFields({ author: 'Maria', home: 'https://maria.dev' }, { isFork: true }), []);
});

test('ferramentas: com textos em todos os idiomas e em ordem alfabética do inglês', () => {
  for (const lang of LANGS) for (const id of TOOLS) assert.ok(T[lang].tools[id]?.name, `${lang} ${id}`);
  const names = TOOLS.map((id) => T.en.tools[id].name);
  assert.deepEqual(names, names.toSorted((a, b) => a.localeCompare(b, 'en')));
  assert.ok(CONFIG.name);
});
