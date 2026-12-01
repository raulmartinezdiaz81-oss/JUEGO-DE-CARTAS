// Registro central de juegos (permite añadir nuevos módulos fácilmente)
window.MesaRegistry = (function () {
  const games = new Map();

  function register(gameModule) {
    if (!gameModule || !gameModule.id) {
      throw new Error("Cada juego necesita un 'id' único.");
    }
    games.set(gameModule.id, gameModule);
  }

  function get(id) {
    return games.get(id);
  }

  function list() {
    return Array.from(games.values());
  }

  return { register, get, list };
})();
