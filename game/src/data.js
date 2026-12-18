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
  // ---- Relik Dalam keywords (engine.js implements each verb) ----
  rantai: "Rantai (Chain): +2 power while another Rantai relic shares its lane.",
  gema:   "Gema (Echo): gains power equal to the weakest other relic in its lane (max +4).",
  korban: "Korban (Sacrifice): on play, destroy your weakest other relic; this gains its power +1.",
  surut:  "Surut (Ebb): +4 power at low water — while the tide is the element that beats this relic.",
  // ---- Badai & Layar keywords (engine.js implements each verb) ----
  badai:  "Badai (Monsoon): on play, lightning strikes the strongest rival relic in this lane for 2; if the lane is empty, the rival hero takes 1.",
  layar:  "Layar (Sail): +1 power for each adjacent lane holding one of your relics (max +2) — positioning is power.",
};

// Keyword keys of the Relik Dalam + Badai & Layar sets, glossary order.
export const KEYWORDS = ["rantai", "gema", "korban", "surut", "badai", "layar"];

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

  // ============================================================
  // Set "Relik Dalam" — relics of the deep water and low tide.
  // Four keywords, each implemented in engine.js:
  //   RANTAI +2 while another Rantai shares the lane
  //   GEMA   +weakest other lane-mate's power (max +4)
  //   KORBAN destroy your weakest other relic, gain its power +1
  //   SURUT  +4 at low water (tide = element that beats this card)
  // Base power runs low on purpose: the keyword is the payoff.
  // ============================================================

  // ---- Ombak · Relik Dalam ----
  { id: "rantai-jala", name: "Net of Linked Tides", element: "ombak", cost: 2, power: 2, ability: "rantai", keyword: "rantai", set: "Relik Dalam", rarity: "rare", glyph: "⛓️", text: "Rantai: +2 power if another Rantai relic shares this lane.", flavor: "Every knot in the net remembers the hands that tied it." },
  { id: "gema-karang-kembar", name: "Twin Reef Echo", element: "ombak", cost: 4, power: 3, ability: "gema", keyword: "gema", set: "Relik Dalam", rarity: "epic", glyph: "🫧", text: "Gema: gains power equal to the weakest other relic in this lane (max +4).", flavor: "Shout at one reef and its twin answers from the deep." },
  { id: "korban-layar", name: "Sail Offered to the Wind", element: "ombak", cost: 3, power: 3, ability: "korban", keyword: "korban", set: "Relik Dalam", rarity: "rare", glyph: "🪁", text: "Korban: destroy your weakest other relic; this gains its power +1.", flavor: "The crew cut their oldest sail loose and the wind finally listened." },
  { id: "surut-lumpur", name: "Mudflat Warden", element: "ombak", cost: 2, power: 2, ability: "surut", keyword: "surut", set: "Relik Dalam", rarity: "common", glyph: "🦐", text: "Surut: +4 power while the tide is Batu (low water).", flavor: "When the sea steps back, the mudflat shows its teeth." },
  { id: "surut-bintang-laut", name: "Low-Tide Star", element: "ombak", cost: 5, power: 5, ability: "surut", keyword: "surut", set: "Relik Dalam", rarity: "epic", glyph: "🌟", text: "Surut: +4 power while the tide is Batu (low water).", flavor: "It only shines for the hour the harbour floor is bare." },
  { id: "gema-kerang", name: "Echo Conch", element: "ombak", cost: 2, power: 1, ability: "gema", keyword: "gema", set: "Relik Dalam", rarity: "common", glyph: "📯", text: "Gema: gains power equal to the weakest other relic in this lane (max +4).", flavor: "Blow it once; the strait repeats you twice." },

  // ---- Api · Relik Dalam ----
  { id: "rantai-bara", name: "Linked Ember Chain", element: "api", cost: 3, power: 3, ability: "rantai", keyword: "rantai", set: "Relik Dalam", rarity: "rare", glyph: "🧨", text: "Rantai: +2 power if another Rantai relic shares this lane.", flavor: "One coal alone sulks. A chain of them marches." },
  { id: "gema-lonceng-tempa", name: "Forge Bell Echo", element: "api", cost: 3, power: 2, ability: "gema", keyword: "gema", set: "Relik Dalam", rarity: "rare", glyph: "🛎️", text: "Gema: gains power equal to the weakest other relic in this lane (max +4).", flavor: "The smith strikes once and the whole valley rings along." },
  { id: "korban-arang", name: "Charcoal Offering", element: "api", cost: 2, power: 2, ability: "korban", keyword: "korban", set: "Relik Dalam", rarity: "common", glyph: "🪵", text: "Korban: destroy your weakest other relic; this gains its power +1.", flavor: "Feed the small fire something loved, and it stands taller." },
  { id: "korban-kawah", name: "Crater Tithe", element: "api", cost: 5, power: 5, ability: "korban", keyword: "korban", set: "Relik Dalam", rarity: "epic", glyph: "♨️", text: "Korban: destroy your weakest other relic; this gains its power +1.", flavor: "The mountain accepts gifts. It prefers the ones that cost you." },
  { id: "surut-abu-dingin", name: "Cold Ash Revenant", element: "api", cost: 4, power: 4, ability: "surut", keyword: "surut", set: "Relik Dalam", rarity: "rare", glyph: "🌫️", text: "Surut: +4 power while the tide is Ombak (low water).", flavor: "Rain cannot drown what already burned to grey." },
  { id: "gema-letusan", name: "Echo Eruption", element: "api", cost: 6, power: 4, ability: "gema", keyword: "gema", set: "Relik Dalam", rarity: "legendary", glyph: "💥", text: "Gema: gains power equal to the weakest other relic in this lane (max +4).", flavor: "The first blast wakes the mountain. The echo finishes the argument." },

  // ---- Daun · Relik Dalam ----
  { id: "rantai-akar", name: "Rootchain Canopy", element: "daun", cost: 2, power: 2, ability: "rantai", keyword: "rantai", set: "Relik Dalam", rarity: "common", glyph: "🌱", text: "Rantai: +2 power if another Rantai relic shares this lane.", flavor: "Under the soil, every tree is holding hands." },
  { id: "rantai-sulur", name: "Vinebridge Knot", element: "daun", cost: 4, power: 4, ability: "rantai", keyword: "rantai", set: "Relik Dalam", rarity: "rare", glyph: "🪢", text: "Rantai: +2 power if another Rantai relic shares this lane.", flavor: "Cross the gorge on vines older than the village below." },
  { id: "gema-rimba", name: "Rainforest Echo", element: "daun", cost: 2, power: 1, ability: "gema", keyword: "gema", set: "Relik Dalam", rarity: "common", glyph: "🦉", text: "Gema: gains power equal to the weakest other relic in this lane (max +4).", flavor: "Call into the canopy and something polite calls back." },
  { id: "korban-daun-kering", name: "Fallen Leaf Offering", element: "daun", cost: 2, power: 1, ability: "korban", keyword: "korban", set: "Relik Dalam", rarity: "common", glyph: "🍂", text: "Korban: destroy your weakest other relic; this gains its power +1.", flavor: "The forest trades its dead leaves for next season's green." },
  { id: "surut-rawa", name: "Swamp at Low Water", element: "daun", cost: 3, power: 3, ability: "surut", keyword: "surut", set: "Relik Dalam", rarity: "rare", glyph: "🐸", text: "Surut: +4 power while the tide is Api (low water).", flavor: "Dry season bares the roots — and everything hiding between them." },
  { id: "korban-pohon-tua", name: "Old Tree's Last Gift", element: "daun", cost: 6, power: 6, ability: "korban", keyword: "korban", set: "Relik Dalam", rarity: "legendary", glyph: "🍁", text: "Korban: destroy your weakest other relic; this gains its power +1.", flavor: "It fell across the river so the seedlings could cross." },

  // ---- Batu · Relik Dalam ----
  { id: "rantai-pilar", name: "Pillar Chain", element: "batu", cost: 3, power: 3, ability: "rantai", keyword: "rantai", set: "Relik Dalam", rarity: "rare", glyph: "🏛️", text: "Rantai: +2 power if another Rantai relic shares this lane.", flavor: "No single pillar holds the roof. Together they have for centuries." },
  { id: "gema-candi", name: "Temple Echo", element: "batu", cost: 4, power: 2, ability: "gema", keyword: "gema", set: "Relik Dalam", rarity: "epic", glyph: "🗿", text: "Gema: gains power equal to the weakest other relic in this lane (max +4).", flavor: "Whisper in the gatehouse; the inner court answers in stone." },
  { id: "korban-batu-pondasi", name: "Foundation Stone Offering", element: "batu", cost: 3, power: 3, ability: "korban", keyword: "korban", set: "Relik Dalam", rarity: "common", glyph: "🧱", text: "Korban: destroy your weakest other relic; this gains its power +1.", flavor: "Every great wall begins with one stone given up to the ground." },
  { id: "surut-pantai-batu", name: "Tidepool Octopus", element: "batu", cost: 2, power: 2, ability: "surut", keyword: "surut", set: "Relik Dalam", rarity: "common", glyph: "🐙", text: "Surut: +4 power while the tide is Daun (low water).", flavor: "Trapped by the ebb, it guards its little rock kingdom fiercely." },
  { id: "surut-menara-karang", name: "Reef Tower at Ebb", element: "batu", cost: 5, power: 5, ability: "surut", keyword: "surut", set: "Relik Dalam", rarity: "epic", glyph: "🗼", text: "Surut: +4 power while the tide is Daun (low water).", flavor: "At high water it is a rumour. At ebb it is a fortress." },
  { id: "rantai-jembatan-batu", name: "Stone Bridge Chain", element: "batu", cost: 6, power: 7, ability: "rantai", keyword: "rantai", set: "Relik Dalam", rarity: "legendary", glyph: "🌉", text: "Rantai: +2 power if another Rantai relic shares this lane.", flavor: "Island to island, arch to arch — the strait was never an excuse." },

  // ============================================================
  // Set "Badai & Layar" — monsoon lightning and sail positioning.
  // Appended after Relik Dalam (never inserted) so Deck Builder
  // deck codes, which encode catalogue indices, stay valid.
  //   BADAI on play: strike strongest rival relic in lane for 2,
  //         or the rival hero for 1 if the lane is empty
  //   LAYAR +1 power per adjacent lane holding your relic (max +2)
  // ============================================================
  { id: "badai-musim", name: "Monsoon Herald", element: "ombak", cost: 3, power: 3, ability: "badai", keyword: "badai", set: "Badai & Layar", rarity: "rare", glyph: "⛈️", text: "Badai: strike the strongest rival relic in this lane for 2 (empty lane: rival hero takes 1).", flavor: "It does not announce the rain. It is the rain, arriving early." },
  { id: "layar-pinisi", name: "Pinisi Windcatcher", element: "ombak", cost: 2, power: 2, ability: "layar", keyword: "layar", set: "Badai & Layar", rarity: "common", glyph: "⛵", text: "Layar: +1 power for each adjacent lane holding your relic (max +2).", flavor: "Two masts, one promise: the wind works for whoever rigs first." },
  { id: "badai-petir-gunung", name: "Volcano Lightning", element: "api", cost: 4, power: 4, ability: "badai", keyword: "badai", set: "Badai & Layar", rarity: "epic", glyph: "🌩️", text: "Badai: strike the strongest rival relic in this lane for 2 (empty lane: rival hero takes 1).", flavor: "Ash below, thunder above — the mountain argues with the sky." },
  { id: "layar-layang-bara", name: "Ember Kite Sail", element: "api", cost: 2, power: 3, ability: "layar", keyword: "layar", set: "Badai & Layar", rarity: "common", glyph: "🎏", text: "Layar: +1 power for each adjacent lane holding your relic (max +2).", flavor: "A kite that learned to pull a boat. The harbour children take credit." },
  { id: "badai-kanopi", name: "Canopy Thunderhead", element: "daun", cost: 3, power: 3, ability: "badai", keyword: "badai", set: "Badai & Layar", rarity: "rare", glyph: "🌦️", text: "Badai: strike the strongest rival relic in this lane for 2 (empty lane: rival hero takes 1).", flavor: "Rain falls upward off the leaves when it passes. Nobody explains this." },
  { id: "layar-rakit-daun", name: "Leaf-Sail Raft", element: "daun", cost: 3, power: 3, ability: "layar", keyword: "layar", set: "Badai & Layar", rarity: "rare", glyph: "🛶", text: "Layar: +1 power for each adjacent lane holding your relic (max +2).", flavor: "Banana leaves, bamboo, stubbornness. It has crossed worse than this." },
  { id: "badai-tebing", name: "Cliffstorm Sentinel", element: "batu", cost: 5, power: 5, ability: "badai", keyword: "badai", set: "Badai & Layar", rarity: "epic", glyph: "🏯", text: "Badai: strike the strongest rival relic in this lane for 2 (empty lane: rival hero takes 1).", flavor: "Every storm breaks on its roof first. It has stopped counting." },
  { id: "layar-jung-banda", name: "Stone Junk of Banda", element: "batu", cost: 4, power: 4, ability: "layar", keyword: "layar", set: "Badai & Layar", rarity: "rare", glyph: "🚢", text: "Layar: +1 power for each adjacent lane holding your relic (max +2).", flavor: "It should not float. The nutmeg merchants stopped asking why." },

  // ============================================================
  // Set "Musim Badai" — the Monsoon Season relics (v6). Appended
  // last, never inserted, so Deck Builder deck codes (catalogue
  // indices) stay valid. Every keyword/ability below is one the
  // engine already implements: badai, layar, shield, storm, draw.
  // Playable catalogue: 64 -> 70 relics.
  // ============================================================
  { id: "petir-selat", name: "Strait Lightning", element: "ombak", cost: 3, power: 3, ability: "badai", keyword: "badai", set: "Musim Badai", rarity: "rare", glyph: "🌩️", text: "Badai: strike the strongest rival relic in this lane for 2 (empty lane: rival hero takes 1).", flavor: "It walks the strait on white legs, counting masts." },
  { id: "layar-badai", name: "Gale-Rigged Schooner", element: "ombak", cost: 3, power: 3, ability: "layar", keyword: "layar", set: "Musim Badai", rarity: "rare", glyph: "🛥️", text: "Layar: +1 power for each adjacent lane holding your relic (max +2).", flavor: "Rigged for the worst week of the year. This is that week." },
  { id: "bara-hujan", name: "Ember in the Rain", element: "api", cost: 2, power: 3, ability: "shield", set: "Musim Badai", rarity: "common", glyph: "☔", text: "Gain 3 shield.", flavor: "Hissing, steaming, and absolutely refusing to go out." },
  { id: "penari-hujan", name: "Rain Dancer", element: "api", cost: 3, power: 4, ability: "storm", set: "Musim Badai", rarity: "rare", glyph: "🌧️", text: "Spin the tide; hit weakest rival lane for 1.", flavor: "She dances the downpour sideways, just to show it can be done." },
  { id: "kanopi-badai", name: "Stormbreak Canopy", element: "daun", cost: 4, power: 5, ability: "shield", set: "Musim Badai", rarity: "epic", glyph: "🌴", text: "Gain 3 shield.", flavor: "The whole village stands under it when the sky falls down." },
  { id: "mercusuar-badai", name: "Storm King's Lighthouse", element: "batu", cost: 5, power: 6, ability: "storm", set: "Musim Badai", rarity: "epic", glyph: "🔦", text: "Spin the tide; hit weakest rival lane for 1.", flavor: "Raja Badai built it to watch for challengers. It found you." },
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

// Balanced 20-card starter: a spread of costs and all four elements,
// with keyword relics so every keyword shows up in game one (Rantai x2
// to teach the pair, plus Gema, Korban, Surut, Badai and Layar).
export const STARTER_DECK = [
  "perahu-kertas", "nelayan-fajar", "rantai-jala", "penyu-tua", "ombak-besar",
  "bara-dapur", "kembang-api", "penari-api", "badai-petir-gunung",
  "daun-pisang", "lumut-purba", "rantai-akar", "gema-rimba", "beringin-raksasa",
  "batu-sungai", "surut-pantai-batu", "korban-batu-pondasi", "layar-jung-banda",
  "keris-berapi", "naga-batu",
];

// Build a 20-card captain deck leaning on its theme element, padded with
// cheap cards from the other elements so early turns are never dead.
export function captainDeck(captainId) {
  const captain = CAPTAINS.find((c) => c.id === captainId) || CAPTAINS[0];
  if (captain.deckTheme === "mixed") {
    return [
      "ratu-selatan", "merapi-tidur", "gunung-tidur", "harimau-senyap", "naga-batu",
      "garuda-abu", "keris-berapi", "ombak-besar", "beringin-raksasa", "rantai-jembatan-batu",
      "penyu-tua", "penari-api", "anggrek-bulan", "gema-candi", "korban-layar",
      "karang-bisik", "kembang-api", "rantai-akar", "badai-tebing", "layar-pinisi",
    ];
  }
  // Themed core capped at 12 + the theme's Badai & Layar pair, so the
  // deck still leaves room for off-theme fillers (a full 16-card theme
  // pool would make captain decks mono-element with a free Surge).
  const themedAll = CARDS.filter((c) => c.element === captain.deckTheme);
  const themed = [
    ...themedAll.filter((c) => c.set !== "Badai & Layar").slice(0, 12),
    ...themedAll.filter((c) => c.set === "Badai & Layar"),
  ].map((c) => c.id);
  // Cheap off-theme fillers, spread across the other three elements so
  // the deck is never mono-element (a free Surge every game) and early
  // turns are never dead. Since the Relik Dalam set grew each element
  // to 14 cards, duplicating the themed core would fill all 20 slots —
  // including a second copy of the theme legendary — so the themed set
  // now sails once and fillers take the remaining slots.
  const offTheme = ELEMENT_ORDER.filter((el) => el !== captain.deckTheme)
    .map((el) => CARDS.filter((c) => c.element === el && c.cost <= 2).map((c) => c.id));
  const filler = [];
  for (let i = 0; filler.length < 12; i++) {
    for (const pool of offTheme) if (pool[i]) filler.push(pool[i]);
  }
  const deck = [...themed];
  // Second copies of the cheap themed core (never the legendary), then
  // off-theme fillers round-robin across the other three elements.
  const cheapCore = CARDS
    .filter((c) => c.element === captain.deckTheme && c.cost <= 2 && c.rarity !== "legendary")
    .map((c) => c.id);
  for (const id of cheapCore.slice(0, 4)) deck.push(id);
  let i = 0;
  while (deck.length < 20 && filler.length) deck.push(filler[i++ % filler.length]);
  return deck.slice(0, 20);
}
