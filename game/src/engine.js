// ARUS — Duel Relik Nusantara · pure match engine (no DOM, no timers).
//
// Turn flow (deliberately split so the UI can animate each step):
//   1. Player plays cards with playCard(state, "player", uid, lane).
//   2. Player calls endTurn(state)  -> control passes to the enemy,
//      enemy energy refills and the enemy draws 1. No combat yet.
//   3. UI calls aiTakeTurn(state)   -> the AI plays its cards, then
//      combat resolves in all three lanes, surviving lane cards lose
//      1 power (destroyed at 0), the tide rotates, a new round begins:
//      max energy +1 (cap 6), player energy refills, player draws 1.
//   Calling endTurn(state) while the enemy is active runs step 3's
//   combat/round-advance directly (that is what aiTakeTurn uses).
//
// Every public function is defensive: bad input returns
// { ok: false, error } (or a neutral value) instead of throwing.

import { CARDS, CARD_BY_ID, ELEMENTS, ELEMENT_ORDER, HEROES, CAPTAINS, STARTER_DECK, captainDeck } from "./data.js";

export { CARDS, ELEMENTS, HEROES, CAPTAINS };

export const LANES = 3;
export const LANE_CAPACITY = 4;

// Archipelago Surge combo: field 3+ relics of one element anywhere on
// your board and they resonate — every lane holding that element gains
// +3 power. Applies identically to the player and the AI captain.
export const SURGE_THRESHOLD = 3;
export const SURGE_BONUS = 3;

// Convenience lookup for UI layers (returns null instead of throwing).
export function cardInfo(cardId) {
  return CARD_BY_ID[cardId] || null;
}
const MAX_ENERGY = 6;
const START_ENERGY = 2;
const START_HAND = 5;
const PLAYER_HP = 28;

// Deterministic PRNG so daily challenges and replays are reproducible.
export function mulberry32(seed) {
  let a = (Number(seed) >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Advance the match's own RNG stream (kept in state for determinism).
function rand(state) {
  state.rngState = (state.rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(state.rngState ^ (state.rngState >>> 15), 1 | state.rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function shuffle(state, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand(state) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function log(state, message) {
  state.log.push(message);
  if (state.log.length > 120) state.log.splice(0, state.log.length - 120);
}

function makeSide(hp) {
  return {
    hp, maxHp: hp,
    energy: START_ENERGY, maxEnergy: START_ENERGY,
    hand: [], deck: [], lanes: [[], [], []], shield: 0, fatigue: 0,
  };
}

export function tideElement(state) {
  if (!state || typeof state.tideIndex !== "number") return ELEMENT_ORDER[0];
  return ELEMENT_ORDER[((state.tideIndex % 4) + 4) % 4];
}

function drawCards(state, side, count) {
  const me = state[side];
  for (let i = 0; i < count; i++) {
    if (me.deck.length === 0) {
      // Empty deck = rising flood: escalating fatigue guarantees an ending.
      me.fatigue += 1;
      me.hp -= me.fatigue;
      log(state, `${side === "player" ? "You" : "Rival"} draw from an empty deck — flood fatigue ${me.fatigue}.`);
      checkWinner(state);
      if (state.phase === "over") return;
    } else {
      me.hand.push({ uid: state.nextUid++, cardId: me.deck.pop() });
    }
  }
}

function checkWinner(state) {
  if (state.phase === "over") return;
  const p = state.player.hp <= 0;
  const e = state.enemy.hp <= 0;
  if (!p && !e) return;
  state.phase = "over";
  state.winner = p && e ? "draw" : e ? "player" : "enemy";
  log(state, state.winner === "draw" ? "Both heroes fall — a draw!" :
    state.winner === "player" ? "Victory! The current is yours." : "Defeat. The tide takes this one.");
}

// Deck Builder integration (game/src/deckbuilder.js): a saved 20-card
// deck in localStorage becomes the player's deck in the next duel.
// Guarded so the engine stays pure under Node / in tests; an explicit
// options.deckIds (array of 20 known card ids) wins over storage.
export const SAVED_DECK_KEY = "arus-deck-builder-v1";

export function validDeckIds(ids) {
  if (!Array.isArray(ids) || ids.length !== 20) return null;
  // Mirror the Deck Builder's legality rules (max 3 copies, Legendary
  // max 1) so a hand-edited/corrupt saved deck cannot smuggle in e.g.
  // twenty copies of one legendary.
  const counts = {};
  for (const id of ids) {
    const card = CARD_BY_ID[id];
    if (!card) return null;
    counts[id] = (counts[id] || 0) + 1;
    if (counts[id] > (card.rarity === "legendary" ? 1 : 3)) return null;
  }
  return ids.slice();
}

function savedDeckIds() {
  try {
    const raw = globalThis.localStorage && globalThis.localStorage.getItem(SAVED_DECK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return validDeckIds(Array.isArray(parsed) ? parsed : parsed && parsed.deck);
  } catch {
    return null;
  }
}

export function createMatch(options = {}) {
  const opts = options && typeof options === "object" ? options : {};
  const seed = Number.isFinite(opts.seed) ? Math.floor(opts.seed) : 1;
  const hero = HEROES.find((h) => h.id === opts.heroId) || HEROES[0];
  const captain = CAPTAINS.find((c) => c.id === opts.captainId) || CAPTAINS[1];
  const mode = ["quick", "campaign", "daily", "versus"].includes(opts.mode) ? opts.mode : "quick";
  const difficulty = ["easy", "normal", "hard"].includes(opts.difficulty) ? opts.difficulty : "normal";

  const enemyHp = mode === "versus" ? PLAYER_HP
    : captain.hp + (difficulty === "easy" ? -3 : difficulty === "hard" ? 3 : 0);

  const state = {
    seed, rngState: seed >>> 0 || 1,
    turn: 1, phase: "play", activeSide: "player",
    tideIndex: Math.abs(seed) % 4,
    mode, difficulty, heroId: hero.id, captainId: captain.id,
    log: [], winner: null,
    player: makeSide(PLAYER_HP),
    enemy: makeSide(Math.max(10, enemyHp)),
    nextUid: 1,
  };
  const customDeck = validDeckIds(opts.deckIds) || savedDeckIds();
  state.player.deck = shuffle(state, customDeck || STARTER_DECK);
  state.enemy.deck = shuffle(state, captainDeck(captain.id));
  if (customDeck) log(state, "🂠 Your Deck Builder deck sails with you.");
  drawCards(state, "player", START_HAND);
  drawCards(state, "enemy", START_HAND);
  log(state, `Duel vs ${captain.name}, ${captain.title}. Tide: ${ELEMENTS[tideElement(state)].label}.`);
  log(state, `“${captain.quote}”`);
  return state;
}

// Elements currently surging for a side: 3+ cards of that element
// spread anywhere across its three lanes. Returns element keys.
export function surgeElements(state, side) {
  if (!state || !state[side] || !Array.isArray(state[side].lanes)) return [];
  const counts = {};
  for (const laneCards of state[side].lanes) {
    for (const entry of laneCards || []) {
      const card = CARD_BY_ID[entry.cardId];
      if (card) counts[card.element] = (counts[card.element] || 0) + 1;
    }
  }
  return ELEMENT_ORDER.filter((el) => (counts[el] || 0) >= SURGE_THRESHOLD);
}

// Flat +3 for a lane that holds at least one surging-element card
// (never stacks past +3, however many elements are surging).
export function surgeBonus(state, side, lane) {
  if (!state || !state[side] || !Array.isArray(state[side].lanes)) return 0;
  if (!Number.isInteger(lane) || lane < 0 || lane >= LANES) return 0;
  const surging = surgeElements(state, side);
  if (!surging.length) return 0;
  const holds = (state[side].lanes[lane] || []).some((entry) => {
    const card = CARD_BY_ID[entry.cardId];
    return card && surging.includes(card.element);
  });
  return holds ? SURGE_BONUS : 0;
}

// ---- Relik Dalam keywords ----
// RANTAI: +2 per Rantai relic while 2+ Rantai share a lane.
// GEMA:   +weakest other own relic's power in the lane, capped at +4.
// KORBAN: on play (see applyAbility) — destroys your weakest other
//         relic anywhere and permanently gains its power +1.
// SURUT:  +4 at "low water" — while the tide element is the one that
//         beats this relic's element (the opposite of its +2 high tide).
export const RANTAI_BONUS = 2;
export const GEMA_CAP = 4;
export const SURUT_BONUS = 4;
// ---- Badai & Layar keywords ----
// BADAI: on play (see applyAbility) — lightning strikes the strongest
// rival relic in its lane for BADAI_STRIKE power; an empty lane means
// the rival hero takes 1 instead, so it is never a dead play.
// LAYAR: +LAYAR_BONUS power per adjacent lane holding your relic
// (max +2 in the middle lane) — rewards spreading across the board.
export const BADAI_STRIKE = 2;
export const LAYAR_BONUS = 1;
const KEYWORD_KEYS = ["rantai", "gema", "korban", "surut", "badai", "layar"];

export function keywordOf(card) {
  if (!card) return null;
  if (KEYWORD_KEYS.includes(card.keyword)) return card.keyword;
  if (KEYWORD_KEYS.includes(card.ability)) return card.ability;
  return null;
}

// Dynamic keyword bonus of one lane entry (Korban is permanent power,
// applied on play, so it contributes 0 here).
export function keywordBonus(state, side, lane, entry) {
  if (!state || !state[side] || !Array.isArray(state[side].lanes) || !entry) return 0;
  const entries = state[side].lanes[lane] || [];
  const card = CARD_BY_ID[entry.cardId];
  const keyword = keywordOf(card);
  if (!keyword) return 0;
  if (keyword === "rantai") {
    const chained = entries.filter((e) => keywordOf(CARD_BY_ID[e.cardId]) === "rantai").length;
    return chained >= 2 ? RANTAI_BONUS : 0;
  }
  if (keyword === "gema") {
    const others = entries.filter((e) => e !== entry);
    if (!others.length) return 0;
    return Math.min(GEMA_CAP, Math.min(...others.map((e) => e.power)));
  }
  if (keyword === "surut") {
    const tide = tideElement(state);
    return ELEMENTS[tide] && ELEMENTS[tide].beats === card.element ? SURUT_BONUS : 0;
  }
  if (keyword === "layar") {
    // Sails catch wind from neighbouring lanes: +1 per adjacent lane
    // that holds at least one of your relics (edge lanes max +1).
    let bonus = 0;
    for (const adj of [lane - 1, lane + 1]) {
      if (adj >= 0 && adj < LANES && (state[side].lanes[adj] || []).length) bonus += LAYAR_BONUS;
    }
    return bonus;
  }
  return 0; // badai/korban resolve on play, not as standing power
}

// Effective power of one lane: printed (decayed) power + tide bonus (+2
// for cards matching the current tide) + beats bonus (+1 when a card's
// element beats the strongest rival card's element in that lane) +
// Archipelago Surge (+3, see above) + Relik Dalam keyword bonuses +
// the Tide Captain hero passive for the player's Ombak cards.
export function lanePower(state, side, lane) {
  if (!state || !state[side] || !Array.isArray(state[side].lanes)) return 0;
  if (!Number.isInteger(lane) || lane < 0 || lane >= LANES) return 0;
  const rival = side === "player" ? "enemy" : "player";
  const tide = tideElement(state);
  const rivalCards = (state[rival] && state[rival].lanes[lane]) || [];
  let strongestRival = null;
  for (const entry of rivalCards) {
    if (!strongestRival || entry.power > strongestRival.power) strongestRival = entry;
  }
  const rivalElement = strongestRival ? (CARD_BY_ID[strongestRival.cardId] || {}).element : null;

  let total = 0;
  for (const entry of state[side].lanes[lane]) {
    const card = CARD_BY_ID[entry.cardId];
    if (!card) continue;
    total += entry.power;
    if (card.element === tide) total += 2;
    if (rivalElement && ELEMENTS[card.element] && ELEMENTS[card.element].beats === rivalElement) total += 1;
    if (side === "player" && state.heroId === "nakhoda" && card.element === "ombak") total += 1;
    total += keywordBonus(state, side, lane, entry);
  }
  return total + surgeBonus(state, side, lane);
}

function applyAbility(state, side, card, lane, playedUid) {
  const me = state[side];
  const rivalSide = side === "player" ? "enemy" : "player";
  const rival = state[rivalSide];
  const who = side === "player" ? "You" : "Rival";
  switch (card.ability) {
    case "surge":
      me.energy = Math.min(9, me.energy + 1);
      log(state, `${who} gain +1 energy (Surge).`);
      break;
    case "shield":
      me.shield = Math.min(9, me.shield + 3);
      log(state, `${who} gain 3 shield.`);
      break;
    case "pierce": {
      const bonus = side === "player" && state.heroId === "empu" && card.element === "api" ? 1 : 0;
      rival.hp -= 2 + bonus;
      log(state, `${who} pierce for ${2 + bonus} direct damage.`);
      break;
    }
    case "heal": {
      const bonus = side === "player" && state.heroId === "juru-taman" ? 2 : 0;
      me.hp = Math.min(me.maxHp, me.hp + 3 + bonus);
      log(state, `${who} restore ${3 + bonus} HP.`);
      break;
    }
    case "storm": {
      state.tideIndex = (state.tideIndex + 1) % 4;
      // Strike the weakest non-empty rival lane: its strongest card -1.
      let target = -1, weakest = Infinity;
      for (let lane = 0; lane < LANES; lane++) {
        if (rival.lanes[lane].length && lanePower(state, rivalSide, lane) < weakest) {
          weakest = lanePower(state, rivalSide, lane);
          target = lane;
        }
      }
      if (target >= 0) {
        const victim = rival.lanes[target].reduce((a, b) => (b.power > a.power ? b : a));
        victim.power -= 1;
        if (victim.power <= 0) rival.lanes[target] = rival.lanes[target].filter((c) => c.uid !== victim.uid);
        log(state, `Storm spins the tide to ${ELEMENTS[tideElement(state)].label} and batters lane ${target + 1}.`);
      } else {
        log(state, `Storm spins the tide to ${ELEMENTS[tideElement(state)].label}.`);
      }
      break;
    }
    case "draw":
      drawCards(state, side, 1);
      log(state, `${who} draw a card.`);
      break;
    case "korban": {
      // Sacrifice your weakest OTHER relic anywhere on your board;
      // this relic permanently gains its power +1.
      let victim = null, victimLane = -1;
      for (let l = 0; l < LANES; l++) {
        for (const entry of me.lanes[l]) {
          if (String(entry.uid) === String(playedUid)) continue;
          if (!victim || entry.power < victim.power) { victim = entry; victimLane = l; }
        }
      }
      const self = (me.lanes[lane] || []).find((e) => String(e.uid) === String(playedUid));
      if (victim && self) {
        const victimCard = CARD_BY_ID[victim.cardId];
        me.lanes[victimLane] = me.lanes[victimLane].filter((e) => e.uid !== victim.uid);
        self.power += victim.power + 1;
        log(state, `🕯️ Korban! ${who} sacrifice ${victimCard ? victimCard.name : "a relic"} (lane ${victimLane + 1}) — ${card.name} grows to ${self.power} power.`);
      } else {
        log(state, `🕯️ Korban finds no offering — ${card.name} stands alone.`);
      }
      break;
    }
    case "rantai": {
      const chained = (me.lanes[lane] || []).filter((e) => keywordOf(CARD_BY_ID[e.cardId]) === "rantai").length;
      log(state, chained >= 2
        ? `⛓️ Rantai linked in lane ${lane + 1} — each Rantai relic gains +${RANTAI_BONUS} power.`
        : `⛓️ Rantai waits for a partner in lane ${lane + 1}.`);
      break;
    }
    case "gema": {
      const self = (me.lanes[lane] || []).find((e) => String(e.uid) === String(playedUid));
      const bonus = self ? keywordBonus(state, side, lane, self) : 0;
      log(state, bonus > 0
        ? `🫧 Gema echoes the weakest relic in lane ${lane + 1} for +${bonus} power.`
        : `🫧 Gema hears only silence in lane ${lane + 1} — it needs a lane-mate.`);
      break;
    }
    case "surut": {
      const self = (me.lanes[lane] || []).find((e) => String(e.uid) === String(playedUid));
      const bonus = self ? keywordBonus(state, side, lane, self) : 0;
      log(state, bonus > 0
        ? `🦀 Surut! Low water — ${card.name} gains +${bonus} power.`
        : `🦀 ${card.name} waits for low water (tide: ${ELEMENTS[tideElement(state)].label}).`);
      break;
    }
    case "badai": {
      // Monsoon lightning: crack the strongest rival relic in this
      // lane; with nobody to strike, the bolt finds the rival hero.
      const targets = rival.lanes[lane] || [];
      if (targets.length) {
        const victim = targets.reduce((a, b) => (b.power > a.power ? b : a));
        const victimCard = CARD_BY_ID[victim.cardId];
        victim.power -= BADAI_STRIKE;
        if (victim.power <= 0) {
          rival.lanes[lane] = targets.filter((c) => c.uid !== victim.uid);
          log(state, `⛈️ Badai! Lightning from ${card.name} shatters ${victimCard ? victimCard.name : "a relic"} in lane ${lane + 1}.`);
        } else {
          log(state, `⛈️ Badai! Lightning from ${card.name} strikes ${victimCard ? victimCard.name : "a relic"} in lane ${lane + 1} for ${BADAI_STRIKE}.`);
        }
      } else {
        rival.hp -= 1;
        log(state, `⛈️ Badai! No relic in lane ${lane + 1} — lightning from ${card.name} hits ${rivalSide === "player" ? "your" : "the rival"} hero for 1.`);
      }
      break;
    }
    case "layar": {
      const self = (me.lanes[lane] || []).find((e) => String(e.uid) === String(playedUid));
      const bonus = self ? keywordBonus(state, side, lane, self) : 0;
      log(state, bonus > 0
        ? `⛵ Layar catches the wind — ${card.name} gains +${bonus} power from neighbouring lanes.`
        : `⛵ ${card.name} waits for wind — hold a neighbouring lane to fill its sail.`);
      break;
    }
    default:
      break; // "none": pure lane power
  }
}

export function playCard(state, side, uid, lane) {
  if (!state || state.phase !== "play") return { ok: false, error: "The match is over." };
  if (side !== "player" && side !== "enemy") return { ok: false, error: "Unknown side." };
  if (state.activeSide !== side) return { ok: false, error: "It is not your turn." };
  if (!Number.isInteger(lane) || lane < 0 || lane >= LANES) return { ok: false, error: "Pick a lane 1-3." };
  const me = state[side];
  // Uids cross the DOM as strings (dataset), so compare type-insensitively.
  const index = me.hand.findIndex((h) => String(h.uid) === String(uid));
  if (index < 0) return { ok: false, error: "That card is not in hand." };
  const card = CARD_BY_ID[me.hand[index].cardId];
  if (!card) return { ok: false, error: "Unknown card." };
  if (card.cost > me.energy) return { ok: false, error: `Need ${card.cost} energy.` };
  if (me.lanes[lane].length >= LANE_CAPACITY) return { ok: false, error: "That lane is full." };

  me.energy -= card.cost;
  const playedUid = me.hand[index].uid;
  me.hand.splice(index, 1);
  const surgingBefore = surgeElements(state, side).includes(card.element);
  me.lanes[lane].push({ uid: playedUid, cardId: card.id, power: card.power });
  log(state, `${side === "player" ? "You play" : "Rival plays"} ${card.glyph} ${card.name} to lane ${lane + 1}.`);
  if (!surgingBefore && surgeElements(state, side).includes(card.element)) {
    const el = ELEMENTS[card.element];
    log(state, `🌊 Archipelago Surge! ${side === "player" ? "Your" : "Rival"} ${el.glyph} ${el.label} relics resonate — lanes holding ${el.label.split(" ")[0]} gain +${SURGE_BONUS} power.`);
  }
  applyAbility(state, side, card, lane, playedUid);
  checkWinner(state);
  return { ok: true };
}

function resolveCombat(state) {
  for (let lane = 0; lane < LANES; lane++) {
    const p = lanePower(state, "player", lane);
    const e = lanePower(state, "enemy", lane);
    const surgeNote = [
      surgeBonus(state, "player", lane) ? `your Surge +${SURGE_BONUS}` : "",
      surgeBonus(state, "enemy", lane) ? `rival Surge +${SURGE_BONUS}` : "",
    ].filter(Boolean).join(", ");
    if (p === e) {
      if (p > 0) log(state, `Lane ${lane + 1}: ${p} vs ${e}${surgeNote ? ` (${surgeNote})` : ""} — locked.`);
      continue;
    }
    const loserSide = p > e ? "enemy" : "player";
    const loser = state[loserSide];
    let damage = Math.abs(p - e);
    const absorbed = Math.min(loser.shield, damage);
    loser.shield -= absorbed;
    damage -= absorbed;
    loser.hp -= damage;
    log(state, `Lane ${lane + 1}: ${p} vs ${e}${surgeNote ? ` (${surgeNote})` : ""} — ${loserSide === "player" ? "you take" : "rival takes"} ${damage} damage${absorbed ? ` (${absorbed} shielded)` : ""}.`);
    // Lanes resolve left to right; a knockout ends combat immediately,
    // so later lanes cannot turn a clean win into a mutual draw.
    checkWinner(state);
    if (state.phase === "over") return;
  }
  // Lane cards weather the clash: -1 power each combat, destroyed at 0.
  for (const side of ["player", "enemy"]) {
    for (let lane = 0; lane < LANES; lane++) {
      for (const entry of state[side].lanes[lane]) entry.power -= 1;
      state[side].lanes[lane] = state[side].lanes[lane].filter((c) => c.power > 0);
    }
  }
  checkWinner(state);
}

export function endTurn(state) {
  if (!state || state.phase !== "play") return { ok: false, error: "The match is over." };
  if (state.activeSide === "player") {
    state.activeSide = "enemy";
    state.enemy.maxEnergy = Math.min(MAX_ENERGY, START_ENERGY + state.turn - 1);
    state.enemy.energy = state.enemy.maxEnergy;
    // No bonus draw on round 1 — both sides open with the same 5 cards;
    // from round 2 on, each side draws 1 at the start of its turn.
    if (state.turn > 1) drawCards(state, "enemy", 1);
    checkWinner(state);
    return { ok: true };
  }
  // Enemy finished: combat, tide rotation, next round for the player.
  resolveCombat(state);
  if (state.phase === "over") return { ok: true };
  state.turn += 1;
  state.tideIndex = (state.tideIndex + 1) % 4;
  state.activeSide = "player";
  const grown = Math.min(MAX_ENERGY, START_ENERGY + state.turn - 1);
  state.player.maxEnergy = grown;
  state.enemy.maxEnergy = grown;
  state.player.energy = grown;
  log(state, `— Round ${state.turn}. Tide: ${ELEMENTS[tideElement(state)].label}. Energy ${grown}. —`);
  drawCards(state, "player", 1);
  checkWinner(state);
  return { ok: true };
}

// Score one hypothetical AI play. Higher is better for the enemy.
function scorePlay(state, card, lane) {
  const tide = tideElement(state);
  let score = card.power;
  if (card.element === tide) score += 2;
  const rivalLane = state.player.lanes[lane];
  if (rivalLane.length) {
    const strongest = rivalLane.reduce((a, b) => (b.power > a.power ? b : a));
    const rivalCard = CARD_BY_ID[strongest.cardId];
    if (rivalCard && ELEMENTS[card.element].beats === rivalCard.element) score += 1;
  }
  const abilityValue = { surge: 1.2, shield: 1.4, pierce: 2.2, heal: state.enemy.hp <= state.enemy.maxHp - 3 ? 1.8 : 0.4, storm: 1.6, draw: 1.5, none: 0 };
  score += abilityValue[card.ability] || 0;
  // Relik Dalam keyword awareness, mirroring lanePower's bonuses so
  // captains chain, echo, sacrifice and time the ebb like a player.
  const keyword = keywordOf(card);
  const ownLane = state.enemy.lanes[lane];
  if (keyword === "rantai") {
    const partners = ownLane.filter((e) => keywordOf(CARD_BY_ID[e.cardId]) === "rantai").length;
    score += partners >= 1 ? RANTAI_BONUS * 2 : 0.4; // lights up both relics
  } else if (keyword === "gema") {
    score += ownLane.length ? Math.min(GEMA_CAP, Math.min(...ownLane.map((e) => e.power))) : -0.8;
  } else if (keyword === "korban") {
    const board = state.enemy.lanes.flat();
    // Converts the weakest relic (often decayed to 1) into +1 net and
    // concentrates power; pointless with an empty board.
    score += board.length ? 1.6 : -1.2;
  } else if (keyword === "surut") {
    score += ELEMENTS[tide] && ELEMENTS[tide].beats === card.element ? SURUT_BONUS : 0.2;
  } else if (keyword === "badai") {
    // Lightning value: removing 2 rival power (or a whole relic)
    // swings the lane twice over; an empty lane still pings the hero.
    const targets = state.player.lanes[lane];
    if (targets.length) {
      const strongest = Math.max(...targets.map((e) => e.power));
      score += Math.min(BADAI_STRIKE, strongest) * 1.4 + (strongest <= BADAI_STRIKE ? 1.2 : 0);
    } else {
      score += 1.1; // 1 direct damage, and claims an open lane
    }
  } else if (keyword === "layar") {
    // Sails want neighbours: value the standing bonus it would get.
    let neighbours = 0;
    for (const adj of [lane - 1, lane + 1]) {
      if (adj >= 0 && adj < LANES && state.enemy.lanes[adj].length) neighbours += 1;
    }
    score += neighbours * LAYAR_BONUS * 1.3;
  }
  // Archipelago Surge awareness: completing a 3-of-an-element board is
  // worth the +3 it switches on; extending a surge into a fresh lane
  // switches +3 on there too. (The bonus itself is symmetric — the
  // player gets exactly the same combo.)
  const boardCount = state.enemy.lanes.flat()
    .filter((entry) => (CARD_BY_ID[entry.cardId] || {}).element === card.element).length;
  if (boardCount === SURGE_THRESHOLD - 1) score += SURGE_BONUS;
  else if (boardCount >= SURGE_THRESHOLD && surgeBonus(state, "enemy", lane) === 0) score += SURGE_BONUS - 0.5;
  else if (boardCount === SURGE_THRESHOLD - 2) score += 0.7; // set up the combo
  // Prefer flipping a lane we are losing, and finishing a lane we lead.
  const diff = lanePower(state, "enemy", lane) - lanePower(state, "player", lane);
  if (diff < 0 && diff + score > 0) score += 2.5;       // swing the lane
  if (diff >= 0) score += 0.6;                          // press the lead
  if (card.ability === "pierce" && state.player.hp <= 2) score += 10; // lethal
  score -= card.cost * 0.55;                            // efficiency
  if (state.enemy.lanes[lane].length >= LANE_CAPACITY) score = -Infinity;
  return score;
}

export function aiTakeTurn(state) {
  if (!state || state.phase !== "play") return { ok: false, error: "The match is over." };
  if (state.activeSide !== "enemy") return { ok: false, error: "Not the rival's turn." };
  const played = [];
  // Easy captains sometimes hesitate; hard captains always take the best.
  const hesitation = state.difficulty === "easy" ? 0.35 : state.difficulty === "normal" ? 0.1 : 0;
  for (let guard = 0; guard < 12; guard++) {
    if (state.phase !== "play") break;
    const options = [];
    for (const held of state.enemy.hand) {
      const card = CARD_BY_ID[held.cardId];
      if (!card || card.cost > state.enemy.energy) continue;
      for (let lane = 0; lane < LANES; lane++) {
        options.push({ uid: held.uid, card, lane, score: scorePlay(state, card, lane) });
      }
    }
    const viable = options.filter((o) => Number.isFinite(o.score)).sort((a, b) => b.score - a.score);
    if (!viable.length || viable[0].score <= 0.2) break;
    if (rand(state) < hesitation && viable.length > 1) {
      // Sub-optimal pick keeps easy/normal captains beatable.
      const pick = viable[Math.min(viable.length - 1, 1 + Math.floor(rand(state) * 3))];
      if (pick.score <= 0.2) break;
      const res = playCard(state, "enemy", pick.uid, pick.lane);
      if (!res.ok) break;
      played.push(pick.card.id);
      continue;
    }
    const best = viable[0];
    const res = playCard(state, "enemy", best.uid, best.lane);
    if (!res.ok) break;
    played.push(best.card.id);
  }
  if (state.phase === "play") endTurn(state); // combat + next round
  return { ok: true, played };
}

// ---- Rival Intent telegraph ----
// What the captain is *likely* to open with next turn, read from the
// same scorePlay brain aiTakeTurn uses — so the telegraph is honest:
// it is the AI's current best play, re-evaluated as the board changes.
// Pure and read-only: no mutation, no RNG stream consumed, so showing
// intent can never change the duel it describes. The exact card stays
// hidden (lane + element + threat only); easy/normal captains may
// hesitate into a sub-optimal pick, and from round 2 they draw a card
// the telegraph cannot see — `confidence` says how much to trust it.
// Returns null when there is nothing to telegraph (not your turn,
// match over, versus), or { kind: "hold", ... } when the captain has
// no worthwhile play with next turn's energy.
export function rivalIntent(state) {
  if (!state || state.phase !== "play" || state.activeSide !== "player") return null;
  if (!state.enemy || !state.player || !Array.isArray(state.enemy.hand)) return null;
  const turn = Number.isInteger(state.turn) && state.turn > 0 ? state.turn : 1;
  // Energy the captain will actually have when their turn starts
  // (mirrors the refill in endTurn's player -> enemy hand-over).
  const energy = Math.min(MAX_ENERGY, START_ENERGY + turn - 1);
  const confidence = state.difficulty === "hard" ? "certain"
    : state.difficulty === "easy" ? "uncertain" : "likely";

  let best = null;
  for (const held of state.enemy.hand) {
    const card = CARD_BY_ID[held.cardId];
    if (!card || card.cost > energy) continue;
    for (let lane = 0; lane < LANES; lane++) {
      if ((state.enemy.lanes[lane] || []).length >= LANE_CAPACITY) continue;
      const score = scorePlay(state, card, lane);
      if (Number.isFinite(score) && (!best || score > best.score)) {
        best = { card, lane, score };
      }
    }
  }
  if (!best || best.score <= 0.2) {
    return { kind: "hold", lane: -1, element: null, cost: 0, threat: 0,
      swing: 0, flipsLane: false, lethal: false, energy, confidence };
  }

  const { card, lane } = best;
  const diffNow = lanePower(state, "enemy", lane) - lanePower(state, "player", lane);
  // Projected lane diff after the play: printed power + tide/beats
  // bonuses + keyword standing bonus + a Surge the play would switch on.
  let contribution = card.power;
  if (card.element === tideElement(state)) contribution += 2;
  const rivalCards = state.player.lanes[lane] || [];
  if (rivalCards.length) {
    const strongest = rivalCards.reduce((a, b) => (b.power > a.power ? b : a));
    const rivalCard = CARD_BY_ID[strongest.cardId];
    if (rivalCard && ELEMENTS[card.element].beats === rivalCard.element) contribution += 1;
  }
  const keyword = keywordOf(card);
  if (keyword === "layar") {
    for (const adj of [lane - 1, lane + 1]) {
      if (adj >= 0 && adj < LANES && (state.enemy.lanes[adj] || []).length) contribution += LAYAR_BONUS;
    }
  } else if (keyword === "surut" && ELEMENTS[tideElement(state)].beats === card.element) {
    contribution += SURUT_BONUS;
  } else if (keyword === "rantai"
    && (state.enemy.lanes[lane] || []).some((e) => keywordOf(CARD_BY_ID[e.cardId]) === "rantai")) {
    contribution += RANTAI_BONUS * 2; // lights up both Rantai relics
  }
  const boardCount = state.enemy.lanes.flat()
    .filter((entry) => (CARD_BY_ID[entry.cardId] || {}).element === card.element).length;
  if (boardCount === SURGE_THRESHOLD - 1) contribution += SURGE_BONUS;
  const swing = diffNow + contribution;

  const kind = card.ability === "pierce" ? "pierce"
    : card.ability === "shield" || card.ability === "heal" ? "guard"
    : card.ability === "surge" || card.ability === "draw" ? "tempo"
    : keyword === "badai" || card.ability === "storm" ? "storm"
    : "strike";
  const directDamage = card.ability === "pierce" ? 2
    : keyword === "badai" && !rivalCards.length ? 1 : 0;
  const lethal = directDamage >= state.player.hp
    || (swing > 0 && swing - (state.player.shield || 0) >= state.player.hp);

  return {
    kind,
    lane,
    element: card.element,
    cost: card.cost,
    threat: contribution,
    swing,
    flipsLane: diffNow <= 0 && swing > 0,
    lethal,
    energy,
    confidence,
  };
}
