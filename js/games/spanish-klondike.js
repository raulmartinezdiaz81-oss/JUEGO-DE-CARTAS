// Solitario Klondike con baraja española
window.MesaRegistry.register({
  id: "klondike",
  name: "Solitario Klondike (Española)",
  category: "solitaire",
  categoryLabel: "Solitario",
  usesDeckSize: true,
  usesAiCount: false,
  shortSummary: "Sube cada palo desde el As hasta el Rey alternando Oros/Copas con Espadas/Bastos.",
  instructionsPlain: "En Solitario Klondike con baraja española debes subir cada palo desde el As hasta el Rey en las bases superiores. En las columnas inferiores ordena las cartas en orden descendente alternando grupos cálidos de Oros y Copas con grupos oscuros de Espadas y Bastos.",
  instructionsHtml: `
    <h3>Objetivo</h3>
    <p>Completa los 4 palos en orden ascendente desde el <strong>As</strong> hasta el <strong>Rey</strong> en las bases superiores.</p>
    <h3>Reglas</h3>
    <ul>
      <li>Toca el <strong>Mazo</strong> para pasar cartas al <strong>Descarte</strong> (o reciclarlo cuando se agote).</li>
      <li>En las columnas del tablero, coloca cartas en orden descendente (por ejemplo, Caballo sobre Rey) alternando <strong>Cálidos</strong> (Oros/Copas) y <strong>Oscuros</strong> (Espadas/Bastos).</li>
      <li>Solo un <strong>Rey</strong> o grupo encabezado por un Rey puede ocupar una columna vacía.</li>
    </ul>
  `,

  isWarm(suit) {
    return suit === "oros" || suit === "copas";
  },

  canStackTableau(movingCard, targetCard) {
    if (!targetCard) return movingCard.rank === 12;
    if (!targetCard.faceUp) return false;
    const diffSuitGroup = this.isWarm(movingCard.suit) !== this.isWarm(targetCard.suit);
    return diffSuitGroup && movingCard.rank === targetCard.rank - 1;
  },

  canStackFoundation(card, pile) {
    if (!card) return false;
    if (pile.length === 0) return card.rank === 1;
    const top = pile[pile.length - 1];
    return top.suit === card.suit && card.rank === top.rank + 1;
  },

  init(ctx) {
    const deck = window.MesaDecks.shuffle(window.MesaDecks.createSpanishDeck(ctx.deckSize, false));
    const cols = [];
    for (let c = 0; c < 7; c++) {
      const col = [];
      for (let r = 0; r <= c; r++) {
        const card = deck.pop();
        card.faceUp = r === c;
        col.push(card);
      }
      cols.push(col);
    }
    return {
      stock: deck,
      waste: [],
      foundations: [[], [], [], []],
      cols,
      selected: null,
      won: false,
      pointsAwarded: false
    };
  },

  revealTops(state) {
    for (const col of state.cols) {
      if (col.length > 0) col[col.length - 1].faceUp = true;
    }
  },

  checkWin(state, ctx) {
    const total = state.foundations.reduce((acc, p) => acc + p.length, 0);
    const target = state.foundations.length * (ctx.deckSize === 48 ? 12 : 10);
    if (total === target && !state.won) {
      state.won = true;
      if (!state.pointsAwarded) {
        state.pointsAwarded = true;
        ctx.awardPoints(50);
      }
      ctx.setStatus("¡Has completado el Solitario Klondike! +50 puntos.");
    }
  },

  drawFromStock(state, ctx) {
    ctx.pushUndo();
    state.selected = null;
    if (state.stock.length > 0) {
      const card = state.stock.pop();
      card.faceUp = true;
      state.waste.push(card);
      ctx.setStatus(`Robaste ${window.MesaDecks.describeCard(card)}.`);
    } else if (state.waste.length > 0) {
      state.stock = state.waste.reverse().map((c) => {
        c.faceUp = false;
        return c;
      });
      state.waste = [];
      ctx.setStatus("Mazo reciclado desde el descarte.");
    }
    ctx.render();
  },

  handleCardClick(state, source, ctx) {
    if (source.zone === "waste") {
      const card = state.waste[state.waste.length - 1];
      if (!card) return;
      for (let f = 0; f < 4; f++) {
        if (this.canStackFoundation(card, state.foundations[f])) {
          ctx.pushUndo();
          state.foundations[f].push(state.waste.pop());
          state.selected = null;
          this.checkWin(state, ctx);
          ctx.render();
          return;
        }
      }
      state.selected =
        state.selected && state.selected.zone === "waste" ? null : { zone: "waste" };
      ctx.render();
      return;
    }

    if (source.zone === "col") {
      const col = state.cols[source.colIdx];
      const card = col[source.cardIdx];
      if (!card || !card.faceUp) return;

      if (state.selected && !(state.selected.zone === "col" && state.selected.colIdx === source.colIdx && state.selected.cardIdx === source.cardIdx)) {
        if (this.tryMoveSelectedToCol(state, source.colIdx, ctx)) return;
      }

      if (source.cardIdx === col.length - 1) {
        for (let f = 0; f < 4; f++) {
          if (this.canStackFoundation(card, state.foundations[f])) {
            ctx.pushUndo();
            state.foundations[f].push(col.pop());
            state.selected = null;
            this.revealTops(state);
            this.checkWin(state, ctx);
            ctx.render();
            return;
          }
        }
      }

      if (state.selected && state.selected.zone === "col" && state.selected.colIdx === source.colIdx && state.selected.cardIdx === source.cardIdx) {
        state.selected = null;
      } else {
        state.selected = { zone: "col", colIdx: source.colIdx, cardIdx: source.cardIdx };
      }
      ctx.render();
    }
  },

  tryMoveSelectedToCol(state, targetColIdx, ctx) {
    if (!state.selected) return false;
    const targetCol = state.cols[targetColIdx];
    const targetTop = targetCol[targetCol.length - 1] || null;

    if (state.selected.zone === "waste") {
      const card = state.waste[state.waste.length - 1];
      if (card && this.canStackTableau(card, targetTop)) {
        ctx.pushUndo();
        targetCol.push(state.waste.pop());
        state.selected = null;
        ctx.render();
        return true;
      }
    } else if (state.selected.zone === "col") {
      const srcCol = state.cols[state.selected.colIdx];
      const movingSlice = srcCol.slice(state.selected.cardIdx);
      if (movingSlice.length > 0 && this.canStackTableau(movingSlice[0], targetTop)) {
        ctx.pushUndo();
        srcCol.splice(state.selected.cardIdx);
        targetCol.push(...movingSlice);
        state.selected = null;
        this.revealTops(state);
        ctx.render();
        return true;
      }
    }
    return false;
  },

  handleFoundationClick(state, fIdx, ctx) {
    if (!state.selected) return;
    const pile = state.foundations[fIdx];

    if (state.selected.zone === "waste") {
      const card = state.waste[state.waste.length - 1];
      if (card && this.canStackFoundation(card, pile)) {
        ctx.pushUndo();
        pile.push(state.waste.pop());
        state.selected = null;
        this.checkWin(state, ctx);
        ctx.render();
      }
    } else if (state.selected.zone === "col") {
      const col = state.cols[state.selected.colIdx];
      if (state.selected.cardIdx === col.length - 1) {
        const card = col[col.length - 1];
        if (card && this.canStackFoundation(card, pile)) {
          ctx.pushUndo();
          pile.push(col.pop());
          state.selected = null;
          this.revealTops(state);
          this.checkWin(state, ctx);
          ctx.render();
        }
      }
    }
  },

  render(state, container, ctx) {
    const { createCardEl, createEmptySlotEl } = window.MesaRenderer;
    const { SUITS_SPANISH } = window.MesaDecks;
    container.innerHTML = "";

    const topRow = document.createElement("div");
    topRow.className = "solitaire-top-row";

    const swGroup = document.createElement("div");
    swGroup.className = "stock-waste-group";

    if (state.stock.length > 0) {
      swGroup.appendChild(
        createCardEl({ faceUp: false }, {
          title: `Mazo (${state.stock.length})`,
          onClick: () => this.drawFromStock(state, ctx)
        })
      );
    } else {
      swGroup.appendChild(
        createEmptySlotEl("♻️", () => this.drawFromStock(state, ctx), `Reciclar (${state.waste.length})`)
      );
    }

    const wasteTop = state.waste[state.waste.length - 1];
    if (wasteTop) {
      swGroup.appendChild(
        createCardEl(wasteTop, {
          selected: state.selected && state.selected.zone === "waste",
          onClick: () => this.handleCardClick(state, { zone: "waste" }, ctx)
        })
      );
    } else {
      swGroup.appendChild(createEmptySlotEl("Descarte", null, "Vacío"));
    }

    const fGroup = document.createElement("div");
    fGroup.className = "foundations-group";
    for (let f = 0; f < 4; f++) {
      const pile = state.foundations[f];
      const suitInfo = SUITS_SPANISH[f];
      if (pile.length > 0) {
        fGroup.appendChild(
          createCardEl(pile[pile.length - 1], {
            onClick: () => this.handleFoundationClick(state, f, ctx)
          })
        );
      } else {
        fGroup.appendChild(
          createEmptySlotEl(suitInfo.symbol, () => this.handleFoundationClick(state, f, ctx), `As ${suitInfo.label}`)
        );
      }
    }

    topRow.append(swGroup, fGroup);
    container.appendChild(topRow);

    const tabRow = document.createElement("div");
    tabRow.className = "tableau-row";
    state.cols.forEach((col, cIdx) => {
      const colEl = document.createElement("div");
      colEl.className = "tableau-col";
      if (col.length === 0) {
        colEl.appendChild(
          createEmptySlotEl("Rey", () => this.tryMoveSelectedToCol(state, cIdx, ctx), "Hueco")
        );
      } else {
        col.forEach((card, rIdx) => {
          const isSel =
            state.selected &&
            state.selected.zone === "col" &&
            state.selected.colIdx === cIdx &&
            rIdx >= state.selected.cardIdx;
          colEl.appendChild(
            createCardEl(card, {
              selected: isSel,
              onClick: () => this.handleCardClick(state, { zone: "col", colIdx: cIdx, cardIdx: rIdx }, ctx)
            })
          );
        });
      }
      tabRow.appendChild(colEl);
    });

    container.appendChild(tabRow);
  }
});
