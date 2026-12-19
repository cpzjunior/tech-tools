| 🇺🇸 [en](README.md) | 🇪🇸 [es](README.es.md) | 🇮🇹 [it](README.it.md) | 🇧🇷 [pt-BR](README.pt-BR.md) |
|---|---|---|---|

# tech-tools

Herramientas sencillas y privadas para desarrolladores, que funcionan por completo en el navegador: [cpzjunior.github.io/tech-tools](https://cpzjunior.github.io/tech-tools/es/).

Sin rastreo ni envío de datos. Código abierto y fácil de añadir a tu propio sitio.

## Herramientas

| Herramienta | Descripción |
|---|---|
| [Codificador y decodificador Base64](https://cpzjunior.github.io/tech-tools/es/base64/) | Codifica y decodifica textos y archivos de hasta 10 MB, con las variantes estándar y para URL. |
| [Generador de datos de prueba de Brasil](https://cpzjunior.github.io/tech-tools/es/test-data/) | Genera personas y empresas brasileñas ficticias con CPF y CNPJ, incluido el formato alfanumérico, y comprueba los dígitos. |
| [Explicador de expresiones cron](https://cpzjunior.github.io/tech-tools/es/cron/) | Explica expresiones de Linux, AWS EventBridge, Quartz y Azure Functions, muestra las próximas ejecuciones y convierte entre ellas. |
| [Conversor de fechas y timestamps](https://cpzjunior.github.io/tech-tools/es/dates/) | Convierte timestamps Unix y fechas en cualquier zona horaria, calcula diferencias y suma días, días hábiles, meses o años. |
| [Generador de GUID](https://cpzjunior.github.io/tech-tools/es/guid/) | GUID v4 (aleatorios) y v7 (ordenables por fecha), hasta 1000 a la vez, en distintos formatos. |
| [Redimensionador y conversor de imágenes](https://cpzjunior.github.io/tech-tools/es/image/) | Redimensiona, recorta, convierte y comprime imágenes, hasta 50 a la vez, y crea PDF. El resultado no tiene ubicación ni datos de la cámara. |
| [Formateador de JSON, YAML y CSV](https://cpzjunior.github.io/tech-tools/es/json-yaml/) | Formatea, valida y convierte JSON, YAML y CSV, conservando los números grandes, los ceros a la izquierda y, en YAML, los comentarios. |
| [Decodificador de JWT](https://cpzjunior.github.io/tech-tools/es/jwt/) | Lee el contenido de un JWT y verifica su firma (HS, RS, PS y ES, con SHA-256, 384 o 512). |
| [Generador y lector de códigos QR](https://cpzjunior.github.io/tech-tools/es/qr-code/) | Crea códigos QR para enlaces, Wi-Fi y contactos, en PNG o SVG, y los lee desde imágenes. |
| [Probador de regex](https://cpzjunior.github.io/tech-tools/es/regex/) | Resalta coincidencias y grupos, prueba reemplazos, explica la expresión e interrumpe las que se bloquean. |
| [Formateador de SQL](https://cpzjunior.github.io/tech-tools/es/sql/) | Formatea consultas para SQL Server, PostgreSQL, MySQL, SQLite y Oracle. |
| [Herramientas de texto y listas](https://cpzjunior.github.io/tech-tools/es/text/) | Combina operaciones para limpiar, ordenar, separar, unir, convertir y comparar textos y listas. |
| [Comparador de textos (diff)](https://cpzjunior.github.io/tech-tools/es/diff/) | Compara dos textos o JSON, por línea y por palabra. |
| [Generador y codificador de URL](https://cpzjunior.github.io/tech-tools/es/url/) | Convierte títulos en URL y codifica o decodifica direcciones. |
| [Conversor de texto para la web](https://cpzjunior.github.io/tech-tools/es/web-text/) | Convierte entre Markdown, HTML, texto con formato y texto sin formato, con una versión simplificada para Medium y Substack, y guarda como PDF. |

La interfaz está disponible en inglés, español, italiano y portugués de Brasil.

## Privacidad que puedes comprobar

- Todo el procesamiento ocurre en el navegador. No hay servidor, analítica ni cookies.
- Una [Content Security Policy](src/layouts/Base.astro) con `connect-src 'none'` bloquea las solicitudes de red hechas por los scripts de la página, y solo pueden ejecutarse scripts del propio sitio.
- No se almacena nada: lo que introduces permanece en la memoria de la página, nunca en cookies, en el almacenamiento del navegador ni en la dirección. Las páginas que reciben textos o archivos los descartan al salir.
- Los valores aleatorios provienen de `crypto.getRandomValues`, y las firmas se verifican con la Web Crypto API.
- [Astro](https://astro.build) genera el sitio. Estas bibliotecas se ejecutan solo en las páginas que las usan: [yaml](https://github.com/eemeli/yaml), [sql-formatter](https://github.com/sql-formatter-org/sql-formatter), [marked](https://github.com/markedjs/marked), [turndown](https://github.com/mixmark-io/turndown), [DOMPurify](https://github.com/cure53/DOMPurify), [qr](https://github.com/paulmillr/qr) y [regexpp](https://github.com/eslint-community/regexpp).

GitHub Pages aloja el sitio y, como cualquier alojamiento, recibe datos habituales de acceso, como la dirección IP.

## Úsalo en tu sitio

Un fork publica tu propia copia en `https://<tu-usuario>.github.io/<repositorio>/`. La dirección se detecta automáticamente.

1. Haz un fork de este repositorio. Puedes cambiar su nombre: forma parte de la dirección.
2. En la pestaña **Actions**, activa los workflows. GitHub los desactiva en los forks.
3. En **Settings → Pages → Source**, elige **GitHub Actions**.
4. Edita [`src/config.js`](src/config.js) y sustituye `public/favicon.svg`.
5. Haz commit en `main`. El sitio se publica en unos minutos. Para publicar de nuevo sin cambios, usa **Actions → Deploy → Run workflow**.

| Campo en `src/config.js` | Qué cambia |
|---|---|
| `name` | Nombre del sitio, en la página de inicio y en los títulos. |
| `author` | Tu nombre, en el pie de página y en el enlace para volver. |
| `home` | Enlace para volver en la página de inicio: una dirección, una por idioma o `null` para quitarlo. |
| `colors` | Colores, y si el tema es oscuro o claro. |
| `site`, `base`, `repo` | Déjalos en `null`, salvo si usas un dominio propio u otro repositorio de código. |

Si `author` o `home` conservan los valores originales, el deploy muestra un aviso.

### Cambios opcionales

- **Dominio propio:** completa `site`, como `https://tools.example.com`, y configura el dominio en **Settings → Pages**.
- **Menos herramientas:** quita líneas de [`src/tools/index.js`](src/tools/index.js).
- **Menos idiomas:** quita elementos de `LANGS` en [`src/i18n.js`](src/i18n.js). El inglés (`en`) debe quedarse.
- **Actualizaciones:** usa **Sync fork** en GitHub para recibir nuevas herramientas y correcciones.

### Crédito

El pie de página de un fork enlaza a tu código y a este proyecto. La Licencia MIT exige conservar el archivo [`LICENSE`](LICENSE), con su aviso de copyright. Mantener el enlace en el pie es opcional, pero se agradece.

### Usar solo la lógica

Para usar solo la lógica, copia el archivo de la herramienta desde [`src/tools/`](src/tools/). `guid.js` no tiene dependencias y los demás necesitan `json.js` o los paquetes que importan al inicio del archivo. Por ejemplo:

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
| `src/config.js` | Nombre, autoría, enlaces, colores y dirección. |
| `src/i18n.js` | Idiomas, rutas y todos los textos de la interfaz. |
| `src/tools/` | Lógica de cada herramienta, independiente de la página, y la lista de herramientas publicadas. |
| `src/text-tool.js` | Comportamiento común de las páginas que transforman un texto en otro, creadas con `TextTool.astro`. |
| `src/components/` | Página de inicio e interfaz de cada herramienta. |
| `src/layouts/Base.astro` | HTML base, metadatos, política de seguridad y estilos globales. |
| `src/pages/` | Rutas de las páginas y la hoja de estilos con los colores configurados. |
| `tests/` | Pruebas de la lógica. |

### Añadir una herramienta

1. Escribe la lógica en `src/tools/<id>.js` y sus pruebas en `tests/<id>.test.js`.
2. Añade el id a `src/tools/index.js`, en el orden alfabético del nombre en inglés.
3. Añade los textos a `src/i18n.js`, en todos los idiomas.
4. Crea el componente en `src/components/` e inclúyelo en `src/pages/[...path].astro`.

## Contribuir

Las sugerencias y correcciones son bienvenidas, sobre todo las revisiones de las traducciones. Consulta la [guía de contribución](CONTRIBUTING.es.md).

## Licencia

[MIT](LICENSE)
