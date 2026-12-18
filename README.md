| 🇺🇸 [en](README.md) | 🇪🇸 [es](README.es.md) | 🇮🇹 [it](README.it.md) | 🇧🇷 [pt-BR](README.pt-BR.md) |
|---|---|---|---|

# tech-tools

Simple, private developer tools that run entirely in your browser: [cpzjunior.github.io/tech-tools](https://cpzjunior.github.io/tech-tools/).

No tracking, no uploads. Open source and easy to add to your own site.

## Tools

| Tool | Description |
|---|---|
| [GUID Generator](https://cpzjunior.github.io/tech-tools/guid/) | v4 (random) and v7 (sortable by time) GUIDs, up to 1,000 at once, in different formats. |
| [JSON and YAML Formatter](https://cpzjunior.github.io/tech-tools/json-yaml/) | Formats, validates, and converts JSON and YAML, keeping large numbers and, in YAML, comments. |
| [JWT Decoder](https://cpzjunior.github.io/tech-tools/jwt/) | Reads the contents of a JWT and verifies its signature (HS, RS, PS, and ES, with SHA-256, 384, or 512). |
| [SQL Formatter](https://cpzjunior.github.io/tech-tools/sql/) | Formats queries for SQL Server, PostgreSQL, MySQL, SQLite, and Oracle. |

The interface is available in English, Spanish, Italian, and Brazilian Portuguese.

## Privacy you can check

- All processing happens in the browser. There is no server, analytics, or cookies.
- A [Content Security Policy](src/layouts/Base.astro) with `connect-src 'none'` blocks network requests made by the page's scripts, and only scripts from the site itself can run.
- Nothing is stored: what you enter stays in the page's memory, never in cookies, browser storage, or the address. The JWT, JSON and YAML, and SQL pages discard their contents when you leave.
- Random values come from `crypto.getRandomValues`, and signatures are verified with the Web Crypto API.
- There are three direct dependencies: [Astro](https://astro.build) builds the site, and [yaml](https://github.com/eemeli/yaml) and [sql-formatter](https://github.com/sql-formatter-org/sql-formatter) run only on the pages that use them.

GitHub Pages hosts the site and, like any host, receives ordinary access data such as your IP address.

## Use it on your own site

1. Fork this repository.
2. Edit [`src/config.js`](src/config.js): address, author, links, and colors. `base` must match the repository name.
3. Replace `public/favicon.svg`.
4. In **Settings → Pages → Source**, choose **GitHub Actions**.
5. Push to `main`, or run **Actions → Deploy → Run workflow**.

To use only the logic, copy the tool's file from [`src/tools/`](src/tools/). `guid.js` has no dependencies, `jwt.js` needs `json.js`, `json-yaml.js` needs `json.js` and the `yaml` package, and `sql.js` needs `json.js` and the `sql-formatter` package. For example:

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
| `src/config.js` | Address, author, links, and colors. |
| `src/i18n.js` | Languages, routes, and every text in the interface. |
| `src/tools/` | Logic of each tool, independent of the page, and the list of published tools. |
| `src/components/` | Home page and the interface of each tool. |
| `src/layouts/Base.astro` | Base HTML, metadata, security policy, and global styles. |
| `src/pages/` | Page routes and the stylesheet with the configured colors. |
| `tests/` | Tests of the logic. |

### Adding a tool

1. Write the logic in `src/tools/<id>.js` and its tests in `tests/<id>.test.js`.
2. Add the id to `src/tools/index.js`.
3. Add the texts to `src/i18n.js`, in all languages.
4. Create the component in `src/components/` and include it in `src/pages/[...path].astro`.

## Contributing

Suggestions and fixes are welcome, especially reviews of the translations. See the [contribution guide](CONTRIBUTING.md).

## License

[MIT](LICENSE)
