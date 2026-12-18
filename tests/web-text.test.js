import test from 'node:test';
import assert from 'node:assert/strict';
import domino from '@mixmark-io/domino';
import { elementToHtml, elementToMarkdown, elementToPlain, markdownToHtml, normalizePasted, plainToHtml, simplify } from '../src/tools/web-text.js';

const dom = (html) => domino.createDocument(`<!doctype html><html><body>${html}</body></html>`).body;
const roundTrip = (markdown) => elementToMarkdown(dom(markdownToHtml(markdown)));

const DOCUMENT = `# Título

Texto com **negrito**, *itálico*, ~~riscado~~, \`código\` e [link](https://x.com).

- um
- dois
  - dentro
- três

3. c
4. d

- [x] feito
- [ ] falta

> citação

\`\`\`js
const a = '<b>';
\`\`\`

| Nome | Valor |
| --- | --- |
| a \\| b | **1** |

---

![foto](https://x.com/a.png)`;

test('Markdown → HTML → Markdown mantém o documento', () => {
  assert.equal(roundTrip(DOCUMENT), DOCUMENT);
});

test('texto puro → HTML', () => {
  assert.equal(plainToHtml('a <b>\nc\n\n \n d & e \r\n\r\nf'), '<p>a &lt;b&gt;<br>c</p>\n<p>d &amp; e</p>\n<p>f</p>');
  assert.equal(plainToHtml(' \n '), '');
});

test('texto puro não vira marcação em Markdown', () => {
  assert.equal(elementToMarkdown(dom(plainToHtml('# não é título\n\n* nem lista'))), '\\# não é título\n\n\\* nem lista');
});

test('HTML → texto puro', () => {
  assert.equal(
    elementToPlain(dom(markdownToHtml(DOCUMENT))),
    "Título\n\nTexto com negrito, itálico, riscado, código e link (https://x.com).\n\n- um\n- dois\n  - dentro\n- três\n\n3. c\n4. d\n\n- [x] feito\n- [ ] falta\n\ncitação\n\nconst a = '<b>';\n\nNome\tValor\na | b\t1\n\n---\n\nfoto"
  );
  assert.equal(elementToPlain(dom('<div>a<br>b</div>c <a href="https://x.com">https://x.com</a>')), 'a\nb\n\nc https://x.com');
});

test('simplificar para Medium e Substack', () => {
  const body = simplify(dom(markdownToHtml(`#### Pequeno\n\n- a\n  - b\n    1. c\n- d\n\n- [x] e\n\n| N | V |\n|---|---|\n| x | **1** |\n| y | 2 |`)));
  assert.equal(body.querySelectorAll('table, li li, h4, input').length, 0);
  assert.equal(
    elementToPlain(body),
    'Pequeno\n\n- a\n- – b\n- – – c\n- d\n- ☑ e\n\n- N: x; V: 1\n- N: y; V: 2'
  );
});

test('HTML de saída: um bloco por linha', () => {
  assert.equal(elementToHtml(dom('<h1>a</h1><p>b <b>c</b></p>solto &lt;<em>d</em><pre>x\n\ny</pre>').cloneNode(true)).split('\n')[0], '<h1>a</h1>');
  assert.equal(elementToHtml(dom('a<p>b</p>&lt;i&gt;')), 'a\n<p>b</p>\n&lt;i&gt;');
});

test('texto colado do Google Docs', () => {
  const body = normalizePasted(
    dom('<b style="font-weight:normal;" id="docs-internal-guid-1"><h1><span style="font-weight:700">T</span></h1><p><span style="font-weight:400">a </span><span style="font-weight:700;font-style:italic">b</span><span style="text-decoration:line-through"> c</span></p></b>')
  );
  assert.equal(elementToMarkdown(body), '# T\n\na ***b*** ~~c~~');
});
