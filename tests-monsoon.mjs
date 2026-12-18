// Pure-logic tests for Monsoon Season (game/src/monsoon.js).
// Run: node tests-monsoon.mjs   (not staged into the submission:
// main.ts copies only game/ + screenshots/)
import assert from "node:assert";
import {
  STAGES, RELICS, MONSOON_DECK, newRun, sanitizeRun, sanitizeStats,
  relicChoices, effectiveCost, entryDelta, laneCap, applyRelic,
} from "./game/src/monsoon.js";
import { CARDS, CARD_BY_ID } from "./game/src/data.js";
import { createMatch, playCard, endTurn, validDeckIds } from "./game/src/engine.js";

let n = 0;
const eq = (a, b, msg) => { assert.deepStrictEqual(a, b, msg); n++; };

// Catalogue: 70 playable, 6 Musim Badai, ids unique, keywords real.
eq(CARDS.length, 70, "70 playable relics");
eq(new Set(CARDS.map((c) => c.id)).size, 70, "unique ids");
const badaiSet = CARDS.filter((c) => c.set === "Musim Badai");
eq(badaiSet.length, 6, "six Musim Badai relics");
const REAL = ["surge", "shield", "pierce", "heal", "storm", "draw", "none",
  "rantai", "gema", "korban", "surut", "badai", "layar"];
for (const c of badaiSet) assert.ok(REAL.includes(c.ability), `${c.id} ability implemented`);
eq(CARDS.filter((c) => c.keyword).length, 34, "34 keyword relics");
eq(validDeckIds(MONSOON_DECK).length, 20, "Monsoon deck is legal");

// Stages: 7 days, boss last, escalating enemy HP.
eq(STAGES.length, 7);
eq(STAGES[6].boss, true);
assert.ok(STAGES.every((s, i) => i === 0 || s.enemyHp > STAGES[i - 1].enemyHp), "enemy HP rises");
eq(laneCap(STAGES[2], 1), 2, "flooded reef cap 2");
eq(laneCap(STAGES[2], 0), 4);
eq(laneCap(STAGES[6], 1), 2, "boss floods the reef");

// Weather math.
const ombak = CARD_BY_ID["petir-selat"], api = CARD_BY_ID["penari-hujan"], heavy = CARD_BY_ID["mercusuar-badai"];
eq(entryDelta(ombak, STAGES[0], [], "player"), 2, "Day1 Ombak +2");
eq(entryDelta(api, STAGES[3], [], "enemy"), -1, "Day4 Api -1 both sides");
eq(entryDelta(api, STAGES[3], ["ember-brazier"], "player"), 0, "brazier cancels the rain");
eq(entryDelta(api, STAGES[3], ["ember-brazier"], "enemy"), -1, "relics are player-only");
eq(entryDelta(ombak, STAGES[6], ["coral-anchor"], "player"), 3, "boss Ombak +2, anchor +1");
eq(effectiveCost(heavy, STAGES[1], [], "enemy"), 4, "Day2 heavy discount both sides");
eq(effectiveCost(api, STAGES[1], [], "player"), 3, "cheap cards not discounted");
eq(effectiveCost(ombak, STAGES[0], ["gale-sail"], "player"), 2, "gale sail: Badai -1");
eq(effectiveCost(ombak, STAGES[0], ["gale-sail"], "enemy"), 3, "gale sail player-only");
eq(effectiveCost(CARD_BY_ID["layar-pinisi"], STAGES[5], ["gale-sail"], "player"), 1, "cost floors at 1");

// Relic offers: deterministic, 3 distinct, never owned.
const a = relicChoices(42, 0, []), b = relicChoices(42, 0, []);
eq(a, b, "same seed+day = same offer (no reroll)");
eq(a.length, 3); eq(new Set(a).size, 3);
assert.ok(relicChoices(42, 1, a).every((id) => !a.includes(id)), "owned relics excluded");
assert.ok(relicChoices(7, 5, RELICS.slice(0, 7).map((r) => r.id)).length === 2, "shrinks near pool end");

// applyRelic: pure, heart heals, duplicates ignored.
const run0 = { ...newRun(9), hp: 20, phase: "reward", choices: ["monsoon-heart"] };
const run1 = applyRelic(run0, "monsoon-heart");
eq([run1.maxHp, run1.hp, run1.phase], [40, 28, "map"]);
eq(run0.relics.length, 0, "original run untouched");
eq(applyRelic(run1, "monsoon-heart").relics.length, 1, "no duplicate relic");
eq(applyRelic(run1, "bogus").relics.length, 1, "unknown relic ignored");

// Corrupt saves never crash and never smuggle impossible state.
eq(sanitizeRun(null), null); eq(sanitizeRun("x"), null); eq(sanitizeRun({}), null);
eq(sanitizeRun({ seed: 1, day: 99 }), null, "impossible day rejected");
const fixed = sanitizeRun({ seed: 5, day: 3, hp: 9999, maxHp: 40, relics: ["storm-lantern", "storm-lantern", "hack"], phase: "reward", choices: ["rain-drum"] });
eq([fixed.hp, fixed.relics, fixed.phase], [40, ["storm-lantern"], "map"], "clamped, deduped, broken reward -> map");
eq(sanitizeStats({ runs: 2, wins: 9, bestDay: 99 }), { runs: 2, wins: 2, bestDay: 7 });
eq(sanitizeStats(null), { runs: 0, wins: 0, bestDay: 0 });

// Engine smoke: a Monsoon-deck duel actually plays to a finish
// with greedy plays on both sides (weather applied by monsoon.js
// in the browser; here we prove deck + engine wiring is sound).
const m = createMatch({ mode: "campaign", captainId: "ratu-arus", difficulty: "hard", seed: 777, deckIds: MONSOON_DECK });
for (let guard = 0; guard < 400 && m.phase === "play"; guard++) {
  const side = m.activeSide;
  let played = true;
  while (played && m.phase === "play") {
    played = false;
    for (const held of [...m[side].hand]) {
      const card = CARD_BY_ID[held.cardId];
      const lane = m[side].lanes.findIndex((l) => l.length < 4);
      if (card && card.cost <= m[side].energy && lane >= 0 && playCard(m, side, held.uid, lane).ok) played = true;
    }
  }
  if (m.phase === "play") endTurn(m);
}
eq(m.phase, "over", "duel terminates");
assert.ok(["player", "enemy", "draw"].includes(m.winner));

console.log(`monsoon tests: ${n} assertions passed`);
