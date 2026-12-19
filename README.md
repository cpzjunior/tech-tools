| 🇺🇸 [en](README.md) | 🇪🇸 [es](README.es.md) | 🇮🇹 [it](README.it.md) | 🇧🇷 [pt-BR](README.pt-BR.md) |
|---|---|---|---|

# tech-tools

Simple, private developer tools that run entirely in your browser: [cpzjunior.github.io/tech-tools](https://cpzjunior.github.io/tech-tools/).

No tracking, no uploads. Open source and easy to add to your own site.

## Tools

| Tool | Description |
|---|---|
| [Base64 Encoder and Decoder](https://cpzjunior.github.io/tech-tools/base64/) | Encodes and decodes text and files up to 10 MB, with the standard and URL-safe variants. |
| [Brazilian Test Data Generator](https://cpzjunior.github.io/tech-tools/test-data/) | Generates fictional Brazilian people and companies with CPF and CNPJ, including the alphanumeric format, and checks digits. |
| [Cron Expression Explainer](https://cpzjunior.github.io/tech-tools/cron/) | Explains Linux, AWS EventBridge, Quartz, and Azure Functions expressions, shows the next runs, and converts between them. |
| [Date and Timestamp Converter](https://cpzjunior.github.io/tech-tools/dates/) | Converts Unix timestamps and dates in any time zone, calculates differences, and adds days, business days, months, or years. |
| [GUID Generator](https://cpzjunior.github.io/tech-tools/guid/) | v4 (random) and v7 (sortable by time) GUIDs, up to 1,000 at once, in different formats. |
| [Image Resizer and Converter](https://cpzjunior.github.io/tech-tools/image/) | Resizes, crops, converts, and compresses images, up to 50 at a time, and creates PDFs. The result has no location or camera data. |
| [JSON, YAML, and CSV Formatter](https://cpzjunior.github.io/tech-tools/json-yaml/) | Formats, validates, and converts JSON, YAML, and CSV, keeping large numbers, leading zeros, and, in YAML, comments. |
| [JWT Decoder](https://cpzjunior.github.io/tech-tools/jwt/) | Reads the contents of a JWT and verifies its signature (HS, RS, PS, and ES, with SHA-256, 384, or 512). |
| [QR Code Generator and Reader](https://cpzjunior.github.io/tech-tools/qr-code/) | Creates QR Codes for links, Wi-Fi, and contacts, in PNG or SVG, and reads them from images. |
| [Regex Tester](https://cpzjunior.github.io/tech-tools/regex/) | Highlights matches and groups, tests replacements, explains the expression, and stops the ones that hang. |
| [SQL Formatter](https://cpzjunior.github.io/tech-tools/sql/) | Formats queries for SQL Server, PostgreSQL, MySQL, SQLite, and Oracle. |
| [Text and List Tools](https://cpzjunior.github.io/tech-tools/text/) | Combines operations to clean, sort, split, join, convert, and compare texts and lists. |
| [Text Comparison (Diff)](https://cpzjunior.github.io/tech-tools/diff/) | Compares two texts or JSONs, by line and by word. |
| [URL Slug Generator and Encoder](https://cpzjunior.github.io/tech-tools/url/) | Turns titles into URLs, and encodes or decodes addresses. |
| [Web Text Converter](https://cpzjunior.github.io/tech-tools/web-text/) | Converts between Markdown, HTML, formatted text, and plain text, with a simplified version for Medium and Substack, and saves as PDF. |

The interface is available in English, Spanish, Italian, and Brazilian Portuguese.

## Privacy you can check

- All processing happens in the browser. There is no server, analytics, or cookies.
- A [Content Security Policy](src/layouts/Base.astro) with `connect-src 'none'` blocks network requests made by the page's scripts, and only scripts from the site itself can run.
- Nothing is stored: what you enter stays in the page's memory, never in cookies, browser storage, or the address. Pages that receive text or files discard them when you leave.
- Random values come from `crypto.getRandomValues`, and signatures are verified with the Web Crypto API.
- [Astro](https://astro.build) builds the site. These libraries run only on the pages that use them: [yaml](https://github.com/eemeli/yaml), [sql-formatter](https://github.com/sql-formatter-org/sql-formatter), [marked](https://github.com/markedjs/marked), [turndown](https://github.com/mixmark-io/turndown), [DOMPurify](https://github.com/cure53/DOMPurify), [qr](https://github.com/paulmillr/qr), and [regexpp](https://github.com/eslint-community/regexpp).

GitHub Pages hosts the site and, like any host, receives ordinary access data such as your IP address.

## Use it on your own site

A fork publishes your own copy at `https://<your-user>.github.io/<repository>/`. The address is detected automatically.

1. Fork this repository. You can change its name: it becomes part of the address.
2. In the **Actions** tab, enable the workflows. GitHub disables them in forks.
3. In **Settings → Pages → Source**, choose **GitHub Actions**.
4. Edit [`src/config.js`](src/config.js) and replace `public/favicon.svg`.
5. Commit to `main`. The site is published in a few minutes. To publish again without changes, use **Actions → Deploy → Run workflow**.

| Field in `src/config.js` | What it changes |
|---|---|
| `name` | Site name, shown on the home page and in the page titles. |
| `author` | Your name, in the footer and in the back link. |
| `home` | Back link at the top of the home page: one address, one per language, or `null` to remove it. |
| `colors` | Colors, and whether the theme is dark or light. |
| `site`, `base`, `repo` | Leave `null`, except when using your own domain or another code repository. |

If `author` or `home` still have the original values, the deploy shows a warning.

### Optional changes

- **Own domain:** fill in `site`, such as `https://tools.example.com`, and set up the domain in **Settings → Pages**.
- **Fewer tools:** remove lines from [`src/tools/index.js`](src/tools/index.js).
- **Fewer languages:** remove items from `LANGS` in [`src/i18n.js`](src/i18n.js). English (`en`) must stay.
- **Updates:** use **Sync fork** on GitHub to receive new tools and fixes.

### Credit

The footer of a fork links to your code and to this project. The MIT License requires keeping the [`LICENSE`](LICENSE) file, with its copyright notice. Keeping the link in the footer is optional, but appreciated.

### Use only the logic

To use only the logic, copy the tool's file from [`src/tools/`](src/tools/). `guid.js` has no dependencies, and the others need `json.js` or the packages they import at the top of the file. For example:

```js
import { generateGuids, formatGuid } from './guid.js';

generateGuids({ version: 7, count: 10 }).map((g) => formatGuid(g, { uppercase: true }));
```

## Running locally

Requires Node.js 22.23.4 or later.

```bash
npm install
npm run dev      # http://localhost:4321/tech-tools/
npm test
npm run build    # output in dist/
```

## Structure

| Path | Description |
|---|---|
| `src/config.js` | Name, author, links, colors, and address. |
| `src/i18n.js` | Languages, routes, and every text in the interface. |
| `src/tools/` | Logic of each tool, independent of the page, and the list of published tools. |
| `src/text-tool.js` | Shared behavior of the pages that turn one text into another, built with `TextTool.astro`. |
| `src/components/` | Home page and the interface of each tool. |
| `src/layouts/Base.astro` | Base HTML, metadata, security policy, and global styles. |
| `src/pages/` | Page routes and the stylesheet with the configured colors. |
| `tests/` | Tests of the logic. |

### Adding a tool

1. Write the logic in `src/tools/<id>.js` and its tests in `tests/<id>.test.js`.
2. Add the id to `src/tools/index.js`, in alphabetical order of the English name.
3. Add the texts to `src/i18n.js`, in all languages.
4. Create the component in `src/components/` and include it in `src/pages/[...path].astro`.

## Contributing

Suggestions and fixes are welcome, especially reviews of the translations. See the [contribution guide](CONTRIBUTING.md).

## License

[MIT](LICENSE)
