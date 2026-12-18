// ARUS — Daily Puzzle (Tantangan Harian): one perfect turn.
//
// A deterministic daily tactics puzzle. Every sailor worldwide gets
// the same board on the same UTC day (seeded by meta.dailySeed):
// a rival board is already anchored, you hold five relics and a fixed
// energy pool, and you must deal at least the target damage in ONE
// turn — lane clashes, Pierce, Badai lightning, Korban sacrifices,
// Rantai/Gema/Surut/Layar positioning and Archipelago Surge all count,
// resolved with the real engine's lanePower so the puzzle teaches the
// actual duel rules. Cards resolve left to right, as in a duel.
//
// The generator is solver-backed: it brute-forces every assignment
// (4^5 = 1024 lines) with solvePuzzle() and only accepts boards whose
// best line clears the target with room to spare while doing nothing
// fails — so every daily puzzle is provably solvable, and stars grade
// you against the true optimal line (★★ ≥90% of best, ★★★ ≥95% with
// no hints). Solving feeds badges via meta.recordPuzzle; streaks and
// best stars persist in localStorage. A Practice mode deals fresh
// boards off the daily seed. Results can be shared as text.
//
// Pure logic (puzzleForSeed / solvePuzzle / scoreAssignment /
// starsFor / puzzleShareText) is DOM-free and Node-testable; the
// overlay UI mounts only when opened from the title menu
// (window.ARUS_PUZZLE.open) — nothing is rendered in ?shot= mode.

import { CARDS, CARD_BY_ID, ELEMENTS, ELEMENT_ORDER } from "./data.js";
import { lanePower, mulberry32, BADAI_STRIKE, LANE_CAPACITY } from "./engine.js";
import { dailySeed, loadMeta, saveMeta, recordPuzzle, BADGES } from "./meta.js";

export const PUZZLE_STORAGE_KEY = "arus-puzzle-v1";
const LANE_NAMES = ["Harbor", "Reef", "Lighthouse"];
const LANE_GLYPHS = ["⚓", "🪸", "🗼"];

// Hand pool: abilities whose effect is exact within one turn. Surge /
// Shield / Heal / Draw / Storm are excluded — they change energy, HP
// or the tide mid-line, which would make "one perfect turn" fuzzy.
const HAND_ABILITIES = ["none", "pierce", "rantai", "gema", "korban", "surut", "badai", "layar"];
const HAND_POOL = CARDS.filter((c) => c.cost <= 4 && HAND_ABILITIES.includes(c.ability));
const ENEMY_POOL = CARDS.filter((c) => c.cost >= 2 && c.cost <= 5);
const SETUP_POOL = CARDS.filter((c) => c.cost <= 3);

function pick(rng, pool) {
  return pool[Math.floor(rng() * pool.length)];
}
function pickDistinct(rng, pool, count) {
  const out = [];
  const seen = new Set();
  for (let guard = 0; out.length < count && guard < 200; guard++) {
    const card = pick(rng, pool);
    if (card && !seen.has(card.id)) { seen.add(card.id); out.push(card); }
  }
  return out;
}
const entry = (card, power) => ({ cardId: card.id, power: Math.max(1, power) });

// Score one assignment (array parallel to puzzle.hand; -1 = hold the
// card, 0..2 = play it to that lane). Plays resolve in hand order,
// exactly like clicking them in a duel. Always returns the projected
// lane powers (for live UI feedback); `ok` is false when the line is
// illegal (over energy, lane over capacity).
export function scoreAssignment(puzzle, assignment) {
  const hand = (puzzle && puzzle.hand) || [];
  const lanesOf = (side) => [0, 1, 2].map((lane) =>
    ((puzzle && puzzle[side] && puzzle[side][lane]) || [])
      .map((e, i) => ({ uid: `${side}-${lane}-${i}`, cardId: e.cardId, power: e.power })));
  const state = {
    tideIndex: (puzzle && puzzle.tideIndex) || 0,
    heroId: "", // no hero passive: the puzzle is pure card math
    player: { lanes: lanesOf("playerLanes"), shield: 0 },
    enemy: { lanes: lanesOf("enemyLanes"), shield: (puzzle && puzzle.enemyShield) || 0 },
  };
  let energyUsed = 0;
  let direct = 0;
  let legal = true;
  const playedPerLane = [0, 0, 0];

  hand.forEach((cardId, idx) => {
    const lane = Array.isArray(assignment) ? assignment[idx] : -1;
    if (!Number.isInteger(lane) || lane < 0 || lane > 2) return;
    const card = CARD_BY_ID[cardId];
    if (!card) { legal = false; return; }
    energyUsed += card.cost;
    playedPerLane[lane] += 1;
    const self = { uid: `hand-${idx}`, cardId: card.id, power: card.power };
    state.player.lanes[lane].push(self);
    if (card.ability === "pierce") {
      direct += 2;
    } else if (card.ability === "badai") {
      const targets = state.enemy.lanes[lane];
      if (targets.length) {
        const victim = targets.reduce((a, b) => (b.power > a.power ? b : a));
        victim.power -= BADAI_STRIKE;
        if (victim.power <= 0) {
          state.enemy.lanes[lane] = targets.filter((c) => c.uid !== victim.uid);
        }
      } else {
        direct += 1;
      }
    } else if (card.ability === "korban") {
      let victim = null, victimLane = -1;
      for (let l = 0; l < 3; l++) {
        for (const e of state.player.lanes[l]) {
          if (e.uid === self.uid) continue;
          if (!victim || e.power < victim.power) { victim = e; victimLane = l; }
        }
      }
      if (victim) {
        state.player.lanes[victimLane] =
          state.player.lanes[victimLane].filter((c) => c.uid !== victim.uid);
        self.power += victim.power + 1;
      }
    }
  });

  if (energyUsed > ((puzzle && puzzle.energy) || 0)) legal = false;
  for (let lane = 0; lane < 3; lane++) {
    const anchored = ((puzzle && puzzle.playerLanes && puzzle.playerLanes[lane]) || []).length;
    if (anchored + playedPerLane[lane] > LANE_CAPACITY) legal = false;
  }

  const playerPowers = [0, 1, 2].map((lane) => lanePower(state, "player", lane));
  const enemyPowers = [0, 1, 2].map((lane) => lanePower(state, "enemy", lane));
  const laneDamage = playerPowers.reduce(
    (sum, p, lane) => sum + Math.max(0, p - enemyPowers[lane]), 0);
  const damage = direct + Math.max(0, laneDamage - state.enemy.shield);
  return {
    ok: legal, damage, direct, laneDamage, energyUsed,
    playerPowers, enemyPowers,
  };
}

// Brute-force the optimal line. 4^5 assignments is trivial compute,
// and it is what makes the daily target honest: stars are graded
// against this true optimum, never against a designer's guess.
export function solvePuzzle(puzzle) {
  const handSize = ((puzzle && puzzle.hand) || []).length;
  let best = null;
  const total = 4 ** handSize;
  for (let n = 0; n < total; n++) {
    const assignment = [];
    let rest = n;
    for (let i = 0; i < handSize; i++) {
      assignment.push((rest % 4) - 1);
      rest = Math.floor(rest / 4);
    }
    const scored = scoreAssignment(puzzle, assignment);
    if (!scored.ok) continue;
    const played = assignment.filter((lane) => lane >= 0).length;
    if (!best || scored.damage > best.maxDamage
      || (scored.damage === best.maxDamage && scored.energyUsed < best.energyUsed)) {
      best = {
        maxDamage: scored.damage,
        bestAssignment: assignment,
        energyUsed: scored.energyUsed,
        cardsPlayed: played,
      };
    }
  }
  const baseline = scoreAssignment(puzzle, Array(handSize).fill(-1));
  return { ...(best || { maxDamage: 0, bestAssignment: [], energyUsed: 0, cardsPlayed: 0 }),
    baselineDamage: baseline.damage };
}

export function starsFor(puzzle, damage, hintsUsed = 0) {
  if (!puzzle || damage < puzzle.target) return 0;
  let stars = 1;
  if (damage >= Math.ceil(puzzle.maxDamage * 0.9)) stars += 1;
  if (damage >= Math.ceil(puzzle.maxDamage * 0.95) && hintsUsed === 0) stars += 1;
  return Math.min(3, stars);
}

function buildBoard(rng) {
  const tideIndex = Math.floor(rng() * 4);
  const energy = rng() < 0.4 ? 7 : 6;
  const enemyShield = Math.floor(rng() * 3); // 0..2
  const enemyLanes = [0, 1, 2].map(() => {
    const count = rng() < 0.55 ? 1 : 2;
    return pickDistinct(rng, ENEMY_POOL, count)
      .map((card) => entry(card, card.power - Math.floor(rng() * 3)));
  });
  // Two of your lanes start anchored, so Surge/Layar/Rantai lines exist.
  const setupLanes = [0, 1, 2].sort(() => rng() - 0.5).slice(0, 2);
  const playerLanes = [0, 1, 2].map((lane) => {
    if (!setupLanes.includes(lane)) return [];
    const card = pick(rng, SETUP_POOL);
    return [entry(card, card.power - (rng() < 0.5 ? 1 : 0))];
  });
  const hand = pickDistinct(rng, HAND_POOL, 5).map((card) => card.id);
  return { tideIndex, energy, enemyShield, enemyLanes, playerLanes, hand };
}

// Deterministic puzzle for any seed. Regenerates (deterministically)
// until the solver proves the board is a real puzzle: a strong best
// line exists, doing nothing fails, and the optimum needs ≥2 cards.
export function puzzleForSeed(seed) {
  const baseSeed = Math.trunc(Number(seed)) || 1;
  for (let attempt = 0; attempt < 80; attempt++) {
    const rng = mulberry32((baseSeed * 2654435761) ^ (attempt * 0x9e3779b9));
    const board = buildBoard(rng);
    const solved = solvePuzzle(board);
    const target = Math.ceil(solved.maxDamage * 0.75);
    if (solved.maxDamage >= 9
      && solved.cardsPlayed >= 2
      && solved.baselineDamage < target
      && target >= solved.baselineDamage + 3) {
      return { seed: baseSeed, ...board, target,
        maxDamage: solved.maxDamage, baselineDamage: solved.baselineDamage,
        bestAssignment: solved.bestAssignment };
    }
  }
  // Authored fallback (never expected): still solver-graded.
  const board = {
    tideIndex: 0, energy: 7, enemyShield: 0,
    enemyLanes: [
      [entry(CARD_BY_ID["karang-bisik"], 3)],
      [entry(CARD_BY_ID["penari-api"], 4)],
      [entry(CARD_BY_ID["topeng-batu"], 3)],
    ],
    playerLanes: [[entry(CARD_BY_ID["rantai-jala"], 2)], [], [entry(CARD_BY_ID["batu-sungai"], 2)]],
    hand: ["rantai-akar", "badai-musim", "layar-pinisi", "kembang-api", "ombak-besar"],
  };
  const solved = solvePuzzle(board);
  return { seed: baseSeed, ...board,
    target: Math.max(1, Math.ceil(solved.maxDamage * 0.75)),
    maxDamage: solved.maxDamage, baselineDamage: solved.baselineDamage,
    bestAssignment: solved.bestAssignment };
}

export function dailyPuzzle(date = new Date()) {
  const seed = dailySeed(date);
  return { ...puzzleForSeed(seed), seed, dateKey: seed };
}

export function puzzleShareText({ dateKey, stars, damage, target, streak, practice } = {}) {
  const starText = "⭐".repeat(Math.max(0, Math.min(3, stars || 0))) || "☆";
  const label = practice ? "ARUS Practice Puzzle" : `ARUS Daily Puzzle ${dateKey || ""}`.trim();
  const streakText = !practice && streak > 1 ? ` · 🔥 ${streak}-day streak` : "";
  return `${label} 🧩 ${starText} — ${damage} damage (target ${target}) in one perfect turn${streakText}. Can you read the tide?`;
}

/* ================================================================
   Overlay UI — mounted on demand from the title menu only.
   ================================================================ */

const esc = (value) => String(value ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function loadProgress() {
  try {
    const raw = globalThis.localStorage?.getItem(PUZZLE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)
      && parsed.solved && typeof parsed.solved === "object" && !Array.isArray(parsed.solved)) {
      // Sanitize entries: a corrupt solved[] array would otherwise
      // turn solved[20261218]=... into a 20M-slot JSON stringify.
      const solved = {};
      for (const [key, value] of Object.entries(parsed.solved)) {
        if (!/^\d{8}$/.test(key) || !value || typeof value !== "object") continue;
        const stars = Number.isFinite(value.stars)
          ? Math.max(0, Math.min(3, Math.trunc(value.stars))) : 0;
        if (stars > 0) solved[key] = { ...value, stars };
      }
      return { solved };
    }
  } catch { /* private mode: progress just won't persist */ }
  return { solved: {} };
}
function saveProgress(progress) {
  try { globalThis.localStorage?.setItem(PUZZLE_STORAGE_KEY, JSON.stringify(progress)); }
  catch { /* ignore */ }
}

// Consecutive-day streak ending today (or yesterday, if today is
// still unsolved). Seeds are YYYYMMDD integers; walk real dates back.
export function puzzleStreak(progress, todaySeed) {
  const solved = (progress && progress.solved) || {};
  const toDate = (seed) => new Date(Date.UTC(
    Math.floor(seed / 10000), Math.floor(seed / 100) % 100 - 1, seed % 100));
  let cursor = toDate(todaySeed);
  if (!solved[dailySeed(cursor)]) cursor = new Date(cursor.getTime() - 86400000);
  let streak = 0;
  while (solved[dailySeed(cursor)]) {
    streak += 1;
    cursor = new Date(cursor.getTime() - 86400000);
  }
  return streak;
}

const ui = {
  overlay: null, puzzle: null, assignment: [], selected: -1,
  attempts: 0, hintsUsed: 0, practice: false, message: "",
  lastResult: null, recordedStars: 0,
};

function injectStyle() {
  if (document.getElementById("arp-style")) return;
  const style = document.createElement("style");
  style.id = "arp-style";
  style.textContent = `
.arp-overlay{position:fixed;inset:0;z-index:9600;background:rgba(2,14,26,.86);
 display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:14px}
.arp-panel{width:min(880px,100%);background:linear-gradient(165deg,#0a2c47,#051627);
 border:1.5px solid rgba(125,211,252,.45);border-radius:20px;padding:18px 18px 14px;
 color:#eaf6ff;font-family:Georgia,'Palatino Linotype',serif;box-shadow:0 24px 60px rgba(0,0,0,.6)}
.arp-head{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
.arp-title{font-size:1.5rem;letter-spacing:.06em;margin:0}
.arp-sub{color:#9fc6dd;font-size:.92rem;margin:4px 0 10px}
.arp-chip{display:inline-block;border:1px solid rgba(125,211,252,.4);border-radius:999px;
 padding:2px 10px;margin:0 4px 4px 0;font-size:.85rem;background:rgba(8,32,52,.7)}
.arp-chip b{color:#f5c451}
.arp-lanes{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:10px 0}
.arp-lane{border:1px solid rgba(125,211,252,.35);border-radius:14px;padding:8px;
 background:rgba(8,32,52,.55);text-align:left;color:inherit;font:inherit;width:100%}
.arp-lane.playable{border-color:#f5c451;box-shadow:0 0 0 1px #f5c451 inset;cursor:pointer}
.arp-lane-head{display:flex;justify-content:space-between;font-size:.85rem;color:#9fc6dd}
.arp-power{display:flex;justify-content:space-between;font-weight:bold;margin:4px 0}
.arp-power .foe{color:#fda4af}.arp-power .mine{color:#7dd3fc}
.arp-mini{font-size:.8rem;border-radius:8px;padding:3px 6px;margin:3px 0;
 background:rgba(255,255,255,.06);border-left:3px solid #38bdf8}
.arp-mini.foe{border-left-color:#ef476f}
.arp-mini.placed{border-left-color:#f5c451;background:rgba(245,196,81,.12)}
.arp-empty{font-size:.78rem;color:#7ea6bf;font-style:italic;padding:3px 2px}
.arp-hand{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
.arp-card{flex:1 1 140px;max-width:190px;text-align:left;color:inherit;font:inherit;cursor:pointer;
 border:1.5px solid rgba(125,211,252,.4);border-radius:12px;padding:8px;
 background:linear-gradient(160deg,rgba(21,94,117,.55),rgba(8,32,52,.9))}
.arp-card.selected{border-color:#f5c451;box-shadow:0 0 0 1px #f5c451}
.arp-card .nm{font-weight:bold;font-size:.92rem}
.arp-card .tx{font-size:.76rem;color:#c7e6f5;margin-top:3px}
.arp-card .where{font-size:.76rem;color:#f5c451;margin-top:4px;min-height:1em}
.arp-controls{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 4px}
.arp-btn{border:1px solid rgba(125,211,252,.5);background:rgba(10,44,70,.9);color:#eaf6ff;
 border-radius:999px;padding:8px 16px;font:inherit;cursor:pointer}
.arp-btn.primary{background:#b45309;border-color:#f5c451;font-weight:bold}
.arp-btn:disabled{opacity:.45;cursor:not-allowed}
.arp-result{min-height:1.4em;font-size:1rem;margin:8px 0 2px}
.arp-result .stars{font-size:1.3rem;letter-spacing:.15em}
@media (max-width:640px){.arp-lanes{gap:6px}.arp-card{flex-basis:118px}
 .arp-title{font-size:1.2rem}.arp-mini{font-size:.72rem}}`;
  document.head.appendChild(style);
}

function miniHtml(entryLike, cls) {
  const card = CARD_BY_ID[entryLike.cardId] || {};
  const el = ELEMENTS[card.element] || {};
  return `<div class="arp-mini ${cls}">${esc(card.glyph || "✦")} ${esc(card.name || entryLike.cardId)}
    <b>${esc(entryLike.power)}</b> ${esc(el.glyph || "")}</div>`;
}

function renderPuzzle() {
  if (!ui.overlay || !ui.puzzle) return;
  const puzzle = ui.puzzle;
  const scored = scoreAssignment(puzzle, ui.assignment);
  const progress = loadProgress();
  const streak = puzzleStreak(progress, dailySeed());
  const totalStars = Object.values(progress.solved)
    .reduce((sum, s) => sum + (Number(s && s.stars) || 0), 0);
  const tide = ELEMENTS[ELEMENT_ORDER[puzzle.tideIndex]] || {};
  const overEnergy = scored.energyUsed > puzzle.energy;
  const anyPlaced = ui.assignment.some((lane) => lane >= 0);
  const solvedToday = !ui.practice && progress.solved[puzzle.seed];

  const lanes = [0, 1, 2].map((lane) => {
    const foeCards = puzzle.enemyLanes[lane].map((e) => miniHtml(e, "foe")).join("")
      || '<div class="arp-empty">open water…</div>';
    const anchored = puzzle.playerLanes[lane].map((e) => miniHtml(e, "")).join("");
    const placed = puzzle.hand
      .map((cardId, idx) => ({ cardId, idx }))
      .filter(({ idx }) => ui.assignment[idx] === lane)
      .map(({ cardId }) => miniHtml({ cardId, power: CARD_BY_ID[cardId].power }, "placed"))
      .join("");
    return `<button type="button" class="arp-lane ${ui.selected >= 0 ? "playable" : ""}"
      data-arp-lane="${lane}" aria-label="Play selected card to ${esc(LANE_NAMES[lane])} lane">
      <span class="arp-lane-head"><span>${esc(LANE_GLYPHS[lane])} ${esc(LANE_NAMES[lane])}</span>
      <span>${esc("QWE"[lane])}</span></span>
      <span class="arp-power"><span class="foe">▲ ${esc(scored.enemyPowers[lane])}</span>
      <span class="mine">${esc(scored.playerPowers[lane])} ▼</span></span>
      ${foeCards}${anchored}${placed || (anchored ? "" : '<div class="arp-empty">your relics anchor here</div>')}
    </button>`;
  }).join("");

  const hand = puzzle.hand.map((cardId, idx) => {
    const card = CARD_BY_ID[cardId] || {};
    const el = ELEMENTS[card.element] || {};
    const where = ui.assignment[idx] >= 0
      ? `→ ${LANE_GLYPHS[ui.assignment[idx]]} ${LANE_NAMES[ui.assignment[idx]]}` : "";
    return `<button type="button" class="arp-card ${ui.selected === idx ? "selected" : ""}"
      data-arp-hand="${idx}" aria-pressed="${ui.selected === idx}">
      <span class="nm">${esc(card.glyph || "✦")} ${esc(card.name || cardId)}</span>
      <span class="arp-chip">⚡${esc(card.cost)}</span><span class="arp-chip">💪${esc(card.power)}</span>
      <span class="arp-chip">${esc(el.glyph || "")} ${esc((el.label || "").split(" ")[0])}</span>
      <div class="tx">${esc(card.text || "")}</div>
      <div class="where">${esc(where)}</div>
    </button>`;
  }).join("");

  const result = ui.lastResult
    ? `<div class="arp-result">${ui.lastResult.stars > 0
        ? `<span class="stars">${"⭐".repeat(ui.lastResult.stars)}${"☆".repeat(3 - ui.lastResult.stars)}</span>
           <b>${esc(ui.lastResult.damage)} damage</b> — target ${esc(puzzle.target)} cleared in
           ${esc(ui.attempts)} attempt${ui.attempts === 1 ? "" : "s"}${ui.hintsUsed ? ` with ${esc(ui.hintsUsed)} hint${ui.hintsUsed === 1 ? "" : "s"}` : ", no hints"}!
           Best possible line: ${esc(puzzle.maxDamage)}.`
        : `<b>${esc(ui.lastResult.damage)} damage</b> — short of the ${esc(puzzle.target)} target.
           Rearrange and resolve again (attempt ${esc(ui.attempts)}).`}
      </div>`
    : `<div class="arp-result">${esc(ui.message || "")}</div>`;

  ui.overlay.innerHTML = `
  <div class="arp-panel" role="dialog" aria-modal="true" aria-label="Daily Puzzle">
    <div class="arp-head">
      <h2 class="arp-title">🧩 ${ui.practice ? "Practice Puzzle" : "Daily Puzzle"}</h2>
      <span>
        <span class="arp-chip">🔥 streak <b>${esc(streak)}</b></span>
        <span class="arp-chip">⭐ total <b>${esc(totalStars)}</b></span>
        ${solvedToday ? `<span class="arp-chip">✅ solved today ${"⭐".repeat(solvedToday.stars || 0)}</span>` : ""}
      </span>
    </div>
    <p class="arp-sub">One perfect turn: deal at least <b>${esc(puzzle.target)} damage</b> to the rival hero.
      Tide favors ${esc(tide.glyph || "")} <b>${esc(tide.label || "")}</b> (+2)${puzzle.enemyShield ? ` · rival shield absorbs ${esc(puzzle.enemyShield)}` : ""}.
      Pick a card, then a lane. Cards resolve left to right. ★★ = 90% of the best line, ★★★ = 95% with no hints.</p>
    <div>
      <span class="arp-chip">⚡ energy <b>${esc(scored.energyUsed)} / ${esc(puzzle.energy)}</b>${overEnergy ? " ⚠️ over!" : ""}</span>
      <span class="arp-chip">🎯 target <b>${esc(puzzle.target)}</b></span>
      <span class="arp-chip">💡 hints <b>${esc(ui.hintsUsed)} / 2</b></span>
    </div>
    <div class="arp-lanes">${lanes}</div>
    <div class="arp-hand">${hand}</div>
    ${result}
    <div class="arp-controls">
      <button type="button" class="arp-btn primary" data-arp="resolve" ${!anyPlaced || !scored.ok ? "disabled" : ""}>🌊 Resolve turn</button>
      <button type="button" class="arp-btn" data-arp="hint" ${ui.hintsUsed >= 2 ? "disabled" : ""}>💡 Hint</button>
      <button type="button" class="arp-btn" data-arp="reset">↩ Reset</button>
      <button type="button" class="arp-btn" data-arp="practice">${ui.practice ? "🎲 New practice" : "🎲 Practice board"}</button>
      ${ui.lastResult && ui.lastResult.stars > 0
        ? '<button type="button" class="arp-btn" data-arp="share">📣 Share result</button>' : ""}
      <button type="button" class="arp-btn" data-arp="close">✕ Close</button>
    </div>
  </div>`;
}

function startPuzzle(practice) {
  ui.practice = Boolean(practice);
  ui.puzzle = ui.practice
    ? puzzleForSeed((Date.now() % 900000) + 100000)
    : dailyPuzzle();
  ui.assignment = ui.puzzle.hand.map(() => -1);
  ui.selected = -1;
  ui.attempts = 0;
  ui.hintsUsed = 0;
  ui.lastResult = null;
  // Reopening the daily must not re-count a puzzle win already banked
  // today; only improving past the recorded stars counts again.
  ui.recordedStars = ui.practice ? 0
    : ((loadProgress().solved[ui.puzzle.seed] || {}).stars || 0);
  ui.message = ui.practice
    ? "Practice board — streak and badges only count on the Daily Puzzle."
    : "Same board for every sailor today. Find the line.";
  renderPuzzle();
}

function resolvePuzzle() {
  const scored = scoreAssignment(ui.puzzle, ui.assignment);
  if (!scored.ok) { ui.message = "That line is illegal — check energy and lane space."; renderPuzzle(); return; }
  ui.attempts += 1;
  const stars = starsFor(ui.puzzle, scored.damage, ui.hintsUsed);
  ui.lastResult = { damage: scored.damage, stars };
  if (stars > 0 && !ui.practice) {
    const progress = loadProgress();
    const prev = progress.solved[ui.puzzle.seed];
    if (!prev || stars > (prev.stars || 0)) {
      progress.solved[ui.puzzle.seed] = {
        stars, damage: scored.damage, attempts: ui.attempts, hints: ui.hintsUsed,
      };
      saveProgress(progress);
    }
    // Badges: first solve of the day counts as a puzzle win; reaching
    // 3 stars later the same day still earns Bintang Tiga.
    if (stars > ui.recordedStars) {
      try {
        const recorded = recordPuzzle(loadMeta(), {
          stars, countWin: ui.recordedStars === 0,
        });
        saveMeta(recorded.meta);
        if (recorded.newBadges.length) {
          const names = recorded.newBadges
            .map((id) => (BADGES.find((b) => b.id === id) || {}).name || id).join(", ");
          ui.message = `🎖️ New badge: ${names}!`;
        }
      } catch { /* badges are garnish; never break the puzzle */ }
      ui.recordedStars = stars;
    }
  }
  renderPuzzle();
}

async function sharePuzzle() {
  if (!ui.lastResult) return;
  const progress = loadProgress();
  const text = puzzleShareText({
    dateKey: ui.puzzle.seed,
    stars: ui.lastResult.stars,
    damage: ui.lastResult.damage,
    target: ui.puzzle.target,
    streak: puzzleStreak(progress, dailySeed()),
    practice: ui.practice,
  });
  const url = typeof location !== "undefined" && /^https?:$/.test(location.protocol)
    ? location.href.split("?")[0] : "";
  try {
    if (navigator.share) { await navigator.share({ title: "ARUS Daily Puzzle", text, url }); return; }
    throw new Error("no share sheet");
  } catch (err) {
    if (err && err.name === "AbortError") return; // sailor cancelled
    try {
      await navigator.clipboard.writeText(url ? `${text} ${url}` : text);
      ui.message = "📋 Result copied — paste it anywhere.";
    } catch {
      ui.message = text;
    }
    renderPuzzle();
  }
}

function onPuzzleClick(event) {
  const laneEl = event.target.closest("[data-arp-lane]");
  const handEl = event.target.closest("[data-arp-hand]");
  const btn = event.target.closest("[data-arp]");
  if (handEl) {
    const idx = Number(handEl.dataset.arpHand);
    ui.selected = ui.selected === idx ? -1 : idx;
    renderPuzzle();
    return;
  }
  if (laneEl && ui.selected >= 0) {
    const lane = Number(laneEl.dataset.arpLane);
    // Clicking the lane a card already sits in recalls it to hand.
    ui.assignment[ui.selected] = ui.assignment[ui.selected] === lane ? -1 : lane;
    ui.selected = -1;
    ui.lastResult = null;
    renderPuzzle();
    return;
  }
  if (!btn) {
    if (event.target === ui.overlay) closePuzzle();
    return;
  }
  const action = btn.dataset.arp;
  if (action === "close") closePuzzle();
  else if (action === "reset") {
    ui.assignment = ui.puzzle.hand.map(() => -1);
    ui.selected = -1; ui.lastResult = null; ui.message = "";
    renderPuzzle();
  } else if (action === "hint") {
    const best = ui.puzzle.bestAssignment || [];
    const idx = best.findIndex((lane, i) => lane >= 0 && ui.assignment[i] !== lane);
    if (idx < 0) {
      ui.message = "Your placements already match the best line — resolve it!";
    } else {
      ui.assignment[idx] = best[idx];
      ui.hintsUsed += 1;
      ui.lastResult = null;
      const card = CARD_BY_ID[ui.puzzle.hand[idx]] || {};
      ui.message = `💡 Hint: ${card.glyph || ""} ${card.name || "that relic"} belongs in ${LANE_GLYPHS[best[idx]]} ${LANE_NAMES[best[idx]]}.`;
    }
    renderPuzzle();
  } else if (action === "resolve") resolvePuzzle();
  else if (action === "practice") startPuzzle(true);
  else if (action === "share") sharePuzzle();
}

export function openPuzzle() {
  if (typeof document === "undefined") return;
  injectStyle();
  if (!ui.overlay) {
    ui.overlay = document.createElement("div");
    ui.overlay.className = "arp-overlay";
    ui.overlay.addEventListener("click", onPuzzleClick);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && ui.overlay && ui.overlay.isConnected) closePuzzle();
    });
  }
  if (!ui.overlay.isConnected) document.body.appendChild(ui.overlay);
  startPuzzle(false);
}

export function closePuzzle() {
  if (ui.overlay && ui.overlay.isConnected) ui.overlay.remove();
}

if (typeof window !== "undefined") {
  window.ARUS_PUZZLE = { open: openPuzzle, close: closePuzzle, dailyPuzzle, puzzleForSeed, solvePuzzle };
}
