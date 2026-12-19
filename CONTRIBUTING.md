| 🇺🇸 [en](CONTRIBUTING.md) | 🇪🇸 [es](CONTRIBUTING.es.md) | 🇮🇹 [it](CONTRIBUTING.it.md) | 🇧🇷 [pt-BR](CONTRIBUTING.pt-BR.md) |
|---|---|---|---|

# Contributing

Thank you for your interest in contributing to Tech Tools!

Fixes, new tools, and reviews of the translations are welcome.

## How to contribute

1. Fork the repository.
2. Create a branch for your contribution.
3. Make your changes.
4. Submit a Pull Request to the `main` branch.
5. Wait for the review.

For larger changes, such as a new tool, open an Issue before starting work. The steps are in [Adding a tool](README.md#adding-a-tool).

## Guidelines

- Everything must run in the browser: no network requests, tracking, or data storage.
- Do not loosen the Content Security Policy.
- Show user input only as text, never as HTML.
- Avoid new dependencies. If one is essential, explain why in an Issue first.
- Keep the logic in `src/tools/`, separate from the interface and covered by tests.
- Update the interface texts and the documentation in all four languages. If you don't speak one of them, say so in the Pull Request.

Run the tests and the build before submitting:

```bash
npm test
npm run build
```

## Pull Requests

Every Pull Request must include:

- A clear and descriptive title.
- A description of the purpose and changes made.
- Tests performed, when applicable.

Never include real tokens, keys, or personal data in Issues, tests, or screenshots.

## Security issues

Do not open a public Issue for a vulnerability. Report it in private, in the repository's **Security** tab, under **Report a vulnerability**.

Include the affected page, the steps to reproduce, and what an attacker could do. Use made-up data.

## Licensing

By contributing, you agree that your contribution will be distributed under the [MIT License](LICENSE).

Make sure you have the necessary rights to the content you submit.

## Code of Conduct

Maintain a respectful, collaborative, and constructive attitude. Everyone is welcome, regardless of their technical experience.
