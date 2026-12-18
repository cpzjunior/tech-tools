| 🇺🇸 [en](README.md) | 🇪🇸 [es](README.es.md) | 🇮🇹 [it](README.it.md) | 🇧🇷 [pt-BR](README.pt-BR.md) |
|---|---|---|---|

# tech-tools

Strumenti semplici e privati per sviluppatori, che funzionano interamente nel browser: [cpzjunior.github.io/tech-tools](https://cpzjunior.github.io/tech-tools/it/).

Nessun tracciamento e nessun invio di dati. Open source e facile da aggiungere al tuo sito.

## Strumenti

| Strumento | Descrizione |
|---|---|
| [Generatore di GUID](https://cpzjunior.github.io/tech-tools/it/guid/) | GUID v4 (casuali) e v7 (ordinabili per data), fino a 1000 alla volta, in diversi formati. |
| [Formattatore JSON e YAML](https://cpzjunior.github.io/tech-tools/it/json-yaml/) | Formatta, convalida e converte JSON e YAML, conservando i numeri grandi e, in YAML, i commenti. |
| [Decodificatore JWT](https://cpzjunior.github.io/tech-tools/it/jwt/) | Legge il contenuto di un JWT e ne verifica la firma (HS, RS, PS ed ES, con SHA-256, 384 o 512). |
| [Formattatore SQL](https://cpzjunior.github.io/tech-tools/it/sql/) | Formatta query per SQL Server, PostgreSQL, MySQL, SQLite e Oracle. |

L'interfaccia è disponibile in inglese, spagnolo, italiano e portoghese brasiliano.

## Privacy che puoi verificare

- Tutta l'elaborazione avviene nel browser. Non ci sono server, strumenti di analisi né cookie.
- Una [Content Security Policy](src/layouts/Base.astro) con `connect-src 'none'` blocca le richieste di rete fatte dagli script della pagina, e possono essere eseguiti solo script del sito stesso.
- Nulla viene memorizzato: ciò che inserisci resta nella memoria della pagina, mai nei cookie, nell'archiviazione del browser o nell'indirizzo. Le pagine JWT, JSON e YAML e SQL eliminano il loro contenuto quando esci.
- I valori casuali provengono da `crypto.getRandomValues` e le firme sono verificate con la Web Crypto API.
- Le dipendenze dirette sono tre: [Astro](https://astro.build) genera il sito, mentre [yaml](https://github.com/eemeli/yaml) e [sql-formatter](https://github.com/sql-formatter-org/sql-formatter) vengono eseguite solo nelle pagine che le usano.

GitHub Pages ospita il sito e, come qualsiasi servizio di hosting, riceve i normali dati di accesso, come l'indirizzo IP.

## Usalo nel tuo sito

1. Crea un fork di questo repository.
2. Modifica [`src/config.js`](src/config.js): indirizzo, autore, link e colori. `base` deve corrispondere al nome del repository.
3. Sostituisci `public/favicon.svg`.
4. In **Settings → Pages → Source**, scegli **GitHub Actions**.
5. Fai push su `main` oppure esegui **Actions → Deploy → Run workflow**.

Per usare solo la logica, copia il file dello strumento da [`src/tools/`](src/tools/). `guid.js` non ha dipendenze, `jwt.js` richiede `json.js`, `json-yaml.js` richiede `json.js` e il pacchetto `yaml`, e `sql.js` richiede `json.js` e il pacchetto `sql-formatter`. Per esempio:

```js
import { generateGuids, formatGuid } from './guid.js';

generateGuids({ version: 7, count: 10 }).map((g) => formatGuid(g, { uppercase: true }));
```

## Esecuzione in locale

Richiede Node.js 22.23.4 o versione successiva.

```bash
npm install
npm run dev      # http://localhost:4321/tech-tools/
npm test
npm run build    # output in dist/
```

## Struttura

| Percorso | Descrizione |
|---|---|
| `src/config.js` | Indirizzo, autore, link e colori. |
| `src/i18n.js` | Lingue, percorsi e tutti i testi dell'interfaccia. |
| `src/tools/` | Logica di ogni strumento, indipendente dalla pagina, ed elenco degli strumenti pubblicati. |
| `src/components/` | Pagina iniziale e interfaccia di ogni strumento. |
| `src/layouts/Base.astro` | HTML di base, metadati, criteri di sicurezza e stili globali. |
| `src/pages/` | Percorsi delle pagine e foglio di stile con i colori configurati. |
| `tests/` | Test della logica. |

### Aggiungere uno strumento

1. Scrivi la logica in `src/tools/<id>.js` e i relativi test in `tests/<id>.test.js`.
2. Aggiungi l'id a `src/tools/index.js`.
3. Aggiungi i testi a `src/i18n.js`, in tutte le lingue.
4. Crea il componente in `src/components/` e includilo in `src/pages/[...path].astro`.

## Contribuire

Suggerimenti e correzioni sono benvenuti, soprattutto le revisioni delle traduzioni. Consulta la [guida per contribuire](CONTRIBUTING.it.md).

## Licenza

[MIT](LICENSE)
