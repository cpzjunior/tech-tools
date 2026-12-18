// Leitura e formatação de JSON (RFC 8259) sem reescrever os valores:
// números grandes, decimais longos e chaves repetidas saem exatamente como entraram.
// Não depende da página: funciona em navegadores e no Node.js.

const MAX_DEPTH = 100;

/** Erro com um código estável em `code` e a posição (a partir de 1) em `line` e `column`. */
export class FormatError extends Error {
  constructor(code, { line, column } = {}) {
    super(line ? `${code} (${line}:${column})` : code);
    this.name = 'FormatError';
    Object.assign(this, { code, line, column });
  }
}

/** Converte uma posição do texto em linha e coluna. */
export function positionAt(text, offset) {
  const before = text.slice(0, offset).split(/\r\n|[\r\n]/);
  return { line: before.length, column: before.at(-1).length + 1 };
}

const SPACE = /[ \t\r\n]*/y;
const VALUE = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/y;
const CHARS = /[^"\\\u0000-\u001f]*/y;
const ESCAPE = /\\(?:["\\/bfnrt]|u[\da-fA-F]{4})/y;

function match(regex, text, at) {
  regex.lastIndex = at;
  return regex.exec(text)?.[0] ?? null;
}

/**
 * Valida o texto e o divide em tokens. Lança FormatError na primeira falha.
 * Devolve { tokens, depth, duplicate }: `duplicate` é a posição da primeira chave repetida, se houver.
 */
export function tokenizeJson(text) {
  const tokens = [];
  const stack = []; // um Set de chaves por objeto aberto; null por lista aberta
  let depth = 0;
  let duplicate = null;
  let at = 0;
  let state = 'value'; // value, first (valor ou fim da lista), key, firstKey, colon, next, end

  const fail = () => {
    throw new FormatError(at >= text.length ? 'unexpectedEnd' : 'syntax', positionAt(text, at));
  };
  const readString = () => {
    const start = at++;
    for (;;) {
      at += match(CHARS, text, at).length;
      if (text[at] === '"') return text.slice(start, ++at);
      const escape = match(ESCAPE, text, at);
      if (!escape) fail();
      at += escape.length;
    }
  };

  for (;;) {
    at += match(SPACE, text, at).length;
    if (state === 'end' && at >= text.length) return { tokens, depth, duplicate };
    const char = text[at];
    const after = stack.length ? 'next' : 'end';

    if (state === 'colon') {
      if (char !== ':') fail();
      tokens.push(':');
      at++;
      state = 'value';
    } else if (state === 'key' || (state === 'firstKey' && char !== '}')) {
      if (char !== '"') fail();
      const start = at;
      const raw = readString();
      const key = JSON.parse(raw);
      if (stack.at(-1).has(key)) duplicate ??= positionAt(text, start);
      stack.at(-1).add(key);
      tokens.push(raw);
      state = 'colon';
    } else if (state === 'next' && char === ',') {
      tokens.push(',');
      at++;
      state = stack.at(-1) ? 'key' : 'value';
    } else if (
      (char === '}' && (state === 'firstKey' || (state === 'next' && stack.at(-1)))) ||
      (char === ']' && (state === 'first' || (state === 'next' && !stack.at(-1))))
    ) {
      tokens.push(char);
      at++;
      stack.pop();
      state = stack.length ? 'next' : 'end';
    } else if (state === 'value' || state === 'first') {
      if (char === '{' || char === '[') {
        tokens.push(char);
        at++;
        stack.push(char === '{' ? new Set() : null);
        depth = Math.max(depth, stack.length);
        state = char === '{' ? 'firstKey' : 'first';
      } else if (char === '"') {
        tokens.push(readString());
        state = after;
      } else {
        const value = match(VALUE, text, at);
        if (!value) fail();
        tokens.push(value);
        at += value.length;
        state = after;
      }
    } else fail();
  }
}

/** Indenta um JSON válido. Acima de MAX_DEPTH níveis, devolve o texto como está: indentar travaria a página. */
export function formatJson(text, { indent = 2 } = {}) {
  const { tokens, depth } = tokenizeJson(text);
  return depth > MAX_DEPTH ? text : printJson(tokens, indent);
}

/** Monta o texto a partir dos tokens. Com indent 0, gera a forma compacta. */
export function printJson(tokens, indent = 2) {
  if (!indent) return tokens.join('');
  const out = [];
  let level = 0;
  const line = () => `\n${' '.repeat(level * indent)}`;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token === '{' || token === '[') {
      if (tokens[i + 1] === '}' || tokens[i + 1] === ']') out.push(token, tokens[++i]);
      else {
        level++;
        out.push(token, line());
      }
    } else if (token === '}' || token === ']') {
      level--;
      out.push(line(), token);
    } else if (token === ',') out.push(token, line());
    else if (token === ':') out.push(': ');
    else out.push(token);
  }
  return out.join('');
}
