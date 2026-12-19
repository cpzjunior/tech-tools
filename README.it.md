| 🇺🇸 [en](README.md) | 🇪🇸 [es](README.es.md) | 🇮🇹 [it](README.it.md) | 🇧🇷 [pt-BR](README.pt-BR.md) |
|---|---|---|---|

# tech-tools

Strumenti semplici e privati per sviluppatori, che funzionano interamente nel browser: [cpzjunior.github.io/tech-tools](https://cpzjunior.github.io/tech-tools/it/).

Nessun tracciamento e nessun invio di dati. Open source e facile da aggiungere al tuo sito.

## Strumenti

| Strumento | Descrizione |
|---|---|
| [Codificatore e decodificatore Base64](https://cpzjunior.github.io/tech-tools/it/base64/) | Codifica e decodifica testi e file fino a 10 MB, nelle varianti standard e per URL. |
| [Generatore di dati di prova brasiliani](https://cpzjunior.github.io/tech-tools/it/test-data/) | Genera persone e aziende brasiliane fittizie con CPF e CNPJ, incluso il formato alfanumerico, e controlla le cifre. |
| [Spiegazione delle espressioni cron](https://cpzjunior.github.io/tech-tools/it/cron/) | Spiega le espressioni di Linux, AWS EventBridge, Quartz e Azure Functions, mostra le prossime esecuzioni e converte tra i sistemi. |
| [Convertitore di date e timestamp](https://cpzjunior.github.io/tech-tools/it/dates/) | Converte timestamp Unix e date in qualsiasi fuso orario, calcola differenze e aggiunge giorni, giorni lavorativi, mesi o anni. |
| [Generatore di GUID](https://cpzjunior.github.io/tech-tools/it/guid/) | GUID v4 (casuali) e v7 (ordinabili per data), fino a 1000 alla volta, in diversi formati. |
| [Ridimensionatore e convertitore di immagini](https://cpzjunior.github.io/tech-tools/it/image/) | Ridimensiona, ritaglia, converte e comprime immagini, fino a 50 alla volta, e crea PDF. Il risultato non contiene posizione né dati della fotocamera. |
| [Formattatore JSON, YAML e CSV](https://cpzjunior.github.io/tech-tools/it/json-yaml/) | Formatta, convalida e converte JSON, YAML e CSV, conservando i numeri grandi, gli zeri iniziali e, in YAML, i commenti. |
| [Decodificatore JWT](https://cpzjunior.github.io/tech-tools/it/jwt/) | Legge il contenuto di un JWT e ne verifica la firma (HS, RS, PS ed ES, con SHA-256, 384 o 512). |
| [Generatore e lettore di codici QR](https://cpzjunior.github.io/tech-tools/it/qr-code/) | Crea codici QR per link, Wi-Fi e contatti, in PNG o SVG, e li legge dalle immagini. |
| [Tester di regex](https://cpzjunior.github.io/tech-tools/it/regex/) | Evidenzia corrispondenze e gruppi, prova sostituzioni, spiega l'espressione e interrompe quelle che si bloccano. |
| [Formattatore SQL](https://cpzjunior.github.io/tech-tools/it/sql/) | Formatta query per SQL Server, PostgreSQL, MySQL, SQLite e Oracle. |
| [Strumenti per testi ed elenchi](https://cpzjunior.github.io/tech-tools/it/text/) | Combina operazioni per pulire, ordinare, dividere, unire, convertire e confrontare testi ed elenchi. |
| [Confronto di testi (diff)](https://cpzjunior.github.io/tech-tools/it/diff/) | Confronta due testi o JSON, per riga e per parola. |
| [Generatore e codificatore di URL](https://cpzjunior.github.io/tech-tools/it/url/) | Trasforma titoli in URL e codifica o decodifica indirizzi. |
| [Convertitore di testo per il web](https://cpzjunior.github.io/tech-tools/it/web-text/) | Converte tra Markdown, HTML, testo formattato e testo semplice, con una versione semplificata per Medium e Substack, e salva come PDF. |

L'interfaccia è disponibile in inglese, spagnolo, italiano e portoghese brasiliano.

## Privacy che puoi verificare

- Tutta l'elaborazione avviene nel browser. Non ci sono server, strumenti di analisi né cookie.
- Una [Content Security Policy](src/layouts/Base.astro) con `connect-src 'none'` blocca le richieste di rete fatte dagli script della pagina, e possono essere eseguiti solo script del sito stesso.
- Nulla viene memorizzato: ciò che inserisci resta nella memoria della pagina, mai nei cookie, nell'archiviazione del browser o nell'indirizzo. Le pagine che ricevono testi o file li eliminano quando esci.
- I valori casuali provengono da `crypto.getRandomValues` e le firme sono verificate con la Web Crypto API.
- [Astro](https://astro.build) genera il sito. Queste librerie vengono eseguite solo nelle pagine che le usano: [yaml](https://github.com/eemeli/yaml), [sql-formatter](https://github.com/sql-formatter-org/sql-formatter), [marked](https://github.com/markedjs/marked), [turndown](https://github.com/mixmark-io/turndown), [DOMPurify](https://github.com/cure53/DOMPurify), [qr](https://github.com/paulmillr/qr) e [regexpp](https://github.com/eslint-community/regexpp).

GitHub Pages ospita il sito e, come qualsiasi servizio di hosting, riceve i normali dati di accesso, come l'indirizzo IP.

## Usalo nel tuo sito

Un fork pubblica la tua copia su `https://<tuo-utente>.github.io/<repository>/`. L'indirizzo viene rilevato automaticamente.

1. Crea un fork di questo repository. Puoi cambiarne il nome: fa parte dell'indirizzo.
2. Nella scheda **Actions**, abilita i workflow. GitHub li disabilita nei fork.
3. In **Settings → Pages → Source**, scegli **GitHub Actions**.
4. Modifica [`src/config.js`](src/config.js) e sostituisci `public/favicon.svg`.
5. Fai commit su `main`. Il sito viene pubblicato in pochi minuti. Per pubblicare di nuovo senza modifiche, usa **Actions → Deploy → Run workflow**.

| Campo in `src/config.js` | Che cosa cambia |
|---|---|
| `name` | Nome del sito, nella pagina iniziale e nei titoli. |
| `author` | Il tuo nome, nel piè di pagina e nel link per tornare indietro. |
| `home` | Link per tornare indietro nella pagina iniziale: un indirizzo, uno per lingua o `null` per rimuoverlo. |
| `colors` | Colori, e se il tema è scuro o chiaro. |
| `site`, `base`, `repo` | Lasciali a `null`, tranne se usi un dominio tuo o un altro repository per il codice. |

Se `author` o `home` hanno ancora i valori originali, il deploy mostra un avviso.

### Modifiche facoltative

- **Dominio tuo:** compila `site`, per esempio `https://tools.example.com`, e configura il dominio in **Settings → Pages**.
- **Meno strumenti:** rimuovi righe da [`src/tools/index.js`](src/tools/index.js).
- **Meno lingue:** rimuovi elementi da `LANGS` in [`src/i18n.js`](src/i18n.js). L'inglese (`en`) deve restare.
- **Aggiornamenti:** usa **Sync fork** su GitHub per ricevere nuovi strumenti e correzioni.

### Riconoscimento

Il piè di pagina di un fork rimanda al tuo codice e a questo progetto. La Licenza MIT richiede di conservare il file [`LICENSE`](LICENSE), con il relativo avviso di copyright. Mantenere il link nel piè di pagina è facoltativo, ma gradito.

### Usare solo la logica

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
| `src/config.js` | Nome, autore, link, colori e indirizzo. |
| `src/i18n.js` | Lingue, percorsi e tutti i testi dell'interfaccia. |
| `src/tools/` | Logica di ogni strumento, indipendente dalla pagina, ed elenco degli strumenti pubblicati. |
| `src/text-tool.js` | Comportamento comune delle pagine che trasformano un testo in un altro, create con `TextTool.astro`. |
| `src/components/` | Pagina iniziale e interfaccia di ogni strumento. |
| `src/layouts/Base.astro` | HTML di base, metadati, criteri di sicurezza e stili globali. |
| `src/pages/` | Percorsi delle pagine e foglio di stile con i colori configurati. |
| `tests/` | Test della logica. |

### Aggiungere uno strumento

1. Scrivi la logica in `src/tools/<id>.js` e i relativi test in `tests/<id>.test.js`.
2. Aggiungi l'id a `src/tools/index.js`, nell'ordine alfabetico del nome in inglese.
3. Aggiungi i testi a `src/i18n.js`, in tutte le lingue.
4. Crea il componente in `src/components/` e includilo in `src/pages/[...path].astro`.

## Contribuire

Suggerimenti e correzioni sono benvenuti, soprattutto le revisioni delle traduzioni. Consulta la [guida per contribuire](CONTRIBUTING.it.md).

## Licenza

[MIT](LICENSE)
