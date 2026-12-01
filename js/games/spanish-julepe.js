// Julepe contra 1 a 3 rivales IA (Baraja Española)
window.MesaRegistry.register({
  id: "julepe",
  name: "Julepe (vs IA)",
  category: "ai_table",
  categoryLabel: "Contra IA",
  usesDeckSize: true,
  usesAiCount: true,
  shortSummary: "Decide si 'Vas' o 'Pasas' según el triunfo; si vas y no haces baza, te llevas Julepe.",
  instructionsPlain: "En el Julepe se marca un palo de triunfo y cada jugador decide si Va o Pasa. Quienes van juegan bazas intentando ganar al menos una. Si vas y no haces ninguna baza, sufres julepe y pierdes puntos. Gana quien sume más puntos tras las rondas.",
  instructionsHtml: `
    <h3>Objetivo</h3>
    <p>Suma puntos ganando bazas cuando decidas <strong>Ir</strong> y evita llevarte <strong>Julepe</strong> (ir y no ganar ninguna baza).</p>
    <h3>Reglas</h3>
    <ul>
      <li>Se muestra la carta de <strong>Triunfo</strong>. En tu turno de decisión pulsa <strong>Voy</strong> o <strong>Paso</strong>.</li>
      <li>Quienes vayan juegan cartas para llevarse la baza (el triunfo supera a los demás palos).</li>
      <li>Si vas y haces 0 bazas, recibes penalización de <strong>Julepe</strong> (-10 pts). Si haces bazas, ganas +10 pts por baza.</li>
    </ul>
  `,

  powerRank(rank) {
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
      { id: "human", name: ctx.profile.name, avatar: ctx.profile.avatar, isHuman: true, hand: [], going: null, tricks: 0, sessionPts: 0 }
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
        going: null,
        tricks: 0,
        sessionPts: 0
      });
    }

    for (let c = 0; c < 4; c++) {
      for (const p of players) {
        if (deck.length > 0) p.hand.push(deck.pop());
      }
    }

    return {
      players,
      trumpCard,
      trumpSuit,
      phase: "bidding",
      tableCards: [],
      turnIdx: 0
    };
  },

  decideBid(state, pIdx, go, ctx) {
    const p = state.players[pIdx];
    p.going = go;
    if (!go) {
      p.hand = [];
    }
    const undecided = state.players.findIndex((pl) => pl.going === null);
    if (undecided !== -1) {
      state.turnIdx = undecided;
      if (!state.players[undecided].isHuman) {
        setTimeout(() => this.runAiStep(state, ctx), 450);
      }
      ctx.render();
      return;
    }

    const activePlayers = state.players.filter((pl) => pl.going);
    if (activePlayers.length === 0) {
      this.scoreRound(state, ctx);
      return;
    }

    state.phase = "playing";
    state.turnIdx = state.players.findIndex((pl) => pl.going);
    ctx.setStatus("¡Comienzan las bazas del Julepe!");
    ctx.render();
    if (!state.players[state.turnIdx].isHuman) {
      setTimeout(() => this.runAiStep(state, ctx), 450);
    }
  },

  playTrickCard(state, pIdx, cardId, ctx) {
    const p = state.players[pIdx];
    const idx = p.hand.findIndex((c) => c.id === cardId);
    if (idx === -1) return;
    const [card] = p.hand.splice(idx, 1);
    state.tableCards.push({ playerIdx: pIdx, card });

    const activePlayers = state.players.filter((pl) => pl.going);
    if (state.tableCards.length < activePlayers.length) {
      let next = (pIdx + 1) % state.players.length;
      while (!state.players[next].going) {
        next = (next + 1) % state.players.length;
      }
      state.turnIdx = next;
      ctx.render();
      if (!state.players[next].isHuman) {
        setTimeout(() => this.runAiStep(state, ctx), 450);
      }
      return;
    }

    const leadSuit = state.tableCards[0].card.suit;
    let best = state.tableCards[0];
    for (const item of state.tableCards.slice(1)) {
      const c = item.card;
      const b = best.card;
      const cTrump = c.suit === state.trumpSuit;
      const bTrump = b.suit === state.trumpSuit;
      if (cTrump && !bTrump) best = item;
      else if (cTrump === bTrump && c.suit === b.suit && this.powerRank(c.rank) > this.powerRank(b.rank)) {
        best = item;
      } else if (!bTrump && !cTrump && c.suit === leadSuit && b.suit !== leadSuit) {
        best = item;
      }
    }

    state.players[best.playerIdx].tricks += 1;
    const winnerName = state.players[best.playerIdx].name;
    state.tableCards = [];

    const hasCardsLeft = state.players.some((pl) => pl.going && pl.hand.length > 0);
    if (!hasCardsLeft) {
      this.scoreRound(state, ctx);
      return;
    }

    state.turnIdx = best.playerIdx;
    ctx.setStatus(`Baza para ${winnerName}.`);
    ctx.render();
    if (!state.players[state.turnIdx].isHuman) {
      setTimeout(() => this.runAiStep(state, ctx), 450);
    }
  },

  scoreRound(state, ctx) {
    state.phase = "finished";
    const summary = [];
    for (const p of state.players) {
      if (p.going) {
        if (p.tricks === 0) {
          p.sessionPts -= 10;
          summary.push(`${p.name}: JULEPE (-10)`);
        } else {
          const gained = p.tricks * 10;
          p.sessionPts += gained;
          summary.push(`${p.name}: ${p.tricks} baza(s) (+${gained})`);
          if (p.isHuman) ctx.awardPoints(gained);
        }
      } else {
        summary.push(`${p.name}: pasó`);
      }
    }
    ctx.setStatus("Fin de mano — " + summary.join(" · "));
    ctx.render();
  },

  runAiStep(state, ctx) {
    const p = state.players[state.turnIdx];
    if (!p || p.isHuman || state.phase === "finished") return;

    if (state.phase === "bidding") {
      const trumps = p.hand.filter((c) => c.suit === state.trumpSuit).length;
      const high = p.hand.filter((c) => c.rank === 1 || c.rank === 3 || c.rank === 12).length;
      const wantsGo = trumps >= 1 || high >= 2;
      this.decideBid(state, state.turnIdx, wantsGo, ctx);
      return;
    }

    if (state.phase === "playing" && p.hand.length > 0) {
      this.playTrickCard(state, state.turnIdx, p.hand[0].id, ctx);
    }
  },

  render(state, container, ctx) {
    const { createCardEl, createOpponentsRow } = window.MesaRenderer;
    container.innerHTML = "";

    const opps = state.players.slice(1).map((p, i) => ({
      name: p.name,
      avatar: p.avatar,
      active: state.phase !== "finished" && state.turnIdx === i + 1,
      statsText: `${p.going === null ? "Pensando" : p.going ? `Va · ${p.tricks} bazas` : "Pasó"} · ${p.sessionPts} pts`
    }));
    container.appendChild(createOpponentsRow(opps));

    const arena = document.createElement("div");
    arena.className = "center-arena";

    const trumpBox = document.createElement("div");
    trumpBox.className = "pile-box";
    trumpBox.appendChild(createCardEl(state.trumpCard));
    trumpBox.innerHTML += `<span>Triunfo (${state.trumpCard.suitLabel})</span>`;
    arena.appendChild(trumpBox);

    if (state.tableCards.length > 0) {
      const trickBox = document.createElement("div");
      trickBox.className = "hand-row";
      state.tableCards.forEach((tc) => trickBox.appendChild(createCardEl(tc.card)));
      arena.appendChild(trickBox);
    }

    container.appendChild(arena);

    const human = state.players[0];
    const isHumanTurn = state.phase !== "finished" && state.turnIdx === 0;
    const pZone = document.createElement("div");
    pZone.className = "player-zone";
    pZone.innerHTML = `<div class="player-zone-header"><strong>${human.avatar} ${human.name}</strong><span>Bazas: <strong>${human.tricks}</strong> · Mano: <strong>${human.sessionPts} pts</strong></span></div>`;

    const handRow = document.createElement("div");
    handRow.className = "hand-row";
    human.hand.forEach((card) => {
      handRow.appendChild(
        createCardEl(card, {
          onClick: () => {
            if (!isHumanTurn || state.phase !== "playing" || !human.going) return;
            ctx.pushUndo();
            this.playTrickCard(state, 0, card.id, ctx);
          }
        })
      );
    });

    const actBar = document.createElement("div");
    actBar.className = "action-bar";

    const btnGo = document.createElement("button");
    btnGo.type = "button";
    btnGo.className = "primary-btn";
    btnGo.textContent = "Voy (Jugar)";
    btnGo.disabled = !isHumanTurn || state.phase !== "bidding";
    btnGo.onclick = () => {
      ctx.pushUndo();
      this.decideBid(state, 0, true, ctx);
    };

    const btnPass = document.createElement("button");
    btnPass.type = "button";
    btnPass.className = "secondary-btn";
    btnPass.textContent = "Paso";
    btnPass.disabled = !isHumanTurn || state.phase !== "bidding";
    btnPass.onclick = () => {
      ctx.pushUndo();
      this.decideBid(state, 0, false, ctx);
    };

    actBar.append(btnGo, btnPass);
    pZone.append(handRow, actBar);
    container.appendChild(pZone);
  }
});
