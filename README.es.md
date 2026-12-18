| 🇺🇸 [en](README.md) | 🇪🇸 [es](README.es.md) | 🇮🇹 [it](README.it.md) | 🇧🇷 [pt-BR](README.pt-BR.md) |
|---|---|---|---|

# tech-tools

Herramientas sencillas y privadas para desarrolladores, que funcionan por completo en el navegador: [cpzjunior.github.io/tech-tools](https://cpzjunior.github.io/tech-tools/es/).

Sin rastreo ni envío de datos. Código abierto y fácil de añadir a tu propio sitio.

## Herramientas

| Herramienta | Descripción |
|---|---|
| [Generador de GUID](https://cpzjunior.github.io/tech-tools/es/guid/) | GUID v4 (aleatorios) y v7 (ordenables por fecha), hasta 1000 a la vez, en distintos formatos. |
| [Decodificador de JWT](https://cpzjunior.github.io/tech-tools/es/jwt/) | Lee el contenido de un JWT y verifica su firma (HS, RS, PS y ES, con SHA-256, 384 o 512). |

La interfaz está disponible en inglés, español, italiano y portugués de Brasil.

## Privacidad que puedes comprobar

- Todo el procesamiento ocurre en el navegador. No hay servidor, analítica ni cookies.
- Una [Content Security Policy](src/layouts/Base.astro) con `connect-src 'none'` bloquea las solicitudes de red hechas por los scripts de la página, y solo pueden ejecutarse scripts del propio sitio.
- No se almacena nada: lo que introduces permanece en la memoria de la página, nunca en cookies, en el almacenamiento del navegador ni en la dirección. La página de JWT descarta el token y la clave al salir.
- Los valores aleatorios provienen de `crypto.getRandomValues`, y las firmas se verifican con la Web Crypto API.
- [Astro](https://astro.build) es la única dependencia directa y se usa para generar el sitio.

GitHub Pages aloja el sitio y, como cualquier alojamiento, recibe datos habituales de acceso, como la dirección IP.

## Úsalo en tu sitio

1. Haz un fork de este repositorio.
2. Edita [`src/config.js`](src/config.js): dirección, autoría, enlaces y colores. `base` debe coincidir con el nombre del repositorio.
3. Sustituye `public/favicon.svg`.
4. En **Settings → Pages → Source**, elige **GitHub Actions**.
5. Haz push a `main` o ejecuta **Actions → Deploy → Run workflow**.

Para usar solo la lógica, copia el archivo de la herramienta desde [`src/tools/`](src/tools/). Estos archivos no tienen dependencias. Por ejemplo:

```js
import { generateGuids, formatGuid } from './guid.js';

generateGuids({ version: 7, count: 10 }).map((g) => formatGuid(g, { uppercase: true }));
```

## Ejecución local

Requiere Node.js 22.23.4 o superior.

```bash
npm install
npm run dev      # http://localhost:4321/tech-tools/
npm test
npm run build    # resultado en dist/
```

## Estructura

| Ruta | Descripción |
|---|---|
| `src/config.js` | Dirección, autoría, enlaces y colores. |
| `src/i18n.js` | Idiomas, rutas y todos los textos de la interfaz. |
| `src/tools/` | Lógica de cada herramienta, independiente de la página, y la lista de herramientas publicadas. |
| `src/components/` | Página de inicio e interfaz de cada herramienta. |
| `src/layouts/Base.astro` | HTML base, metadatos, política de seguridad y estilos globales. |
| `src/pages/` | Rutas de las páginas y la hoja de estilos con los colores configurados. |
| `tests/` | Pruebas de la lógica. |

### Añadir una herramienta

1. Escribe la lógica en `src/tools/<id>.js` y sus pruebas en `tests/<id>.test.js`.
2. Añade el id a `src/tools/index.js`.
3. Añade los textos a `src/i18n.js`, en todos los idiomas.
4. Crea el componente en `src/components/` e inclúyelo en `src/pages/[...path].astro`.

## Contribuir

Las sugerencias y correcciones son bienvenidas, sobre todo las revisiones de las traducciones. Consulta la [guía de contribución](CONTRIBUTING.es.md).

## Licencia

[MIT](LICENSE)
