// Orquestador principal de la mesa de juegos
(function () {
  const state = window.MesaStorage.load();
  let currentGame = null;
  let gameState = null;
  let undoStack = [];

  const boardEl = document.getElementById("gameBoard");
  const statusEl = document.getElementById("statusMsg");
  const modeBadgeEl = document.getElementById("modeBadge");
  const gameSelectEl = document.getElementById("gameSelect");
  const aiCountSelectEl = document.getElementById("aiCountSelect");
  const deckSizeSelectEl = document.getElementById("deckSizeSelect");
  const aiCountGroupEl = document.getElementById("aiCountGroup");
  const deckSizeGroupEl = document.getElementById("deckSizeGroup");
  const btnToggleSound = document.getElementById("btnToggleSound");
  const soundBtnLabel = document.getElementById("soundBtnLabel");

  function syncSoundUi() {
    const on = state.preferences.soundEnabled !== false;
    window.MesaSound.setEnabled(on);
    if (btnToggleSound) {
      btnToggleSound.classList.toggle("muted", !on);
      btnToggleSound.firstChild.textContent = on ? "🔊 " : "🔇 ";
    }
    if (soundBtnLabel) {
      soundBtnLabel.textContent = on ? "Sonido" : "Silencio";
    }
  }

  function applyAppearance() {
    document.body.dataset.tableSkin = state.appearance.tableSkin || "emerald";
    document.body.dataset.cardBack = state.appearance.cardBack || "crimson";
    document.getElementById("hudAvatar").textContent = state.profile.avatar || "😎";
    document.getElementById("hudName").textContent = state.profile.name || "Jugador";
    document.getElementById("hudTitle").textContent = state.profile.title || "Novato de Mesa";
    document.getElementById("hudPoints").textContent = `${state.profile.points || 0} pts`;
  }

  function setStatus(msg) {
    statusEl.textContent = msg;
  }

  function pushUndo() {
    if (gameState) {
      undoStack.push(JSON.stringify(gameState));
      if (undoStack.length > 25) undoStack.shift();
    }
  }

  function undo() {
    if (undoStack.length === 0) {
      window.MesaSound.playError();
      setStatus("No hay más movimientos para deshacer.");
      return;
    }
    const prev = undoStack.pop();
    gameState = JSON.parse(prev);
    window.MesaSound.playDraw();
    renderGame();
    setStatus("Movimiento deshecho.");
  }

  function awardPoints(pts) {
    window.MesaStorage.addPoints(state, pts);
    applyAppearance();
  }

  function buildContext() {
    return {
      profile: state.profile,
      aiCount: Number(state.preferences.aiCount) || 3,
      deckSize: Number(state.preferences.deckSize) || 40,
      setStatus,
      pushUndo,
      awardPoints,
      render: renderGame
    };
  }

  function renderGame() {
    if (!currentGame || !gameState) return;
    currentGame.render(gameState, boardEl, buildContext());
  }

  function startGame(gameId) {
    const mod = window.MesaRegistry.get(gameId) || window.MesaRegistry.list()[0];
    if (!mod) return;
    currentGame = mod;
    state.preferences.lastGameId = mod.id;
    window.MesaStorage.save(state);

    gameSelectEl.value = mod.id;
    modeBadgeEl.textContent = mod.categoryLabel;
    aiCountGroupEl.style.display = mod.usesAiCount ? "inline-flex" : "none";
    deckSizeGroupEl.style.display = mod.usesDeckSize ? "inline-flex" : "none";

    undoStack = [];
    gameState = mod.init(buildContext());
    window.MesaSound.playDraw();
    setStatus(`${mod.name} — ¡Partida lista!`);
    renderGame();
  }

  function populateGameSelect() {
    const games = window.MesaRegistry.list();
    gameSelectEl.innerHTML = "";
    games.forEach((g) => {
      const opt = document.createElement("option");
      opt.value = g.id;
      opt.textContent = g.name;
      gameSelectEl.appendChild(opt);
    });
  }

  function initEvents() {
    window.MesaModals.bindGlobalBackdropClosers();

    if (btnToggleSound) {
      btnToggleSound.addEventListener("click", () => {
        state.preferences.soundEnabled = !(state.preferences.soundEnabled !== false);
        window.MesaStorage.save(state);
        syncSoundUi();
        if (state.preferences.soundEnabled) {
          window.MesaSound.playCapture();
          setStatus("Sonido y cantos por voz activados.");
        } else {
          setStatus("Sonido y voz silenciados.");
        }
      });
    }

    gameSelectEl.addEventListener("change", () => startGame(gameSelectEl.value));

    aiCountSelectEl.value = String(state.preferences.aiCount || 3);
    aiCountSelectEl.addEventListener("change", () => {
      state.preferences.aiCount = Number(aiCountSelectEl.value);
      window.MesaStorage.save(state);
      if (currentGame && currentGame.usesAiCount) startGame(currentGame.id);
    });

    deckSizeSelectEl.value = String(state.preferences.deckSize || 40);
    deckSizeSelectEl.addEventListener("change", () => {
      state.preferences.deckSize = Number(deckSizeSelectEl.value);
      window.MesaStorage.save(state);
      if (currentGame && currentGame.usesDeckSize) startGame(currentGame.id);
    });

    document.getElementById("btnNewGame").addEventListener("click", () => {
      if (currentGame) startGame(currentGame.id);
    });

    document.getElementById("btnUndo").addEventListener("click", undo);

    document.getElementById("btnOpenProfile").addEventListener("click", () => {
      window.MesaModals.renderProfileModal(state, () => {
        applyAppearance();
        if (gameState && gameState.players && gameState.players[0]) {
          gameState.players[0].name = state.profile.name;
          gameState.players[0].avatar = state.profile.avatar;
          renderGame();
        }
      });
    });

    document.getElementById("btnSkins").addEventListener("click", () => {
      window.MesaModals.renderSkinsModal(state, () => applyAppearance());
    });

    document.getElementById("btnInstructions").addEventListener("click", () => {
      if (currentGame) window.MesaModals.renderInstructionsModal(currentGame);
    });

    document.getElementById("btnQuickListen").addEventListener("click", () => {
      if (!currentGame) return;
      const txt = `${currentGame.name}. ${currentGame.instructionsPlain || currentGame.shortSummary}`;
      window.MesaModals.speakText(txt);
    });

    document.getElementById("btnInfo").addEventListener("click", () => {
      window.MesaModals.renderInfoModal(window.MesaRegistry.list());
    });
  }

  // Cartel grande y sonido automático cuando finaliza cualquier partida
  let lastAnnouncedResult = "";

  function checkVictoryBanner(msg) {
    const clean = (msg || "").trim();
    const isFinished =
      /partida finalizada|has ganado|ganador|gana la partida|victoria|enhorabuena|sin movimientos/i.test(clean);

    if (!isFinished) {
      lastAnnouncedResult = "";
      const existing = boardEl.querySelector(".victory-banner-overlay");
      if (existing) existing.remove();
      return;
    }

    if (clean === lastAnnouncedResult) return;
    lastAnnouncedResult = clean;

    const playerName = (state.profile.name || "Jugador").toLowerCase();
    const isPlayerWin =
      /has ganado|victoria|enhorabuena|ganas/i.test(clean) ||
      (playerName && clean.toLowerCase().includes(playerName) && !/pierde/i.test(clean));

    if (isPlayerWin) {
      window.MesaSound.playWinFanfare();
    } else {
      window.MesaSound.playEndRound();
    }

    const prevOverlay = boardEl.querySelector(".victory-banner-overlay");
    if (prevOverlay) prevOverlay.remove();

    const overlay = document.createElement("div");
    overlay.className = "victory-banner-overlay";
    overlay.innerHTML = `
      <div class="victory-banner-card ${isPlayerWin ? "is-win" : "is-loss"}">
        <div class="victory-icon">${isPlayerWin ? "🏆" : "🎴"}</div>
        <h2 class="victory-title">${isPlayerWin ? "¡Has ganado!" : "¡Partida finalizada!"}</h2>
        <p class="victory-subtitle">${clean.replace(/^Partida finalizada:\s*/i, "")}</p>
        <div class="victory-actions">
          <button type="button" class="victory-btn-primary" id="btnBannerNewGame">🔄 Nueva partida</button>
          <button type="button" class="victory-btn-secondary" id="btnBannerClose">👀 Ver mesa</button>
        </div>
      </div>
    `;

    boardEl.appendChild(overlay);

    overlay.querySelector("#btnBannerNewGame").addEventListener("click", () => {
      overlay.remove();
      if (currentGame) startGame(currentGame.id);
    });

    overlay.querySelector("#btnBannerClose").addEventListener("click", () => {
      overlay.remove();
    });
  }

  const statusObserver = new MutationObserver(() => {
    checkVictoryBanner(statusEl.textContent);
  });
  statusObserver.observe(statusEl, { childList: true, characterData: true, subtree: true });

  syncSoundUi();
  populateGameSelect();
  initEvents();
  applyAppearance();
  startGame(state.preferences.lastGameId || "escoba");
})();
