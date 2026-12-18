// ARUS v6 — MONSOON SEASON (Musim Badai): a 7-day storm run.
//
// Seven duels, one per day of a rising monsoon. Each day's weather
// rewrites a rule of the duel (Ombak +2, Api -1, heavy relics
// discounted, a flooded lane, round-start lightning), winning a day
// offers a passive relic pick of 1-from-3, and Day 7 is the boss:
// Raja Badai, the Storm King. HP carries between days; lose once
// and the season ends.
//
// Duels run on the real engine (createMatch / playCard / endTurn /
// lanePower from engine.js). Weather is "baked in" at the moment a
// relic is played (its printed power is adjusted, shown as a 🌩
// delta badge), which keeps lanePower/combat honest for both sides.
// The rival plays through a small weather-aware greedy loop here
// instead of aiTakeTurn, precisely so enemy plays get the same
// weather adjustment as the player's — aiTakeTurn resolves combat
// atomically, leaving no seam to apply weather to its plays.
//
// Entry: title-screen mode card (app.js) -> window.ARUS_MONSOON.open()
// Screenshot staging: ?shot=monsoon (mid-run relic pick, Day 4).
// Staging never reads or writes the real save.

import { createMatch, playCard, endTurn, lanePower, tideElement, mulberry32, validDeckIds, SAVED_DECK_KEY } from "./engine.js";
import { CARD_BY_ID, ELEMENTS } from "./data.js";

/* ================= pure run logic (unit-tested) ================= */

export const MONSOON_RUN_KEY = "arus_monsoon_run_v6";
export const MONSOON_STAT_KEY = "arus_monsoon_stats_v6";
export const RUN_MAX_HP = 32;
export const WIN_MEND = 3; // HP mended after each won day

// Weather per day. elementDelta applies to BOTH sides on play;
// discount applies to both sides; floodedLane caps BOTH sides.
export const STAGES = [
  // Balance note (300-season greedy sim): Day 1's Ombak +2 must NOT
  // face the Ombak-mono captain deck — that was a 5% win-rate wall.
  // Rimba's Grove deck rides the first rain instead, and Pesisir
  // (harbour trickster) owns the flooded reef on Day 3.
  { day: 1, name: "First Rain", idName: "Hujan Pertama", glyph: "🌦️",
    foe: "Captain Rimba", captainId: "kapten-rimba", difficulty: "easy", enemyHp: 24,
    weather: "🌊 Ombak relics enter with +2 power",
    elementDelta: { ombak: 2 } },
  { day: 2, name: "Trade Winds", idName: "Angin Pasat", glyph: "🌬️",
    foe: "Captain Bara", captainId: "kapten-bara", difficulty: "normal", enemyHp: 27,
    weather: "⚡ Heavy relics (cost 4+) cost 1 less",
    discountMinCost: 4, discount: 1 },
  { day: 3, name: "The Flooded Reef", idName: "Karang Banjir", glyph: "🌊",
    foe: "Captain Pesisir", captainId: "kapten-pesisir", difficulty: "normal", enemyHp: 29,
    weather: "🪸 Middle lane is FLOODED — holds only 2 relics per side",
    floodedLane: 1, floodCap: 2 },
  { day: 4, name: "Embers Drown", idName: "Bara Tenggelam", glyph: "🌧️",
    foe: "Captain Bara, soaked", captainId: "kapten-bara", difficulty: "normal", enemyHp: 31,
    weather: "🔥 Api relics enter with −1 power (min 1) · 🌊 Ombak +1",
    elementDelta: { api: -1, ombak: 1 } },
  { day: 5, name: "Chain Lightning", idName: "Petir Beruntun", glyph: "⚡",
    foe: "Captain Candi", captainId: "kapten-candi", difficulty: "hard", enemyHp: 33,
    weather: "⚡ Each round opens with lightning: strongest relic on EACH side −1 power",
    roundLightning: "both" },
  { day: 6, name: "The Great Swell", idName: "Ombak Pasang", glyph: "🌀",
    foe: "Ratu Arus", captainId: "ratu-arus", difficulty: "hard", enemyHp: 36,
    weather: "🌊 Ombak +2 · 🔥 Api −1 · ⚡ cost 4+ relics cost 1 less",
    elementDelta: { ombak: 2, api: -1 }, discountMinCost: 4, discount: 1 },
  { day: 7, name: "RAJA BADAI", idName: "Raja Badai · The Storm King", glyph: "👑",
    foe: "Raja Badai, the Storm King", captainId: "ratu-arus", difficulty: "hard", enemyHp: 46,
    weather: "👑 BOSS — 🌊 Ombak +2 · 🔥 Api −1 · 🪸 middle lane flooded (cap 2) · ⚡ his lightning strikes YOUR strongest relic each round · starts with 6 shield",
    elementDelta: { ombak: 2, api: -1 }, floodedLane: 1, floodCap: 2,
    roundLightning: "player", bossShield: 6, boss: true },
];

// Passive relics, picked 1-from-3 after each won day (Days 1-6).
export const RELICS = [
  { id: "storm-lantern", glyph: "🏮", name: "Storm Lantern", text: "Start every duel with 4 shield." },
  { id: "rain-drum", glyph: "🥁", name: "Rain Drum", text: "Start every duel by drawing 1 extra card." },
  { id: "tide-compass", glyph: "🧭", name: "Tide Compass", text: "+1 energy on your first turn of every duel." },
  { id: "coral-anchor", glyph: "⚓", name: "Coral Anchor", text: "Your 🌊 Ombak relics enter with +1 power." },
  { id: "ember-brazier", glyph: "🔥", name: "Ember Brazier", text: "Your 🔥 Api relics enter with +1 power — rain cannot drown them." },
  { id: "grove-canopy", glyph: "🌴", name: "Stormbreak Canopy", text: "Mend 2 HP at the start of each of your rounds." },
  { id: "stone-keel", glyph: "🪨", name: "Stone Keel", text: "The first relic you play each duel enters with +3 power." },
  { id: "gale-sail", glyph: "⛵", name: "Gale Sail", text: "Your ⛈️ Badai and ⛵ Layar relics cost 1 less." },
  { id: "monsoon-heart", glyph: "💙", name: "Monsoon Heart", text: "+8 max HP for the run, and mend 8 HP now." },
];
export const RELIC_BY_ID = Object.fromEntries(RELICS.map((r) => [r.id, r]));

// Default Monsoon deck (used only when no legal Deck Builder deck is
// saved): the six Musim Badai relics ride along with starter staples.
export const MONSOON_DECK = [
  "petir-selat", "layar-badai", "bara-hujan", "kanopi-badai", "mercusuar-badai", "penari-hujan",
  "perahu-kertas", "rantai-jala", "penyu-tua", "ombak-besar",
  "kembang-api", "badai-petir-gunung", "daun-pisang", "rantai-akar", "beringin-raksasa",
  "batu-sungai", "surut-pantai-batu", "layar-jung-banda", "keris-berapi", "naga-batu",
];

export function newRun(seed) {
  const s = Number.isFinite(seed) ? Math.floor(seed) : Math.floor(Math.random() * 1e9);
  return { v: 6, seed: s, day: 0, hp: RUN_MAX_HP, maxHp: RUN_MAX_HP, relics: [], phase: "map", choices: [] };
}

// Validate anything read from storage; corrupt saves become null
// (fresh run) instead of crashing or smuggling impossible state.
export function sanitizeRun(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  if (!Number.isFinite(raw.seed)) return null;
  const day = Math.trunc(raw.day);
  if (!Number.isInteger(day) || day < 0 || day > STAGES.length) return null;
  // Legit max HP is 32, or 40 with the Monsoon Heart: cap there so a
  // hand-edited save cannot smuggle a 60-HP season.
  const maxHp = Number.isFinite(raw.maxHp) ? Math.min(40, Math.max(10, Math.trunc(raw.maxHp))) : RUN_MAX_HP;
  const relics = Array.isArray(raw.relics)
    ? [...new Set(raw.relics.filter((id) => RELIC_BY_ID[id]))].slice(0, 6) : [];
  let phase = ["map", "reward", "won", "lost"].includes(raw.phase) ? raw.phase : "map";
  const choices = Array.isArray(raw.choices)
    ? [...new Set(raw.choices.filter((id) => RELIC_BY_ID[id] && !relics.includes(id)))].slice(0, 3) : [];
  // Phase/day must agree with a real season: day 7 only exists after
  // the boss falls (won — never a replayable boss), a win before day 7
  // is impossible, and a reward pick only follows a cleared day 1-6
  // with fewer than 6 relics already owned. Anything else is corrupt
  // and falls back to the map (or the honest end screen).
  if (day >= STAGES.length) phase = "won";
  else if (phase === "won") phase = "map";
  else if (phase === "reward" && (choices.length !== 3 || day < 1 || relics.length >= 6)) phase = "map";
  const hp = Number.isFinite(raw.hp)
    ? Math.min(maxHp, Math.max(phase === "lost" ? 0 : 1, Math.trunc(raw.hp))) : maxHp;
  return { v: 6, seed: Math.floor(raw.seed), day, hp, maxHp, relics, phase, choices: phase === "reward" ? choices : [] };
}

export function sanitizeStats(raw) {
  const s = { runs: 0, wins: 0, bestDay: 0 };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return s;
  for (const k of ["runs", "wins", "bestDay"]) {
    if (Number.isFinite(raw[k])) s[k] = Math.max(0, Math.trunc(raw[k]));
  }
  s.bestDay = Math.min(STAGES.length, s.bestDay);
  s.wins = Math.min(s.wins, s.runs);
  return s;
}

// Deterministic 1-from-3 offer for the reward after clearing `day`
// (0-based). Same run seed + day always offers the same three, so
// closing the tab mid-pick can never reroll the reward.
export function relicChoices(seed, day, owned) {
  const have = new Set(Array.isArray(owned) ? owned : []);
  const pool = RELICS.map((r) => r.id).filter((id) => !have.has(id));
  const rng = mulberry32((Math.floor(seed) || 1) + (day + 1) * 7919);
  const out = [];
  while (out.length < Math.min(3, pool.length)) {
    const pick = pool[Math.floor(rng() * pool.length)];
    if (!out.includes(pick)) out.push(pick);
  }
  return out;
}

// Energy actually charged for a card under today's weather + relics.
export function effectiveCost(card, stage, relicIds, side) {
  if (!card) return 0;
  let cost = card.cost;
  if (stage && stage.discount && card.cost >= (stage.discountMinCost || 99)) cost -= stage.discount;
  if (side === "player" && Array.isArray(relicIds) && relicIds.includes("gale-sail")
      && (card.keyword === "badai" || card.keyword === "layar" || card.ability === "badai" || card.ability === "layar")) {
    cost -= 1;
  }
  return Math.max(Math.min(1, card.cost), cost);
}

// Power adjustment baked into a relic as it enters a lane.
export function entryDelta(card, stage, relicIds, side) {
  if (!card) return 0;
  let delta = (stage && stage.elementDelta && stage.elementDelta[card.element]) || 0;
  if (side === "player" && Array.isArray(relicIds)) {
    if (card.element === "ombak" && relicIds.includes("coral-anchor")) delta += 1;
    if (card.element === "api" && relicIds.includes("ember-brazier")) delta += 1;
  }
  return delta;
}

export function laneCap(stage, lane) {
  return stage && stage.floodedLane === lane ? (stage.floodCap || 2) : 4;
}

// Apply a picked relic to the run (pure: returns a new run object).
// An unknown, duplicate, or unoffered pick changes nothing — in
// particular it must never clear a live reward's choices, which
// would strand the player on an empty pick screen.
export function applyRelic(run, relicId) {
  const offered = Array.isArray(run.choices) ? run.choices : [];
  const next = { ...run, relics: [...(run.relics || [])], choices: [...offered] };
  if (!RELIC_BY_ID[relicId] || next.relics.includes(relicId) || next.relics.length >= 6) return next;
  if (offered.length && !offered.includes(relicId)) return next;
  next.relics.push(relicId);
  next.choices = [];
  if (relicId === "monsoon-heart") {
    next.maxHp = Math.min(40, next.maxHp + 8);
    next.hp = Math.min(next.maxHp, next.hp + 8);
  }
  next.phase = "map";
  return next;
}

/* ================= browser layer ================= */

const LANE_NAMES = ["⚓ Harbor", "🪸 Reef", "🗼 Lighthouse"];
let root = null;
let run = null;
let stats = { runs: 0, wins: 0, bestDay: 0 };
let view = "map"; // map | duel | reward | end
let match = null;
let selectedUid = null;
let flash = "";
let shotStaged = false;
let duelFlags = { firstPlayed: false };

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}
function load(key) {
  try { return JSON.parse(window.localStorage.getItem(key)); } catch { return null; }
}
function save() {
  if (shotStaged) return; // screenshot staging must never touch a real save
  try {
    if (run) window.localStorage.setItem(MONSOON_RUN_KEY, JSON.stringify(run));
    else window.localStorage.removeItem(MONSOON_RUN_KEY);
    window.localStorage.setItem(MONSOON_STAT_KEY, JSON.stringify(stats));
  } catch { /* storage unavailable: the run continues in memory */ }
}
function hasRelic(id) { return !!(run && run.relics.includes(id)); }
function stage() { return STAGES[Math.min(run ? run.day : 0, STAGES.length - 1)]; }

function startRun() {
  run = newRun();
  stats.runs += 1;
  view = "map"; match = null; flash = "";
  save(); render();
}

function startDuel() {
  const st = stage();
  let deckIds = MONSOON_DECK;
  try {
    const raw = JSON.parse(window.localStorage.getItem(SAVED_DECK_KEY));
    if (validDeckIds(Array.isArray(raw) ? raw : raw && raw.deck)) deckIds = undefined; // engine picks the saved deck up itself
  } catch { /* fall through to the Monsoon deck */ }
  match = createMatch({
    mode: "campaign", captainId: st.captainId, heroId: "nakhoda",
    difficulty: st.difficulty, seed: (run.seed + (st.day * 101)) % 100000, deckIds,
  });
  match.player.hp = run.hp;
  match.player.maxHp = run.maxHp;
  match.enemy.hp = st.enemyHp;
  match.enemy.maxHp = st.enemyHp;
  if (st.bossShield) match.enemy.shield = st.bossShield;
  if (hasRelic("storm-lantern")) match.player.shield = Math.min(9, match.player.shield + 4);
  if (hasRelic("rain-drum") && match.player.deck.length) {
    match.player.hand.push({ uid: match.nextUid++, cardId: match.player.deck.pop() });
    match.log.push("🥁 Rain Drum: you draw 1 extra card.");
  }
  if (hasRelic("tide-compass")) {
    match.player.energy += 1;
    match.log.push("🧭 Tide Compass: +1 energy this turn.");
  }
  match.log.push(`🌩 Day ${st.day}: ${st.name} — ${st.weather}`);
  duelFlags = { firstPlayed: false };
  selectedUid = null; flash = ""; view = "duel";
  render();
}

// Play through the engine, then bake weather/relic power into the
// relic that just entered. Discounts are pre-funded so the engine's
// printed-cost check passes while the net charge is the discounted one.
function playWithWeather(side, uid, lane) {
  const st = stage();
  const held = match[side].hand.find((h) => String(h.uid) === String(uid));
  const card = held && CARD_BY_ID[held.cardId];
  if (!card) return { ok: false, error: "That card is not in hand." };
  if (match[side].lanes[lane].length >= laneCap(st, lane)) {
    return { ok: false, error: st.floodedLane === lane ? "🌊 That lane is flooded — it holds only 2 relics." : "That lane is full." };
  }
  const eff = effectiveCost(card, st, run.relics, side);
  if (eff > match[side].energy) return { ok: false, error: `Need ${eff} energy.` };
  const refund = card.cost - eff;
  match[side].energy += refund;
  const res = playCard(match, side, uid, lane);
  if (!res.ok) { match[side].energy -= refund; return res; }
  let delta = entryDelta(card, st, run.relics, side);
  if (side === "player" && hasRelic("stone-keel") && !duelFlags.firstPlayed) delta += 3;
  if (side === "player") duelFlags.firstPlayed = true;
  const entry = match[side].lanes[lane].find((e) => String(e.uid) === String(uid));
  if (entry && delta !== 0) {
    // Badge/log show the ACTUAL change: a 1-power Api relic in the
    // rain floors at 1 (weather text says min 1), so its real delta
    // is 0, not a misleading 🌩-1.
    const before = entry.power;
    entry.power = Math.max(1, entry.power + delta);
    const actual = entry.power - before;
    if (actual !== 0) {
      entry.monsoonDelta = actual;
      match.log.push(`🌩 Weather: ${card.name} enters at ${entry.power} power (${actual > 0 ? "+" : ""}${actual}).`);
    }
  }
  return res;
}

// Weather-aware greedy rival (see header for why not aiTakeTurn).
function rivalTurn() {
  const st = stage();
  const tide = tideElement(match);
  for (let guard = 0; guard < 12 && match.phase === "play"; guard++) {
    let best = null;
    for (const held of match.enemy.hand) {
      const card = CARD_BY_ID[held.cardId];
      if (!card || effectiveCost(card, st, run.relics, "enemy") > match.enemy.energy) continue;
      for (let lane = 0; lane < 3; lane++) {
        if (match.enemy.lanes[lane].length >= laneCap(st, lane)) continue;
        let score = card.power + entryDelta(card, st, run.relics, "enemy");
        if (card.element === tide) score += 2;
        const rivalLane = match.player.lanes[lane];
        if (rivalLane.length) {
          const strongest = rivalLane.reduce((a, b) => (b.power > a.power ? b : a));
          const rc = CARD_BY_ID[strongest.cardId];
          if (rc && ELEMENTS[card.element] && ELEMENTS[card.element].beats === rc.element) score += 1;
        }
        score += { surge: 1.2, shield: 1.4, pierce: 2.2, heal: 1.2, storm: 1.6, draw: 1.5, badai: 2.2, layar: 1 }[card.ability] || 0;
        const diff = lanePower(match, "enemy", lane) - lanePower(match, "player", lane);
        if (diff < 0 && diff + score > 0) score += 2.5;
        score -= effectiveCost(card, st, run.relics, "enemy") * 0.55;
        if (!best || score > best.score) best = { uid: held.uid, lane, score };
      }
    }
    if (!best || best.score <= 0.2) break;
    if (!playWithWeather("enemy", best.uid, best.lane).ok) break;
  }
}

function strikeStrongest(side) {
  let victim = null, victimLane = -1;
  match[side].lanes.forEach((laneCards, lane) => {
    for (const e of laneCards) if (!victim || e.power > victim.power) { victim = e; victimLane = lane; }
  });
  if (!victim) return;
  const card = CARD_BY_ID[victim.cardId];
  victim.power -= 1;
  if (victim.power <= 0) match[side].lanes[victimLane] = match[side].lanes[victimLane].filter((e) => e.uid !== victim.uid);
  match.log.push(`⚡ Lightning strikes ${side === "player" ? "your" : "the rival's"} ${card ? card.name : "relic"} in lane ${victimLane + 1} (−1 power).`);
}

function endPlayerTurn() {
  if (!match || match.phase !== "play" || match.activeSide !== "player") return;
  selectedUid = null;
  endTurn(match); // hand over: rival energy + draw
  if (match.phase === "play") {
    rivalTurn();
    if (match.phase === "play") endTurn(match); // combat + next round
  }
  if (match.phase === "play") {
    // Round-start weather + relics, after combat has resolved.
    const st = stage();
    if (st.roundLightning === "both") { strikeStrongest("player"); strikeStrongest("enemy"); }
    else if (st.roundLightning === "player") strikeStrongest("player");
    if (hasRelic("grove-canopy") && match.player.hp > 0 && match.player.hp < match.player.maxHp) {
      const mended = Math.min(2, match.player.maxHp - match.player.hp);
      match.player.hp += mended;
      match.log.push(`🌴 Stormbreak Canopy mends ${mended} HP.`);
    }
    if (match.player.hp <= 0 || match.enemy.hp <= 0) {
      match.phase = "over";
      match.winner = match.enemy.hp <= 0 && match.player.hp > 0 ? "player" : "enemy";
    }
  }
  if (match.phase === "over") finishDuel();
  render();
}

function finishDuel() {
  const st = stage();
  stats.bestDay = Math.max(stats.bestDay, st.day); // reaching a day counts, win or lose
  if (match.winner === "player") {
    run.hp = Math.max(1, match.player.hp);
    if (st.boss) {
      run.day = STAGES.length; run.phase = "won"; stats.wins += 1; view = "end";
      flash = "👑 Raja Badai falls. The monsoon breaks — the archipelago sails again!";
    } else {
      run.hp = Math.min(run.maxHp, run.hp + WIN_MEND);
      run.choices = relicChoices(run.seed, run.day, run.relics);
      run.day += 1;
      run.phase = "reward"; view = "reward";
      flash = `🏆 Day ${st.day} cleared! The crew mends ${WIN_MEND} HP. Choose a relic for the storm ahead.`;
    }
  } else {
    run.hp = Math.max(0, match.player.hp);
    run.phase = "lost"; view = "end";
    flash = match.winner === "draw"
      ? `🌊 Both heroes fall on Day ${st.day} — a draw ends the season. Sail it again.`
      : `🌊 The storm takes Day ${st.day}. The season ends here — sail it again.`;
  }
  match = null;
  save();
}

/* ================= rendering ================= */

function relicChips() {
  if (!run || !run.relics.length) return '<span class="mon-chip mon-chip-dim">No relics yet — win a day to claim one</span>';
  return run.relics.map((id) => {
    const r = RELIC_BY_ID[id];
    return `<span class="mon-chip" title="${esc(r.text)}">${r.glyph} ${esc(r.name)}</span>`;
  }).join("");
}

function mapStrip(compact) {
  const nodes = STAGES.map((st, i) => {
    const state = !run ? "locked"
      : i < run.day || run.phase === "won" ? "done"
      : i === run.day && run.phase !== "lost" ? "now" : "locked";
    const label = state === "done" ? "CLEARED" : state === "now" ? (st.boss ? "BOSS" : "TODAY") : `DAY ${st.day}`;
    return `<div class="mon-node mon-node-${state}${st.boss ? " mon-node-boss" : ""}">
      <span class="mon-node-glyph">${state === "locked" && !st.boss ? "🔒" : st.glyph}</span>
      <span class="mon-node-name">${esc(st.name)}</span>
      <span class="mon-node-tag">${label}</span></div>`;
  }).join('<div class="mon-link" aria-hidden="true">≈</div>');
  return `<div class="mon-map${compact ? " mon-map-compact" : ""}" aria-label="Monsoon map, seven days">${nodes}</div>`;
}

function weatherBanner(st) {
  return `<div class="mon-weather${st.boss ? " mon-weather-boss" : ""}">
    <span class="mon-weather-day">DAY ${st.day} · ${esc(st.idName.toUpperCase())}</span>
    <span class="mon-weather-text">${esc(st.weather)}</span></div>`;
}

function shell(body) {
  return `<div class="mon-rain" aria-hidden="true"></div>
  <header class="mon-head">
    <div><div class="mon-kicker">🌩 ARUS · SEVEN-DAY STORM RUN</div>
    <h1 class="mon-title">MONSOON SEASON</h1>
    <div class="mon-sub">Musim Badai — weather rewrites the rules every day. HP carries over. One loss ends the season.</div></div>
    <button type="button" class="mon-close" data-act="close">✕ Back</button>
  </header>
  <div class="mon-hud">
    <span class="mon-chip mon-chip-hp">❤️ ${run ? run.hp : "–"}/${run ? run.maxHp : "–"} HP</span>
    <span class="mon-chip">🌩 Day ${run ? Math.min(run.day + 1, 7) : 1}/7</span>
    <span class="mon-chip mon-chip-stat">🏆 Seasons won ${stats.wins} · Best day ${stats.bestDay}/7</span>
    ${relicChips()}
  </div>
  ${flash ? `<div class="mon-flash">${esc(flash)}</div>` : ""}
  <main class="mon-main">${body}</main>`;
}

function mapView() {
  const st = stage();
  return shell(`
    ${mapStrip(false)}
    ${weatherBanner(st)}
    <section class="mon-brief">
      <div class="mon-brief-foe"><span class="mon-brief-glyph">${st.glyph}</span>
        <div><b>${esc(st.foe)}</b> · ❤️ ${st.enemyHp} HP · ${esc(st.difficulty)}
        <div class="mon-dim">You sail as 🧭 Nakhoda Laras (Ombak +1 in lane). Your Deck Builder deck sails if saved, else the Monsoon deck with all six Musim Badai relics. Leaving mid-duel restarts that day's duel.</div></div></div>
      <div class="mon-actions">
        <button type="button" class="mon-btn mon-btn-big" data-act="duel">🌩 DUEL — DAY ${st.day}${st.boss ? " · BOSS" : ""}</button>
        <button type="button" class="mon-btn mon-btn-ghost" data-act="abandon">Abandon season</button>
      </div>
    </section>`);
}

function rewardView() {
  const st = stage();
  const cards = run.choices.map((id) => {
    const r = RELIC_BY_ID[id];
    return `<button type="button" class="mon-relic" data-act="relic" data-id="${esc(id)}">
      <span class="mon-relic-glyph">${r.glyph}</span>
      <span class="mon-relic-name">${esc(r.name)}</span>
      <span class="mon-relic-text">${esc(r.text)}</span>
      <span class="mon-relic-cta">CLAIM RELIC</span></button>`;
  }).join("");
  return shell(`
    ${mapStrip(true)}
    ${weatherBanner(st)}
    <h2 class="mon-pick">🏆 Choose 1 relic for the storm ahead</h2>
    <div class="mon-relics">${cards}</div>`);
}

function endView() {
  const won = run.phase === "won";
  return shell(`
    ${mapStrip(false)}
    <section class="mon-brief mon-end">
      <div class="mon-end-glyph">${won ? "👑" : "🌊"}</div>
      <h2>${won ? "THE STORM KING FALLS" : "THE SEASON TAKES YOU"}</h2>
      <p class="mon-dim">${won
        ? `Seven days, ${run.relics.length} relics, ${run.hp} HP to spare. Raja Badai bows to the tide.`
        : `You reached Day ${Math.min(run.day + 1, 7)} of 7 with ${run.relics.length} relics. The monsoon remembers — and so will you.`}</p>
      <div class="mon-actions">
        <button type="button" class="mon-btn mon-btn-big" data-act="newrun">🌩 NEW SEASON</button>
        <button type="button" class="mon-btn mon-btn-ghost" data-act="close">Back to title</button>
      </div>
    </section>`);
}

function miniCard(entry, side) {
  const card = CARD_BY_ID[entry.cardId];
  if (!card) return "";
  const el = ELEMENTS[card.element] || {};
  const delta = entry.monsoonDelta
    ? `<span class="mon-delta ${entry.monsoonDelta > 0 ? "mon-delta-up" : "mon-delta-down"}">🌩${entry.monsoonDelta > 0 ? "+" : ""}${entry.monsoonDelta}</span>` : "";
  return `<div class="mon-mini" style="--el:${esc(el.color || "#888")}" title="${esc(card.name)} — ${esc(card.text)}">
    <span class="mon-mini-g">${card.glyph}</span><span class="mon-mini-n">${esc(card.name)}</span>
    <span class="mon-mini-pw">${entry.power}</span>${delta}</div>`;
}

function duelView() {
  const st = stage();
  const tide = ELEMENTS[tideElement(match)] || {};
  const lanes = [0, 1, 2].map((lane) => {
    const p = lanePower(match, "player", lane);
    const e = lanePower(match, "enemy", lane);
    const flooded = st.floodedLane === lane;
    return `<button type="button" class="mon-lane${flooded ? " mon-lane-flooded" : ""}" data-act="lane" data-lane="${lane}"
      aria-label="Play selected card to ${esc(LANE_NAMES[lane])}">
      <span class="mon-lane-head">${LANE_NAMES[lane]}${flooded ? ' <b class="mon-flood-tag">🌊 FLOODED · cap 2</b>' : ""}</span>
      <span class="mon-lane-cards mon-lane-foe">${match.enemy.lanes[lane].map((en) => miniCard(en, "enemy")).join("") || '<span class="mon-empty">—</span>'}</span>
      <span class="mon-lane-score"><b class="${e > p ? "mon-losing" : ""}">${e}</b> ⚔ <b class="${p > e ? "mon-winning" : ""}">${p}</b></span>
      <span class="mon-lane-cards">${match.player.lanes[lane].map((en) => miniCard(en, "player")).join("") || '<span class="mon-empty">—</span>'}</span>
    </button>`;
  }).join("");
  const hand = match.player.hand.map((held) => {
    const card = CARD_BY_ID[held.cardId];
    if (!card) return "";
    const el = ELEMENTS[card.element] || {};
    const eff = effectiveCost(card, st, run.relics, "player");
    const afford = eff <= match.player.energy;
    const delta = entryDelta(card, st, run.relics, "player");
    return `<button type="button" class="mon-card${String(held.uid) === String(selectedUid) ? " mon-card-sel" : ""}${afford ? "" : " mon-card-dim"}"
      data-act="card" data-uid="${esc(held.uid)}" style="--el:${esc(el.color || "#888")}">
      <span class="mon-cost">${eff}${eff !== card.cost ? `<s>${card.cost}</s>` : ""}</span>
      <span class="mon-card-g">${card.glyph}</span>
      <span class="mon-card-n">${esc(card.name)}</span>
      <span class="mon-card-el">${el.glyph || ""} ${esc((el.label || "").split(" ")[0])}${delta ? ` · 🌩${delta > 0 ? "+" : ""}${delta}` : ""}</span>
      <span class="mon-card-t">${esc(card.text)}</span>
      <span class="mon-card-pw">${Math.max(1, card.power + delta)}</span></button>`;
  }).join("");
  const log = match.log.slice(-3).map((l) => `<div>${esc(l)}</div>`).join("");
  return shell(`
    ${weatherBanner(st)}
    <div class="mon-foe-bar"><span>${st.glyph} <b>${esc(st.foe)}</b></span>
      <span>❤️ ${Math.max(0, match.enemy.hp)}/${match.enemy.maxHp}${match.enemy.shield ? ` · 🛡 ${match.enemy.shield}` : ""}</span>
      <span class="mon-tide">Tide ${tide.glyph || ""} ${esc(tide.label || "")} · Round ${match.turn}</span>
      <span>🂠 rival hand ${match.enemy.hand.length}</span></div>
    <div class="mon-lanes">${lanes}</div>
    <div class="mon-you-bar"><span>🧭 <b>You</b> ❤️ ${Math.max(0, match.player.hp)}/${match.player.maxHp}${match.player.shield ? ` · 🛡 ${match.player.shield}` : ""}</span>
      <span class="mon-energy">⚡ ${match.player.energy}/${match.player.maxEnergy}</span>
      <span class="mon-dim">${selectedUid ? "Now tap a lane 🌩" : "Tap a card, then a lane"}</span>
      <button type="button" class="mon-btn" data-act="endturn">END TURN ▶</button></div>
    <div class="mon-hand">${hand || '<span class="mon-empty">No cards in hand</span>'}</div>
    <div class="mon-log">${log}</div>`);
}

function render() {
  if (!root) return;
  root.classList.toggle("mon-dueling", view === "duel" && !!match);
  if (!run) { root.innerHTML = shell(`<section class="mon-brief mon-end">
    <div class="mon-end-glyph">🌩</div><h2>SEVEN DAYS OF STORM</h2>
    <p class="mon-dim">Each day's weather rewrites a duel rule. Win to claim a passive relic, 1-from-3. Day 7: Raja Badai. HP carries over — one loss ends the season.</p>
    <div class="mon-actions"><button type="button" class="mon-btn mon-btn-big" data-act="newrun">🌩 START THE SEASON</button></div></section>`);
    return;
  }
  root.innerHTML = view === "duel" && match ? duelView()
    : view === "reward" ? rewardView()
    : view === "end" ? endView() : mapView();
}

let transitionAt = 0; // view-changing clicks arm a brief guard (below)
function onClick(event) {
  const el = event.target.closest("[data-act]");
  if (!el) return;
  const act = el.dataset.act;
  // A double-tap's second click lands on whatever button replaced the
  // first (relic pick -> DUEL, END TURN -> relic): swallow clicks for
  // 300ms after a view transition so one tap never does two things.
  if (Date.now() - transitionAt < 300) return;
  if (["close", "newrun", "abandon", "duel", "relic", "endturn"].includes(act)) transitionAt = Date.now();
  if (act === "close") close();
  else if (act === "newrun") startRun();
  else if (act === "abandon") { run = null; match = null; view = "map"; flash = ""; save(); render(); }
  else if (act === "duel") startDuel();
  else if (act === "relic") {
    run = applyRelic(run, el.dataset.id);
    const r = RELIC_BY_ID[el.dataset.id];
    flash = r ? `${r.glyph} ${r.name} claimed. Day ${Math.min(run.day + 1, 7)} weather is rising…` : "";
    view = "map"; save(); render();
  } else if (act === "card") {
    selectedUid = String(selectedUid) === String(el.dataset.uid) ? null : el.dataset.uid;
    render();
  } else if (act === "lane") {
    if (!match || !selectedUid) { flash = "Tap a card in your hand first, then a lane."; render(); return; }
    const res = playWithWeather("player", selectedUid, Number(el.dataset.lane));
    flash = res.ok ? "" : res.error;
    if (res.ok) selectedUid = null;
    if (match.phase === "over") finishDuel();
    render();
  } else if (act === "endturn") endPlayerTurn();
}

function build() {
  root = document.createElement("div");
  root.id = "arus-monsoon-root";
  root.className = "mon-root mon-hidden";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", "Monsoon Season");
  document.body.appendChild(root);
  root.addEventListener("click", onClick);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && root && !root.classList.contains("mon-hidden")) close();
  });
}

function open() {
  if (!root) build();
  if (!run) {
    run = sanitizeRun(load(MONSOON_RUN_KEY));
    if (run) {
      view = run.phase === "reward" ? "reward" : (run.phase === "won" || run.phase === "lost") ? "end" : "map";
      flash = view === "map" ? `🌩 Season resumed — Day ${Math.min(run.day + 1, 7)}, ${run.hp} HP, ${run.relics.length} relics.` : "";
    } else view = "map";
  }
  root.classList.remove("mon-hidden");
  render();
}
function close() { if (root) root.classList.add("mon-hidden"); }

/* Deterministic mid-run staging for ?shot=monsoon: Day 4 weather,
   three days cleared, two relics owned, the 1-from-3 pick on screen.
   shotStaged makes save() a no-op, so a real season is untouched. */
function stageShot() {
  shotStaged = true;
  run = { v: 6, seed: 20261218, day: 3, hp: 21, maxHp: 40,
    relics: ["storm-lantern", "monsoon-heart"], phase: "reward", choices: [] };
  run.choices = relicChoices(run.seed, 2, run.relics);
  stats = { runs: 3, wins: 1, bestDay: 5 };
  view = "reward";
  flash = "🏆 Day 3 cleared! The crew mends 3 HP. Choose a relic for the storm ahead.";
  if (!root) build();
  root.classList.add("mon-shot");
  root.classList.remove("mon-hidden");
  render();
}

if (typeof document !== "undefined") {
  stats = sanitizeStats(load(MONSOON_STAT_KEY));
  const boot = () => {
    build();
    let shot = null;
    try { shot = new URLSearchParams(window.location.search).get("shot"); } catch { /* ignore */ }
    if (shot === "monsoon") stageShot();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
  window.ARUS_MONSOON = { open, close, version: "6" };
}
