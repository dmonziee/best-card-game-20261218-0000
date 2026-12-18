// ARUS — Duel Relik Nusantara
// Original card catalogue. Every relic below was invented for this game,
// drawing only on broad archipelago motifs: tides, volcanoes, rainforest
// canopies, and carved stone. No existing card game text is reproduced.

export const ELEMENTS = {
  ombak: { id: "ombak", label: "Ombak · Tide", glyph: "🌊", color: "#1b9aaa", beats: "api" },
  api:   { id: "api",   label: "Api · Ember",  glyph: "🔥", color: "#ef476f", beats: "daun" },
  daun:  { id: "daun",  label: "Daun · Grove", glyph: "🍃", color: "#06d6a0", beats: "batu" },
  batu:  { id: "batu",  label: "Batu · Stone", glyph: "🪨", color: "#ffd166", beats: "ombak" },
};

export const ELEMENT_ORDER = ["ombak", "api", "daun", "batu"];

// Ability glossary shown to players; engine.js implements each verb.
export const ABILITIES = {
  surge:  "Surge: gain +1 energy this turn.",
  shield: "Shield: gain 3 shield that absorbs lane damage.",
  pierce: "Pierce: deal 2 damage straight to the rival hero.",
  heal:   "Heal: restore 3 HP to your hero.",
  storm:  "Storm: spin the tide and strike the weakest rival lane for 1.",
  draw:   "Draw: draw 1 extra card.",
  none:   "No entry effect — pure lane power.",
};

// cost 1-6, power 1-9. Rarity roughly tracks cost/power/ability strength.
export const CARDS = [
  // ---- Ombak (tide) ----
  { id: "perahu-kertas", name: "Paper Boat Spirit", element: "ombak", cost: 1, power: 2, ability: "draw", rarity: "common", glyph: "⛵", text: "Draw 1 card.", flavor: "It crossed the strait carrying only a wish." },
  { id: "karang-bisik", name: "Whispering Reef", element: "ombak", cost: 2, power: 3, ability: "shield", rarity: "common", glyph: "🪸", text: "Gain 3 shield.", flavor: "Sailors swear the coral hums before a storm." },
  { id: "arus-balik", name: "Reversing Current", element: "ombak", cost: 2, power: 2, ability: "storm", rarity: "rare", glyph: "🌀", text: "Spin the tide; hit weakest rival lane for 1.", flavor: "The river changed its mind at midnight." },
  { id: "penyu-tua", name: "Elder Sea Turtle", element: "ombak", cost: 3, power: 4, ability: "heal", rarity: "rare", glyph: "🐢", text: "Restore 3 HP.", flavor: "Older than every harbour on the coast." },
  { id: "ombak-besar", name: "Great Swell", element: "ombak", cost: 4, power: 6, ability: "none", rarity: "rare", glyph: "🌊", text: "Pure lane power.", flavor: "First the gulls go quiet. Then it arrives." },
  { id: "ratu-selatan", name: "Queen of the South Sea", element: "ombak", cost: 6, power: 9, ability: "storm", rarity: "legendary", glyph: "👑", text: "Spin the tide; hit weakest rival lane for 1.", flavor: "Green silk, salt wind, and a debt no sailor forgets." },
  { id: "nelayan-fajar", name: "Dawn Fisher", element: "ombak", cost: 1, power: 1, ability: "surge", rarity: "common", glyph: "🎣", text: "Gain +1 energy.", flavor: "First cast before the rooster wakes." },
  { id: "mutiara-dalam", name: "Deep Pearl", element: "ombak", cost: 3, power: 3, ability: "draw", rarity: "common", glyph: "🦪", text: "Draw 1 card.", flavor: "A moon that chose the seabed instead." },

  // ---- Api (ember) ----
  { id: "bara-dapur", name: "Hearth Ember", element: "api", cost: 1, power: 2, ability: "none", rarity: "common", glyph: "🕯️", text: "Pure lane power.", flavor: "Grandmother guards it like a small sun." },
  { id: "kembang-api", name: "Festival Spark", element: "api", cost: 2, power: 3, ability: "pierce", rarity: "common", glyph: "🎆", text: "Deal 2 damage to the rival hero.", flavor: "One bright second over the village square." },
  { id: "lahar-licin", name: "Sliding Lava", element: "api", cost: 3, power: 5, ability: "none", rarity: "rare", glyph: "🌋", text: "Pure lane power.", flavor: "The mountain exhales and the valley steps aside." },
  { id: "penari-api", name: "Fire Dancer", element: "api", cost: 3, power: 4, ability: "surge", rarity: "rare", glyph: "💃", text: "Gain +1 energy.", flavor: "Bare feet, drumbeats, and not one burn." },
  { id: "keris-berapi", name: "Flame-Waved Kris", element: "api", cost: 4, power: 5, ability: "pierce", rarity: "epic", glyph: "🗡️", text: "Deal 2 damage to the rival hero.", flavor: "Its waves were folded thirteen times in prayer." },
  { id: "garuda-abu", name: "Ash Garuda", element: "api", cost: 5, power: 7, ability: "storm", rarity: "epic", glyph: "🦅", text: "Spin the tide; hit weakest rival lane for 1.", flavor: "It rises exactly where the forest burned." },
  { id: "sate-asap", name: "Smoke-Wisp Skewer", element: "api", cost: 1, power: 1, ability: "heal", rarity: "common", glyph: "🍢", text: "Restore 3 HP.", flavor: "Charcoal, peanut sauce, instant morale." },
  { id: "merapi-tidur", name: "Sleeping Merapi", element: "api", cost: 6, power: 8, ability: "shield", rarity: "legendary", glyph: "⛰️", text: "Gain 3 shield.", flavor: "Sleeping is not the same as harmless." },

  // ---- Daun (grove) ----
  { id: "daun-pisang", name: "Banana Leaf Wrap", element: "daun", cost: 1, power: 2, ability: "heal", rarity: "common", glyph: "🍌", text: "Restore 3 HP.", flavor: "Dinner, plate, and umbrella in one leaf." },
  { id: "rusa-hutan", name: "Forest Deer", element: "daun", cost: 2, power: 3, ability: "none", rarity: "common", glyph: "🦌", text: "Pure lane power.", flavor: "It knows paths the mapmakers missed." },
  { id: "beringin-raksasa", name: "Giant Banyan", element: "daun", cost: 4, power: 6, ability: "shield", rarity: "rare", glyph: "🌳", text: "Gain 3 shield.", flavor: "A whole village fits in its shade." },
  { id: "kunyit-emas", name: "Golden Turmeric", element: "daun", cost: 2, power: 2, ability: "draw", rarity: "common", glyph: "🫚", text: "Draw 1 card.", flavor: "Yellow fingers, clear head, long life." },
  { id: "harimau-senyap", name: "Silent Tiger", element: "daun", cost: 5, power: 7, ability: "pierce", rarity: "epic", glyph: "🐯", text: "Deal 2 damage to the rival hero.", flavor: "You hear it only in the story afterwards." },
  { id: "anggrek-bulan", name: "Moon Orchid", element: "daun", cost: 3, power: 4, ability: "surge", rarity: "rare", glyph: "🌸", text: "Gain +1 energy.", flavor: "It blooms for whoever waits patiently." },
  { id: "lumut-purba", name: "Ancient Moss", element: "daun", cost: 1, power: 3, ability: "none", rarity: "common", glyph: "🌿", text: "Pure lane power.", flavor: "Slow, soft, and utterly undefeated." },
  { id: "rafflesia", name: "Corpse Flower", element: "daun", cost: 4, power: 5, ability: "storm", rarity: "epic", glyph: "🌺", text: "Spin the tide; hit weakest rival lane for 1.", flavor: "The jungle's loudest perfume." },

  // ---- Batu (stone) ----
  { id: "batu-sungai", name: "River Stone", element: "batu", cost: 1, power: 2, ability: "shield", rarity: "common", glyph: "🪨", text: "Gain 3 shield.", flavor: "Rounded by a thousand rainy seasons." },
  { id: "candi-bata", name: "Brick Temple Guard", element: "batu", cost: 3, power: 5, ability: "none", rarity: "rare", glyph: "🛕", text: "Pure lane power.", flavor: "Red brick, green moss, unblinking watch." },
  { id: "topeng-batu", name: "Stone Mask", element: "batu", cost: 2, power: 3, ability: "draw", rarity: "common", glyph: "🎭", text: "Draw 1 card.", flavor: "Wear it and the ancestors lean closer." },
  { id: "gong-perunggu", name: "Bronze Gong", element: "batu", cost: 3, power: 3, ability: "surge", rarity: "rare", glyph: "🔔", text: "Gain +1 energy.", flavor: "One strike and the whole hall breathes." },
  { id: "naga-batu", name: "Stone Naga", element: "batu", cost: 5, power: 8, ability: "none", rarity: "epic", glyph: "🐉", text: "Pure lane power.", flavor: "Carved to guard a gate that no longer stands." },
  { id: "kerang-fosil", name: "Fossil Shell", element: "batu", cost: 2, power: 2, ability: "heal", rarity: "common", glyph: "🐚", text: "Restore 3 HP.", flavor: "Proof the mountain was once a sea." },
  { id: "menara-jam", name: "Old Clock Tower", element: "batu", cost: 4, power: 4, ability: "draw", rarity: "rare", glyph: "🕰️", text: "Draw 1 card.", flavor: "It still chimes for ships that retired long ago." },
  { id: "gunung-tidur", name: "Mountain That Sleeps", element: "batu", cost: 6, power: 9, ability: "shield", rarity: "legendary", glyph: "🏔️", text: "Gain 3 shield.", flavor: "Every legend here begins with its silhouette." },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// Rarity presentation + album ordering, shared by collection and pack UI.
export const RARITIES = {
  common:    { label: "Common",    color: "#9fb3c8", rank: 0 },
  rare:      { label: "Rare",      color: "#4cc9f0", rank: 1 },
  epic:      { label: "Epic",      color: "#b388ff", rank: 2 },
  legendary: { label: "Legendary", color: "#ffd166", rank: 3 },
};

export const HEROES = [
  {
    id: "nakhoda",
    name: "Nakhoda Laras",
    title: "Tide Captain",
    glyph: "🧭",
    passive: "tideborn",
    text: "Passive — Tideborn: your Ombak cards gain +1 extra power in a lane.",
    hue: 188,
  },
  {
    id: "empu",
    name: "Empu Sekar",
    title: "Ember Smith",
    glyph: "⚒️",
    passive: "forgeheart",
    text: "Passive — Forgeheart: your Api cards deal +1 pierce damage.",
    hue: 18,
  },
  {
    id: "juru-taman",
    name: "Juru Taman Wulan",
    title: "Grove Keeper",
    glyph: "🌙",
    passive: "moonroot",
    text: "Passive — Moonroot: your heals restore +2 extra HP.",
    hue: 145,
  },
];

export const CAPTAINS = [
  { id: "kapten-pesisir", name: "Captain Pesisir", title: "Harbour Trickster", glyph: "🦀", hp: 18, deckTheme: "ombak", difficulty: "easy", quote: "The tide owes me money, kid.", hue: 190 },
  { id: "kapten-bara", name: "Captain Bara", title: "Volcano Duelist", glyph: "🌋", hp: 22, deckTheme: "api", difficulty: "normal", quote: "Stand still. Burning is faster that way.", hue: 8 },
  { id: "kapten-rimba", name: "Captain Rimba", title: "Canopy Warden", glyph: "🦜", hp: 24, deckTheme: "daun", difficulty: "normal", quote: "The forest already counted your steps.", hue: 130 },
  { id: "kapten-candi", name: "Captain Candi", title: "Temple Sentinel", glyph: "🛕", hp: 27, deckTheme: "batu", difficulty: "hard", quote: "Stone does not hurry. Stone does not lose.", hue: 42 },
  { id: "ratu-arus", name: "Ratu Arus", title: "Sovereign of Currents", glyph: "👑", hp: 32, deckTheme: "mixed", difficulty: "hard", quote: "Every river in this duel flows toward me.", hue: 265 },
];

// Balanced 20-card starter: a spread of costs and all four elements.
export const STARTER_DECK = [
  "perahu-kertas", "nelayan-fajar", "karang-bisik", "penyu-tua", "ombak-besar",
  "bara-dapur", "kembang-api", "penari-api", "lahar-licin",
  "daun-pisang", "lumut-purba", "rusa-hutan", "anggrek-bulan", "beringin-raksasa",
  "batu-sungai", "topeng-batu", "gong-perunggu", "candi-bata",
  "keris-berapi", "naga-batu",
];

// Build a 20-card captain deck leaning on its theme element, padded with
// cheap cards from the other elements so early turns are never dead.
export function captainDeck(captainId) {
  const captain = CAPTAINS.find((c) => c.id === captainId) || CAPTAINS[0];
  if (captain.deckTheme === "mixed") {
    return [
      "ratu-selatan", "merapi-tidur", "gunung-tidur", "harimau-senyap", "naga-batu",
      "garuda-abu", "keris-berapi", "ombak-besar", "beringin-raksasa", "rafflesia",
      "penyu-tua", "penari-api", "anggrek-bulan", "gong-perunggu", "candi-bata",
      "karang-bisik", "kembang-api", "rusa-hutan", "topeng-batu", "perahu-kertas",
    ];
  }
  const themed = CARDS.filter((c) => c.element === captain.deckTheme).map((c) => c.id);
  const filler = CARDS
    .filter((c) => c.element !== captain.deckTheme && c.cost <= 3)
    .map((c) => c.id);
  const deck = [];
  // Two copies of the themed core, then cheap fillers up to 20.
  for (const id of themed) deck.push(id);
  for (const id of themed.slice(0, 6)) deck.push(id);
  let i = 0;
  while (deck.length < 20 && filler.length) deck.push(filler[i++ % filler.length]);
  return deck.slice(0, 20);
}
