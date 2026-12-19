| 🇺🇸 [en](CONTRIBUTING.md) | 🇪🇸 [es](CONTRIBUTING.es.md) | 🇮🇹 [it](CONTRIBUTING.it.md) | 🇧🇷 [pt-BR](CONTRIBUTING.pt-BR.md) |
|---|---|---|---|

# Contribuindo

Obrigado pelo interesse em contribuir com o Tech Tools!

Correções, novas ferramentas e revisões das traduções são bem-vindas.

## Como contribuir

1. Faça um fork do repositório.
2. Crie uma branch para a sua contribuição.
3. Faça as alterações.
4. Envie um Pull Request para a branch `main`.
5. Aguarde a revisão.

Para mudanças maiores, como uma nova ferramenta, abra uma Issue antes de começar. Os passos estão em [Adicionar uma ferramenta](README.pt-BR.md#adicionar-uma-ferramenta).

## Diretrizes

- Tudo deve rodar no navegador: sem requisições de rede, rastreamento ou armazenamento de dados.
- Não afrouxe a Content Security Policy.
- Mostre o que o usuário digita apenas como texto, nunca como HTML.
- Evite novas dependências. Se uma for essencial, explique o motivo antes, em uma Issue.
- Mantenha a lógica em `src/tools/`, separada da interface e coberta por testes.
- Atualize os textos da interface e a documentação nos quatro idiomas. Se você não fala algum deles, avise no Pull Request.

Execute os testes e o build antes de enviar:

```bash
npm test
npm run build
```

## Pull Requests

Todo Pull Request deve incluir:

- Um título claro e descritivo.
- Uma descrição do objetivo e das alterações.
- Os testes realizados, quando aplicável.

Nunca inclua tokens, chaves ou dados pessoais reais em Issues, testes ou capturas de tela.

## Problemas de segurança

Não abra uma Issue pública para uma vulnerabilidade. Relate em particular, na aba **Security** do repositório, em **Report a vulnerability**.

Informe a página afetada, os passos para reproduzir e o que um invasor poderia fazer. Use dados fictícios.

## Licenciamento

Ao contribuir, você concorda que sua contribuição será distribuída sob a [Licença MIT](LICENSE).

Certifique-se de ter os direitos necessários sobre o conteúdo enviado.

## Código de conduta

Mantenha uma atitude respeitosa, colaborativa e construtiva. Todas as pessoas são bem-vindas, independentemente da experiência técnica.
