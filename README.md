# Mesa de Cartas — Baraja Española y UNO

Proyecto web modular (HTML, CSS y JavaScript sin dependencias externas) listo para subir a **GitHub** y publicar con **GitHub Pages**.

## Estructura de carpetas

- `index.html` — Estructura de la mesa, controles superiores y modales.
- `css/styles.css` — Diseño responsivo adaptado a orientaciones vertical y horizontal, skins de tapete y dorsos.
- `js/core/storage.js` — Guardado local (`localStorage`) de nombre, avatar, título, puntos y preferencias.
- `js/core/decks.js` — Generación y barajado de baraja española (40/48 cartas) y mazo UNO.
- `js/core/registry.js` — Registro central de juegos.
- `js/ui/renderer.js` y `js/ui/modals.js` — Renderizado de cartas y lectura por voz (`speechSynthesis`).
- `js/games/spanish-*.js` — Juegos de baraja española (`escoba`, `klondike`, `four_aces`, `pyramid`, `chinchon`, `cinquillo`, `julepe`, `brisca`).
- `js/games/uno-classic.js` — Juego del UNO contra 1 a 3 rivales de IA.
