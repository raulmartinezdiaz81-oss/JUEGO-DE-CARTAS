// Cinquillo contra 1 a 3 rivales IA (Baraja Española)
window.MesaRegistry.register({
  id: "cinquillo",
  name: "Cinquillo (vs IA)",
  category: "ai_table",
  categoryLabel: "Contra IA",
  usesDeckSize: true,
  usesAiCount: true,
  shortSummary: "Coloca el 5 de cada palo y construye escaleras hacia arriba y hacia abajo hasta vaciar tu mano.",
  instructionsPlain: "En el Cinquillo se empieza colocando el 5 de cada palo en la mesa. A partir de cada 5 puedes colocar cartas consecutivas hacia arriba y hacia abajo del mismo palo. Si no puedes jugar ninguna carta, pasas turno. Gana quien se quede sin cartas primero.",
  instructionsHtml: `
    <h3>Objetivo</h3>
    <p>Sé el primero en quedarte sin cartas en la mano construyendo las escaleras de cada palo desde el <strong>5</strong>.</p>
    <h3>Reglas</h3>
    <ul>
      <li>El <strong>5</strong> de cualquier palo puede colocarse en su fila correspondiente.</li>
      <li>Una vez puesto el 5, puedes añadir la carta inferior inmediata (4, 3, 2, As) o superior inmediata (6, 7, Sota, Caballo, Rey) del mismo palo.</li>
      <li>Pulsa una carta válida de tu mano para jugarla, o <strong>Pasar turno</strong> si no tienes jugada.</li>
    </ul>
  `,

  init(ctx) {
    const deck = window.MesaDecks.shuffle(window.MesaDecks.createSpanishDeck(ctx.deckSize, true));
    const numAi = ctx.aiCount || 3;
    const players = [
      { id: "human", name: ctx.profile.name, avatar: ctx.profile.avatar, isHuman: true, hand: [] }
    ];
    const aiNames = ["Curro IA", "Manuela IA", "Mateo IA"];
    const aiAvatars = ["🤖", "🦊", "🦉"];
    for (let i = 0; i < numAi; i++) {
      players.push({ id: "ai_" + i, name: aiNames[i], avatar: aiAvatars[i], isHuman: false, hand: [] });
    }

    let pIdx = 0;
    while (deck.length > 0) {
      players[pIdx % players.length].hand.push(deck.pop());
      pIdx++;
    }

    const lanes = { oros: [], copas: [], espadas: [], bastos: [] };
    return {
      players,
      lanes,
      turnIdx: 0,
      winner: null
    };
  },

  canPlayCard(card, lane) {
    if (!card || !lane) return false;
    if (lane.length === 0) return card.rank === 5;
    const ranks = window.MesaDecks.getSpanishRanks(48);
    const minR = Math.min(...lane.map((c) => c.rank));
    const maxR = Math.max(...lane.map((c) => c.rank));
    const idxMin = ranks.indexOf(minR);
    const idxMax = ranks.indexOf(maxR);
    const idxCard = ranks.indexOf(card.rank);
    return idxCard === idxMin - 1 || idxCard === idxMax + 1;
  },

  playCard(state, playerIdx, cardId, ctx) {
    const p = state.players[playerIdx];
    const idx = p.hand.findIndex((c) => c.id === cardId);
    if (idx === -1) return false;
    const card = p.hand[idx];
    const lane = state.lanes[card.suit];
    if (!this.canPlayCard(card, lane)) return false;

    p.hand.splice(idx, 1);
    lane.push(card);
    lane.sort((a, b) => a.rank - b.rank);

    if (p.hand.length === 0) {
      state.winner = p;
      if (p.isHuman) {
        ctx.awardPoints(30);
        ctx.setStatus(`¡Ganaste el Cinquillo! +30 puntos.`);
      } else {
        ctx.setStatus(`Partida terminada: ${p.name} vació su mano primero.`);
      }
      return true;
    }
    return true;
  },

  advanceTurn(state, ctx) {
    if (state.winner) return;
    state.turnIdx = (state.turnIdx + 1) % state.players.length;
    const nextP = state.players[state.turnIdx];
    if (!nextP.isHuman) {
      setTimeout(() => this.runAiTurn(state, ctx), 500);
    } else {
      ctx.setStatus("Tu turno en el Cinquillo.");
      ctx.render();
    }
  },

  runAiTurn(state, ctx) {
    if (state.winner) return;
    const aiIdx = state.turnIdx;
    const ai = state.players[aiIdx];
    if (!ai || ai.isHuman) return;

    const playable = ai.hand.find((c) => this.canPlayCard(c, state.lanes[c.suit]));
    if (playable) {
      this.playCard(state, aiIdx, playable.id, ctx);
      ctx.setStatus(`${ai.name} jugó ${window.MesaDecks.describeCard(playable)}.`);
      ctx.render();
      if (!state.winner) this.advanceTurn(state, ctx);
    } else {
      ctx.setStatus(`${ai.name} pasa turno.`);
      this.advanceTurn(state, ctx);
    }
  },

  render(state, container, ctx) {
    const { createCardEl, createEmptySlotEl, createOpponentsRow } = window.MesaRenderer;
    const { SUITS_SPANISH } = window.MesaDecks;
    container.innerHTML = "";

    const opps = state.players.slice(1).map((p, i) => ({
      name: p.name,
      avatar: p.avatar,
      active: !state.winner && state.turnIdx === i + 1,
      statsText: `${p.hand.length} cartas`
    }));
    container.appendChild(createOpponentsRow(opps));

    const lanesBox = document.createElement("div");
    lanesBox.className = "player-zone";
    lanesBox.style.gap = "6px";

    SUITS_SPANISH.forEach((sInfo) => {
      const row = document.createElement("div");
      row.className = "hand-row";
      row.style.justifyContent = "flex-start";
      const label = document.createElement("span");
      label.style.minWidth = "78px";
      label.style.fontWeight = "700";
      label.textContent = `${sInfo.symbol} ${sInfo.label}:`;
      row.appendChild(label);

      const lane = state.lanes[sInfo.id];
      if (lane.length === 0) {
        row.appendChild(createEmptySlotEl("5", null, sInfo.label));
      } else {
        lane.forEach((c) => row.appendChild(createCardEl(c)));
      }
      lanesBox.appendChild(row);
    });
    container.appendChild(lanesBox);

    const human = state.players[0];
    const isHumanTurn = !state.winner && state.turnIdx === 0;
    const pZone = document.createElement("div");
    pZone.className = "player-zone";

    pZone.innerHTML = `<div class="player-zone-header"><strong>${human.avatar} ${human.name} (${human.hand.length} cartas)</strong><span>${isHumanTurn ? "Tu turno: pulsa una carta válida" : "Esperando turno..."}</span></div>`;

    const handRow = document.createElement("div");
    handRow.className = "hand-row";
    human.hand.forEach((card) => {
      const ok = this.canPlayCard(card, state.lanes[card.suit]);
      handRow.appendChild(
        createCardEl(card, {
          extraClass: ok && isHumanTurn ? "selected" : "",
          onClick: () => {
            if (!isHumanTurn) return;
            if (!ok) {
              ctx.setStatus("Esa carta aún no encaja en su escalera (empieza por el 5 o sigue los extremos).");
              return;
            }
            ctx.pushUndo();
            this.playCard(state, 0, card.id, ctx);
            ctx.render();
            if (!state.winner) this.advanceTurn(state, ctx);
          }
        })
      );
    });

    const actBar = document.createElement("div");
    actBar.className = "action-bar";
    const btnPass = document.createElement("button");
    btnPass.type = "button";
    btnPass.className = "secondary-btn";
    btnPass.textContent = "Pasar turno";
    btnPass.disabled = !isHumanTurn;
    btnPass.onclick = () => {
      ctx.pushUndo();
      this.advanceTurn(state, ctx);
    };
    actBar.appendChild(btnPass);

    pZone.append(handRow, actBar);
    container.appendChild(pZone);
  }
});
