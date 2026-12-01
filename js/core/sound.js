// Motor de efectos de sonido (Web Audio API) y cantos por voz en español
window.MesaSound = (function () {
  let audioCtx = null;
  let enabled = true;
  let toastTimer = null;

  function setEnabled(val) {
    enabled = Boolean(val);
    if (!enabled && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  function isEnabled() {
    return enabled;
  }

  function getCtx() {
    if (!enabled) return null;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration = 0.12, type = "triangle", gainVal = 0.14, delay = 0) {
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // Sonido suave de carta lanzada/colocada en mesa
  function playCard() {
    playTone(320, 0.07, "triangle", 0.14, 0);
    playTone(460, 0.06, "sine", 0.09, 0.03);
  }

  // Sonido de robar o repartir carta
  function playDraw() {
    playTone(230, 0.08, "sine", 0.12, 0);
    playTone(360, 0.09, "triangle", 0.12, 0.045);
  }

  // Sonido de captura / punto / escalera
  function playCapture() {
    playTone(523.25, 0.11, "triangle", 0.15, 0);
    playTone(659.25, 0.13, "triangle", 0.15, 0.08);
    playTone(783.99, 0.18, "triangle", 0.16, 0.16);
  }

  // Sonido de error / jugada no permitida
  function playError() {
    playTone(170, 0.12, "sawtooth", 0.11, 0);
    playTone(140, 0.15, "sawtooth", 0.11, 0.09);
  }

  // Fanfarria de canto especial (¡UNO!, ¡Escoba!, ¡Chinchón!, ¡Escalera!)
  function playCalloutChime() {
    playTone(587.33, 0.11, "triangle", 0.16, 0);
    playTone(783.99, 0.12, "triangle", 0.16, 0.09);
    playTone(1046.5, 0.24, "sine", 0.18, 0.18);
  }

  // Fanfarria de victoria
  function playWinFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => playTone(f, 0.18, "triangle", 0.17, i * 0.11));
  }

  // Tono de fin de partida (cuando gana otro jugador)
  function playEndRound() {
    playTone(440, 0.16, "sine", 0.13, 0);
    playTone(349.23, 0.24, "sine", 0.13, 0.14);
  }

  function showCalloutBanner(text) {
    if (!text) return;
    const prev = document.querySelector(".table-callout-toast");
    if (prev) prev.remove();
    const toast = document.createElement("div");
    toast.className = "table-callout-toast";
    toast.textContent = `🗣️ ${text}`;
    document.body.appendChild(toast);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.remove();
    }, 2400);
  }

  // Dice en voz alta el canto del jugador (ej: "¡Raúl, UNO!", "¡Chinchón!", "¡Escalera!", "¡Escoba!")
  function sayCallout(phrase, options = {}) {
    const clean = String(phrase || "").trim();
    if (!clean) return;
    if (options.showToast !== false) {
      showCalloutBanner(clean);
    }
    if (!enabled) return;
    if (options.chime !== false) {
      playCalloutChime();
    }
    if (!("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = "es-ES";
      utter.rate = 1.05;
      utter.pitch = 1.08;
      const voices = window.speechSynthesis.getVoices();
      const esVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("es"));
      if (esVoice) utter.voice = esVoice;
      window.speechSynthesis.speak(utter);
    } catch (_) {
      // Ignorar si el navegador bloquea la síntesis antes del primer toque
    }
  }

  return {
    setEnabled,
    isEnabled,
    playCard,
    playDraw,
    playCapture,
    playError,
    playCalloutChime,
    playWinFanfare,
    playEndRound,
    sayCallout
  };
})();
