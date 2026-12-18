import test from 'node:test';
import assert from 'node:assert/strict';
import { convertUrl, decodeUrl, encodePart, encodeWhole, slugify } from '../src/tools/url.js';

const slug = (title, options) => slugify(title, { lang: 'pt-BR', ...options }).slug;

test('título para URL', () => {
  const cases = {
    'Ação & Reação — parte 2': 'acao-e-reacao-parte-2',
    '  “Olá”, mundo!!! (teste)… ': 'ola-mundo-teste',
    'Preço: R$ 10 – 50% de desconto': 'preco-r-10-50-por-cento-de-desconto',
    "Copo d'água": 'copo-d-agua',
    'C# e .NET vs. C++': 'csharp-e-dotnet-vs-cpp',
    '1º lugar™ Œuvre Straße Łódź': '1o-lugar-oeuvre-strasse-lodz',
    'a_b/c\\d.e': 'a-b-c-d-e',
    'cafe\u0301': 'cafe',
    '---': '',
  };
  for (const [title, expected] of Object.entries(cases)) assert.equal(slug(title), expected, title);
});

test('idioma do título', () => {
  assert.equal(slug("It's salt & pepper, 5%", { lang: 'en' }), 'its-salt-and-pepper-5-percent');
  assert.equal(slug('Pan & vino', { lang: 'es' }), 'pan-y-vino');
  assert.equal(slug("L'uomo & il mare", { lang: 'it' }), 'l-uomo-e-il-mare');
});

test('opções', () => {
  assert.equal(slug('Olá mundo', { separator: '_' }), 'ola_mundo');
  assert.equal(slug('O guia de arquitetura para a nuvem', { dropShort: true }), 'guia-arquitetura-nuvem');
  assert.equal(slug('De para', { dropShort: true }), 'de-para');
  assert.equal(slug('um dois tres', { maxLength: 7 }), 'um-dois');
  assert.equal(slug('um dois tres', { maxLength: 8 }), 'um-dois');
  assert.equal(slug('um dois tres', { maxLength: 6 }), 'um');
  assert.equal(slug('inconstitucional', { maxLength: 5 }), 'incon');
});

test('avisa sobre letras de outros alfabetos', () => {
  assert.deepEqual(slugify('Привет'), { slug: '', lossy: true });
  assert.deepEqual(slugify('東京 2026'), { slug: '2026', lossy: true });
  assert.deepEqual(slugify('Olá 😀 ½'), { slug: 'ola-1-2', lossy: false });
  assert.deepEqual(convertUrl('Olá\r\nПривет\n\nFim'), { output: 'ola\n\n\nfim', lossy: [2] });
});

test('resultado usa só letras, números e o separador', () => {
  for (let code = 0; code < 0x3000; code++) assert.match(slug(`a${String.fromCodePoint(code)}b`), /^[a-z0-9]+(-[a-z0-9]+)*$/);
});

test('codificar', () => {
  assert.equal(encodePart("a b&c=ção/'(1)*!"), 'a%20b%26c%3D%C3%A7%C3%A3o%2F%27%281%29%2A%21');
  assert.equal(encodeWhole('https://x.com/ação?q=a b&r=%20#fim'), 'https://x.com/a%C3%A7%C3%A3o?q=a%20b&r=%20#fim');
  assert.equal(encodeWhole('100%'), '100%25');
  assert.doesNotThrow(() => encodePart('\ud800'));
  assert.deepEqual(convertUrl('a b\nc&d', { mode: 'part' }).output, 'a%20b\nc%26d');
});

test('decodificar', () => {
  const text = "https://x.com/?q=ação & 'reação' 😀+%";
  assert.equal(decodeUrl(encodePart(text)), text);
  assert.equal(decodeUrl('a+b%2Bc'), 'a+b+c');
  assert.equal(decodeUrl('a+b%2Bc', { plusAsSpace: true }), 'a b+c');
});

test('decodificar: aponta o erro', () => {
  const failure = (text) => {
    try {
      decodeUrl(text);
    } catch (error) {
      return [error.code, error.line, error.column];
    }
    return null;
  };
  assert.deepEqual(failure('ok\nabc%2'), ['percent', 2, 4]);
  assert.deepEqual(failure('%zz'), ['percent', 1, 1]);
  assert.deepEqual(failure('a%E7%E3o'), ['percent', 1, 2]);
});
