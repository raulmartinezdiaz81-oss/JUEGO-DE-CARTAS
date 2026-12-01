// Solitario Klondike con baraja española (soporta 40 y 48 cartas sin bloqueo entre 7 y Sota)
window.MesaRegistry.register({
  id: "klondike",
  name: "Solitario Klondike (Española)",
  category: "solitaire",
  categoryLabel: "Solitario",
  usesDeckSize: true,
  usesAiCount: false,
  shortSummary: "Sube cada palo desde el As hasta el Rey alternando Oros/Copas con Espadas/Bastos.",
  instructionsPlain: "En Solitario Klondike con baraja española debes subir cada palo desde el As hasta el Rey en las bases superiores, bajando en las columnas de mayor a menor y alternando palos.",
  instructionsHtml: `
    <h3>Objetivo</h3>
    <p>Completa los 4 palos en orden ascendente desde el <strong>As</strong> hasta el <strong>Rey</strong> en las bases superiores.</p>
    <h3>Reglas en columnas</h3>
    <ul>
      <li>Baja de mayor a menor (en baraja de 40 cartas, tras la <strong>Sota</strong> va el <strong>7</strong>).</li>
      <li>Alterna palos de distinto grupo (<strong>Oros/Copas</strong> con <strong>Espadas/Bastos</strong>).</li>
      <li>En huecos vacíos solo se puede colocar un <strong>Rey</strong> (o grupo encabezado por Rey).</li>
    </ul>
  `,

  isWarm(suit) {
    return suit === "oros" || suit === "copas";
  },

  getRanksForState(state) {
    const size = (state && state.deckSize) || 40;
    return window.MesaDecks.getSpanishRanks(size);
  },

  canStackTableau(movingCard, targetCard, state) {
    if (!targetCard) return movingCard.rank === 12;
    if (!targetCard.faceUp) return false;
    const diffSuitGroup = this.isWarm(movingCard.suit) !== this.isWarm(targetCard.suit);
    if (!diffSuitGroup) return false;

    const ranks = this.getRanksForState(state);
    const movingIdx = ranks.indexOf(movingCard.rank);
    const targetIdx = ranks.indexOf(targetCard.rank);
    return movingIdx !== -1 && targetIdx !== -1 && movingIdx === targetIdx - 1;
  },

  canStackFoundation(card, pile, state) {
    if (!card) return false;
    if (pile.length === 0) return card.rank === 1;
    const top = pile[pile.length - 1];
    if (top.suit !== card.suit) return false;

    const ranks = this.getRanksForState(state);
    const cardIdx = ranks.indexOf(card.rank);
    const topIdx = ranks.indexOf(top.rank);
    return cardIdx !== -1 && topIdx !== -1 && cardIdx === topIdx + 1;
  },

  init(ctx) {
    const deckSize = Number(ctx.deckSize) || 40;
    const deck = window.MesaDecks.shuffle(window.MesaDecks.createSpanishDeck(deckSize, false));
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
      deckSize,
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
    const target = state.foundations.length * (state.deckSize === 48 ? 12 : 10);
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
      window.MesaSound.playDraw();
      ctx.setStatus(`Robaste ${window.MesaDecks.describeCard(card)}.`);
    } else if (state.waste.length > 0) {
      state.stock = state.waste.reverse().map((c) => {
        c.faceUp = false;
        return c;
      });
      state.waste = [];
      window.MesaSound.playDraw();
      ctx.setStatus("Mazo reciclado desde el descarte.");
    }
    ctx.render();
  },

  handleCardClick(state, source, ctx) {
    if (source.zone === "waste") {
      const card = state.waste[state.waste.length - 1];
      if (!card) return;
      for (let f = 0; f < 4; f++) {
        if (this.canStackFoundation(card, state.foundations[f], state)) {
          ctx.pushUndo();
          state.foundations[f].push(state.waste.pop());
          state.selected = null;
          window.MesaSound.playCapture();
          if (card.rank === 12) window.MesaSound.sayCallout(`¡${card.suitLabel} completado!`);
          this.checkWin(state, ctx);
          ctx.render();
          return;
        }
      }
      window.MesaSound.playCard();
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
          if (this.canStackFoundation(card, state.foundations[f], state)) {
            ctx.pushUndo();
            state.foundations[f].push(col.pop());
            state.selected = null;
            window.MesaSound.playCapture();
            if (card.rank === 12) window.MesaSound.sayCallout(`¡${card.suitLabel} completado!`);
            this.revealTops(state);
            this.checkWin(state, ctx);
            ctx.render();
            return;
          }
        }
      }

      window.MesaSound.playCard();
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
      if (card && this.canStackTableau(card, targetTop, state)) {
        ctx.pushUndo();
        targetCol.push(state.waste.pop());
        state.selected = null;
        window.MesaSound.playCard();
        ctx.render();
        return true;
      }
    } else if (state.selected.zone === "col") {
      const srcCol = state.cols[state.selected.colIdx];
      const movingSlice = srcCol.slice(state.selected.cardIdx);
      if (movingSlice.length > 0 && this.canStackTableau(movingSlice[0], targetTop, state)) {
        ctx.pushUndo();
        srcCol.splice(state.selected.cardIdx);
        targetCol.push(...movingSlice);
        state.selected = null;
        window.MesaSound.playCard();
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
      if (card && this.canStackFoundation(card, pile, state)) {
        ctx.pushUndo();
        pile.push(state.waste.pop());
        state.selected = null;
        window.MesaSound.playCapture();
        this.checkWin(state, ctx);
        ctx.render();
      }
    } else if (state.selected.zone === "col") {
      const col = state.cols[state.selected.colIdx];
      if (state.selected.cardIdx === col.length - 1) {
        const card = col[col.length - 1];
        if (card && this.canStackFoundation(card, pile, state)) {
          ctx.pushUndo();
          pile.push(col.pop());
          state.selected = null;
          window.MesaSound.playCapture();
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
