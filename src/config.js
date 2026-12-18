// Única configuração a editar em um fork.
export const CONFIG = {
  name: 'Tech Tools', // nome do site, no título das páginas
  author: 'Carlos Zanoveli', // seu nome, no rodapé e no link "voltar"

  // Link "voltar" no topo da página inicial: um endereço, um por idioma ou null para remover.
  home: {
    en: 'https://cpzjunior.github.io/',
    es: 'https://cpzjunior.github.io/es/',
    it: 'https://cpzjunior.github.io/it/',
    'pt-BR': 'https://cpzjunior.github.io/pt-br/',
  },

  colors: {
    scheme: 'dark', // 'dark' ou 'light'
    bg: '#141416',
    surface: '#1c1c20',
    fg: '#e6e6e8',
    muted: '#9a9aa2',
    faint: '#2a2a2f',
    accent: '#7aa7ff',
    'on-accent': '#141416',
  },

  // Com null, o endereço vem do repositório no GitHub Pages.
  site: null, // só para domínio próprio, como 'https://tools.exemplo.com'
  base: null, // só se o site ficar em uma subpasta do domínio próprio, como '/tools'
  repo: null, // só se o código não estiver no repositório que publica o site
};

// Daqui para baixo não é preciso editar.

/** Projeto original. Em um fork, o rodapé mantém o crédito e o link para ele. */
export const ORIGIN = {
  repository: 'cpzjunior/tech-tools',
  name: 'tech-tools',
  author: 'Carlos Zanoveli',
  repo: 'https://github.com/cpzjunior/tech-tools',
};

/**
 * Define o endereço do site e do código.
 * - repository: "dono/nome", informado pelo GitHub Actions; fora dele, vale o projeto original
 */
export function resolveAddress(config, repository = ORIGIN.repository) {
  const [owner, name] = repository.split('/');
  const pagesHost = `${owner.toLowerCase()}.github.io`;
  // Um repositório chamado usuario.github.io é publicado na raiz.
  const pagesBase = name.toLowerCase() === pagesHost ? '/' : `/${name}`;

  const site = (config.site ?? `https://${pagesHost}`).replace(/\/+$/, '');
  const ownDomain = !new URL(site).hostname.endsWith('.github.io');
  const same = repository.toLowerCase() === ORIGIN.repository;
  const repo = config.repo ?? (same ? ORIGIN.repo : `https://github.com/${repository}`);
  return {
    site,
    base: config.base ?? (ownDomain ? '/' : pagesBase),
    repo,
    isFork: repo.toLowerCase() !== ORIGIN.repo,
  };
}

/** Campos que um fork ainda não personalizou. */
export function pendingFields(config, { isFork }) {
  if (!isFork) return [];
  const originHost = `${ORIGIN.repository.split('/')[0]}.github.io`;
  return [
    config.author === ORIGIN.author && 'author',
    JSON.stringify(config.home ?? '').includes(originHost) && 'home',
  ].filter(Boolean);
}

export const ADDRESS = resolveAddress(CONFIG, process.env.GITHUB_REPOSITORY || undefined);
