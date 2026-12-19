| 🇺🇸 [en](CONTRIBUTING.md) | 🇪🇸 [es](CONTRIBUTING.es.md) | 🇮🇹 [it](CONTRIBUTING.it.md) | 🇧🇷 [pt-BR](CONTRIBUTING.pt-BR.md) |
|---|---|---|---|

# Come contribuire

Grazie per il tuo interesse a contribuire a Tech Tools!

Correzioni, nuovi strumenti e revisioni delle traduzioni sono benvenuti.

## Passo dopo passo

1. Crea un fork del repository.
2. Crea un branch per il tuo contributo.
3. Apporta le modifiche.
4. Invia una Pull Request al branch `main`.
5. Attendi la revisione.

Per modifiche più ampie, come un nuovo strumento, apri una Issue prima di iniziare. I passaggi sono in [Aggiungere uno strumento](README.it.md#aggiungere-uno-strumento).

## Linee guida

- Tutto deve funzionare nel browser: nessuna richiesta di rete, nessun tracciamento e nessuna memorizzazione di dati.
- Non allentare la Content Security Policy.
- Mostra ciò che l'utente inserisce solo come testo, mai come HTML.
- Evita nuove dipendenze. Se una è indispensabile, spiegane prima il motivo in una Issue.
- Mantieni la logica in `src/tools/`, separata dall'interfaccia e coperta da test.
- Aggiorna i testi dell'interfaccia e la documentazione in tutte e quattro le lingue. Se non ne parli una, segnalalo nella Pull Request.

Esegui i test e la build prima di inviare:

```bash
npm test
npm run build
```

## Pull Request

Ogni Pull Request deve includere:

- Un titolo chiaro e descrittivo.
- Una descrizione dell'obiettivo e delle modifiche apportate.
- I test eseguiti, quando applicabile.

Non includere mai token, chiavi o dati personali reali in Issue, test o screenshot.

## Problemi di sicurezza

Non aprire una Issue pubblica per una vulnerabilità. Segnalala in privato, nella scheda **Security** del repository, in **Report a vulnerability**.

Indica la pagina interessata, i passaggi per riprodurla e che cosa potrebbe fare un malintenzionato. Usa dati fittizi.

## Licenza

Contribuendo, accetti che il tuo contributo sia distribuito con la [Licenza MIT](LICENSE).

Assicurati di avere i diritti necessari sul contenuto che invii.

## Codice di condotta

Mantieni un atteggiamento rispettoso, collaborativo e costruttivo. Tutti sono benvenuti, indipendentemente dall'esperienza tecnica.
