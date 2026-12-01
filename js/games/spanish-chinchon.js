// Chinchón contra 1 a 3 rivales IA (Baraja Española)
window.MesaRegistry.register({
  id: "chinchon",
  name: "Chinchón (vs IA)",
  category: "ai_table",
  categoryLabel: "Contra IA",
  usesDeckSize: true,
  usesAiCount: true,
  shortSummary: "Forma escaleras del mismo palo o tríos/cuartetos y cierra con la menor puntuación.",
  instructionsPlain: "En el Chinchón juegas contra rivales de inteligencia artificial. Cada turno robas una carta del mazo o del descarte y descartas otra. Agrupa escaleras del mismo palo de tres o más cartas o tríos del mismo valor para reducir tus puntos sueltos y cerrar cuando tengas jugada.",
  instructionsHtml: `
    <h3>Objetivo</h3>
    <p>Forma <strong>escaleras del mismo palo</strong> (3 o más consecutivas) y <strong>grupos del mismo número</strong> (3 o 4 iguales) para sumar pocos puntos y cerrar.</p>
    <h3>Cómo jugar</h3>
    <ul>
      <li>En tu turno, pulsa el <strong>Mazo</strong> o la <strong>Carta del descarte</strong> para robar.</li>
      <li>Selecciona una carta de tu mano y pulsa <strong>Descartar seleccionada</strong> (o pulsa <strong>Cerrar ronda</strong> si tus cartas sueltas suman 8 o menos).</li>
      <li>Al terminar la mano, el jugador con menor puntuación gana puntos de recompensa.</li>
    </ul>
  `,

  cardPoints(card) {
    if (card.rank >= 10) return 10;
    return card.rank;
  },

  evaluateDeadwood(hand) {
    const byRank = new Map();
    for (const c of hand) {
      if (!byRank.has(c.rank)) byRank.set(c.rank, []);
      byRank.get(c.rank).push(c);
    }
    const usedIds = new Set();
    for (const [, list] of byRank.entries()) {
      if (list.length >= 3) {
        list.forEach((c) => usedIds.add(c.id));
      }
    }
    let points = 0;
    for (const c of hand) {
      if (!usedIds.has(c.id)) points += this.cardPoints(c);
    }
    return { points, usedIds };
  },

  init(ctx) {
    const deck = window.MesaDecks.shuffle(window.MesaDecks.createSpanishDeck(ctx.deckSize, true));
    const numAi = ctx.aiCount || 3;
    const players = [
      { id: "human", name: ctx.profile.name, avatar: ctx.profile.avatar, isHuman: true, hand: [], score: 0 }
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
        score: 0
      });
    }

    for (let k = 0; k < 7; k++) {
      for (const p of players) {
        if (deck.length > 0) p.hand.push(deck.pop());
      }
    }

    const discard = deck.length > 0 ? [deck.pop()] : [];
    return {
      players,
      stock: deck,
      discard,
      turnIdx: 0,
      phase: "draw",
      selectedCardId: null,
      roundFinished: false
    };
  },

  drawCard(state, playerIdx, fromDiscard) {
    const p = state.players[playerIdx];
    if (fromDiscard && state.discard.length > 0) {
      p.hand.push(state.discard.pop());
      return "robó del descarte";
    }
    if (state.stock.length === 0 && state.discard.length > 1) {
      const top = state.discard.pop();
      state.stock = window.MesaDecks.shuffle(state.discard);
      state.discard = [top];
    }
    if (state.stock.length > 0) {
      p.hand.push(state.stock.pop());
      return "robó del mazo";
    }
    return "no pudo robar";
  },

  discardCard(state, playerIdx, cardId) {
    const p = state.players[playerIdx];
    const idx = p.hand.findIndex((c) => c.id === cardId);
    if (idx === -1) return null;
    const [removed] = p.hand.splice(idx, 1);
    state.discard.push(removed);
    return removed;
  },

  finishRound(state, closerIdx, ctx) {
    state.roundFinished = true;
    state.phase = "finished";

    const totals = state.players.map((p, i) => {
      const evalRes = this.evaluateDeadwood(p.hand);
      let pts = evalRes.points;
      if (i === closerIdx) pts = Math.max(0, pts - 5);
      return { idx: i, name: p.name, isHuman: p.isHuman, deadwood: pts };
    });

    totals.sort((a, b) => a.deadwood - b.deadwood);
    const winner = totals[0];

    if (winner.isHuman) {
      ctx.awardPoints(35);
      ctx.setStatus(`¡Ronda ganada por ${winner.name} con ${winner.deadwood} pts! +35 puntos.`);
    } else {
      ctx.setStatus(`Ronda cerrada. Ganó ${winner.name} con ${winner.deadwood} pts.`);
    }
    ctx.render();
  },

  runAiTurn(state, ctx) {
    const aiIdx = state.turnIdx;
    const ai = state.players[aiIdx];
    if (!ai || ai.isHuman || state.roundFinished) return;

    this.drawCard(state, aiIdx, false);
    const { usedIds } = this.evaluateDeadwood(ai.hand);
    const candidates = ai.hand.filter((c) => !usedIds.has(c.id));
    const pool = candidates.length > 0 ? candidates : ai.hand;
    pool.sort((a, b) => this.cardPoints(b) - this.cardPoints(a));
    const dropped = this.discardCard(state, aiIdx, pool[0].id);

    const { points } = this.evaluateDeadwood(ai.hand);
    if (points <= 4) {
      this.finishRound(state, aiIdx, ctx);
      return;
    }

    state.turnIdx = (state.turnIdx + 1) % state.players.length;
    state.phase = "draw";
    ctx.setStatus(`${ai.name} robó y descartó ${window.MesaDecks.describeCard(dropped)}.`);
    ctx.render();

    if (!state.players[state.turnIdx].isHuman) {
      setTimeout(() => this.runAiTurn(state, ctx), 550);
    }
  },

  render(state, container, ctx) {
    const { createCardEl, createEmptySlotEl, createOpponentsRow } = window.MesaRenderer;
    container.innerHTML = "";

    const human = state.players[0];
    const isHumanTurn = !state.roundFinished && state.turnIdx === 0;

    const opps = state.players.slice(1).map((p, idx) => {
      const realIdx = idx + 1;
      const ev = this.evaluateDeadwood(p.hand);
      return {
        name: p.name,
        avatar: p.avatar,
        active: !state.roundFinished && state.turnIdx === realIdx,
        statsText: `${p.hand.length} cartas · ~${ev.points} pts`
      };
    });
    container.appendChild(createOpponentsRow(opps));

    const arena = document.createElement("div");
    arena.className = "center-arena";

    const stockBox = document.createElement("div");
    stockBox.className = "pile-box";
    if (state.stock.length > 0) {
      stockBox.appendChild(
        createCardEl({ faceUp: false }, {
          onClick: () => {
            if (!isHumanTurn || state.phase !== "draw") {
              ctx.setStatus("No es tu fase de robar.");
              return;
            }
            ctx.pushUndo();
            this.drawCard(state, 0, false);
            state.phase = "discard";
            ctx.setStatus("Robaste del mazo. Elige una carta para descartar.");
            ctx.render();
          }
        })
      );
    } else {
      stockBox.appendChild(createEmptySlotEl("Mazo", null, "0"));
    }
    stockBox.innerHTML += `<span>Mazo (${state.stock.length})</span>`;

    const discBox = document.createElement("div");
    discBox.className = "pile-box";
    const topDisc = state.discard[state.discard.length - 1];
    if (topDisc) {
      discBox.appendChild(
        createCardEl(topDisc, {
          onClick: () => {
            if (!isHumanTurn || state.phase !== "draw") {
              ctx.setStatus("Solo puedes robar del descarte en tu fase de robo.");
              return;
            }
            ctx.pushUndo();
            this.drawCard(state, 0, true);
            state.phase = "discard";
            ctx.setStatus("Robaste del descarte. Elige una carta para descartar.");
            ctx.render();
          }
        })
      );
    } else {
      discBox.appendChild(createEmptySlotEl("Descarte", null, "Vacío"));
    }
    discBox.innerHTML += `<span>Descarte</span>`;

    arena.append(stockBox, discBox);
    container.appendChild(arena);

    const pZone = document.createElement("div");
    pZone.className = "player-zone";

    const myEval = this.evaluateDeadwood(human.hand);
    const hdr = document.createElement("div");
    hdr.className = "player-zone-header";
    hdr.innerHTML = `
      <span><strong>${human.avatar} ${human.name}</strong> · Sueltos: <strong>${myEval.points} pts</strong></span>
      <span>Fase: <strong>${state.roundFinished ? "Ronda cerrada" : isHumanTurn ? (state.phase === "draw" ? "Robar carta" : "Descartar carta") : "Turno de la IA"}</strong></span>
    `;

    const handEl = document.createElement("div");
    handEl.className = "hand-row";
    human.hand.forEach((card) => {
      handEl.appendChild(
        createCardEl(card, {
          selected: state.selectedCardId === card.id,
          onClick: () => {
            state.selectedCardId = state.selectedCardId === card.id ? null : card.id;
            ctx.render();
          }
        })
      );
    });

    const actions = document.createElement("div");
    actions.className = "action-bar";

    const btnDiscard = document.createElement("button");
    btnDiscard.type = "button";
    btnDiscard.className = "primary-btn";
    btnDiscard.textContent = "Descartar seleccionada";
    btnDiscard.disabled = !isHumanTurn || state.phase !== "discard" || !state.selectedCardId;
    btnDiscard.onclick = () => {
      ctx.pushUndo();
      const dropped = this.discardCard(state, 0, state.selectedCardId);
      state.selectedCardId = null;
      state.turnIdx = 1;
      state.phase = "draw";
      ctx.setStatus(`Descartaste ${window.MesaDecks.describeCard(dropped)}. Turno de la IA...`);
      ctx.render();
      setTimeout(() => this.runAiTurn(state, ctx), 550);
    };

    const btnClose = document.createElement("button");
    btnClose.type = "button";
    btnClose.className = "secondary-btn";
    btnClose.textContent = "Cerrar ronda";
    btnClose.disabled = state.roundFinished || !isHumanTurn || myEval.points > 8;
    btnClose.onclick = () => {
      ctx.pushUndo();
      this.finishRound(state, 0, ctx);
    };

    actions.append(btnDiscard, btnClose);
    pZone.append(hdr, handEl, actions);
    container.appendChild(pZone);
  }
});
