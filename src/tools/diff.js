// Comparação de textos por linha e por palavra.
// Não depende da página: funciona em navegadores e no Node.js.

import { FormatError, printJson, tokenizeJson } from './json.js';

export const MAX_LENGTH = 500_000;
const MAX_LINES = 20_000;
const MAX_DEPTH = 100;
const MAX_EDITS = 1500; // acima disso, o trecho é tratado como todo diferente
const MIN_SIMILARITY = 0.4;

/**
 * Pares [i, j] de itens iguais em a e b, em ordem. Usa o algoritmo de Myers, que encontra o menor número de mudanças.
 * Devolve null se houver mudanças demais.
 */
function shortestPath(a, b, maxEdits) {
  const [n, m] = [a.length, b.length];
  const limit = Math.min(n + m, maxEdits);
  let reach = new Int32Array(2 * limit + 3).fill(-1);
  const middle = limit + 1;
  reach[middle + 1] = 0;
  const history = [];
  for (let edits = 0; edits <= limit; edits++) {
    for (let k = -edits; k <= edits; k += 2) {
      const down = k === -edits || (k !== edits && reach[middle + k - 1] < reach[middle + k + 1]);
      let x = down ? reach[middle + k + 1] : reach[middle + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) {
        x++;
        y++;
      }
      reach[middle + k] = x;
      if (x >= n && y >= m) return trace(history, edits, k, x);
    }
    history.push(reach.slice(middle - edits - 1, middle + edits + 2));
  }
  return null;

  function trace(steps, total, lastK, lastX) {
    const pairs = [];
    let [k, x] = [lastK, lastX];
    for (let edits = total; edits > 0; edits--) {
      const previous = steps[edits - 1];
      const at = (diagonal) => previous[diagonal + edits] ?? -1;
      const down = k === -edits || (k !== edits && at(k - 1) < at(k + 1));
      const startX = down ? at(k + 1) : at(k - 1) + 1;
      while (x > startX) pairs.push([--x, x - k]);
      k += down ? 1 : -1;
      x = at(k);
    }
    while (x > 0) pairs.push([--x, x]);
    return pairs.reverse();
  }
}

/** Pares de itens iguais. Antes de comparar tudo, ancora nos itens que aparecem uma única vez em cada lado. */
export function matchItems(a, b) {
  const pairs = [];
  const compare = (a0, a1, b0, b1, depth) => {
    while (a0 < a1 && b0 < b1 && a[a0] === b[b0]) pairs.push([a0++, b0++]);
    const tail = [];
    while (a0 < a1 && b0 < b1 && a[a1 - 1] === b[b1 - 1]) tail.push([--a1, --b1]);
    if (a0 < a1 && b0 < b1) {
      const path = shortestPath(a.slice(a0, a1), b.slice(b0, b1), MAX_EDITS);
      if (path) for (const [i, j] of path) pairs.push([a0 + i, b0 + j]);
      else if (depth < 20) {
        let [i, j] = [a0, b0];
        for (const [x, y] of [...anchors(a0, a1, b0, b1), [a1, b1]]) {
          compare(i, x, j, y, depth + 1);
          if (x < a1) pairs.push([x, y]);
          [i, j] = [x + 1, y + 1];
        }
      }
    }
    pairs.push(...tail.reverse());
  };

  // Maior sequência crescente entre os itens únicos dos dois lados.
  const anchors = (a0, a1, b0, b1) => {
    const unique = (list, from, to) => {
      const seen = new Map();
      for (let i = from; i < to; i++) seen.set(list[i], seen.has(list[i]) ? -1 : i);
      return seen;
    };
    const inB = unique(b, b0, b1);
    const common = [];
    for (const [item, i] of unique(a, a0, a1)) if (i >= 0 && inB.get(item) >= 0) common.push({ i, j: inB.get(item), previous: null });
    const ends = [];
    for (const entry of common) {
      let [low, high] = [0, ends.length];
      while (low < high) {
        const half = (low + high) >> 1;
        if (ends[half].j < entry.j) low = half + 1;
        else high = half;
      }
      entry.previous = ends[low - 1] ?? null;
      ends[low] = entry;
    }
    const chain = [];
    for (let entry = ends.at(-1); entry; entry = entry.previous) chain.push([entry.i, entry.j]);
    return chain.reverse();
  };

  compare(0, a.length, 0, b.length, 0);
  return pairs;
}

const normalizer = ({ ignoreSpace, ignoreCase, json }) => (text) => {
  // Em JSON, a vírgula no fim só indica se há outro item depois.
  const line = json ? text.replace(/,$/, '') : text;
  const spaced = ignoreSpace ? line.trim().replace(/\s+/g, ' ') : line;
  return ignoreCase ? spaced.toLowerCase() : spaced;
};

/** Compara duas linhas por palavra. Devolve { left, right, similarity }, com trechos { text, changed }. */
export function compareWords(left, right, options = {}) {
  const normalize = normalizer(options);
  const split = (text) => text.match(/[\p{L}\p{M}\p{N}_]+|\s+|[^\p{L}\p{M}\p{N}_\s]/gu) ?? [];
  const [a, b] = [split(left), split(right)];
  if (a.length + b.length > 4000) return { left: [{ text: left, changed: true }], right: [{ text: right, changed: true }], similarity: 0 };
  // Com ignoreSpace, qualquer espaço equivale a outro.
  const key = (word) => (options.ignoreSpace && /^\s/.test(word) ? ' ' : word === ',' ? word : normalize(word));
  const pairs = matchItems(a.map(key), b.map(key));
  const parts = (words, kept) => {
    const out = [];
    words.forEach((text, i) => {
      const irrelevant = (options.ignoreSpace && /^\s/.test(text)) || (options.json && text === ',' && i === words.length - 1);
      const changed = !kept.has(i) && !irrelevant;
      if (out.at(-1)?.changed === changed) out.at(-1).text += text;
      else out.push({ text, changed });
    });
    return out;
  };
  const weight = (words) => words.reduce((sum, word) => sum + (/^\s/.test(word) ? 0 : word.length), 0);
  const total = weight(a) + weight(b);
  return {
    left: parts(a, new Set(pairs.map(([i]) => i))),
    right: parts(b, new Set(pairs.map(([, j]) => j))),
    similarity: total ? (2 * weight(pairs.map(([i]) => a[i]))) / total : 1,
  };
}

/** Reescreve um JSON com as chaves em ordem e recuo padrão, sem alterar os valores. */
export function canonicalJson(text) {
  const { tokens, depth } = tokenizeJson(text);
  if (depth > MAX_DEPTH) throw new FormatError('tooDeep');
  let at = 0;
  const read = () => {
    const token = tokens[at++];
    if (token === '[') {
      const items = [];
      while (tokens[at] !== ']') {
        items.push(read());
        if (tokens[at] === ',') at++;
      }
      at++;
      return ['[', ...items.flatMap((item, i) => (i ? [',', ...item] : item)), ']'];
    }
    if (token !== '{') return [token];
    const entries = [];
    while (tokens[at] !== '}') {
      const raw = tokens[at];
      at += 2; // chave e dois-pontos
      entries.push({ key: JSON.parse(raw), tokens: [raw, ':', ...read()] });
      if (tokens[at] === ',') at++;
    }
    at++;
    entries.sort((x, y) => (x.key < y.key ? -1 : x.key > y.key ? 1 : 0));
    return ['{', ...entries.flatMap((entry, i) => (i ? [',', ...entry.tokens] : entry.tokens)), '}'];
  };
  return printJson(read());
}

/**
 * Compara dois textos.
 * - ignoreSpace, ignoreCase, ignoreEmpty: diferenças que não contam
 * - json: compara como JSON, sem considerar formatação nem a ordem das chaves
 * Devolve { rows, added, removed, changed }. Cada linha é { type, left, right }: type é 'same', 'changed', 'removed'
 * ou 'added'; left e right são { number, text, parts } ou null. Erros de JSON trazem `side`: 'left' ou 'right'.
 */
export function compareTexts(left, right, options = {}) {
  const normalize = normalizer(options);
  const prepare = (text, side) => {
    if (text.length > MAX_LENGTH) throw new FormatError('tooLong');
    let source = text;
    if (options.json && text.trim()) {
      try {
        source = canonicalJson(text);
      } catch (error) {
        throw Object.assign(error, { side });
      }
    }
    const lines = source ? source.replace(/(?:\r\n|[\r\n])$/, '').split(/\r\n|[\r\n]/) : [];
    if (lines.length > MAX_LINES) throw new FormatError('tooLong');
    const numbered = lines.map((line, i) => ({ number: i + 1, text: line }));
    return options.ignoreEmpty ? numbered.filter((line) => line.text.trim()) : numbered;
  };
  const [a, b] = [prepare(left, 'left'), prepare(right, 'right')];
  const pairs = matchItems(a.map((line) => normalize(line.text)), b.map((line) => normalize(line.text)));

  const rows = [];
  const count = { added: 0, removed: 0, changed: 0 };
  const push = (type, l, r) => {
    rows.push({ type, left: l, right: r });
    if (type !== 'same') count[type]++;
  };
  let [i, j] = [0, 0];
  for (const [x, y] of [...pairs, [a.length, b.length]]) {
    // Linhas parecidas ficam lado a lado, na ordem; as demais são removidas ou adicionadas.
    while (i < x || j < y) {
      if (i < x && j < y) {
        const words = compareWords(a[i].text, b[j].text, options);
        if (words.similarity >= MIN_SIMILARITY) {
          push('changed', { ...a[i++], parts: words.left }, { ...b[j++], parts: words.right });
          continue;
        }
        // Sem semelhança: sai primeiro o lado com mais linhas sobrando.
        if (x - i >= y - j) push('removed', a[i++], null);
        else push('added', null, b[j++]);
      } else if (i < x) push('removed', a[i++], null);
      else push('added', null, b[j++]);
    }
    if (x < a.length) push('same', a[i++], b[j++]);
  }
  return { rows, ...count };
}

/** Agrupa as linhas em blocos, escondendo as iguais longe das mudanças. Devolve [{ rows } ou { hidden }]. */
export function foldRows(rows, context = 3) {
  const near = new Uint8Array(rows.length);
  rows.forEach(({ type }, i) => {
    if (type !== 'same') near.fill(1, Math.max(0, i - context), i + context + 1);
  });
  const blocks = [];
  rows.forEach((row, i) => {
    const last = blocks.at(-1);
    if (near[i]) {
      if (last?.rows) last.rows.push(row);
      else blocks.push({ rows: [row] });
    } else if (last?.hidden) last.hidden++;
    else blocks.push({ hidden: 1 });
  });
  return blocks;
}

/** Escreve o resultado no formato unificado, como o do comando diff -u. */
export function toUnified(rows, context = 3) {
  const out = [];
  let [left, right] = [1, 1];
  for (const block of foldRows(rows, context)) {
    if (block.hidden) {
      left += block.hidden;
      right += block.hidden;
      continue;
    }
    const oldLines = block.rows.filter((row) => row.left).length;
    const newLines = block.rows.filter((row) => row.right).length;
    const range = (start, size) => `${size ? start : start - 1}${size === 1 ? '' : `,${size}`}`;
    out.push(`@@ -${range(left, oldLines)} +${range(right, newLines)} @@`);
    let added = [];
    for (const { type, left: l, right: r } of block.rows) {
      if (type === 'same') {
        out.push(...added, ` ${r.text}`);
        added = [];
      } else {
        if (l) out.push(`-${l.text}`);
        if (r) added.push(`+${r.text}`);
      }
    }
    out.push(...added);
    left += oldLines;
    right += newLines;
  }
  return out.length ? `--- a\n+++ b\n${out.join('\n')}\n` : '';
}
