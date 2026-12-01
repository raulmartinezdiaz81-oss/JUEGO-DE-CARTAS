// Solitario Pirámide (Suma 12 con Baraja Española)
window.MesaRegistry.register({
  id: "pyramid",
  name: "Pirámide Suma 12",
  category: "solitaire",
  categoryLabel: "Solitario",
  usesDeckSize: true,
  usesAiCount: false,
  shortSummary: "Elimina cartas libres que sumen 12 (o Reyes de valor 12) hasta despejar la pirámide.",
  instructionsPlain: "En Pirámide Suma 12 con baraja española los Reyes valen 12 y se eliminan solos. Las demás cartas valen su número y puedes eliminar parejas que sumen 12.",
  instructionsHtml: `
    <h3>Objetivo</h3>
    <p>Limpia la pirámide emparejando cartas libres que sumen <strong>12</strong>.</p>
  `,

  init(ctx) {
    const deck = window.MesaDecks.shuffle(window.MesaDecks.createSpanishDeck(ctx.deckSize, true));
    const rows = [];
    for (let r = 0; r < 5; r++) {
      const row = [];
      for (let c = 0; c <= r; c++) {
        row.push(deck.pop());
      }
      rows.push(row);
    }
    return {
      rows,
      stock: deck,
      waste: [],
      selected: null,
      pointsAwarded: false
    };
  },

  isExposed(rows, r, c) {
    if (!rows[r] || !rows[r][c]) return false;
    if (r === rows.length - 1) return true;
    const leftChild = rows[r + 1][c];
    const rightChild = rows[r + 1][c + 1];
    return !leftChild && !rightChild;
  },

  checkWin(state, ctx) {
    const remaining = state.rows.flat().filter(Boolean).length;
    if (remaining === 0 && !state.pointsAwarded) {
      state.pointsAwarded = true;
      ctx.awardPoints(60);
      ctx.setStatus("¡Has ganado! Pirámide despejada por completo. +60 puntos.");
    }
  },

  drawStock(state, ctx) {
    ctx.pushUndo();
    state.selected = null;
    if (state.stock.length > 0) {
      state.waste.push(state.stock.pop());
      window.MesaSound.playDraw();
    } else if (state.waste.length > 0) {
      state.stock = state.waste.reverse();
      state.waste = [];
      window.MesaSound.playDraw();
    }
    ctx.render();
  },

  onPick(state, ref, card, ctx) {
    if (!card) return;
    if (card.rank === 12) {
      ctx.pushUndo();
      this.removeRef(state, ref);
      state.selected = null;
      window.MesaSound.playCapture();
      ctx.setStatus("Rey (12) eliminado.");
      this.checkWin(state, ctx);
      ctx.render();
      return;
    }

    if (!state.selected) {
      window.MesaSound.playCard();
      state.selected = { ref, card };
      ctx.render();
      return;
    }

    const sameRef =
      state.selected.ref.zone === ref.zone &&
      state.selected.ref.r === ref.r &&
      state.selected.ref.c === ref.c;

    if (sameRef) {
      state.selected = null;
      ctx.render();
      return;
    }

    if (state.selected.card.rank + card.rank === 12) {
      ctx.pushUndo();
      this.removeRef(state, state.selected.ref);
      this.removeRef(state, ref);
      state.selected = null;
      window.MesaSound.playCapture();
      ctx.setStatus("Pareja que suma 12 eliminada.");
      this.checkWin(state, ctx);
    } else {
      window.MesaSound.playError();
      state.selected = { ref, card };
      ctx.setStatus("No suman 12. Nueva carta seleccionada.");
    }
    ctx.render();
  },

  removeRef(state, ref) {
    if (ref.zone === "pyr") {
      state.rows[ref.r][ref.c] = null;
    } else if (ref.zone === "waste") {
      state.waste.pop();
    }
  },

  render(state, container, ctx) {
    const { createCardEl, createEmptySlotEl } = window.MesaRenderer;
    container.innerHTML = "";

    const pyrWrap = document.createElement("div");
    pyrWrap.className = "pyramid-wrap";

    state.rows.forEach((row, r) => {
      const rowEl = document.createElement("div");
      rowEl.className = "pyramid-row";
      row.forEach((card, c) => {
        if (!card) {
          const ghost = document.createElement("div");
          ghost.style.width = "var(--card-w)";
          ghost.style.height = "var(--card-h)";
          ghost.style.visibility = "hidden";
          rowEl.appendChild(ghost);
          return;
        }
        const exposed = this.isExposed(state.rows, r, c);
        const isSel =
          state.selected &&
          state.selected.ref.zone === "pyr" &&
          state.selected.ref.r === r &&
          state.selected.ref.c === c;

        rowEl.appendChild(
          createCardEl(card, {
            selected: isSel,
            title: exposed ? "Carta libre" : "Bloqueada por cartas inferiores",
            onClick: () => {
              if (!exposed) {
                window.MesaSound.playError();
                ctx.setStatus("Libera primero las cartas que cubren esta posición.");
                return;
              }
              this.onPick(state, { zone: "pyr", r, c }, card, ctx);
            }
          })
        );
      });
      pyrWrap.appendChild(rowEl);
    });

    container.appendChild(pyrWrap);

    const bottomRow = document.createElement("div");
    bottomRow.className = "stock-waste-group";
    bottomRow.style.justifyContent = "center";

    if (state.stock.length > 0) {
      bottomRow.appendChild(
        createCardEl({ faceUp: false }, {
          title: `Mazo (${state.stock.length})`,
          onClick: () => this.drawStock(state, ctx)
        })
      );
    } else {
      bottomRow.appendChild(createEmptySlotEl("♻️", () => this.drawStock(state, ctx), `Descarte (${state.waste.length})`));
    }

    const topWaste = state.waste[state.waste.length - 1];
    if (topWaste) {
      const isSel = state.selected && state.selected.ref.zone === "waste";
      bottomRow.appendChild(
        createCardEl(topWaste, {
          selected: isSel,
          onClick: () => this.onPick(state, { zone: "waste" }, topWaste, ctx)
        })
      );
    } else {
      bottomRow.appendChild(createEmptySlotEl("Descarte", null, "Vacío"));
    }

    container.appendChild(bottomRow);
  }
});
