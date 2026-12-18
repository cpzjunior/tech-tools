| 🇺🇸 [en](README.md) | 🇪🇸 [es](README.es.md) | 🇮🇹 [it](README.it.md) | 🇧🇷 [pt-BR](README.pt-BR.md) |
|---|---|---|---|

# tech-tools

Ferramentas simples e privadas para desenvolvedores, que rodam inteiramente no navegador: [cpzjunior.github.io/tech-tools](https://cpzjunior.github.io/tech-tools/pt-br/).

Sem rastreamento e sem envio de dados. Código aberto e fácil de adicionar ao seu próprio site.

## Ferramentas

| Ferramenta | Descrição |
|---|---|
| [Codificador e decodificador Base64](https://cpzjunior.github.io/tech-tools/pt-br/base64/) | Codifica e decodifica textos e arquivos de até 10 MB, nas variantes padrão e para URL. |
| [Conversor de datas e timestamps](https://cpzjunior.github.io/tech-tools/pt-br/dates/) | Converte timestamps Unix e datas em qualquer fuso, calcula diferenças e soma dias, dias úteis, meses ou anos. |
| [Gerador de GUID](https://cpzjunior.github.io/tech-tools/pt-br/guid/) | GUIDs v4 (aleatórios) e v7 (ordenáveis por tempo), até 1.000 por vez, em diferentes formatos. |
| [Formatador de JSON e YAML](https://cpzjunior.github.io/tech-tools/pt-br/json-yaml/) | Formata, valida e converte JSON e YAML, preservando números grandes e, no YAML, os comentários. |
| [Decodificador de JWT](https://cpzjunior.github.io/tech-tools/pt-br/jwt/) | Lê o conteúdo de um JWT e verifica a assinatura (HS, RS, PS e ES, com SHA-256, 384 ou 512). |
| [Gerador e leitor de QR Code](https://cpzjunior.github.io/tech-tools/pt-br/qr-code/) | Cria QR Codes de links, Wi-Fi e contatos, em PNG ou SVG, e lê QR Codes em imagens. |
| [Testador de regex](https://cpzjunior.github.io/tech-tools/pt-br/regex/) | Destaca resultados e grupos, testa substituições, explica a expressão e interrompe as que travam. |
| [Formatador de SQL](https://cpzjunior.github.io/tech-tools/pt-br/sql/) | Formata consultas de SQL Server, PostgreSQL, MySQL, SQLite e Oracle. |
| [Gerador de dados de teste](https://cpzjunior.github.io/tech-tools/pt-br/test-data/) | Gera pessoas e empresas brasileiras fictícias com CPF e CNPJ, inclusive no formato alfanumérico, e confere os dígitos. |
| [Ferramentas de texto e listas](https://cpzjunior.github.io/tech-tools/pt-br/text/) | Combina operações para limpar, ordenar, separar, juntar, converter e comparar textos e listas. |
| [Gerador e codificador de URL](https://cpzjunior.github.io/tech-tools/pt-br/url/) | Transforma títulos em URLs e codifica ou decodifica endereços. |
| [Conversor de texto para web](https://cpzjunior.github.io/tech-tools/pt-br/web-text/) | Converte entre Markdown, HTML, texto formatado e texto puro, com uma versão simplificada para Medium e Substack. |

A interface está disponível em inglês, espanhol, italiano e português do Brasil.

## Privacidade que você pode conferir

- Todo o processamento acontece no navegador. Não há servidor, analytics nem cookies.
- Uma [Content Security Policy](src/layouts/Base.astro) com `connect-src 'none'` bloqueia requisições de rede feitas pelos scripts da página, e só scripts do próprio site podem rodar.
- Nada é armazenado: o que você digita fica na memória da página, nunca em cookies, no armazenamento do navegador ou no endereço. As páginas que recebem textos ou arquivos os descartam quando você sai.
- Os valores aleatórios vêm de `crypto.getRandomValues`, e as assinaturas são verificadas com a Web Crypto API.
- O [Astro](https://astro.build) gera o site. Estas bibliotecas rodam só nas páginas que as usam: [yaml](https://github.com/eemeli/yaml), [sql-formatter](https://github.com/sql-formatter-org/sql-formatter), [marked](https://github.com/markedjs/marked), [turndown](https://github.com/mixmark-io/turndown), [DOMPurify](https://github.com/cure53/DOMPurify), [qr](https://github.com/paulmillr/qr) e [regexpp](https://github.com/eslint-community/regexpp).

O GitHub Pages hospeda o site e, como qualquer hospedagem, recebe dados comuns de acesso, como o endereço IP.

## Use no seu site

1. Faça um fork deste repositório.
2. Edite [`src/config.js`](src/config.js): endereço, autoria, links e cores. `base` deve ser igual ao nome do repositório.
3. Substitua `public/favicon.svg`.
4. Em **Settings → Pages → Source**, escolha **GitHub Actions**.
5. Faça push na `main` ou execute **Actions → Deploy → Run workflow**.

Para usar só a lógica, copie o arquivo da ferramenta em [`src/tools/`](src/tools/). `guid.js` não tem dependências, e os demais precisam de `json.js` ou dos pacotes que importam no início do arquivo. Por exemplo:

```js
import { generateGuids, formatGuid } from './guid.js';

generateGuids({ version: 7, count: 10 }).map((g) => formatGuid(g, { uppercase: true }));
```

## Executar localmente

Requer Node.js 22.23.4 ou superior.

```bash
npm install
npm run dev      # http://localhost:4321/tech-tools/
npm test
npm run build    # saída em dist/
```

## Estrutura

| Caminho | Descrição |
|---|---|
| `src/config.js` | Endereço, autoria, links e cores. |
| `src/i18n.js` | Idiomas, rotas e todos os textos da interface. |
| `src/tools/` | Lógica de cada ferramenta, independente da página, e a lista de ferramentas publicadas. |
| `src/text-tool.js` | Comportamento comum das páginas que transformam um texto em outro, criadas com `TextTool.astro`. |
| `src/components/` | Página inicial e a interface de cada ferramenta. |
| `src/layouts/Base.astro` | HTML base, metadados, política de segurança e estilos globais. |
| `src/pages/` | Rotas das páginas e a folha de estilo com as cores configuradas. |
| `tests/` | Testes da lógica. |

### Adicionar uma ferramenta

1. Escreva a lógica em `src/tools/<id>.js` e os testes em `tests/<id>.test.js`.
2. Adicione o id em `src/tools/index.js`.
3. Adicione os textos em `src/i18n.js`, em todos os idiomas.
4. Crie o componente em `src/components/` e inclua-o em `src/pages/[...path].astro`.

## Contribuir

Sugestões e correções são bem-vindas, principalmente revisões das traduções. Veja o [guia de contribuição](CONTRIBUTING.pt-BR.md).

## Licença

[MIT](LICENSE)
