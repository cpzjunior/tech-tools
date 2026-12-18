// Única configuração a editar em um fork: endereço, autoria, links e cores.
export const CONFIG = {
  site: 'https://cpzjunior.github.io', // domínio, sem barra no final
  base: '/tech-tools', // nome do repositório; use '/' em um domínio próprio
  author: 'Carlos Zanoveli',
  repo: 'https://github.com/cpzjunior/tech-tools',

  // Link "voltar" no topo da página inicial, por idioma. Use null para remover.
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
};
