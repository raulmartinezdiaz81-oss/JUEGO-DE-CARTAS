// Gestión de modales, skins, perfil y lectura en voz alta (TTS)
window.MesaModals = (function () {
  const AVATARS = ["😎", "🃏", "🤠", "👑", "🦊", "🐉", "🦉", "🎯", "🧹"];
  const TABLE_SKINS = [
    { id: "emerald", label: "Tapete Esmeralda" },
    { id: "royal", label: "Azul Real" },
    { id: "burgundy", label: "Burdeos Club" },
    { id: "slate", label: "Pizarra Oscura" }
  ];
  const CARD_BACKS = [
    { id: "crimson", label: "Carmesí Clásico" },
    { id: "cobalt", label: "Azul Cobalto" },
    { id: "gold", label: "Ámbar Dorado" },
    { id: "obsidian", label: "Obsidiana" }
  ];

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove("hidden");
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add("hidden");
  }

  function bindGlobalBackdropClosers() {
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeModal(btn.dataset.closeModal);
        if (btn.dataset.closeModal === "instructionsModal") stopSpeech();
      });
    });
    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) {
          backdrop.classList.add("hidden");
          if (backdrop.id === "instructionsModal") stopSpeech();
        }
      });
    });
  }

  function speakText(text, onStateChange) {
    if (!("speechSynthesis" in window)) {
      if (onStateChange) onStateChange("Tu navegador no soporta lectura en voz alta.");
      return;
    }
    window.speechSynthesis.cancel();
    const cleanText = String(text || "").replace(/\s+/g, " ").trim();
    if (!cleanText) return;

    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = "es-ES";
    utter.rate = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const esVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("es"));
    if (esVoice) utter.voice = esVoice;

    utter.onstart = () => onStateChange && onStateChange("Reproduciendo instrucciones...");
    utter.onend = () => onStateChange && onStateChange("Lectura finalizada.");
    utter.onerror = () => onStateChange && onStateChange("No se pudo reproducir el audio.");

    window.speechSynthesis.speak(utter);
  }

  function stopSpeech(onStateChange) {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (onStateChange) onStateChange("Voz detenida.");
  }

  function renderProfileModal(appState, onSaved) {
    const nameInput = document.getElementById("playerNameInput");
    const titleSelect = document.getElementById("playerTitleSelect");
    const avatarPicker = document.getElementById("avatarPicker");
    const prevAvatar = document.getElementById("profilePreviewAvatar");
    const prevName = document.getElementById("profilePreviewName");
    const prevTitle = document.getElementById("profilePreviewTitle");
    const prevPts = document.getElementById("profilePreviewPts");

    let selectedAvatar = appState.profile.avatar || "😎";
    nameInput.value = appState.profile.name || "Jugador";
    titleSelect.value = appState.profile.title || "Novato de Mesa";

    function updatePreview() {
      prevAvatar.textContent = selectedAvatar;
      prevName.textContent = nameInput.value.trim() || "Jugador";
      prevTitle.textContent = titleSelect.value;
      prevPts.textContent = `${appState.profile.points || 0} pts`;
    }

    avatarPicker.innerHTML = "";
    AVATARS.forEach((av) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "choice-chip" + (av === selectedAvatar ? " active" : "");
      chip.textContent = av;
      chip.addEventListener("click", () => {
        selectedAvatar = av;
        avatarPicker.querySelectorAll(".choice-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        updatePreview();
      });
      avatarPicker.appendChild(chip);
    });

    nameInput.oninput = updatePreview;
    titleSelect.onchange = updatePreview;
    updatePreview();

    document.getElementById("btnSaveProfile").onclick = () => {
      appState.profile.name = nameInput.value.trim() || "Jugador";
      appState.profile.title = titleSelect.value;
      appState.profile.avatar = selectedAvatar;
      window.MesaStorage.save(appState);
      closeModal("profileModal");
      onSaved();
    };

    document.getElementById("btnResetPoints").onclick = () => {
      appState.profile.points = 0;
      window.MesaStorage.save(appState);
      updatePreview();
      onSaved();
    };

    openModal("profileModal");
  }

  function renderSkinsModal(appState, onChanged) {
    const tablePicker = document.getElementById("tableSkinPicker");
    const backPicker = document.getElementById("cardBackPicker");

    tablePicker.innerHTML = "";
    TABLE_SKINS.forEach((sk) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-chip" + (appState.appearance.tableSkin === sk.id ? " active" : "");
      btn.textContent = sk.label;
      btn.addEventListener("click", () => {
        appState.appearance.tableSkin = sk.id;
        window.MesaStorage.save(appState);
        renderSkinsModal(appState, onChanged);
        onChanged();
      });
      tablePicker.appendChild(btn);
    });

    backPicker.innerHTML = "";
    CARD_BACKS.forEach((bk) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-chip" + (appState.appearance.cardBack === bk.id ? " active" : "");
      btn.textContent = bk.label;
      btn.addEventListener("click", () => {
        appState.appearance.cardBack = bk.id;
        window.MesaStorage.save(appState);
        renderSkinsModal(appState, onChanged);
        onChanged();
      });
      backPicker.appendChild(btn);
    });

    openModal("skinsModal");
  }

  function renderInstructionsModal(gameModule) {
    const titleEl = document.getElementById("instructionsModalTitle");
    const contentEl = document.getElementById("instructionsContent");
    const statusEl = document.getElementById("ttsStatus");

    titleEl.textContent = `📖 Instrucciones — ${gameModule.name}`;
    contentEl.innerHTML = gameModule.instructionsHtml || "<p>Sin instrucciones disponibles.</p>";
    statusEl.textContent = "Listo para escuchar en voz alta";

    const plainText = `${gameModule.name}. ${gameModule.instructionsPlain || contentEl.innerText}`;

    document.getElementById("btnTtsPlay").onclick = () => {
      speakText(plainText, (msg) => { statusEl.textContent = msg; });
    };
    document.getElementById("btnTtsStop").onclick = () => {
      stopSpeech((msg) => { statusEl.textContent = msg; });
    };

    openModal("instructionsModal");
  }

  function renderInfoModal(gamesList) {
    const contentEl = document.getElementById("infoContent");
    const listHtml = gamesList
      .map((g) => `<li><strong>${g.name}</strong> (${g.categoryLabel}): ${g.shortSummary}</li>`)
      .join("");

    contentEl.innerHTML = `
      <div class="rich-guide">
        <h3>🗂️ Estructura modular lista para GitHub</h3>
        <p>Los juegos están separados en archivos independientes dentro de <span class="code-path">js/games/</span> para que puedas añadir más modos o editar reglas sin tocar el resto del proyecto:</p>
        <ul>
          <li><span class="code-path">js/games/spanish-*.js</span>: Juegos con baraja española (incluyendo La Escoba, Chinchón, Cinquillo, Julepe, Brisca y Solitarios).</li>
          <li><span class="code-path">js/games/uno-classic.js</span>: Juego del UNO con cartas de colores, acciones y comodines.</li>
          <li><span class="code-path">js/core/registry.js</span>: Registro central donde se conecta cada juego.</li>
        </ul>
        <h3>🎮 Juegos incluidos (${gamesList.length})</h3>
        <ul>${listHtml}</ul>
        <h3>🔊 Lectura por voz y puntos</h3>
        <p>Cada partida ganada suma puntos a tu perfil persistente y puedes pulsar <strong>Escuchar</strong> o abrir <strong>Instrucciones</strong> para oír las reglas en español.</p>
      </div>
    `;
    openModal("infoModal");
  }

  return {
    bindGlobalBackdropClosers,
    renderProfileModal,
    renderSkinsModal,
    renderInstructionsModal,
    renderInfoModal,
    speakText,
    stopSpeech
  };
})();
