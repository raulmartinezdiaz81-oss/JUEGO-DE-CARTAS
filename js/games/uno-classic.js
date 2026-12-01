// Juego del UNO con sonidos y canto automático de "¡<Nombre>, UNO!" al quedarse a 1 carta
window.MesaRegistry.register({
  id: "uno",
  name: "UNO Clásico (vs IA)",
  category: "uno",
  categoryLabel: "Cartas UNO",
  usesDeckSize: false,
  usesAiCount: true,
  shortSummary: "Descarta cartas por color o símbolo; cuando a un jugador le quede 1 carta canta su nombre y ¡UNO!",
  instructionsPlain: "En el UNO juega una carta que coincida en color, número o símbolo con el descarte, o usa un comodín. Cuando a cualquier jugador le quede una sola carta dirá su nombre y ¡UNO!",
  instructionsHtml: `
    <h3>Objetivo</h3>
    <p>Sé el primero en quedarte sin cartas en la mano.</p>
    <h3>Reglas y canto de ¡UNO!</h3>
    <ul>
      <li>Puedes tirar una carta si coincide en <strong>color</strong>, <strong>número</strong> o <strong>símbolo</strong> con la carta superior del descarte.</li>
      <li>Los comodines (<strong>🌈</strong> y <strong>+4</strong>) pueden jugarse en cualquier momento y te permiten elegir color.</li>
      <li>Cuando tú o cualquiera de los rivales os quedéis con <strong>1 sola carta</strong>, la mesa cantará automáticamente el nombre del jugador y <strong>"¡UNO!"</strong>.</li>
    </ul>
  `,

  init(ctx) {
    const deck = window.MesaDecks.shuffle(window.MesaDecks.createUnoDeck());
    const numAi = ctx.aiCount || 3;
    const players = [
      { id: "human", name: ctx.profile.name, avatar: ctx.profile.avatar, isHuman: true, hand: [] }
    ];
    const aiNames = ["Curro IA", "Manuela IA", "Mateo IA"];
    const aiAvatars = ["🤖", "🦊", "🦉"];
    for (let i = 0; i < numAi; i++) {
      players.push({ id: "ai_" + i, name: aiNames[i], avatar: aiAvatars[i], isHuman: false, hand: [] });
    }

    for (let k = 0; k < 7; k++) {
      for (const p of players) {
        if (deck.length > 0) p.hand.push(deck.pop());
      }
    }

    let firstDiscard = deck.pop();
    while (firstDiscard && firstDiscard.color === "wild" && deck.length > 0) {
      deck.unshift(firstDiscard);
      firstDiscard = deck.pop();
    }

    return {
      players,
      stock: deck,
      discard: firstDiscard ? [firstDiscard] : [],
      activeColor: firstDiscard && firstDiscard.color !== "wild" ? firstDiscard.color : "red",
      direction: 1,
      turnIdx: 0,
      pendingWildCardId: null,
      winner: null
    };
  },

  colorSpanish(col) {
    return { red: "Rojo", yellow: "Amarillo", green: "Verde", blue: "Azul" }[col] || "Rojo";
  },

  canPlay(card, state) {
    if (!card) return false;
    if (card.color === "wild") return true;
    const top = state.discard[state.discard.length - 1];
    if (!top) return true;
    if (card.color === state.activeColor) return true;
    if (top.type === "number" && card.type === "number" && card.value === top.value) return true;
    if (top.type === "action" && card.type === "action" && card.value === top.value) return true;
    return false;
  },

  drawFromStock(state, count = 1) {
    const drawn = [];
    for (let i = 0; i < count; i++) {
      if (state.stock.length === 0 && state.discard.length > 1) {
        const top = state.discard.pop();
        state.stock = window.MesaDecks.shuffle(state.discard);
        state.discard = [top];
      }
      if (state.stock.length > 0) {
        drawn.push(state.stock.pop());
      }
    }
    return drawn;
  },

  nextIndex(state, steps = 1) {
    const n = state.players.length;
    return (((state.turnIdx + state.direction * steps) % n) + n) % n;
  },

  commitCardPlay(state, pIdx, card, chosenColor, ctx) {
    const p = state.players[pIdx];
    const idx = p.hand.findIndex((c) => c.id === card.id);
    if (idx === -1) return;
    p.hand.splice(idx, 1);
    state.discard.push(card);
    state.activeColor = card.color === "wild" ? (chosenColor || "red") : card.color;
    state.pendingWildCardId = null;

    window.MesaSound.playCard();

    if (p.hand.length === 0) {
      state.winner = p;
      if (p.isHuman) {
        ctx.awardPoints(45);
        ctx.setStatus(`¡UNO! Has ganado la partida. +45 puntos.`);
      } else {
        ctx.setStatus(`Partida finalizada: ${p.name} se quedó sin cartas.`);
      }
      ctx.render();
      return;
    }

    // Canto automático de "<Nombre>, ¡UNO!" cuando queda 1 carta
    const saidUno = p.hand.length === 1;
    if (saidUno) {
      window.MesaSound.sayCallout(`¡${p.name}, UNO!`);
    }

    let stepAdvance = 1;
    let infoMsg = `${p.name} jugó ${window.MesaDecks.describeCard(card)} (Color: ${this.colorSpanish(state.activeColor)}).`;

    if (card.value === "reverse") {
      if (state.players.length === 2) {
        stepAdvance = 2;
      } else {
        state.direction *= -1;
      }
      infoMsg = `${p.name} invirtió el sentido del juego.`;
    } else if (card.value === "skip") {
      stepAdvance = 2;
      infoMsg = `${p.name} saltó al siguiente jugador.`;
    } else if (card.value === "+2") {
      const targetIdx = this.nextIndex(state, 1);
      const added = this.drawFromStock(state, 2);
      state.players[targetIdx].hand.push(...added);
      stepAdvance = 2;
      infoMsg = `${p.name} lanzó +2 a ${state.players[targetIdx].name}.`;
    } else if (card.value === "+4") {
      const targetIdx = this.nextIndex(state, 1);
      const added = this.drawFromStock(state, 4);
      state.players[targetIdx].hand.push(...added);
      stepAdvance = 2;
      infoMsg = `${p.name} lanzó +4 (${this.colorSpanish(state.activeColor)}) a ${state.players[targetIdx].name}.`;
    }

    if (saidUno) {
      infoMsg = `🗣️ ¡${p.name}, UNO! — ` + infoMsg;
    }

    state.turnIdx = this.nextIndex(state, stepAdvance);
    ctx.setStatus(infoMsg);
    ctx.render();

    if (!state.players[state.turnIdx].isHuman) {
      setTimeout(() => this.runAiTurn(state, ctx), saidUno ? 1100 : 650);
    }
  },

  runAiTurn(state, ctx) {
    if (state.winner) return;
    const aiIdx = state.turnIdx;
    const ai = state.players[aiIdx];
    if (!ai || ai.isHuman) return;

    const playable = ai.hand.find((c) => this.canPlay(c, state));
    if (playable) {
      const colors = ["red", "yellow", "green", "blue"];
      const pickCol = colors[Math.floor(Math.random() * colors.length)];
      this.commitCardPlay(state, aiIdx, playable, pickCol, ctx);
    } else {
      window.MesaSound.playDraw();
      const drawn = this.drawFromStock(state, 1);
      ai.hand.push(...drawn);
      const afterDrawPlayable = ai.hand.find((c) => this.canPlay(c, state));
      if (afterDrawPlayable) {
        const colors = ["red", "yellow", "green", "blue"];
        this.commitCardPlay(state, aiIdx, afterDrawPlayable, colors[0], ctx);
      } else {
        state.turnIdx = this.nextIndex(state, 1);
        ctx.setStatus(`${ai.name} robó una carta y pasó.`);
        ctx.render();
        if (!state.players[state.turnIdx].isHuman) {
          setTimeout(() => this.runAiTurn(state, ctx), 650);
        }
      }
    }
  },

  render(state, container, ctx) {
    const { createCardEl, createEmptySlotEl, createOpponentsRow } = window.MesaRenderer;
    container.innerHTML = "";

    const opps = state.players.slice(1).map((p, i) => ({
      name: p.name,
      avatar: p.avatar,
      active: !state.winner && state.turnIdx === i + 1,
      statsText: `${p.hand.length} carta${p.hand.length === 1 ? " 🔥 ¡UNO!" : "s"}`
    }));
    container.appendChild(createOpponentsRow(opps));

    const arena = document.createElement("div");
    arena.className = "center-arena";

    const stockBox = document.createElement("div");
    stockBox.className = "pile-box";
    if (state.stock.length > 0) {
      stockBox.appendChild(
        createCardEl({ faceUp: false }, {
          onClick: () => {
            if (state.winner || state.turnIdx !== 0 || state.pendingWildCardId) return;
            ctx.pushUndo();
            window.MesaSound.playDraw();
            const drawn = this.drawFromStock(state, 1);
            state.players[0].hand.push(...drawn);
            state.turnIdx = this.nextIndex(state, 1);
            ctx.setStatus(`Robaste ${drawn.length} carta.`);
            ctx.render();
            if (!state.players[state.turnIdx].isHuman) {
              setTimeout(() => this.runAiTurn(state, ctx), 650);
            }
          }
        })
      );
    } else {
      stockBox.appendChild(createEmptySlotEl("Mazo", null, "0"));
    }
    stockBox.innerHTML += `<span>Mazo (${state.stock.length})</span>`;

    const discBox = document.createElement("div");
    discBox.className = "pile-box";
    const topCard = state.discard[state.discard.length - 1];
    if (topCard) {
      discBox.appendChild(createCardEl(topCard));
    } else {
      discBox.appendChild(createEmptySlotEl("UNO", null, "Vacío"));
    }
    discBox.innerHTML += `<span>Color activo: <strong>${this.colorSpanish(state.activeColor)}</strong></span>`;

    arena.append(stockBox, discBox);
    container.appendChild(arena);

    if (state.pendingWildCardId) {
      const pickerBox = document.createElement("div");
      pickerBox.className = "info-banner";
      pickerBox.innerHTML = `<strong>Elige el color del comodín:</strong> `;
      [
        { id: "red", label: "🔴 Rojo" },
        { id: "yellow", label: "🟡 Amarillo" },
        { id: "green", label: "🟢 Verde" },
        { id: "blue", label: "🔵 Azul" }
      ].forEach((cBtn) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "mini-btn";
        b.style.marginLeft = "6px";
        b.textContent = cBtn.label;
        b.onclick = () => {
          const card = state.players[0].hand.find((h) => h.id === state.pendingWildCardId);
          if (card) this.commitCardPlay(state, 0, card, cBtn.id, ctx);
        };
        pickerBox.appendChild(b);
      });
      container.appendChild(pickerBox);
    }

    const human = state.players[0];
    const isHumanTurn = !state.winner && state.turnIdx === 0;
    const pZone = document.createElement("div");
    pZone.className = "player-zone";
    pZone.innerHTML = `<div class="player-zone-header"><strong>${human.avatar} ${human.name} (${human.hand.length} ${human.hand.length === 1 ? "carta 🔥 ¡UNO!" : "cartas"})</strong><span>Sentido: <strong>${state.direction === 1 ? "Horario ↻" : "Antihorario ↺"}</strong></span></div>`;

    const handRow = document.createElement("div");
    handRow.className = "hand-row";
    human.hand.forEach((card) => {
      const playable = isHumanTurn && this.canPlay(card, state);
      handRow.appendChild(
        createCardEl(card, {
          extraClass: playable ? "selected" : "",
          onClick: () => {
            if (!isHumanTurn || state.pendingWildCardId) return;
            if (!this.canPlay(card, state)) {
              window.MesaSound.playError();
              ctx.setStatus("Esa carta no coincide con el color, número o símbolo activo.");
              return;
            }
            ctx.pushUndo();
            if (card.color === "wild") {
              window.MesaSound.playCard();
              state.pendingWildCardId = card.id;
              ctx.render();
            } else {
              this.commitCardPlay(state, 0, card, null, ctx);
            }
          }
        })
      );
    });

    const actBar = document.createElement("div");
    actBar.className = "action-bar";
    const btnDraw = document.createElement("button");
    btnDraw.type = "button";
    btnDraw.className = "primary-btn";
    btnDraw.textContent = "Robar carta";
    btnDraw.disabled = !isHumanTurn || Boolean(state.pendingWildCardId);
    btnDraw.onclick = () => {
      ctx.pushUndo();
      window.MesaSound.playDraw();
      const drawn = this.drawFromStock(state, 1);
      state.players[0].hand.push(...drawn);
      state.turnIdx = this.nextIndex(state, 1);
      ctx.setStatus("Robaste una carta y pasó el turno.");
      ctx.render();
      if (!state.players[state.turnIdx].isHuman) {
        setTimeout(() => this.runAiTurn(state, ctx), 650);
      }
    };
    actBar.appendChild(btnDraw);

    pZone.append(handRow, actBar);
    container.appendChild(pZone);
  }
});
