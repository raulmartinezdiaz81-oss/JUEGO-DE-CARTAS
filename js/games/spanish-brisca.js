// Brisca contra 1 a 3 rivales IA (Baraja Española)
window.MesaRegistry.register({
  id: "brisca",
  name: "Brisca (vs IA)",
  category: "ai_table",
  categoryLabel: "Contra IA",
  usesDeckSize: true,
  usesAiCount: true,
  shortSummary: "Gana bazas con cartas de valor (As=11, Tres=10, Rey=4, Caballo=3, Sota=2) y el palo de triunfo.",
  instructionsPlain: "En la Brisca cada jugador recibe 3 cartas y se descubre el palo de triunfo. El As vale 11 puntos, el Tres vale 10, el Rey 4, el Caballo 3 y la Sota 2. El triunfo manda sobre los demás palos. Suma más puntos de baza que tus rivales.",
  instructionsHtml: `
    <h3>Objetivo</h3>
    <p>Acumula más puntos de cartas ganadas en bazas que tus rivales.</p>
    <h3>Valor de las cartas</h3>
    <ul>
      <li><strong>As</strong>: 11 pts · <strong>Tres</strong>: 10 pts · <strong>Rey</strong>: 4 pts · <strong>Caballo</strong>: 3 pts · <strong>Sota</strong>: 2 pts.</li>
      <li>Las cartas del palo de <strong>Triunfo</strong> ganan a las de otros palos.</li>
      <li>Tras cada baza se roba una carta del mazo mientras quede reserva.</li>
    </ul>
  `,

  pointsOf(rank) {
    if (rank === 1) return 11;
    if (rank === 3) return 10;
    if (rank === 12) return 4;
    if (rank === 11) return 3;
    if (rank === 10) return 2;
    return 0;
  },

  orderStrength(rank) {
    if (rank === 1) return 100;
    if (rank === 3) return 90;
    return rank;
  },

  init(ctx) {
    const deck = window.MesaDecks.shuffle(window.MesaDecks.createSpanishDeck(ctx.deckSize, true));
    const numAi = ctx.aiCount || 3;
    const trumpCard = deck.pop();
    const trumpSuit = trumpCard.suit;

    const players = [
      { id: "human", name: ctx.profile.name, avatar: ctx.profile.avatar, isHuman: true, hand: [], capturedPts: 0 }
    ];
    const aiNames = ["Curro IA", "Manuela IA", "Mateo IA"];
    const aiAvatars = ["🤖", "🦊", "🦉"];
    for (let i = 0; i < numAi; i++) {
      players.push({ id: "ai_" + i, name: aiNames[i], avatar: aiAvatars[i], isHuman: false, hand: [], capturedPts: 0 });
    }

    for (let k = 0; k < 3; k++) {
      for (const p of players) {
        if (deck.length > 0) p.hand.push(deck.pop());
      }
    }

    return {
      players,
      stock: deck,
      trumpCard,
      trumpSuit,
      tableCards: [],
      turnIdx: 0,
      finished: false
    };
  },

  playCard(state, pIdx, cardId, ctx) {
    const p = state.players[pIdx];
    const idx = p.hand.findIndex((c) => c.id === cardId);
    if (idx === -1) return;
    const [card] = p.hand.splice(idx, 1);
    state.tableCards.push({ playerIdx: pIdx, card });

    if (state.tableCards.length < state.players.length) {
      state.turnIdx = (pIdx + 1) % state.players.length;
      ctx.render();
      if (!state.players[state.turnIdx].isHuman) {
        setTimeout(() => this.runAiTurn(state, ctx), 450);
      }
      return;
    }

    const leadSuit = state.tableCards[0].card.suit;
    let best = state.tableCards[0];
    let trickPts = 0;
    for (const item of state.tableCards) {
      trickPts += this.pointsOf(item.card.rank);
      const c = item.card;
      const b = best.card;
      const cTr = c.suit === state.trumpSuit;
      const bTr = b.suit === state.trumpSuit;
      if (cTr && !bTr) best = item;
      else if (cTr === bTr && c.suit === b.suit && this.orderStrength(c.rank) > this.orderStrength(b.rank)) {
        best = item;
      } else if (!bTr && !cTr && c.suit === leadSuit && b.suit !== leadSuit) {
        best = item;
      }
    }

    const winner = state.players[best.playerIdx];
    winner.capturedPts += trickPts;
    state.tableCards = [];

    let drawOrderIdx = best.playerIdx;
    for (let step = 0; step < state.players.length; step++) {
      const pl = state.players[(drawOrderIdx + step) % state.players.length];
      if (state.stock.length > 0) {
        pl.hand.push(state.stock.pop());
      } else if (state.trumpCard) {
        pl.hand.push(state.trumpCard);
        state.trumpCard = null;
      }
    }

    const anyLeft = state.players.some((pl) => pl.hand.length > 0);
    if (!anyLeft) {
      state.finished = true;
      const sorted = state.players.slice().sort((a, b) => b.capturedPts - a.capturedPts);
      const top = sorted[0];
      if (top.isHuman) {
        ctx.awardPoints(40);
        ctx.setStatus(`¡Ganaste la Brisca con ${top.capturedPts} tantos! +40 puntos.`);
      } else {
        ctx.setStatus(`Partida finalizada. Ganó ${top.name} con ${top.capturedPts} tantos.`);
      }
      ctx.render();
      return;
    }

    state.turnIdx = best.playerIdx;
    ctx.setStatus(`${winner.name} gana la baza (+${trickPts} tantos).`);
    ctx.render();
    if (!state.players[state.turnIdx].isHuman) {
      setTimeout(() => this.runAiTurn(state, ctx), 450);
    }
  },

  runAiTurn(state, ctx) {
    const p = state.players[state.turnIdx];
    if (!p || p.isHuman || state.finished || p.hand.length === 0) return;
    this.playCard(state, state.turnIdx, p.hand[0].id, ctx);
  },

  render(state, container, ctx) {
    const { createCardEl, createOpponentsRow } = window.MesaRenderer;
    container.innerHTML = "";

    const opps = state.players.slice(1).map((p, i) => ({
      name: p.name,
      avatar: p.avatar,
      active: !state.finished && state.turnIdx === i + 1,
      statsText: `${p.hand.length} cartas · ${p.capturedPts} pts`
    }));
    container.appendChild(createOpponentsRow(opps));

    const arena = document.createElement("div");
    arena.className = "center-arena";

    if (state.trumpCard) {
      const tBox = document.createElement("div");
      tBox.className = "pile-box";
      tBox.appendChild(createCardEl(state.trumpCard));
      tBox.innerHTML += `<span>Triunfo (${state.trumpCard.suitLabel})</span>`;
      arena.appendChild(tBox);
    }

    if (state.tableCards.length > 0) {
      const trBox = document.createElement("div");
      trBox.className = "hand-row";
      state.tableCards.forEach((tc) => trBox.appendChild(createCardEl(tc.card)));
      arena.appendChild(trBox);
    }

    container.appendChild(arena);

    const human = state.players[0];
    const isHumanTurn = !state.finished && state.turnIdx === 0;
    const pZone = document.createElement("div");
    pZone.className = "player-zone";
    pZone.innerHTML = `<div class="player-zone-header"><strong>${human.avatar} ${human.name}</strong><span>Tus tantos: <strong>${human.capturedPts}</strong> · Mazo: <strong>${state.stock.length}</strong></span></div>`;

    const handRow = document.createElement("div");
    handRow.className = "hand-row";
    human.hand.forEach((card) => {
      handRow.appendChild(
        createCardEl(card, {
          onClick: () => {
            if (!isHumanTurn) return;
            ctx.pushUndo();
            this.playCard(state, 0, card.id, ctx);
          }
        })
      );
    });

    pZone.appendChild(handRow);
    container.appendChild(pZone);
  }
});
