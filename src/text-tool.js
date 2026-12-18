// Comportamento das páginas criadas com src/components/TextTool.astro.
// Nada é armazenado: entrada e resultado ficam em memória e são apagados ao sair da página.

const PREVIEW = 200_000; // um texto muito longo em um campo travaria a página

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, name) => values[name]);

/**
 * Liga os campos da página à função `convert(texto, opções, mensagens)`, que devolve { output, status, html }
 * ou lança um erro com `code` e, se houver, `line` e `column`. Com `html`, o botão copia também o texto formatado.
 * - onInput: chamada quando a pessoa altera a entrada
 * - onClear: chamada ao limpar e, com o argumento true, ao sair da página
 */
export function setupTextTool(tool, convert, { onInput, onClear } = {}) {
  const root = document.getElementById(tool);
  const $ = (id) => document.getElementById(`${tool}-${id}`);
  const messages = JSON.parse(root.dataset.messages);
  const fields = [...root.querySelectorAll('[data-option]')];
  const conditional = [...root.querySelectorAll('[data-when]')].map((element) => [element, JSON.parse(element.dataset.when)]);
  const [input, output, status, copy] = ['input', 'output', 'status', 'copy'].map($);
  const copyLabel = copy.textContent;
  let result = '';
  let html = null;
  let timer = null;

  const readOptions = () =>
    Object.fromEntries(
      fields.map((field) => [field.dataset.option, field.type === 'checkbox' ? field.checked : field.value])
    );

  function showError(error) {
    const message = messages[error.code] ?? messages.syntax ?? messages.failed;
    const place = error.line ? ` ${fill(messages.place, error)}` : '';
    status.textContent = `✕ ${message}${place}`;
    status.dataset.level = 'bad';
  }

  function run() {
    clearTimeout(timer);
    timer = null;
    const options = readOptions();
    for (const [element, when] of conditional) {
      element.hidden = !Object.entries(when).every(([id, values]) => values.includes(options[id]));
    }
    result = '';
    html = null;
    output.value = '';
    status.dataset.level = '';
    let notes = [];
    try {
      const converted = convert(input.value, options, messages);
      result = converted.output;
      html = converted.html ?? null;
      output.value = result.slice(0, PREVIEW);
      notes = [converted.status, result.length > PREVIEW && messages.preview];
      status.textContent = notes.filter(Boolean).join(' ');
    } catch (error) {
      showError(error);
    }
  }

  function clear(leaving = false) {
    input.value = '';
    onClear?.(leaving);
    run();
  }

  input.addEventListener('input', () => {
    onInput?.();
    clearTimeout(timer);
    timer = setTimeout(run, 150);
  });
  for (const field of fields) field.addEventListener(field.type === 'number' ? 'input' : 'change', run);
  $('clear').addEventListener('click', () => {
    clear();
    input.focus();
  });
  copy.addEventListener('click', async () => {
    if (timer) run(); // a última digitação ainda não foi processada
    if (!result) return;
    try {
      if (html) {
        const types = { 'text/html': html, 'text/plain': result };
        const blobs = Object.entries(types).map(([type, text]) => [type, new Blob([text], { type })]);
        await navigator.clipboard.write([new ClipboardItem(Object.fromEntries(blobs))]);
      } else await navigator.clipboard.writeText(result);
      copy.textContent = messages.copied;
      setTimeout(() => (copy.textContent = copyLabel), 1500);
    } catch {
      output.select();
      status.textContent = messages.copyFailed;
    }
  });
  // Sem isso, o navegador poderia manter o texto em cache ao sair da página e voltar.
  addEventListener('pagehide', () => clear(true));
  clear();

  return { $, input, run, showError };
}
