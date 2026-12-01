// Persistencia en localStorage para perfil, puntos, skins y sonido
window.MesaStorage = (function () {
  const KEY = "mesa_baraja_espanola_uno_v4";

  const DEFAULTS = {
    profile: {
      name: "Jugador",
      title: "Novato de Mesa",
      avatar: "😎",
      points: 0
    },
    appearance: {
      tableSkin: "emerald",
      cardBack: "crimson"
    },
    preferences: {
      lastGameId: "escoba",
      aiCount: 3,
      deckSize: 40,
      soundEnabled: true
    }
  };

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return structuredClone(DEFAULTS);
      const parsed = JSON.parse(raw);
      return {
        profile: { ...DEFAULTS.profile, ...(parsed.profile || {}) },
        appearance: { ...DEFAULTS.appearance, ...(parsed.appearance || {}) },
        preferences: { ...DEFAULTS.preferences, ...(parsed.preferences || {}) }
      };
    } catch (_) {
      return structuredClone(DEFAULTS);
    }
  }

  function save(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (_) {
      // Ignorar si el almacenamiento está restringido
    }
  }

  function addPoints(state, delta) {
    state.profile.points = Math.max(0, (Number(state.profile.points) || 0) + Number(delta || 0));
    save(state);
    return state.profile.points;
  }

  return { DEFAULTS, load, save, addPoints };
})();
