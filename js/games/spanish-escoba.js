// La Escoba contra 1 a 3 rivales IA (Baraja Española)
window.MesaRegistry.register({
  id: "escoba",
  name: "La Escoba (vs IA)",
  category: "ai_table",
  categoryLabel: "Contra IA",
  usesDeckSize: true,
  usesAiCount: true,
  shortSummary: "Captura cartas de la mesa que sumen 15 con tu carta; si limpias toda la mesa haces ¡Escoba!",
  instructionsPlain: "En La Escoba juegas con baraja española sumando 15. Las figuras valen: Sota 8, Caballo 9 y Rey 10, y los números del 1 al 7 su valor. Selecciona una carta de tu mano y una o varias cartas de la mesa que sumen 15 junto con la tuya para capturarlas. Si dejas la mesa vacía haces una escoba y ganas un punto extra. Si no puedes sumar 15, descarta una carta a la mesa.",
  instructionsHtml: `
    <h3>Objetivo</h3>
    <p>Captura cartas de la mesa sumando <strong>15</strong> y haz <strong>¡Escoba!</strong> cuando dejes la mesa completamente vacía.</p>
    <h3>Valor de las cartas para sumar 15</h3>
    <ul>
      <li><strong>As a 7</strong>: valen de <strong>1 a 7</strong> puntos.</li>
      <li><strong>Sota (10)</strong>: vale <strong>8</strong> · <strong>Caballo (11)</strong>: vale <strong>9</strong> · <strong>Rey (12)</strong>: vale <strong>10</strong>.</li>
    </ul>
    <h3>Cómo jugar</h3>
    <ul>
      <li>Toca una carta de tu mano y toca una o varias cartas de la mesa cuya suma total sea <strong>15</strong>.</li>
      <li>Pulsa <strong>Capturar suma 15</strong> para llevarte las cartas (si dejas la mesa a 0 cartas, sumas <strong>+1 Escoba</strong>).</li>
      <li>Si no puedes o no quieres capturar, selecciona una carta de tu mano y pulsa <strong>Dejar carta en mesa</strong>.</li>
    </ul>
  `,

  escobaValue(rank) {
    if (rank === 10) return 8;
    if (rank === 11) return 9;
    if (rank === 12) return 10;
    return rank;
  },

  findSubsetSum(cards, targetSum) {
    const n = cards.length;
    for (let mask = 1; mask < (1 << n); mask++) {
      let sum = 0;
      const subset = [];
      for (let i = 0; i < n; i++) {
        if (mask & (1 << i)) {
          sum += this.escobaValue(cards[i].rank);
          subset.push(cards[i]);
        }
      }
      if (sum === targetSum) return subset;
    }
    return null;
  },

  dealHandsIfNeeded(state) {
    const allEmpty = state.players.every((p) => p.hand.length === 0);
    if (!allEmpty) return false;
    if (state.stock.length === 0) return false;

    for (let k = 0; k < 3; k++) {
      for (const p of state.players) {
        if (state.stock.length > 0) {
          p.hand.push(state.stock.pop());
        }
      }
    }
    return true;
  },

  init(ctx) {
    const deck = window.MesaDecks.shuffle(window.MesaDecks.createSpanishDeck(ctx.deckSize, true));
    const numAi = ctx.aiCount || 3;
    const players = [
      { id: "human", name: ctx.profile.name, avatar: ctx.profile.avatar, isHuman: true, hand: [], captured: [], escobas: 0 }
    ];
    const aiNames = ["Curro IA", "Manuela IA", "Mateo IA"];
    const aiAvatars = ["🤖", "🦊", "🦉"];
    for (let i = 0; i < numAi; i++) {
      players.push({
        id: "ai_" + i,
        name: aiNames[i],
        avatar: aiAvatars[i],
        isHuman: false,
        hand: [],
        captured: [],
        escobas: 0
      });
    }

    for (let k = 0; k < 3; k++) {
      for (const p of players) {
        if (deck.length > 0) p.hand.push(deck.pop());
      }
    }

    const table = [];
    for (let t = 0; t < 4; t++) {
      if (deck.length > 0) table.push(deck.pop());
    }

    return {
      players,
      stock: deck,
      table,
      turnIdx: 0,
      selectedHandId: null,
      selectedTableIds: [],
      lastCapturerIdx: 0,
      finished: false
    };
  },

  applyCapture(state, pIdx, handCard, tableSubset, ctx) {
    const p = state.players[pIdx];
    p.hand = p.hand.filter((c) => c.id !== handCard.id);
    const subsetIds = new Set(tableSubset.map((c) => c.id));
    state.table = state.table.filter((c) => !subsetIds.has(c.id));

    p.captured.push(handCard, ...tableSubset);
    state.lastCapturerIdx = pIdx;

    let madeEscoba = false;
    if (state.table.length === 0) {
      madeEscoba = true;
      p.escobas += 1;
      if (p.isHuman) ctx.awardPoints(10);
    }

    return madeEscoba;
  },

  applyDrop(state, pIdx, handCard) {
    const p = state.players[pIdx];
    p.hand = p.hand.filter((c) => c.id !== handCard.id);
    state.table.push(handCard);
  },

  endMatchIfNeeded(state, ctx) {
    const anyHand = state.players.some((p) => p.hand.length > 0);
    if (anyHand || state.stock.length > 0) return false;

    // Las cartas restantes en la mesa van al último que capturó
    if (state.table.length > 0 && state.players[state.lastCapturerIdx]) {
      state.players[state.lastCapturerIdx].captured.push(...state.table);
      state.table = [];
    }

    state.finished = true;
    const maxCards = Math.max(...state.players.map((p) => p.captured.length));
    const maxOros = Math.max(...state.players.map((p) => p.captured.filter((c) => c.suit === "oros").length));

    const results = state.players.map((p) => {
      const orosCount = p.captured.filter((c) => c.suit === "oros").length;
      const hasSieteOros = p.captured.some((c) => c.suit === "oros" && c.rank === 7);
      let pts = p.escobas;
      if (p.captured.length === maxCards) pts += 1;
      if (orosCount === maxOros) pts += 1;
      if (hasSieteOros) pts += 1;
      return { player: p, pts, cardsCount: p.captured.length, orosCount, hasSieteOros };
    });

    results.sort((a, b) => b.pts - a.pts);
    const winner = results[0];
    if (winner.player.isHuman) {
      ctx.awardPoints(40);
      ctx.setStatus(`¡Ganaste La Escoba con ${winner.pts} puntos de ronda! +40 pts extra.`);
    } else {
      ctx.setStatus(`Fin de la partida. Ganó ${winner.player.name} (${winner.pts} pts).`);
    }
    return true;
  },

  advanceAfterAction(state, ctx) {
    if (this.endMatchIfNeeded(state, ctx)) {
      ctx.render();
      return;
    }

    state.turnIdx = (state.turnIdx + 1) % state.players.length;
    if (state.turnIdx === 0) {
      const dealt = this.dealHandsIfNeeded(state);
      if (dealt) {
        ctx.setStatus("Repartidas 3 cartas nuevas a cada jugador.");
      }
    }

    ctx.render();
    if (!state.finished && !state.players[state.turnIdx].isHuman) {
      setTimeout(() => this.runAiTurn(state, ctx), 550);
    }
  },

  runAiTurn(state, ctx) {
    if (state.finished) return;
    const aiIdx = state.turnIdx;
    const ai = state.players[aiIdx];
    if (!ai || ai.isHuman) return;

    if (ai.hand.length === 0) {
      this.dealHandsIfNeeded(state);
    }
    if (ai.hand.length === 0) {
      this.advanceAfterAction(state, ctx);
      return;
    }

    let capturedMove = null;
    for (const hCard of ai.hand) {
      const needed = 15 - this.escobaValue(hCard.rank);
      if (needed > 0) {
        const match = this.findSubsetSum(state.table, needed);
        if (match) {
          capturedMove = { hCard, match };
          break;
        }
      }
    }

    if (capturedMove) {
      const esc = this.applyCapture(state, aiIdx, capturedMove.hCard, capturedMove.match, ctx);
      ctx.setStatus(
        `${ai.name} capturó con ${window.MesaDecks.describeCard(capturedMove.hCard)}${esc ? " — ¡ESCOBA!" : ""}.`
      );
    } else {
      const dropped = ai.hand[0];
      this.applyDrop(state, aiIdx, dropped);
      ctx.setStatus(`${ai.name} dejó ${window.MesaDecks.describeCard(dropped)} en la mesa.`);
    }

    this.advanceAfterAction(state, ctx);
  },

  render(state, container, ctx) {
    const { createCardEl, createEmptySlotEl, createOpponentsRow } = window.MesaRenderer;
    container.innerHTML = "";

    const opps = state.players.slice(1).map((p, i) => ({
      name: p.name,
      avatar: p.avatar,
      active: !state.finished && state.turnIdx === i + 1,
      statsText: `${p.hand.length} cartas · ${p.escobas} escobas`
    }));
    container.appendChild(createOpponentsRow(opps));

    const arena = document.createElement("div");
    arena.className = "center-arena";

    const stockBox = document.createElement("div");
    stockBox.className = "pile-box";
    stockBox.appendChild(
      state.stock.length > 0
        ? createCardEl({ faceUp: false }, { title: `Mazo (${state.stock.length})` })
        : createEmptySlotEl("Mazo", null, "0")
    );
    stockBox.innerHTML += `<span>Mazo (${state.stock.length})</span>`;

    const tableBox = document.createElement("div");
    tableBox.className = "pile-box";
    const tableCardsRow = document.createElement("div");
    tableCardsRow.className = "hand-row";
    if (state.table.length === 0) {
      tableCardsRow.appendChild(createEmptySlotEl("Mesa", null, "Vacía (15)"));
    } else {
      state.table.forEach((tCard) => {
        const isSel = state.selectedTableIds.includes(tCard.id);
        tableCardsRow.appendChild(
          createCardEl(tCard, {
            selected: isSel,
            title: `Valor Escoba: ${this.escobaValue(tCard.rank)}`,
            onClick: () => {
              if (state.finished || state.turnIdx !== 0) return;
              if (isSel) {
                state.selectedTableIds = state.selectedTableIds.filter((id) => id !== tCard.id);
              } else {
                state.selectedTableIds.push(tCard.id);
              }
              ctx.render();
            }
          })
        );
      });
    }
    tableBox.appendChild(tableCardsRow);
    tableBox.innerHTML += `<span>Cartas en la mesa (${state.table.length})</span>`;

    arena.append(stockBox, tableBox);
    container.appendChild(arena);

    const human = state.players[0];
    const isHumanTurn = !state.finished && state.turnIdx === 0;
    const selectedHandCard = human.hand.find((c) => c.id === state.selectedHandId) || null;
    const selectedTableCards = state.table.filter((c) => state.selectedTableIds.includes(c.id));

    const currentSum =
      (selectedHandCard ? this.escobaValue(selectedHandCard.rank) : 0) +
      selectedTableCards.reduce((acc, c) => acc + this.escobaValue(c.rank), 0);

    const canCaptureNow =
      isHumanTurn &&
      Boolean(selectedHandCard) &&
      selectedTableCards.length > 0 &&
      currentSum === 15;

    const pZone = document.createElement("div");
    pZone.className = "player-zone";
    pZone.innerHTML = `
      <div class="player-zone-header">
        <span><strong>${human.avatar} ${human.name}</strong> · Escobas: <strong>${human.escobas}</strong> · Capturadas: <strong>${human.captured.length}</strong></span>
        <span>Suma seleccionada: <strong>${currentSum} / 15</strong></span>
      </div>
    `;

    const handRow = document.createElement("div");
    handRow.className = "hand-row";
    human.hand.forEach((card) => {
      handRow.appendChild(
        createCardEl(card, {
          selected: state.selectedHandId === card.id,
          title: `Valor Escoba: ${this.escobaValue(card.rank)}`,
          onClick: () => {
            if (!isHumanTurn) return;
            state.selectedHandId = state.selectedHandId === card.id ? null : card.id;
            ctx.render();
          }
        })
      );
    });

    const actBar = document.createElement("div");
    actBar.className = "action-bar";

    const btnCapture = document.createElement("button");
    btnCapture.type = "button";
    btnCapture.className = "primary-btn";
    btnCapture.textContent = "Capturar suma 15";
    btnCapture.disabled = !canCaptureNow;
    btnCapture.onclick = () => {
      ctx.pushUndo();
      const esc = this.applyCapture(state, 0, selectedHandCard, selectedTableCards, ctx);
      state.selectedHandId = null;
      state.selectedTableIds = [];
      ctx.setStatus(esc ? "¡ESCOBA! Limpiaste toda la mesa (+10 pts)." : "Capturaste cartas sumando 15.");
      this.advanceAfterAction(state, ctx);
    };

    const btnDrop = document.createElement("button");
    btnDrop.type = "button";
    btnDrop.className = "secondary-btn";
    btnDrop.textContent = "Dejar carta en mesa";
    btnDrop.disabled = !isHumanTurn || !selectedHandCard;
    btnDrop.onclick = () => {
      ctx.pushUndo();
      this.applyDrop(state, 0, selectedHandCard);
      ctx.setStatus(`Dejaste ${window.MesaDecks.describeCard(selectedHandCard)} en la mesa.`);
      state.selectedHandId = null;
      state.selectedTableIds = [];
      this.advanceAfterAction(state, ctx);
    };

    actBar.append(btnCapture, btnDrop);
    pZone.append(handRow, actBar);
    container.appendChild(pZone);
  }
});
