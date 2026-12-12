# Mesa de Cartas

Juegos de cartas con baraja española y UNO, en español y pensados para el móvil.
Cartas realistas (símbolos según el valor, Sota/Caballo/Rey diferenciados), mesa
con tapete y rivales sentados, y reglas reales en cada juego.

**Sin ayudas que te guíen:** nadie te marca qué carta echar. Tu mano está en
abanico como en una mesa de verdad: tocas una carta para levantarla, la piensas
y la echas tú. En la Escoba marcas tú las cartas de la mesa que te llevas, en
la Brisca cantas y cambias el triunfo solo si te das cuenta, y en el Chinchón
cierras cuando tú decidas.

Puedes elegir rivales **tranquilos, normales o fuertes**, y el sonido de carta
se puede apagar.

## Los 9 juegos

### Con rivales

- **Brisca** — Baraja de 40, 3 cartas por jugador y triunfo bajo el mazo.
  120 tantos (As 11, Tres 10, Rey 4, Caballo 3, Sota 2), orden
  As > Tres > Rey > Caballo > Sota > 7 > 6 > 5 > 4 > 2. Cantos de 20/40 al
  ganar baza, cambio del triunfo con el 7 o el 2 según corresponda y arrastre
  final con obligación de asistir, montar o triunfar. 1 o 3 rivales.
- **La Escoba** — Captura obligada sumando 15 (Sota 8, Caballo 9, Rey 10),
  escoba de mano si la mesa inicial suma 15/30, la última captura no cuenta
  como escoba y los sobrantes van al último que capturó. Puntos por escobas,
  más cartas, más oros y siete de oros (en empate nadie se lleva ese punto).
  Partida a 21.
- **Chinchón** — Ligas escaleras y tríos/cuartetos; cierre solo con 5 puntos
  sueltos o menos (−5 al cerrar, −10 si todo está ligado). El chinchón
  (escalera de 7 del mismo palo) gana directamente. Rondas acumuladas con
  eliminación a 100. No se ven los puntos sueltos de los rivales.
- **Cinquillo** — Se reparten las 40 cartas, sale quien tiene el 5 de oros y
  debe jugarlo. Las escaleras crecen 5→6→7→Sota→Caballo→Rey y
  5→4→3→2→As, sin hueco. Solo se pasa sin jugada válida. Penalización por
  cartas restantes; partida hasta 30.
- **Julepe** — 4 cartas y decisión Voy/Paso (quien pasa no juega). Asistir y
  montar son obligatorios; si no tienes del palo, triunfas. Tantos de cartas
  tipo Tute más 10 de últimas. Quien va y no hace baza pierde el bote
  (julepe); si todos pasan, se repite la mano. Partida a 120.
- **UNO** — Reglas oficiales: 108 cartas, 7 por jugador, efectos de la
  primera carta (+4 inicial se devuelve), el +4 solo se puede echar sin carta
  del color activo, sin acumular +2/+4, la reversa con 2 jugadores actúa como
  saltar, al robar puedes jugar la carta robada y botón ¡UNO! con penalización
  de +2 si se te olvida. Puntuación por las cartas de los rivales (acciones 20,
  comodines 50); partida a 500.

### Solitarios

- **Klondike español** — 7 columnas, bases de As a Rey por palo y columnas
  descendentes alternando grupos de palos (oros/copas frente a
  espadas/bastos), con la secuencia …7-Sota-Caballo-Rey. Solo el Rey va a
  hueco. Se roba de 1 en 1 con reciclaje, se pueden mover grupos, deshacer y
  pedir pista.
- **Cuatro Ases** — Filas de 4 cartas a 4 columnas, bases de As a Rey en la
  secuencia española correcta, mover a columna vacía y aviso cuando no quedan
  movimientos.
- **Pirámide Suma 12** — Pirámide de 5 filas; solo se usan las cartas libres.
  El Rey (12) se elimina solo, las parejas suman 12 (Sota 10, Caballo 11) y
  hay tríos para el 3 y el 4. Máximo 2 vueltas al descarte.

## Estructura

```
index.html          página principal
css/styles.css      estilos de la mesa y las cartas
js/core.js          utilidades, barajas, lógica común, catálogo y armazón
js/games/           un archivo por juego
  brisca.js  escoba.js  chinchon.js  cinquillo.js  julepe.js
  uno.js     klondike.js  cuatro-ases.js  piramide.js
js/app.js           acciones del jugador y arranque
```

Los archivos JS se cargan en ese orden (core → juegos → app) y comparten el
ámbito global, igual que en la versión de un solo archivo.

## Jugar

Abre `index.html` en el navegador, o la versión publicada en GitHub Pages:
https://raulmartinezdiaz81-oss.github.io/JUEGO-DE-CARTAS/
