# Fita · notas para Claude

PWA del guía de montaña profesional: JavaScript sin librerías ni compilación, interfaz en catalán (`t("…")` con traducciones en `js/i18n-dict.js`), funcionamiento sin cobertura con `sw.js`. Ver `README.md` y `VENDA.md`.

## Agentes (`.claude/agents/`)

| Agente | Papel |
|---|---|
| `fita-navegacion` | Construye: navegación en ruta, «Ara», GPS, avisos, bloqueo |
| `fita-mapa` | Construye: capas, senderos GR/PR, pendientes, buscador, descargas |
| `fita-montana-meteo` | Construye: aludes, avisos oficiales, meteo |
| `fita-licencias` | Revisa: licencias de cada fuente externa, créditos, `VENDA.md` |
| `fita-campo` | Revisa sin tocar código: sin cobertura, GPS simulado, rendimiento |
| `fita-publicacion` | Cierra: traducciones, `sw.js`, `VERSIO`, README, commit |

## Flujo de cada cambio
1. Construye **un** agente de construcción cada vez (o cada uno en su propia copia del repo): comparten `js/app.js`, `index.html` y `js/i18n-dict.js`.
2. Si el cambio usa una fuente externa nueva → `fita-licencias`.
3. `fita-campo` prueba el cambio.
4. `/code-review` sobre los cambios.
5. `fita-publicacion` cierra y hace el commit.

## Normas comunes
- Sin librerías nuevas; mismo estilo de código que el archivo.
- Todo texto nuevo con `t("…")` y traducido en todos los idiomas de `I18N`.
- En el modo Profesional, solo fuentes con uso comercial permitido. Nada de cookies o sesiones de terceros (p. ej. Strava) ni claves nuestras dentro del código.
- Solo `fita-publicacion` sube `VERSIO` (en `sw.js` y `js/app.js`).
