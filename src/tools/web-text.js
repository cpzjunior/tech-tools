// Conversão entre Markdown, HTML e texto puro.
// As funções que recebem um elemento precisam de um DOM; a página limpa o HTML com DOMPurify antes de usá-las.

import { marked } from 'marked';
import TurndownService from 'turndown';

export const MAX_LENGTH = 300_000;

const BLOCKS = new Set('ADDRESS ARTICLE ASIDE BLOCKQUOTE DD DETAILS DIV DL DT FIGCAPTION FIGURE FOOTER H1 H2 H3 H4 H5 H6 HEADER HR LI MAIN NAV OL P PRE SECTION SUMMARY TABLE TBODY TD TFOOT TH THEAD TR UL'.split(' '));
const isBlock = (node) => node.nodeType === 1 && BLOCKS.has(node.nodeName);
const escapeHtml = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const childrenOf = (element, ...names) => Array.from(element.childNodes).filter((node) => names.includes(node.nodeName));

const appendAll = (element, nodes) => {
  for (const node of Array.from(nodes)) element.appendChild(typeof node === 'string' ? element.ownerDocument.createTextNode(node) : node);
};
/** Marca de uma caixa de seleção, com um espaço se o texto seguinte não começar com um. */
const checkboxMark = (box, checked, unchecked) =>
  (box.hasAttribute('checked') ? checked : unchecked) + (/^\s/.test(box.nextSibling?.nodeValue ?? '') ? '' : ' ');

/** Markdown (GFM) para HTML. O resultado pode conter HTML do próprio texto: precisa ser limpo. */
export const markdownToHtml = (text) => marked.parse(text, { gfm: true, async: false });

/** Texto puro para HTML: linhas em branco separam parágrafos. */
export const plainToHtml = (text) =>
  text
    .split(/(?:\r\n|[\r\n])[ \t]*(?:\r\n|[\r\n])\s*/)
    .filter((block) => block.trim())
    .map((block) => `<p>${escapeHtml(block.trim()).replace(/\r\n|[\r\n]/g, '<br>')}</p>`)
    .join('\n');

/** Linhas de uma tabela, sem as de tabelas internas. Devolve [[células]]. */
const rowsOf = (table) =>
  [table, ...childrenOf(table, 'THEAD', 'TBODY', 'TFOOT')]
    .flatMap((part) => childrenOf(part, 'TR'))
    .map((row) => childrenOf(row, 'TH', 'TD'))
    .filter((cells) => cells.length);

const turndown = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-', emDelimiter: '*', hr: '---' });

turndown.addRule('listItem', {
  filter: 'li',
  replacement(content, node) {
    const list = node.parentNode;
    const start = Number(list.getAttribute?.('start') ?? 1) || 0;
    const marker = list.nodeName === 'OL' ? `${start + childrenOf(list, 'LI').indexOf(node)}. ` : '- ';
    const body = content.replace(/^\n+|\s+$/g, '').replace(/\n(?=[^\n])/g, `\n${' '.repeat(marker.length)}`);
    return `${marker}${body}${node.nextSibling ? '\n' : ''}`;
  },
});
turndown.addRule('strikethrough', { filter: ['del', 's'], replacement: (content) => (content.trim() ? `~~${content}~~` : content) });
turndown.addRule('checkbox', {
  filter: (node) => node.nodeName === 'INPUT' && node.getAttribute('type') === 'checkbox',
  replacement: (_, node) => checkboxMark(node, '[x]', '[ ]'),
});
turndown.addRule('table', {
  filter: 'table',
  replacement(_, table) {
    const rows = rowsOf(table).map((cells) =>
      cells.map((cell) => turndown.turndown(cell).replace(/\s*\n\s*/g, ' ').replace(/(?<!\\)\|/g, '\\|'))
    );
    if (!rows.length) return '';
    const width = Math.max(...rows.map((row) => row.length));
    const line = (cells) => `| ${Array.from({ length: width }, (_, i) => cells[i] ?? '').join(' | ')} |`;
    return `\n\n${[line(rows[0]), line(Array(width).fill('---')), ...rows.slice(1).map(line)].join('\n')}\n\n`;
  },
});

export const elementToMarkdown = (element) => turndown.turndown(element);

/** Texto puro, com marcadores nas listas e o endereço dos links entre parênteses. */
export function elementToPlain(element) {
  const inline = (node, keepSpaces) => {
    if (node.nodeType === 3) return keepSpaces ? node.nodeValue : node.nodeValue.replace(/\s+/g, ' ');
    if (node.nodeName === 'BR') return '\n';
    if (node.nodeName === 'IMG') return node.getAttribute('alt') ?? '';
    if (node.nodeName === 'INPUT') return checkboxMark(node, '[x]', '[ ]');
    const text = Array.from(node.childNodes).map((child) => inline(child, keepSpaces)).join('');
    const href = node.nodeName === 'A' && node.getAttribute('href');
    return href && !href.startsWith('#') && href !== text && href !== `mailto:${text}` ? `${text} (${href})` : text;
  };
  const tidy = (text) => text.replace(/ *\n */g, '\n').replace(/ {2,}/g, ' ').trim();

  // Devolve os blocos de texto do elemento; o chamador decide como separá-los.
  const blocks = (parent) => {
    const out = [];
    let run = '';
    const flush = () => {
      if (tidy(run)) out.push(tidy(run));
      run = '';
    };
    for (const node of Array.from(parent.childNodes)) {
      if (!isBlock(node)) {
        run += inline(node);
        continue;
      }
      flush();
      if (node.nodeName === 'HR') out.push('---');
      else if (node.nodeName === 'PRE') out.push(inline(node, true).replace(/\n$/, ''));
      else if (node.nodeName === 'TABLE') out.push(rowsOf(node).map((cells) => cells.map((cell) => tidy(inline(cell)).replaceAll('\n', ' ')).join('\t')).join('\n'));
      else if (node.nodeName === 'UL' || node.nodeName === 'OL') {
        const start = Number(node.getAttribute('start') ?? 1) || 0;
        const items = childrenOf(node, 'LI').map((item, i) => {
          const marker = node.nodeName === 'OL' ? `${start + i}. ` : '- ';
          return marker + blocks(item).join('\n').replaceAll('\n', `\n${' '.repeat(marker.length)}`);
        });
        if (items.length) out.push(items.join('\n'));
      } else out.push(...blocks(node));
    }
    flush();
    return out;
  };
  return blocks(element).join('\n\n');
}

/**
 * Adapta o conteúdo a editores com poucos recursos, como Medium e Substack. Altera o próprio elemento:
 * tabelas viram listas, listas internas sobem para o primeiro nível, títulos ficam em três níveis
 * e caixas de seleção viram símbolos.
 */
export function simplify(root) {
  const doc = root.ownerDocument;
  const create = (name, children) => {
    const element = doc.createElement(name);
    appendAll(element, children);
    return element;
  };
  const all = (selector) => Array.from(root.querySelectorAll(selector));

  for (const box of all('input')) box.replaceWith(doc.createTextNode(checkboxMark(box, '☑', '☐')));
  for (const title of all('h4, h5, h6')) title.replaceWith(create('h3', title.childNodes));

  // Tabelas de dentro para fora. Cada linha vira um item "Coluna: valor; Coluna: valor".
  for (const table of all('table').reverse()) {
    const [head = [], ...rows] = rowsOf(table);
    const names = head.map((cell) => cell.textContent.trim());
    const items = (rows.length ? rows : [head]).map((cells) => {
      const item = create('li', []);
      cells.forEach((cell, i) => {
        if (i) appendAll(item, ['; ']);
        if (rows.length && names[i]) appendAll(item, [create('strong', [`${names[i]}:`]), ' ']);
        appendAll(item, cell.childNodes);
      });
      return item;
    });
    table.replaceWith(create('ul', items));
  }

  // Da mais interna para a mais externa: os itens passam para depois do item que os continha.
  for (let inner; (inner = all('li ul, li ol').at(-1)); ) {
    const parent = inner.parentNode.closest('li');
    const items = childrenOf(inner, 'LI');
    for (const item of items) {
      item.insertBefore(doc.createTextNode('– '), item.firstChild);
    }
    parent.after(...items);
    inner.remove();
  }
  return root;
}

/** HTML com um bloco por linha, para facilitar a leitura. */
export const elementToHtml = (element) =>
  Array.from(element.childNodes)
    .map((node) => (isBlock(node) ? `\n${node.outerHTML}\n` : node.nodeType === 1 ? node.outerHTML : escapeHtml(node.nodeValue ?? '')))
    .join('')
    .replace(/\n\s*\n/g, '\n')
    .trim();

/**
 * Prepara HTML colado do Word, Google Docs ou de páginas: transforma negrito e itálico feitos com
 * estilos em <strong> e <em>. Recebe o <body> de um documento ainda não exibido.
 */
export function normalizePasted(body) {
  const doc = body.ownerDocument;
  for (const element of Array.from(body.querySelectorAll('[style]'))) {
    const style = element.getAttribute('style');
    const weight = /font-weight:\s*(\w+)/i.exec(style)?.[1];
    const bold = weight && (weight === 'bold' || Number(weight) >= 600);
    const inTitle = element.closest('h1, h2, h3, h4, h5, h6');
    // O Google Docs envolve tudo em <b style="font-weight:normal">.
    if (element.nodeName === 'B' && weight && !bold) {
      element.replaceWith(...Array.from(element.childNodes));
      continue;
    }
    if (isBlock(element) || !element.textContent.trim()) continue;
    const wrap = (name) => {
      const wrapper = doc.createElement(name);
      appendAll(wrapper, element.childNodes);
      element.appendChild(wrapper);
    };
    if (bold && !inTitle && !element.closest('b, strong')) wrap('strong');
    if (/font-style:\s*italic/i.test(style) && !element.closest('i, em')) wrap('em');
    if (/text-decoration[\w-]*:[^;]*line-through/i.test(style) && !element.closest('s, del')) wrap('s');
  }
  return body;
}
