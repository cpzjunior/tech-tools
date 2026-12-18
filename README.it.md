| 🇺🇸 [en](README.md) | 🇪🇸 [es](README.es.md) | 🇮🇹 [it](README.it.md) | 🇧🇷 [pt-BR](README.pt-BR.md) |
|---|---|---|---|

# tech-tools

Strumenti semplici e privati per sviluppatori, che funzionano interamente nel browser: [cpzjunior.github.io/tech-tools](https://cpzjunior.github.io/tech-tools/it/).

Nessun tracciamento e nessun invio di dati. Open source e facile da aggiungere al tuo sito.

## Strumenti

| Strumento | Descrizione |
|---|---|
| [Codificatore e decodificatore Base64](https://cpzjunior.github.io/tech-tools/it/base64/) | Codifica e decodifica testi e file fino a 10 MB, nelle varianti standard e per URL. |
| [Convertitore di date e timestamp](https://cpzjunior.github.io/tech-tools/it/dates/) | Converte timestamp Unix e date in qualsiasi fuso orario, calcola differenze e aggiunge giorni, giorni lavorativi, mesi o anni. |
| [Generatore di GUID](https://cpzjunior.github.io/tech-tools/it/guid/) | GUID v4 (casuali) e v7 (ordinabili per data), fino a 1000 alla volta, in diversi formati. |
| [Formattatore JSON e YAML](https://cpzjunior.github.io/tech-tools/it/json-yaml/) | Formatta, convalida e converte JSON e YAML, conservando i numeri grandi e, in YAML, i commenti. |
| [Decodificatore JWT](https://cpzjunior.github.io/tech-tools/it/jwt/) | Legge il contenuto di un JWT e ne verifica la firma (HS, RS, PS ed ES, con SHA-256, 384 o 512). |
| [Generatore e lettore di codici QR](https://cpzjunior.github.io/tech-tools/it/qr-code/) | Crea codici QR per link, Wi-Fi e contatti, in PNG o SVG, e li legge dalle immagini. |
| [Tester di regex](https://cpzjunior.github.io/tech-tools/it/regex/) | Evidenzia corrispondenze e gruppi, prova sostituzioni, spiega l'espressione e interrompe quelle che si bloccano. |
| [Formattatore SQL](https://cpzjunior.github.io/tech-tools/it/sql/) | Formatta query per SQL Server, PostgreSQL, MySQL, SQLite e Oracle. |
| [Generatore di dati di prova brasiliani](https://cpzjunior.github.io/tech-tools/it/test-data/) | Genera persone e aziende brasiliane fittizie con CPF e CNPJ, incluso il formato alfanumerico, e controlla le cifre. |
| [Strumenti per testi ed elenchi](https://cpzjunior.github.io/tech-tools/it/text/) | Combina operazioni per pulire, ordinare, dividere, unire, convertire e confrontare testi ed elenchi. |
| [Generatore e codificatore di URL](https://cpzjunior.github.io/tech-tools/it/url/) | Trasforma titoli in URL e codifica o decodifica indirizzi. |
| [Convertitore di testo per il web](https://cpzjunior.github.io/tech-tools/it/web-text/) | Converte tra Markdown, HTML, testo formattato e testo semplice, con una versione semplificata per Medium e Substack. |

L'interfaccia è disponibile in inglese, spagnolo, italiano e portoghese brasiliano.

## Privacy che puoi verificare

- Tutta l'elaborazione avviene nel browser. Non ci sono server, strumenti di analisi né cookie.
- Una [Content Security Policy](src/layouts/Base.astro) con `connect-src 'none'` blocca le richieste di rete fatte dagli script della pagina, e possono essere eseguiti solo script del sito stesso.
- Nulla viene memorizzato: ciò che inserisci resta nella memoria della pagina, mai nei cookie, nell'archiviazione del browser o nell'indirizzo. Le pagine che ricevono testi o file li eliminano quando esci.
- I valori casuali provengono da `crypto.getRandomValues` e le firme sono verificate con la Web Crypto API.
- [Astro](https://astro.build) genera il sito. Queste librerie vengono eseguite solo nelle pagine che le usano: [yaml](https://github.com/eemeli/yaml), [sql-formatter](https://github.com/sql-formatter-org/sql-formatter), [marked](https://github.com/markedjs/marked), [turndown](https://github.com/mixmark-io/turndown), [DOMPurify](https://github.com/cure53/DOMPurify), [qr](https://github.com/paulmillr/qr) e [regexpp](https://github.com/eslint-community/regexpp).

GitHub Pages ospita il sito e, come qualsiasi servizio di hosting, riceve i normali dati di accesso, come l'indirizzo IP.

## Usalo nel tuo sito

1. Crea un fork di questo repository.
2. Modifica [`src/config.js`](src/config.js): indirizzo, autore, link e colori. `base` deve corrispondere al nome del repository.
3. Sostituisci `public/favicon.svg`.
4. In **Settings → Pages → Source**, scegli **GitHub Actions**.
5. Fai push su `main` oppure esegui **Actions → Deploy → Run workflow**.

Per usare solo la logica, copia il file dello strumento da [`src/tools/`](src/tools/). `guid.js` non ha dipendenze e gli altri richiedono `json.js` o i pacchetti importati all'inizio del file. Per esempio:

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
| `src/text-tool.js` | Comportamento comune delle pagine che trasformano un testo in un altro, create con `TextTool.astro`. |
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
