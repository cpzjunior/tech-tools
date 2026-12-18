// Idiomas, rotas e todos os textos da interface.
export const LANGS = ['en', 'es', 'it', 'pt-BR'];
export const DEFAULT_LANG = 'en';

const PREFIX = { en: '', es: 'es', it: 'it', 'pt-BR': 'pt-br' };

/** Caminho sem a base: "es/guid", "guid" ou undefined (página inicial em inglês). */
export const routePath = (lang, tool) => [PREFIX[lang], tool].filter(Boolean).join('/') || undefined;

/** Monta um endereço dentro da base configurada. */
export const withBase = (path = '') => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path}`;

export const pageUrl = (lang, tool) => {
  const path = routePath(lang, tool);
  return withBase(path ? `${path}/` : '');
};

export const T = {
  en: {
    intro: 'Simple technology tools that run entirely in your browser.',
    privacy: 'Everything runs in your browser. Nothing you enter or generate is sent anywhere.',
    verify: 'Check the source code',
    license: 'MIT License',
    sourceCode: 'Source code',
    noscript: 'This tool needs JavaScript to run in your browser.',
    tools: {
      guid: {
        name: 'GUID Generator',
        description: 'Generate v4 and v7 GUIDs (UUIDs), one at a time or in bulk.',
        version: 'Version',
        v4: 'v4: random',
        v7: 'v7: sortable by time',
        count: 'Quantity (1 to 1,000)',
        format: 'Format',
        uppercase: 'Uppercase',
        noHyphens: 'No hyphens',
        braces: 'Braces { }',
        generate: 'Generate',
        copy: 'Copy all',
        copied: 'Copied',
        copyFailed: 'Could not copy. Select the text and copy it manually.',
        result: 'Generated GUIDs',
        v7Note: 'A v7 GUID reveals when it was created. Use v4 if that should stay private.',
      },
    },
  },
  es: {
    intro: 'Herramientas tecnológicas sencillas que funcionan por completo en tu navegador.',
    privacy: 'Todo se ejecuta en tu navegador. Nada de lo que introduces o generas se envía a ningún sitio.',
    verify: 'Consulta el código fuente',
    license: 'Licencia MIT',
    sourceCode: 'Código fuente',
    noscript: 'Esta herramienta necesita JavaScript para funcionar en tu navegador.',
    tools: {
      guid: {
        name: 'Generador de GUID',
        description: 'Genera GUID (UUID) v4 y v7, de uno en uno o por lotes.',
        version: 'Versión',
        v4: 'v4: aleatorio',
        v7: 'v7: ordenable por fecha',
        count: 'Cantidad (de 1 a 1000)',
        format: 'Formato',
        uppercase: 'Mayúsculas',
        noHyphens: 'Sin guiones',
        braces: 'Llaves { }',
        generate: 'Generar',
        copy: 'Copiar todo',
        copied: 'Copiado',
        copyFailed: 'No se pudo copiar. Selecciona el texto y cópialo manualmente.',
        result: 'GUID generados',
        v7Note: 'Un GUID v7 revela cuándo se creó. Usa v4 si ese dato debe ser privado.',
      },
    },
  },
  it: {
    intro: 'Semplici strumenti tecnologici che funzionano interamente nel tuo browser.',
    privacy: 'Tutto viene eseguito nel tuo browser. Nulla di ciò che inserisci o generi viene inviato altrove.',
    verify: 'Controlla il codice sorgente',
    license: 'Licenza MIT',
    sourceCode: 'Codice sorgente',
    noscript: 'Questo strumento richiede JavaScript per funzionare nel tuo browser.',
    tools: {
      guid: {
        name: 'Generatore di GUID',
        description: 'Genera GUID (UUID) v4 e v7, uno alla volta o in blocco.',
        version: 'Versione',
        v4: 'v4: casuale',
        v7: 'v7: ordinabile per data',
        count: 'Quantità (da 1 a 1000)',
        format: 'Formato',
        uppercase: 'Maiuscole',
        noHyphens: 'Senza trattini',
        braces: 'Parentesi graffe { }',
        generate: 'Genera',
        copy: 'Copia tutto',
        copied: 'Copiato',
        copyFailed: 'Impossibile copiare. Seleziona il testo e copialo manualmente.',
        result: 'GUID generati',
        v7Note: 'Un GUID v7 rivela quando è stato creato. Usa v4 se questo dato deve restare privato.',
      },
    },
  },
  'pt-BR': {
    intro: 'Ferramentas simples de tecnologia que rodam inteiramente no seu navegador.',
    privacy: 'Tudo roda no seu navegador. Nada do que você digita ou gera é enviado para outro lugar.',
    verify: 'Confira o código-fonte',
    license: 'Licença MIT',
    sourceCode: 'Código-fonte',
    noscript: 'Esta ferramenta precisa de JavaScript para rodar no seu navegador.',
    tools: {
      guid: {
        name: 'Gerador de GUID',
        description: 'Gere GUIDs (UUIDs) v4 e v7, um por vez ou em lote.',
        version: 'Versão',
        v4: 'v4: aleatório',
        v7: 'v7: ordenável por tempo',
        count: 'Quantidade (1 a 1.000)',
        format: 'Formato',
        uppercase: 'Maiúsculas',
        noHyphens: 'Sem hifens',
        braces: 'Chaves { }',
        generate: 'Gerar',
        copy: 'Copiar tudo',
        copied: 'Copiado',
        copyFailed: 'Não foi possível copiar. Selecione o texto e copie manualmente.',
        result: 'GUIDs gerados',
        v7Note: 'Um GUID v7 revela quando foi criado. Use v4 se essa informação precisar ser privada.',
      },
    },
  },
};
