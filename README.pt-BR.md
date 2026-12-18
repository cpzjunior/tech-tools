| 🇺🇸 [en](README.md) | 🇧🇷 [pt-BR](README.pt-BR.md) |
|---|---|

# tech-tools

Ferramentas simples e privadas para desenvolvedores, que rodam inteiramente no navegador: [cpzjunior.github.io/tech-tools](https://cpzjunior.github.io/tech-tools/pt-br/).

Sem rastreamento e sem envio de dados. Código aberto e fácil de adicionar ao seu próprio site.

## Ferramentas

| Ferramenta | Descrição |
|---|---|
| [Gerador de GUID](https://cpzjunior.github.io/tech-tools/pt-br/guid/) | GUIDs v4 (aleatórios) e v7 (ordenáveis por tempo), até 1.000 por vez, em diferentes formatos. |

A interface está disponível em inglês, espanhol, italiano e português do Brasil.

## Privacidade que você pode conferir

- Todo o processamento acontece no navegador. Não há servidor, analytics nem cookies.
- Uma [Content Security Policy](src/layouts/Base.astro) com `connect-src 'none'` bloqueia requisições de rede feitas pelos scripts da página, e só scripts do próprio site podem rodar.
- Os valores aleatórios vêm de `crypto.getRandomValues`.
- O [Astro](https://astro.build) é a única dependência direta, usada para gerar o site.

O GitHub Pages hospeda o site e, como qualquer hospedagem, recebe dados comuns de acesso, como o endereço IP.

## Use no seu site

1. Faça um fork deste repositório.
2. Edite [`src/config.js`](src/config.js): endereço, autoria, links e cores. `base` deve ser igual ao nome do repositório.
3. Substitua `public/favicon.svg`.
4. Em **Settings → Pages → Source**, escolha **GitHub Actions**.
5. Faça push na `main` ou execute **Actions → Deploy → Run workflow**.

Para usar só a lógica, copie [`src/tools/guid.js`](src/tools/guid.js). O arquivo não tem dependências:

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

Sugestões e correções são bem-vindas, principalmente revisões das traduções. Abra uma issue ou envie um Pull Request.

## Licença

[MIT](LICENSE)
