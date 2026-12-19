| 🇺🇸 [en](CONTRIBUTING.md) | 🇪🇸 [es](CONTRIBUTING.es.md) | 🇮🇹 [it](CONTRIBUTING.it.md) | 🇧🇷 [pt-BR](CONTRIBUTING.pt-BR.md) |
|---|---|---|---|

# Cómo contribuir

¡Gracias por tu interés en contribuir a Tech Tools!

Las correcciones, las nuevas herramientas y las revisiones de las traducciones son bienvenidas.

## Paso a paso

1. Haz un fork del repositorio.
2. Crea una rama para tu contribución.
3. Realiza los cambios.
4. Envía un Pull Request a la rama `main`.
5. Espera la revisión.

Para cambios mayores, como una nueva herramienta, abre una Issue antes de empezar. Los pasos están en [Añadir una herramienta](README.es.md#añadir-una-herramienta).

## Directrices

- Todo debe ejecutarse en el navegador: sin solicitudes de red, rastreo ni almacenamiento de datos.
- No relajes la Content Security Policy.
- Muestra lo que introduce el usuario solo como texto, nunca como HTML.
- Evita nuevas dependencias. Si alguna es esencial, explica antes el motivo en una Issue.
- Mantén la lógica en `src/tools/`, separada de la interfaz y cubierta por pruebas.
- Actualiza los textos de la interfaz y la documentación en los cuatro idiomas. Si no hablas alguno de ellos, indícalo en el Pull Request.

Ejecuta las pruebas y el build antes de enviar:

```bash
npm test
npm run build
```

## Pull Requests

Todo Pull Request debe incluir:

- Un título claro y descriptivo.
- Una descripción del objetivo y de los cambios realizados.
- Las pruebas realizadas, cuando corresponda.

Nunca incluyas tokens, claves ni datos personales reales en Issues, pruebas o capturas de pantalla.

## Problemas de seguridad

No abras una Issue pública por una vulnerabilidad. Infórmala en privado, en la pestaña **Security** del repositorio, en **Report a vulnerability**.

Incluye la página afectada, los pasos para reproducirla y qué podría hacer un atacante. Usa datos ficticios.

## Licencia

Al contribuir, aceptas que tu contribución se distribuya bajo la [Licencia MIT](LICENSE).

Asegúrate de tener los derechos necesarios sobre el contenido que envías.

## Código de conducta

Mantén una actitud respetuosa, colaborativa y constructiva. Todas las personas son bienvenidas, sea cual sea su experiencia técnica.
