// Solitario de los Cuatro Ases (Baraja Española)
window.MesaRegistry.register({
  id: "four_aces",
  name: "Cuatro Ases (Española)",
  category: "solitaire",
  categoryLabel: "Solitario",
  usesDeckSize: true,
  usesAiCount: false,
  shortSummary: "Sube cada palo desde el As hasta el Rey repartiendo desde el mazo a 4 columnas.",
  instructionsPlain: "En el Solitario de los Cuatro Ases debes colocar cada As arriba y subir las cartas de su mismo palo en orden ascendente hasta el Rey. Pulsa el mazo para repartir una carta a cada una de las 4 columnas inferiores.",
  instructionsHtml: `
    <h3>Objetivo</h3>
    <p>Lleva las cartas de cada palo en orden ascendente (As, 2, 3... hasta Rey) a sus 4 bases superiores.</p>
    <h3>Reglas</h3>
    <ul>
      <li>Pulsa el <strong>Mazo</strong> para repartir una carta boca arriba en cada una de las 4 columnas.</li>
      <li>Puedes mover la carta superior de cualquier columna a su base si coincide en palo y va justo un punto por encima.</li>
      <li>Los huecos vacíos en las columnas pueden rellenarse con cualquier carta superior disponible.</li>
    </ul>
  `,

  init(ctx) {
    const deck = window.MesaDecks.shuffle(window.MesaDecks.createSpanishDeck(ctx.deckSize, true));
    return {
      stock: deck,
      cols: [[], [], [], []],
      foundations: [[], [], [], []],
      selectedCol: null,
      won: false,
      pointsAwarded: false
    };
  },

  canMoveToFoundation(card, pile) {
    if (!card) return false;
    if (pile.length === 0) return card.rank === 1;
    const top = pile[pile.length - 1];
    return top.suit === card.suit && card.rank === top.rank + 1;
  },

  checkWin(state, ctx) {
    const total = state.foundations.reduce((a, b) => a + b.length, 0);
    const goal = 4 * (ctx.deckSize === 48 ? 12 : 10);
    if (total === goal && !state.won) {
      state.won = true;
      if (!state.pointsAwarded) {
        state.pointsAwarded = true;
        ctx.awardPoints(40);
      }
      ctx.setStatus("¡Solitario de los Cuatro Ases completado! +40 puntos.");
    }
  },

  dealRow(state, ctx) {
    if (state.stock.length === 0) {
      ctx.setStatus("Ya no quedan cartas en el mazo.");
      return;
    }
    ctx.pushUndo();
    state.selectedCol = null;
    for (let i = 0; i < 4 && state.stock.length > 0; i++) {
      state.cols[i].push(state.stock.pop());
    }
    ctx.setStatus("Repartida una fila en las 4 columnas.");
    ctx.render();
  },

  render(state, container, ctx) {
    const { createCardEl, createEmptySlotEl } = window.MesaRenderer;
    const { SUITS_SPANISH } = window.MesaDecks;
    container.innerHTML = "";

    const topRow = document.createElement("div");
    topRow.className = "solitaire-top-row";

    if (state.stock.length > 0) {
      topRow.appendChild(
        createCardEl({ faceUp: false }, {
          title: `Repartir (${state.stock.length})`,
          onClick: () => this.dealRow(state, ctx)
        })
      );
    } else {
      topRow.appendChild(createEmptySlotEl("Mazo", null, "0 cartas"));
    }

    const fGroup = document.createElement("div");
    fGroup.className = "foundations-group";
    for (let f = 0; f < 4; f++) {
      const pile = state.foundations[f];
      const info = SUITS_SPANISH[f];
      if (pile.length > 0) {
        fGroup.appendChild(createCardEl(pile[pile.length - 1]));
      } else {
        fGroup.appendChild(
          createEmptySlotEl(info.symbol, () => {
            if (state.selectedCol !== null) {
              const col = state.cols[state.selectedCol];
              const card = col[col.length - 1];
              if (card && this.canMoveToFoundation(card, pile)) {
                ctx.pushUndo();
                pile.push(col.pop());
                state.selectedCol = null;
                this.checkWin(state, ctx);
                ctx.render();
              }
            }
          }, `Base ${info.label}`)
        );
      }
    }
    topRow.appendChild(fGroup);
    container.appendChild(topRow);

    const tabRow = document.createElement("div");
    tabRow.className = "tableau-row";
    for (let c = 0; c < 4; c++) {
      const colEl = document.createElement("div");
      colEl.className = "tableau-col";
      const col = state.cols[c];
      if (col.length === 0) {
        colEl.appendChild(
          createEmptySlotEl("Hueco", () => {
            if (state.selectedCol !== null && state.selectedCol !== c) {
              const src = state.cols[state.selectedCol];
              if (src.length > 0) {
                ctx.pushUndo();
                col.push(src.pop());
                state.selectedCol = null;
                ctx.render();
              }
            }
          }, "Mover aquí")
        );
      } else {
        col.forEach((card, idx) => {
          const isTop = idx === col.length - 1;
          colEl.appendChild(
            createCardEl(card, {
              selected: state.selectedCol === c && isTop,
              onClick: () => {
                if (!isTop) return;
                for (let f = 0; f < 4; f++) {
                  if (this.canMoveToFoundation(card, state.foundations[f])) {
                    ctx.pushUndo();
                    state.foundations[f].push(col.pop());
                    state.selectedCol = null;
                    this.checkWin(state, ctx);
                    ctx.render();
                    return;
                  }
                }
                state.selectedCol = state.selectedCol === c ? null : c;
                ctx.render();
              }
            })
          );
        });
      }
      tabRow.appendChild(colEl);
    }
    container.appendChild(tabRow);
  }
});
