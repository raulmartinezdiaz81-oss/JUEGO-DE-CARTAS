// Renderizado visual de cartas, huecos y paneles compartidos
window.MesaRenderer = (function () {
  const { rankLabel } = window.MesaDecks;

  function createCardEl(card, options = {}) {
    const el = document.createElement("div");
    el.className = "card";
    if (options.selected) el.classList.add("selected");
    if (options.extraClass) el.classList.add(options.extraClass);

    if (!card || !card.faceUp) {
      el.classList.add("face-down");
      if (options.title) el.title = options.title;
      if (options.onClick) el.addEventListener("click", options.onClick);
      return el;
    }

    el.classList.add("face-up");

    if (card.kind === "uno") {
      el.classList.add("uno-card", "uno-" + card.color);
      const top = document.createElement("div");
      top.className = "card-corner";
      top.innerHTML = `<span>${card.label}</span><span>${card.colorLabel[0]}</span>`;

      const oval = document.createElement("div");
      oval.className = "uno-oval";
      oval.textContent = card.label;

      const bot = document.createElement("div");
      bot.className = "card-corner bottom";
      bot.innerHTML = `<span>${card.label}</span><span>${card.colorLabel[0]}</span>`;

      el.append(top, oval, bot);
    } else {
      el.classList.add("suit-" + card.suit);
      const rTxt = rankLabel(card.rank);

      const top = document.createElement("div");
      top.className = "card-corner";
      top.innerHTML = `<span>${rTxt}</span><span>${card.symbol}</span>`;

      const center = document.createElement("div");
      center.className = "card-center";
      center.innerHTML = `<span class="card-pip">${card.symbol}</span><span class="card-suit-label">${card.suitLabel}</span>`;

      const bot = document.createElement("div");
      bot.className = "card-corner bottom";
      bot.innerHTML = `<span>${rTxt}</span><span>${card.symbol}</span>`;

      el.append(top, center, bot);
    }

    if (options.title) el.title = options.title;
    if (options.onClick) el.addEventListener("click", options.onClick);
    return el;
  }

  function createEmptySlotEl(label, onClick, sublabel = "") {
    const slot = document.createElement("div");
    slot.className = "slot-empty";
    slot.innerHTML = `<strong>${label}</strong>${sublabel ? `<span>${sublabel}</span>` : ""}`;
    if (onClick) slot.addEventListener("click", onClick);
    return slot;
  }

  function createOpponentsRow(opponents) {
    const wrap = document.createElement("div");
    wrap.className = "opponents-bar";
    for (const op of opponents) {
      const panel = document.createElement("div");
      panel.className = "ai-panel" + (op.active ? " active-turn" : "");
      panel.innerHTML = `
        <div class="ai-name">${op.avatar || "🤖"} ${op.name}</div>
        <div class="ai-stats">${op.statsText || ""}</div>
      `;
      wrap.appendChild(panel);
    }
    return wrap;
  }

  return { createCardEl, createEmptySlotEl, createOpponentsRow };
})();
