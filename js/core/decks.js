// Generación y utilidades de Baraja Española y Baraja UNO
window.MesaDecks = (function () {
  const SUITS_SPANISH = [
    { id: "oros", label: "Oros", symbol: "🪙" },
    { id: "copas", label: "Copas", symbol: "🏆" },
    { id: "espadas", label: "Espadas", symbol: "⚔️" },
    { id: "bastos", label: "Bastos", symbol: "🪵" }
  ];

  function getSpanishRanks(deckSize = 40) {
    if (Number(deckSize) === 48) {
      return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    }
    return [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
  }

  function rankLabel(rank) {
    if (rank === 1) return "As";
    if (rank === 10) return "S";
    if (rank === 11) return "C";
    if (rank === 12) return "R";
    return String(rank);
  }

  function rankFullName(rank) {
    if (rank === 1) return "As";
    if (rank === 10) return "Sota";
    if (rank === 11) return "Caballo";
    if (rank === 12) return "Rey";
    return String(rank);
  }

  function createSpanishDeck(deckSize = 40, faceUp = false) {
    const ranks = getSpanishRanks(deckSize);
    const cards = [];
    let uid = 1;
    for (const suit of SUITS_SPANISH) {
      for (const rank of ranks) {
        cards.push({
          id: "es_" + (uid++) + "_" + suit.id + "_" + rank,
          kind: "spanish",
          suit: suit.id,
          suitLabel: suit.label,
          symbol: suit.symbol,
          rank,
          faceUp
        });
      }
    }
    return cards;
  }

  function createUnoDeck() {
    const colors = ["red", "yellow", "green", "blue"];
    const colorNames = { red: "Rojo", yellow: "Amarillo", green: "Verde", blue: "Azul" };
    const cards = [];
    let uid = 1;

    for (const color of colors) {
      cards.push({
        id: "uno_" + (uid++),
        kind: "uno",
        color,
        colorLabel: colorNames[color],
        type: "number",
        value: "0",
        label: "0",
        points: 0,
        faceUp: true
      });

      const specials = ["skip", "reverse", "+2"];
      for (let n = 1; n <= 9; n++) {
        for (let copy = 0; copy < 2; copy++) {
          cards.push({
            id: "uno_" + (uid++),
            kind: "uno",
            color,
            colorLabel: colorNames[color],
            type: "number",
            value: String(n),
            label: String(n),
            points: n,
            faceUp: true
          });
        }
      }

      for (const sp of specials) {
        const sym = sp === "skip" ? "⊘" : sp === "reverse" ? "⇄" : "+2";
        for (let copy = 0; copy < 2; copy++) {
          cards.push({
            id: "uno_" + (uid++),
            kind: "uno",
            color,
            colorLabel: colorNames[color],
            type: "action",
            value: sp,
            label: sym,
            points: 20,
            faceUp: true
          });
        }
      }
    }

    for (let i = 0; i < 4; i++) {
      cards.push({
        id: "uno_" + (uid++),
        kind: "uno",
        color: "wild",
        colorLabel: "Comodín",
        type: "wild",
        value: "wild",
        label: "🌈",
        points: 50,
        faceUp: true
      });
      cards.push({
        id: "uno_" + (uid++),
        kind: "uno",
        color: "wild",
        colorLabel: "Comodín +4",
        type: "wild4",
        value: "+4",
        label: "+4",
        points: 50,
        faceUp: true
      });
    }

    return cards;
  }

  function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function describeCard(card) {
    if (!card) return "ninguna carta";
    if (card.kind === "uno") {
      return `${card.label} de ${card.colorLabel}`;
    }
    return `${rankFullName(card.rank)} de ${card.suitLabel}`;
  }

  return {
    SUITS_SPANISH,
    getSpanishRanks,
    rankLabel,
    rankFullName,
    createSpanishDeck,
    createUnoDeck,
    shuffle,
    describeCard
  };
})();
