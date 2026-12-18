// ARUS — Duel Relik Nusantara
// App/UI layer: title, campaign map, album, battle board, end screens.
// All game rules live in engine.js; this file only renders state and
// forwards player intent (playCard / endTurn) back to the engine.

import { ELEMENTS, CARDS, HEROES, CAPTAINS } from './data.js';
import { createMatch, playCard, endTurn, aiTakeTurn, lanePower, tideElement } from './engine.js';
import { BADGES, dailySeed, dailyName, loadMeta, saveMeta, recordResult, CAMPAIGN_STOPS } from './meta.js';
import { sfx, setMuted, startAmbience } from './audio.js';

// The engine splits a round: endTurn hands over to the enemy, then
// aiTakeTurn plays the AI hand and resolves combat (see doEndTurn).

const app = document.getElementById('app');
const LANE_NAMES = ['Harbor', 'Reef', 'Lighthouse'];
const LANE_GLYPHS = ['⚓', '🪸', '🗼'];
const ELEMENT_KEYS = Object.keys(ELEMENTS || {});
const cardById = new Map((CARDS || []).map((c) => [c.id, c]));
const heroById = new Map((HEROES || []).map((h) => [h.id, h]));
const captainById = new Map((CAPTAINS || []).map((c) => [c.id, c]));

/* ---------------- small helpers ---------------- */

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safe(fn, fallback) {
  try {
    const out = fn();
    return out === undefined || out === null ? fallback : out;
  } catch {
    return fallback;
  }
}

function playSfx(name) {
  safe(() => sfx(name), null);
}

function elementOf(card) {
  const key = card && ELEMENTS[card.element] ? card.element : ELEMENT_KEYS[0];
  return { key, ...(ELEMENTS[key] || { label: key, glyph: '✦', color: '#38bdf8', beats: '' }) };
}

// Lane/hand entries may be {uid, cardId, power?} objects or bare cardId
// strings depending on the engine path — normalise defensively.
function entryCard(entry) {
  if (!entry) return null;
  const id = typeof entry === 'string' ? entry : entry.cardId || entry.id;
  return cardById.get(id) || null;
}
function entryUid(entry, fallback) {
  return entry && typeof entry === 'object' && entry.uid != null ? String(entry.uid) : fallback;
}
function entryPower(entry) {
  const card = entryCard(entry);
  if (entry && typeof entry === 'object' && typeof entry.power === 'number') return entry.power;
  return card ? card.power || 0 : 0;
}

function sideLanes(state, side) {
  const lanes = (state && state[side] && state[side].lanes) || [];
  return [0, 1, 2].map((i) => (Array.isArray(lanes[i]) ? lanes[i] : []));
}

function powerOf(state, side, lane) {
  const fromEngine = safe(() => lanePower(state, side, lane), null);
  if (typeof fromEngine === 'number' && Number.isFinite(fromEngine)) return fromEngine;
  return sideLanes(state, side)[lane].reduce((sum, e) => sum + entryPower(e), 0);
}

function currentTide(state) {
  const fromEngine = safe(() => tideElement(state), null);
  if (fromEngine && ELEMENTS[fromEngine]) return fromEngine;
  const idx = state && typeof state.tideIndex === 'number' ? state.tideIndex : 0;
  return ELEMENT_KEYS[((idx % ELEMENT_KEYS.length) + ELEMENT_KEYS.length) % ELEMENT_KEYS.length];
}
function nextTide(state) {
  const cur = ELEMENT_KEYS.indexOf(currentTide(state));
  return ELEMENT_KEYS[(cur + 1) % ELEMENT_KEYS.length];
}

function idSet(value) {
  if (Array.isArray(value)) {
    return new Set(value.map((v) => (v && typeof v === 'object' ? v.id ?? v.cardId : v)).filter(Boolean));
  }
  if (value && typeof value === 'object') {
    return new Set(Object.keys(value).filter((k) => value[k]));
  }
  return new Set();
}

/* ---------------- meta / settings ---------------- */

function defaultMeta() {
  return {
    wins: 0,
    losses: 0,
    unlockedCaptains: 1,
    collection: [],
    badges: [],
    settings: { largeText: false, colorblind: false, reducedMotion: false, muted: false },
  };
}

let meta = (() => {
  const loaded = safe(() => loadMeta(), null);
  const base = defaultMeta();
  if (!loaded || typeof loaded !== 'object') return base;
  return {
    ...base,
    ...loaded,
    settings: { ...base.settings, ...(loaded.settings || {}) },
  };
})();

function persistMeta() {
  safe(() => saveMeta(meta), null);
}

function applySettings() {
  const s = meta.settings || {};
  document.body.classList.toggle('large-text', !!s.largeText);
  document.body.classList.toggle('colorblind', !!s.colorblind);
  document.body.classList.toggle('reduced-motion', !!s.reducedMotion);
  document.body.classList.toggle('muted', !!s.muted);
  safe(() => setMuted(!!s.muted), null);
}

/* ---------------- app state ---------------- */

const shot = safe(() => new URLSearchParams(window.location.search).get('shot'), null);

let screen = 'title'; // title | campaign | album | battle | end
let selectedHeroId = (HEROES[0] && HEROES[0].id) || null;
let difficulty = 'normal';
let match = null;
let matchConfig = { mode: 'quick', captainId: null, heroId: selectedHeroId, seed: null };
let activeSide = 'player'; // versus: whose hand is on screen
let selectedUid = null;
let showHow = false;
let toastText = '';
let toastTimer = null;
let passPending = null; // versus: side we are about to hand the device to
let resultRecorded = false;
let endInfo = null; // {win, title, subtitle, newBadges:[], stats:{}}
let lastDamage = { player: 0, enemy: 0 };
let ambienceStarted = false;

function toast(message) {
  toastText = message;
  render();
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastText = '';
    render();
  }, 2600);
}

function hero() {
  return heroById.get(matchConfig.heroId) || heroById.get(selectedHeroId) || HEROES[0] || {};
}
function captain() {
  return captainById.get(matchConfig.captainId) || CAPTAINS[0] || {};
}

/* ---------------- styles (injected so the UI is self-contained) ---------------- */

const style = document.createElement('style');
style.textContent = `
:root{--ink:#eaf6ff;--muted:#9fc6dd;--gold:#f5c451;--panel:rgba(8,32,52,.82);--panel2:rgba(10,44,70,.9);--line:rgba(125,211,252,.35)}
*{box-sizing:border-box}html,body{margin:0;padding:0}
body{font-family:Georgia,'Palatino Linotype',serif;color:var(--ink);min-height:100vh;
 background:radial-gradient(1100px 520px at 50% -10%,#155e75 0%,transparent 60%),
 radial-gradient(800px 500px at 90% 110%,#7c2d12 0%,transparent 55%),
 linear-gradient(180deg,#06283d 0%,#041a2b 55%,#020f1a 100%);background-attachment:fixed}
body.large-text{font-size:19px}body.large-text .card-text,body.large-text .small{font-size:1.02rem}
body.colorblind .el-chip{outline:2px dashed #fff;outline-offset:1px}
body.colorblind .hp-fill{background:repeating-linear-gradient(45deg,#22d3ee 0 8px,#0e7490 8px 16px)}
body.reduced-motion *{animation:none!important;transition:none!important}
#app{max-width:1180px;margin:0 auto;padding:18px 16px 40px}
button{font-family:inherit;cursor:pointer}
.btn{background:linear-gradient(180deg,#0e4a6e,#083350);color:var(--ink);border:1px solid var(--line);
 border-radius:12px;padding:10px 18px;font-size:1rem;letter-spacing:.02em;transition:transform .12s,box-shadow .12s}
.btn:hover{transform:translateY(-1px);box-shadow:0 6px 18px rgba(0,0,0,.45)}
.btn.primary{background:linear-gradient(180deg,#f5c451,#d97706);color:#231303;border-color:#fde68a;font-weight:700}
.btn.danger{background:linear-gradient(180deg,#7f1d1d,#450a0a);border-color:#fca5a5}
.btn:disabled{opacity:.45;cursor:not-allowed;transform:none}
.panel{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:18px;
 box-shadow:0 14px 34px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.08)}
.logo{font-size:clamp(3.4rem,11vw,6.2rem);letter-spacing:.22em;margin:6px 0 0;text-align:center;line-height:1;
 background:linear-gradient(180deg,#fef3c7,#f5c451 55%,#b45309);-webkit-background-clip:text;background-clip:text;color:transparent;
 text-shadow:0 0 42px rgba(245,196,81,.0);filter:drop-shadow(0 4px 14px rgba(0,0,0,.6))}
.subtitle{text-align:center;letter-spacing:.34em;text-transform:uppercase;color:var(--muted);font-size:.82rem;margin-top:4px}
.tagline{text-align:center;font-style:italic;color:#cdeffd;margin:12px auto 4px;max-width:640px;font-size:1.08rem}
.waves{text-align:center;color:#38bdf8;letter-spacing:.6em;margin:8px 0 2px}
.chips{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:14px 0}
.chip{background:var(--panel2);border:1px solid var(--line);border-radius:999px;padding:5px 14px;font-size:.9rem}
.chip b{color:var(--gold)}
h2.section{text-align:center;letter-spacing:.18em;text-transform:uppercase;font-size:1rem;color:var(--gold);margin:26px 0 12px}
.hero-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}
.hero-card{text-align:left;background:var(--panel);border:2px solid var(--line);border-radius:16px;padding:16px;color:var(--ink);width:100%}
.hero-card.selected{border-color:var(--gold);box-shadow:0 0 0 2px rgba(245,196,81,.35),0 12px 26px rgba(0,0,0,.5)}
.hero-glyph{font-size:2.6rem;line-height:1}
.hero-name{font-size:1.3rem;font-weight:700;margin-top:6px}.hero-title{color:var(--gold);font-style:italic}
.small{color:var(--muted);font-size:.92rem;line-height:1.45}
.mode-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px}
.mode-card{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:18px;text-align:left;color:var(--ink);width:100%}
.mode-card:hover{border-color:var(--gold)}
.mode-icon{font-size:2rem}.mode-name{font-size:1.18rem;font-weight:700;margin:6px 0 4px}
select{background:#083350;color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:6px 10px;font-family:inherit}
.toggle-row{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
.toggle{display:flex;align-items:center;gap:8px;background:var(--panel2);border:1px solid var(--line);
 border-radius:999px;padding:8px 14px;color:var(--ink)}
.toggle .dot{width:12px;height:12px;border-radius:50%;background:#475569;border:1px solid #94a3b8}
.toggle.on{border-color:var(--gold)}.toggle.on .dot{background:var(--gold)}
/* battle */
.fighter-bar{display:flex;align-items:center;gap:14px;background:var(--panel);border:1px solid var(--line);
 border-radius:16px;padding:10px 16px;margin:10px 0;position:relative}
.avatar{font-size:2.4rem;width:64px;height:64px;display:grid;place-items:center;border-radius:50%;
 background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.35),transparent 55%),var(--panel2);border:2px solid var(--gold);flex:none}
.fighter-main{flex:1;min-width:0}.fighter-name{font-weight:700;font-size:1.12rem}
.hp-track{height:16px;background:rgba(0,0,0,.55);border:1px solid var(--line);border-radius:999px;overflow:hidden;margin-top:5px}
.hp-fill{height:100%;background:linear-gradient(90deg,#22d3ee,#34d399);transition:width .5s}
.hp-fill.low{background:linear-gradient(90deg,#ef4444,#f97316)}
.pips{letter-spacing:2px;color:var(--gold);white-space:nowrap}
.card-backs{display:flex;gap:4px}
.card-back{width:26px;height:38px;border-radius:5px;border:1px solid var(--gold);
 background:repeating-linear-gradient(45deg,#0c4a6e 0 6px,#082f49 6px 12px);display:grid;place-items:center;color:var(--gold);font-size:.8rem}
.tide-bar{display:flex;align-items:center;justify-content:center;gap:16px;margin:8px 0;flex-wrap:wrap}
.tide-dial{display:flex;align-items:center;gap:10px;background:var(--panel2);border:1px solid var(--gold);
 border-radius:999px;padding:7px 18px;font-size:1.02rem}
.tide-dial .now{font-weight:700}.tide-dial .next{color:var(--muted)}
.el-chip{display:inline-block;border-radius:999px;padding:1px 9px;font-size:.78rem;font-weight:700;color:#0b1220}
.lanes{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:10px 0}
.lane{background:linear-gradient(180deg,rgba(12,74,110,.55),rgba(4,26,43,.85));border:1px solid var(--line);
 border-radius:16px;padding:10px;min-height:196px;position:relative}
.lane.playable{border-color:var(--gold);box-shadow:0 0 0 2px rgba(245,196,81,.4),0 0 22px rgba(245,196,81,.25);cursor:pointer}
.lane-head{display:flex;justify-content:space-between;align-items:center;font-weight:700;letter-spacing:.06em}
.lane-power{display:flex;justify-content:space-between;margin:6px 0;font-size:.95rem}
.lane-power .foe{color:#fca5a5}.lane-power .mine{color:#6ee7b7}
.lane-cards{display:flex;flex-wrap:wrap;gap:6px;min-height:74px;align-content:flex-start}
.lane-cards.foe{border-bottom:1px dashed rgba(125,211,252,.4);padding-bottom:7px;margin-bottom:7px}
.mini-card{width:64px;border-radius:9px;padding:5px 4px;text-align:center;color:#0b1220;position:relative;
 border:2px solid rgba(255,255,255,.65);box-shadow:0 4px 10px rgba(0,0,0,.45)}
.mini-card .g{font-size:1.45rem;line-height:1.1}.mini-card .n{font-size:.58rem;font-weight:700;line-height:1.15;min-height:1.3em}
.mini-card .pw{position:absolute;right:-5px;bottom:-5px;background:#111827;color:#fff;border:1.5px solid var(--gold);
 border-radius:50%;width:22px;height:22px;display:grid;place-items:center;font-weight:700;font-size:.82rem}
.empty-lane{color:rgba(159,198,221,.55);font-style:italic;font-size:.85rem;padding:8px 2px}
.hand{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin:14px 0 6px}
.game-card{width:168px;min-height:232px;border-radius:15px;padding:10px;text-align:left;color:#0b1220;position:relative;
 border:3px solid rgba(255,255,255,.75);box-shadow:0 12px 24px rgba(0,0,0,.55);transition:transform .15s,box-shadow .15s;
 display:flex;flex-direction:column;gap:4px}
.game-card:hover{transform:translateY(-6px)}
.game-card.selected{transform:translateY(-14px) scale(1.04);box-shadow:0 0 0 3px var(--gold),0 18px 34px rgba(0,0,0,.65)}
.game-card.unaffordable{filter:grayscale(.55) brightness(.72)}
.game-card.rarity-rare{border-color:#f5c451}.game-card.rarity-epic{border-color:#c084fc}
.game-card.rarity-legendary{border-color:#fde68a;box-shadow:0 0 18px rgba(245,196,81,.55)}
.card-top{display:flex;justify-content:space-between;align-items:center}
.cost{width:30px;height:30px;border-radius:50%;background:#0c4a6e;color:#fff;border:2px solid #fff;
 display:grid;place-items:center;font-weight:800}
.card-glyph{font-size:3rem;text-align:center;line-height:1.15;text-shadow:0 3px 8px rgba(0,0,0,.3)}
.card-name{font-weight:800;font-size:1.02rem;line-height:1.15;text-align:center}
.card-text{font-size:.82rem;line-height:1.35;background:rgba(255,255,255,.55);border-radius:8px;padding:5px 7px;flex:1}
.card-flavor{font-size:.72rem;font-style:italic;opacity:.75;text-align:center}
.card-foot{display:flex;justify-content:space-between;align-items:center;font-size:.78rem;font-weight:700}
.power-badge{background:#111827;color:#fff;border:2px solid var(--gold);border-radius:50%;width:34px;height:34px;
 display:grid;place-items:center;font-size:1.05rem}
.controls{display:flex;gap:12px;justify-content:center;align-items:center;flex-wrap:wrap;margin:12px 0}
.log-panel{background:rgba(2,15,26,.8);border:1px solid var(--line);border-radius:14px;padding:10px 16px;
 max-height:132px;overflow:auto;font-size:.92rem;line-height:1.5}
.log-panel div{border-bottom:1px dotted rgba(125,211,252,.18);padding:2px 0}
.toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);background:#7f1d1d;color:#fff;
 border:1px solid #fca5a5;border-radius:12px;padding:11px 20px;z-index:60;box-shadow:0 12px 30px rgba(0,0,0,.6);max-width:90vw;text-align:center}
.overlay{position:fixed;inset:0;background:rgba(2,12,22,.86);display:grid;place-items:center;z-index:50;padding:18px}
.overlay .panel{max-width:680px;max-height:88vh;overflow:auto;width:100%}
.overlay h2{color:var(--gold);margin-top:0}
.damage-float{position:absolute;right:18px;top:-8px;color:#f87171;font-weight:800;font-size:1.5rem;
 animation:floatUp 1.4s ease-out forwards;text-shadow:0 2px 8px #000}
@keyframes floatUp{from{opacity:0;transform:translateY(10px)}25%{opacity:1}to{opacity:0;transform:translateY(-26px)}}
/* campaign + album */
.map-track{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px;margin-top:16px}
.stop{background:var(--panel);border:2px solid var(--line);border-radius:16px;padding:18px;text-align:center;color:var(--ink);width:100%}
.stop.unlocked:hover{border-color:var(--gold)}
.stop.locked{opacity:.5;filter:grayscale(.7);cursor:not-allowed}
.stop .g{font-size:2.8rem}.stop .route{color:var(--gold);letter-spacing:.2em;font-size:.78rem;text-transform:uppercase}
.album-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:14px;justify-items:center}
.album-card.locked{filter:grayscale(1) brightness(.45)}
.badges-row{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin:14px 0}
.badge{background:var(--panel2);border:1px solid var(--line);border-radius:14px;padding:10px 14px;text-align:center;min-width:118px}
.badge.earned{border-color:var(--gold)}.badge.locked{opacity:.45;filter:grayscale(.8)}
.badge .g{font-size:1.8rem}
/* end screens */
.end-wrap{text-align:center;padding:44px 18px}
.end-glyph{font-size:5.4rem;line-height:1}
.end-title{font-size:clamp(2.6rem,9vw,4.6rem);letter-spacing:.14em;margin:10px 0 4px}
.end-title.win{background:linear-gradient(180deg,#fef3c7,#f5c451,#b45309);-webkit-background-clip:text;background-clip:text;color:transparent}
.end-title.lose{color:#fca5a5}
@media(max-width:760px){.lanes{grid-template-columns:1fr}.game-card{width:148px}.fighter-bar{flex-wrap:wrap}}
/* Compact 1280x800 fit. style.css shares several class names with this
   sheet, so reset its oversized geometry (84px round tide dial, 218px
   hero cards, 154px mode cards, 182px hand, ribbon/card-back art) and
   keep every screen inside one viewport without scrolling. */
#app{padding:10px 16px 10px}
.btn{min-height:0;padding:7px 16px}
.waves{margin:0;font-size:.8rem}
.logo{font-size:3rem;margin-top:0}
.subtitle{font-size:.74rem;margin-top:2px}
.tagline{margin:6px auto 2px;font-size:.96rem;max-width:880px}
.chips{margin:8px 0 2px}.chip{padding:3px 12px;font-size:.85rem}
h2.section{margin:11px 0 7px;font-size:.92rem}
.hero-row{gap:10px}
.hero-card{position:relative;width:auto;min-height:0;padding:10px 14px}
.hero-card.selected::after{content:none}
.hero-card .hero-glyph{display:inline-block;font-size:1.5rem;vertical-align:-4px;margin-right:8px}
.hero-card .hero-name{display:inline-block;font-size:1.12rem;margin-top:0}
.hero-card .hero-title{margin-top:1px}
.hero-card p{margin:4px 0 0}
.hero-card .chip{position:absolute;top:10px;right:12px;padding:1px 10px;font-size:.78rem}
.mode-grid{grid-template-columns:repeat(3,1fr);gap:10px}
.mode-card{min-height:0;padding:11px 14px}
.mode-card .mode-icon{width:34px;height:34px;margin-bottom:5px;font-size:1.05rem}
.mode-name{font-size:1.05rem;margin:2px 0 3px}
.mode-card .small{line-height:1.35}
.quick-row{display:flex;align-items:center;gap:10px;margin-top:8px;flex-wrap:wrap}
.toggle{width:auto;height:auto;padding:6px 14px}
.toggle::after{content:none}
.fighter-bar{padding:6px 14px;margin:5px 0;gap:12px}
.avatar{width:46px;height:46px;font-size:1.7rem;border-width:2px}
.fighter-name{font-size:1.02rem}
.hp-track{height:10px;margin-top:3px}
.fighter-main .small{font-size:.82rem}
.card-back{width:24px;height:34px}
.card-back::before,.card-back::after{content:none}
.tide-bar{margin:5px 0;gap:10px;flex-wrap:nowrap}
.tide-dial{width:auto;height:auto;margin:0;border:1px solid var(--gold);border-radius:999px;
 padding:5px 16px;white-space:nowrap;background:var(--panel2);
 box-shadow:0 6px 16px rgba(0,0,0,.4)}
.tide-dial::before,.tide-dial::after{content:none}
.lanes{gap:10px;margin:5px 0}
.lane{min-height:0;padding:8px 10px;gap:4px}
.lane::before{content:none}
.lane-head{font-size:.95rem}
.lane-power{margin:2px 0;padding:2px 12px;font-size:.9rem}
.lane-cards{min-height:64px;gap:6px}
.lane-cards.foe{padding-bottom:5px;margin-bottom:5px}
.mini-card{width:62px;padding:4px 3px 10px}
.mini-card .pw{width:19px;height:19px;font-size:.75rem;right:-4px;bottom:-4px}
.mini-card .g{font-size:1.3rem}
.mini-card .n{font-size:.54rem;white-space:normal;overflow-wrap:break-word}
.empty-lane{padding:4px 2px;font-size:.8rem}
.hand{min-height:0;padding:9px 10px 5px;margin:6px 0 2px;gap:9px}
.game-card{width:104px;height:146px;min-height:146px;padding:6px 8px;gap:1px;border-width:2px;overflow:hidden}
.game-card:hover{transform:translateY(-4px)}
.game-card.selected{transform:translateY(-8px) scale(1.03)}
.cost{width:22px;height:22px;font-size:.82rem}
.el-chip{font-size:.62rem;padding:1px 6px;white-space:nowrap}
.card-glyph{font-size:1.4rem;line-height:1.05}
.card-name{font-size:.8rem;line-height:1.12}
.card-text{font-size:.66rem;line-height:1.22;padding:3px 6px;min-height:0}
.hand .card-flavor{display:none}
.card-foot{font-size:.68rem;margin-top:auto}
.power-badge{width:24px;height:24px;font-size:.88rem}
.controls{margin:7px 0 4px;gap:10px}
.log-panel{max-height:60px;padding:7px 14px;font-size:.86rem;line-height:1.4}
.damage-float{left:24px;right:auto;top:-9px;font-size:1.05rem;padding:0 8px;border-radius:999px;
 background:rgba(127,29,29,.92);border:1px solid #fca5a5;animation:floatUp 1.2s ease-out forwards}
@keyframes floatUp{0%{opacity:0;transform:translateY(8px)}25%{opacity:1;transform:translateY(0)}
 100%{opacity:.95;transform:translateY(-3px)}}
.album-grid{grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:10px}
.album-card{padding:7px 8px;gap:2px;align-items:stretch;text-align:left}
.game-card.album-card{height:auto;min-height:176px}
.badges-row{margin:8px 0}.badge{padding:8px 12px}.badge .g{font-size:1.4rem}
.map-track{gap:10px;margin-top:10px}
.stop{padding:12px}.stop .g{font-size:2rem}
.end-wrap{padding:24px 18px}.end-glyph{font-size:3.6rem}
@media(max-width:820px){.mode-grid{grid-template-columns:1fr 1fr}.hero-row{grid-template-columns:1fr}
 .tide-bar{flex-wrap:wrap}.game-card{width:96px}}
`;
document.head.appendChild(style);

/* ---------------- match lifecycle ---------------- */

function fallbackMatch(cfg) {
  const ids = (CARDS || []).map((c) => c.id);
  let n = 0;
  const draw = (count) =>
    Array.from({ length: count }, () => ({ uid: `u${++n}`, cardId: ids[(n * 7 + 3) % ids.length] }));
  const cap = captainById.get(cfg.captainId) || {};
  const side = (hp) => ({
    hp, maxHp: hp, energy: 3, maxEnergy: 3, hand: draw(5), deck: ids.slice(),
    lanes: [[], [], []], shield: 0,
  });
  return {
    turn: 1, phase: 'play', tideIndex: 0, mode: cfg.mode, winner: null,
    log: ['The tide rises. The duel begins!'],
    player: side(30), enemy: side(cap.hp || 30),
  };
}

function makeMatch(cfg) {
  const options = {
    mode: cfg.mode,
    heroId: cfg.heroId,
    captainId: cfg.captainId,
    difficulty: cfg.difficulty || difficulty,
    seed: cfg.seed,
  };
  let state = safe(() => createMatch(options), null);
  if (!state || !state.player || !state.enemy) {
    state = safe(() => createMatch(cfg.mode, cfg.heroId, cfg.captainId, cfg.seed), null);
  }
  if (!state || !state.player || !state.enemy) state = fallbackMatch(cfg);
  state.mode = state.mode || cfg.mode;
  if (!Array.isArray(state.log)) state.log = [];
  for (const side of ['player', 'enemy']) {
    const s = state[side];
    if (!Array.isArray(s.hand)) s.hand = [];
    if (!Array.isArray(s.lanes)) s.lanes = [[], [], []];
    if (typeof s.shield !== 'number') s.shield = 0;
    if (typeof s.maxHp !== 'number') s.maxHp = s.hp || 30;
    if (typeof s.maxEnergy !== 'number') s.maxEnergy = s.energy || 0;
  }
  return state;
}

function startMatch(cfg) {
  matchConfig = { difficulty, ...cfg, heroId: cfg.heroId || selectedHeroId };
  match = makeMatch(matchConfig);
  activeSide = 'player';
  selectedUid = null;
  passPending = null;
  resultRecorded = false;
  endInfo = null;
  lastDamage = { player: 0, enemy: 0 };
  screen = 'battle';
  playSfx('start');
  if (!ambienceStarted) {
    ambienceStarted = true;
    safe(() => startAmbience(), null);
  }
  render();
}

function captainForDifficulty(level) {
  const wanted = String(level || '').toLowerCase();
  return (
    (CAPTAINS || []).find((c) => String(c.difficulty || '').toLowerCase() === wanted) ||
    CAPTAINS[Math.min(2, CAPTAINS.length - 1)] ||
    CAPTAINS[0] ||
    {}
  );
}

function badgeList(value) {
  if (!Array.isArray(value)) return [];
  return value.map((b) => (b && typeof b === 'object' ? b.id : b)).filter(Boolean);
}

function finishMatch(win, reason) {
  if (resultRecorded) return;
  resultRecorded = true;
  const before = new Set(badgeList(meta.badges));
  const result = {
    win: !!win,
    mode: matchConfig.mode,
    captainId: matchConfig.captainId,
    heroId: matchConfig.heroId,
    difficulty: matchConfig.difficulty,
    turn: match ? match.turn : 0,
  };
  // recordResult may return a fresh meta, mutate ours in place, or accept
  // only the result object — try each shape once, never double-recording.
  let recorded = false;
  try {
    const updated = recordResult(meta, result);
    recorded = true;
    if (updated && typeof updated === 'object' && ('wins' in updated || 'badges' in updated)) {
      meta = { ...meta, ...updated, settings: { ...meta.settings, ...(updated.settings || {}) } };
    }
  } catch {
    try {
      const updated = recordResult(result);
      recorded = true;
      if (updated && typeof updated === 'object' && ('wins' in updated || 'badges' in updated)) {
        meta = { ...meta, ...updated, settings: { ...meta.settings, ...(updated.settings || {}) } };
      }
    } catch {
      recorded = false;
    }
  }
  if (!recorded) {
    if (win) meta.wins = (meta.wins || 0) + 1;
    else meta.losses = (meta.losses || 0) + 1;
  }
  persistMeta();
  applySettings();
  const newBadges = badgeList(meta.badges).filter((id) => !before.has(id));
  endInfo = {
    win: !!win,
    reason: reason || '',
    newBadges,
    stats: {
      turns: match ? match.turn || 1 : 1,
      playerHp: match ? Math.max(0, match.player.hp || 0) : 0,
      enemyHp: match ? Math.max(0, match.enemy.hp || 0) : 0,
      wins: meta.wins || 0,
      losses: meta.losses || 0,
    },
  };
  screen = 'end';
  playSfx(win ? 'victory' : 'defeat');
  render();
}

function checkWinner() {
  if (!match || resultRecorded) return false;
  let winner = match.winner || null;
  if (!winner && (match.enemy.hp ?? 1) <= 0 && (match.player.hp ?? 1) > 0) winner = 'player';
  if (!winner && (match.player.hp ?? 1) <= 0) winner = 'enemy';
  if (!winner) return false;
  const versus = matchConfig.mode === 'versus';
  const win = winner === 'player';
  finishMatch(
    win,
    versus
      ? `${winner === 'player' ? 'Player 1' : 'Player 2'} commands the tide!`
      : win
        ? `${captain().name || 'The captain'} yields the relic. The archipelago breathes again.`
        : `${captain().name || 'The captain'} claims the relic this time. The tide will turn.`,
  );
  return true;
}

function snapshotHp() {
  return match ? { player: match.player.hp || 0, enemy: match.enemy.hp || 0 } : { player: 0, enemy: 0 };
}
function noteDamage(before) {
  const after = snapshotHp();
  lastDamage = {
    player: Math.max(0, before.player - after.player),
    enemy: Math.max(0, before.enemy - after.enemy),
  };
}

/* ---------------- player actions ---------------- */

function selectCard(uid) {
  if (!match || passPending) return;
  selectedUid = selectedUid === uid ? null : uid;
  playSfx('select');
  render();
}

function playSelectedToLane(lane) {
  if (!match || passPending) return;
  if (!selectedUid) {
    toast('Choose a card from your hand first, then pick a lane.');
    return;
  }
  const side = matchConfig.mode === 'versus' ? activeSide : 'player';
  const before = snapshotHp();
  const res = safe(() => playCard(match, side, selectedUid, lane), null);
  if (!res || res.ok === false) {
    playSfx('error');
    toast((res && res.error) || 'That card cannot be played there right now.');
    return;
  }
  selectedUid = null;
  noteDamage(before);
  playSfx('play');
  if (!checkWinner()) render();
}

function doEndTurn() {
  if (!match || passPending || screen !== 'battle') return;
  selectedUid = null;
  const before = snapshotHp();
  if (matchConfig.mode === 'versus') {
    if (activeSide === 'player') {
      // Hand the engine turn to Player 2 (refill + draw), then pass device.
      const res = safe(() => endTurn(match), null);
      if (res && res.ok === false) {
        toast(res.error || 'You cannot end the turn yet.');
        render();
        return;
      }
      activeSide = 'enemy';
      passPending = 'enemy';
      noteDamage(before);
      playSfx('turn');
      if (!checkWinner()) render();
      return;
    }
    // Both humans have played: this endTurn resolves combat directly.
    const res = safe(() => endTurn(match), null);
    if (res && res.ok === false) {
      toast(res.error || 'The round could not be resolved.');
      render();
      return;
    }
    activeSide = 'player';
    passPending = 'player';
  } else {
    const res = safe(() => endTurn(match), null);
    if (res && res.ok === false) {
      toast(res.error || 'You cannot end the turn yet.');
      render();
      return;
    }
    // Engine split: endTurn only hands over; the AI must now play its
    // hand and resolve combat, or the round never advances.
    if (match.phase === 'play' && match.activeSide === 'enemy') {
      safe(() => aiTakeTurn(match), null);
    }
  }
  noteDamage(before);
  playSfx('turn');
  if (!checkWinner()) render();
}

function doForfeit() {
  if (!match) return;
  playSfx('forfeit');
  if (matchConfig.mode === 'versus') {
    match.winner = activeSide === 'player' ? 'enemy' : 'player';
    finishMatch(match.winner === 'player', `${activeSide === 'player' ? 'Player 1' : 'Player 2'} lowered their banner.`);
  } else {
    match.winner = 'enemy';
    finishMatch(false, 'You lowered your banner and sailed home. The relic waits for another tide.');
  }
}

/* ---------------- shared render pieces ---------------- */

// Player-facing ability name: the engine key "none" reads as a plain
// relic with no entry effect, never as the raw key.
function abilityLabel(card) {
  const key = String((card && card.ability) || 'none');
  if (key === 'none') return 'Relic';
  return key.charAt(0).toUpperCase() + key.slice(1);
}

function elChip(card) {
  const el = elementOf(card);
  return `<span class="el-chip" style="background:${esc(el.color)}">${esc(el.glyph)} ${esc(el.label)}</span>`;
}

function gameCard(entry, opts = {}) {
  const card = entryCard(entry);
  if (!card) return '';
  const el = elementOf(card);
  const uid = entryUid(entry, card.id);
  const affordable = opts.energy === undefined || (card.cost || 0) <= opts.energy;
  const classes = [
    'game-card',
    `rarity-${esc(String(card.rarity || 'common').toLowerCase())}`,
    opts.selected ? 'selected' : '',
    affordable ? '' : 'unaffordable',
    opts.locked ? 'locked' : '',
  ].join(' ');
  const inner = opts.locked
    ? `<div class="card-glyph">?</div><div class="card-name">Undiscovered Relic</div>
       <div class="card-text">Win duels and sail the campaign to reveal this card in your album.</div>
       <div class="card-foot"><span>${esc(card.rarity || '')}</span><span>🔒</span></div>`
    : `<div class="card-top"><span class="cost" title="Energy cost">${esc(card.cost ?? 0)}</span>${elChip(card)}</div>
       <div class="card-glyph">${esc(card.glyph || el.glyph)}</div>
       <div class="card-name">${esc(card.name)}</div>
       <div class="card-text"><b>${esc(abilityLabel(card))}</b> — ${esc(card.text || '')}</div>
       ${card.flavor ? `<div class="card-flavor">“${esc(card.flavor)}”</div>` : ''}
       <div class="card-foot"><span>${esc(card.rarity || 'common')}</span>
       <span class="power-badge" title="Power">${esc(entryPower(entry))}</span></div>`;
  const bg = opts.locked
    ? 'linear-gradient(165deg,#334155,#0f172a)'
    : `linear-gradient(165deg, ${el.color} 0%, #fef9c3 130%)`;
  if (opts.static) return `<div class="${classes} album-card" style="background:${bg}">${inner}</div>`;
  return `<button type="button" class="${classes}" style="background:${bg}" data-action="select-card"
    data-uid="${esc(uid)}" aria-pressed="${opts.selected ? 'true' : 'false'}"
    title="${esc(card.name)} — cost ${esc(card.cost ?? 0)}, power ${esc(entryPower(entry))}">${inner}</button>`;
}

function miniCard(entry) {
  const card = entryCard(entry);
  if (!card) return '';
  const el = elementOf(card);
  return `<div class="mini-card" style="background:linear-gradient(165deg,${esc(el.color)},#fef9c3)"
    title="${esc(card.name)} — ${esc(abilityLabel(card))}: ${esc(card.text || '')}">
    <div class="g">${esc(card.glyph || el.glyph)}</div><div class="n">${esc(card.name)}</div>
    <div class="pw">${esc(entryPower(entry))}</div></div>`;
}

function fighterBar({ glyph, name, sub, sideState, damage, showHand }) {
  const hp = Math.max(0, sideState.hp || 0);
  const maxHp = Math.max(1, sideState.maxHp || hp || 1);
  const pct = Math.round((hp / maxHp) * 100);
  const energy = sideState.energy || 0;
  const maxEnergy = sideState.maxEnergy || energy;
  const pips = '●'.repeat(Math.max(0, energy)) + '○'.repeat(Math.max(0, maxEnergy - energy));
  const backs = showHand
    ? `<div class="card-backs" title="${(sideState.hand || []).length} cards in hand">${(sideState.hand || [])
        .map(() => '<div class="card-back">≈</div>')
        .join('')}</div>`
    : '';
  return `<div class="fighter-bar">
    ${damage > 0 ? `<div class="damage-float">−${esc(damage)}</div>` : ''}
    <div class="avatar">${esc(glyph || '✦')}</div>
    <div class="fighter-main">
      <div class="fighter-name">${esc(name)} <span class="small">${esc(sub || '')}</span></div>
      <div class="hp-track"><div class="hp-fill ${pct <= 30 ? 'low' : ''}" style="width:${pct}%"></div></div>
      <div class="small">❤️ ${esc(hp)} / ${esc(maxHp)} HP
        ${sideState.shield ? `&nbsp; 🛡️ Shield ${esc(sideState.shield)}` : ''}
        &nbsp; 🂠 Deck ${(sideState.deck || []).length}</div>
    </div>
    <div class="pips" title="Energy ${esc(energy)} of ${esc(maxEnergy)}">⚡ ${esc(pips)} ${esc(energy)}/${esc(maxEnergy)}</div>
    ${backs}
  </div>`;
}

function settingsToggles() {
  const s = meta.settings || {};
  const items = [
    ['largeText', '🔠 Large text'],
    ['colorblind', '🎨 Colorblind cues'],
    ['reducedMotion', '🐢 Reduced motion'],
    ['muted', '🔇 Mute sound'],
  ];
  return `<div class="toggle-row">${items
    .map(
      ([key, label]) => `<button type="button" class="toggle ${s[key] ? 'on' : ''}" data-action="toggle-setting"
        data-key="${key}" aria-pressed="${s[key] ? 'true' : 'false'}"><span class="dot"></span>${label}</button>`,
    )
    .join('')}</div>`;
}

function howToPanel() {
  if (!showHow) return '';
  const beats = ELEMENT_KEYS.map((key) => {
    const el = ELEMENTS[key];
    const prey = el.beats && ELEMENTS[el.beats] ? ELEMENTS[el.beats] : null;
    return `<li>${esc(el.glyph)} <b>${esc(el.label)}</b>${prey ? ` overcomes ${esc(prey.glyph)} <b>${esc(prey.label)}</b>` : ''}</li>`;
  }).join('');
  return `<div class="overlay" role="dialog" aria-modal="true" aria-label="How to play">
    <div class="panel">
      <h2>🌊 How to Play ARUS</h2>
      <p><b>Goal:</b> drive the rival captain's HP to zero before yours falls. You command a hero of the
      Nusantara archipelago and a hand of living relic cards.</p>
      <p><b>Each round:</b> spend ⚡ energy to play cards into the three lanes — ⚓ Harbor, 🪸 Reef and
      🗼 Lighthouse. Click a card, then click a glowing lane. Press <b>End Turn</b> and the lanes clash:
      the stronger side in a lane strikes the rival hero for the difference.</p>
      <p><b>The Tide:</b> every round the tide favors one element, shown on the tide dial with the next
      tide beside it. Cards matching the tide surge with extra power, so time your strongest relics.</p>
      <ul>${beats}</ul>
      <p><b>Abilities</b> printed on each card trigger when played or when lanes clash — shields, surges,
      draws and strikes. Read the card: the relic always tells the truth.</p>
      <p><b>Modes:</b> sail the 5-captain Campaign, spar in a Quick Duel, ride the Daily Tide with today's
      shared seed, or pass the device in local Pass &amp; Play. Wins unlock captains, album cards and badges.</p>
      <p><b>Keys:</b> 1–7 choose a card · Q / W / E play to a lane · Enter or Space ends the turn · Esc cancels.</p>
      <div class="controls"><button class="btn primary" data-action="close-how">Set sail!</button></div>
    </div>
  </div>`;
}

/* ---------------- title screen ---------------- */

function titleScreen() {
  const dailyLabel = safe(() => dailyName(), 'Daily Tide');
  const badgeCount = badgeList(meta.badges).length;
  const heroes = (HEROES || [])
    .map(
      (h) => `<button type="button" class="hero-card ${h.id === selectedHeroId ? 'selected' : ''}"
        data-action="pick-hero" data-id="${esc(h.id)}" aria-pressed="${h.id === selectedHeroId}">
        <div class="hero-glyph">${esc(h.glyph || '✦')}</div>
        <div class="hero-name">${esc(h.name)}</div>
        <div class="hero-title">${esc(h.title || '')}</div>
        <p class="small">${esc(h.text || '')}</p>
        ${h.id === selectedHeroId ? '<span class="chip">⭐ Your hero</span>' : ''}
      </button>`,
    )
    .join('');
  return `
  <div class="waves">≈ ≈ ≈ ≈ ≈</div>
  <h1 class="logo">ARUS</h1>
  <div class="subtitle">Duel Relik Nusantara</div>
  <p class="tagline">Ride the living tide, command the relics of the archipelago,
    and out-duel the five captains who guard its shores.</p>
  <div class="chips">
    <span class="chip">🏆 Wins <b>${esc(meta.wins || 0)}</b></span>
    <span class="chip">💀 Losses <b>${esc(meta.losses || 0)}</b></span>
    <span class="chip">🎖️ Badges <b>${esc(badgeCount)}</b> / ${esc((BADGES || []).length)}</span>
    <span class="chip">🂠 Album <b>${esc(idSet(meta.collection).size)}</b> / ${esc((CARDS || []).length)}</span>
  </div>

  <h2 class="section">Choose your hero</h2>
  <div class="hero-row">${heroes}</div>

  <h2 class="section">Set sail</h2>
  <div class="mode-grid">
    <button type="button" class="mode-card" data-action="goto-campaign">
      <div class="mode-icon">🗺️</div><div class="mode-name">Campaign</div>
      <div class="small">Sail five harbors and duel the captains who guard the relics, one tide at a time.</div>
    </button>
    <div class="mode-card">
      <div class="mode-icon">⚔️</div><div class="mode-name">Quick Duel vs AI</div>
      <div class="small">A single duel against a rival captain. Pick your storm:</div>
      <div class="quick-row"><label class="small">Difficulty
        <select id="difficulty-select" aria-label="Difficulty">
          ${['easy', 'normal', 'hard'].map((d) => `<option value="${d}" ${d === difficulty ? 'selected' : ''}>${d[0].toUpperCase() + d.slice(1)}</option>`).join('')}
        </select></label>
      <button type="button" class="btn primary" data-action="start-quick">⚔️ Duel now</button></div>
    </div>
    <button type="button" class="mode-card" data-action="start-daily">
      <div class="mode-icon">🌅</div><div class="mode-name">Daily Tide</div>
      <div class="small">${esc(dailyLabel)} — today's shared seed. Same tide for every sailor, one legend to write.</div>
    </button>
    <button type="button" class="mode-card" data-action="start-versus">
      <div class="mode-icon">🤝</div><div class="mode-name">Pass &amp; Play</div>
      <div class="small">Two humans, one device. Take your turn, pass it over, and let the lanes decide.</div>
    </button>
    <button type="button" class="mode-card" data-action="goto-album">
      <div class="mode-icon">📖</div><div class="mode-name">Relic Album</div>
      <div class="small">Every relic you have discovered, and the silhouettes still waiting beyond the reef.</div>
    </button>
    <button type="button" class="mode-card" data-action="open-how">
      <div class="mode-icon">🧭</div><div class="mode-name">How to Play</div>
      <div class="small">Lanes, tides, elements and the art of the perfect turn — in one short chart.</div>
    </button>
  </div>

  <h2 class="section">Settings</h2>
  ${settingsToggles()}
  <p class="small" style="text-align:center;margin:8px 0 0">≈ ARUS · a duel of tides and relics ≈</p>`;
}

/* ---------------- campaign map ---------------- */

function campaignStops() {
  const raw = Array.isArray(CAMPAIGN_STOPS) && CAMPAIGN_STOPS.length ? CAMPAIGN_STOPS : (CAPTAINS || []).map((c) => c.id);
  return raw.map((stop, i) => {
    const captainId =
      typeof stop === 'string' ? stop : stop.captainId || stop.captain || stop.id || (CAPTAINS[i] && CAPTAINS[i].id);
    const cap = captainById.get(captainId) || CAPTAINS[i] || {};
    return {
      index: i,
      captainId: cap.id || captainId,
      captain: cap,
      place: (stop && typeof stop === 'object' && (stop.place || stop.name || stop.title)) || LANE_NAMES[i % 3] + ' Harbor',
      blurb: (stop && typeof stop === 'object' && (stop.blurb || stop.desc || stop.text || stop.description)) || cap.quote || '',
    };
  });
}

function stopUnlocked(stop) {
  if (stop.index === 0) return true;
  const unlocked = meta.unlockedCaptains;
  if (typeof unlocked === 'number') return stop.index < unlocked;
  const set = idSet(unlocked);
  return set.has(stop.captainId) || set.has(stop.index) || set.has(String(stop.index));
}

function campaignScreen() {
  const stops = campaignStops()
    .map((stop) => {
      const cap = stop.captain;
      const unlocked = stopUnlocked(stop);
      return `<button type="button" class="stop ${unlocked ? 'unlocked' : 'locked'}"
        data-action="start-campaign" data-id="${esc(stop.captainId)}" ${unlocked ? '' : 'disabled'}
        aria-label="${esc(cap.name || 'Captain')} ${unlocked ? '' : '(locked)'}">
        <div class="route">Stop ${stop.index + 1} · ${esc(stop.place)}</div>
        <div class="g">${esc(unlocked ? cap.glyph || '🏴‍☠️' : '🔒')}</div>
        <div class="hero-name">${esc(cap.name || 'Unknown Captain')}</div>
        <div class="hero-title">${esc(cap.title || '')}</div>
        <p class="small">❤️ ${esc(cap.hp ?? '?')} HP · ${esc(cap.difficulty || 'normal')}</p>
        <p class="small"><i>“${esc(stop.blurb)}”</i></p>
        ${unlocked ? '<span class="chip">⚔️ Duel</span>' : '<span class="chip">🔒 Beat the previous captain</span>'}
      </button>`;
    })
    .join('');
  return `
  <div class="waves">≈ ≈ ≈</div>
  <h1 class="logo" style="font-size:clamp(2.2rem,7vw,3.6rem)">CAMPAIGN</h1>
  <div class="subtitle">Five captains · five harbors · one relic tide</div>
  <p class="tagline">Sailing as ${esc(hero().glyph || '')} <b>${esc(hero().name || 'your hero')}</b>.
    Defeat each captain to open the next harbor.</p>
  <div class="map-track">${stops}</div>
  <div class="controls"><button class="btn" data-action="goto-title">← Back to title</button></div>`;
}

/* ---------------- album ---------------- */

function albumScreen() {
  const owned = idSet(meta.collection);
  const earned = idSet(meta.badges);
  const badges = (BADGES || [])
    .map((b) => {
      const has = earned.has(b.id);
      return `<div class="badge ${has ? 'earned' : 'locked'}">
        <div class="g">${esc(has ? b.glyph || '🎖️' : '🔒')}</div>
        <div><b>${esc(b.name || b.id)}</b></div>
        <div class="small">${esc(b.text || b.description || '')}</div></div>`;
    })
    .join('');
  const cards = (CARDS || [])
    .map((card) => gameCard({ uid: card.id, cardId: card.id }, { static: true, locked: !owned.has(card.id) }))
    .join('');
  return `
  <div class="waves">≈ ≈ ≈</div>
  <h1 class="logo" style="font-size:clamp(2.2rem,7vw,3.6rem)">ALBUM</h1>
  <div class="subtitle">Relics discovered ${esc(owned.size)} / ${esc((CARDS || []).length)}</div>
  <h2 class="section">Badges</h2>
  <div class="badges-row">${badges || '<span class="small">No badges charted yet.</span>'}</div>
  <h2 class="section">Relic cards</h2>
  <div class="album-grid">${cards}</div>
  <div class="controls"><button class="btn" data-action="goto-title">← Back to title</button></div>`;
}

/* ---------------- battle ---------------- */

function battleScreen() {
  const versus = matchConfig.mode === 'versus';
  const mine = versus ? activeSide : 'player';
  const foe = mine === 'player' ? 'enemy' : 'player';
  const cap = captain();
  const myHero = hero();
  const foeName = versus ? (foe === 'player' ? 'Player 1' : 'Player 2') : cap.name || 'Rival Captain';
  const foeSub = versus ? 'waiting across the tide' : cap.title || '';
  const myName = versus ? (mine === 'player' ? 'Player 1' : 'Player 2') : myHero.name || 'You';
  const mySub = versus ? 'your move — then pass the device' : myHero.title || '';
  const tide = ELEMENTS[currentTide(match)] || {};
  const upcoming = ELEMENTS[nextTide(match)] || {};
  const myEnergy = match[mine].energy || 0;

  const lanes = [0, 1, 2]
    .map((lane) => {
      const foeCards = sideLanes(match, foe)[lane];
      const myCards = sideLanes(match, mine)[lane];
      return `<div class="lane ${selectedUid ? 'playable' : ''}" data-action="play-lane" data-lane="${lane}"
        role="button" tabindex="0" aria-label="${esc(LANE_NAMES[lane])} lane">
        <div class="lane-head"><span>${esc(LANE_GLYPHS[lane])} ${esc(LANE_NAMES[lane])}</span>
        <span class="small">${'QWE'[lane]}</span></div>
        <div class="lane-power"><span class="foe">▲ ${esc(powerOf(match, foe, lane))}</span>
        <span class="mine">${esc(powerOf(match, mine, lane))} ▼</span></div>
        <div class="lane-cards foe">${foeCards.length ? foeCards.map(miniCard).join('') : '<span class="empty-lane">open water…</span>'}</div>
        <div class="lane-cards">${myCards.length ? myCards.map(miniCard).join('') : '<span class="empty-lane">your relics anchor here</span>'}</div>
      </div>`;
    })
    .join('');

  const hand = (match[mine].hand || [])
    .map((entry) =>
      gameCard(entry, { energy: myEnergy, selected: entryUid(entry, '') === selectedUid }),
    )
    .join('');

  const log = (match.log || []).slice(-3).map((line) => `<div>${esc(line)}</div>`).join('');

  const passOverlay = passPending
    ? `<div class="overlay" role="dialog" aria-modal="true">
        <div class="panel" style="text-align:center">
          <div class="end-glyph">🤝</div>
          <h2>Pass the device</h2>
          <p>${esc(passPending === 'player' ? 'Player 1' : 'Player 2')}, the tide is yours.
          No peeking at the other hand, sailor.</p>
          <div class="controls"><button class="btn primary" data-action="pass-continue">I am ${esc(passPending === 'player' ? 'Player 1' : 'Player 2')} — show my hand</button></div>
        </div>
      </div>`
    : '';

  return `
  ${fighterBar({
    glyph: versus ? '🏴‍☠️' : cap.glyph,
    name: foeName,
    sub: foeSub,
    sideState: match[foe],
    damage: lastDamage[foe],
    showHand: true,
  })}
  <div class="tide-bar">
    <span class="chip">Round <b>${esc(match.turn || 1)}</b></span>
    <div class="tide-dial" title="Cards of the tide element surge this round">
      <span>🌊 Tide</span>
      <span class="now" style="color:${esc(tide.color || '#7dd3fc')}">${esc(tide.glyph || '')} ${esc(tide.label || currentTide(match))}</span>
      <span class="next">next → ${esc(upcoming.glyph || '')} ${esc(upcoming.label || nextTide(match))}</span>
    </div>
    <span class="chip">${esc(
      matchConfig.mode === 'campaign' ? '🗺️ Campaign' :
      matchConfig.mode === 'daily' ? '🌅 Daily Tide' :
      versus ? '🤝 Pass & Play' : '⚔️ Quick Duel',
    )}</span>
  </div>
  <div class="lanes">${lanes}</div>
  ${fighterBar({
    glyph: myHero.glyph,
    name: myName,
    sub: mySub,
    sideState: match[mine],
    damage: lastDamage[mine],
    showHand: false,
  })}
  <div class="hand" aria-label="Your hand">${hand || '<p class="small">Your hand is empty — end the turn and draw with the tide.</p>'}</div>
  <div class="controls">
    <button class="btn primary" data-action="end-turn">🌊 End Turn ${versus ? `(${esc(myName)})` : ''}</button>
    <button class="btn danger" data-action="forfeit">🏳️ Forfeit</button>
    <button class="btn" data-action="open-how">🧭 How to play</button>
  </div>
  <p class="small" style="text-align:center;margin:2px 0 6px">Click a card, then a lane · Keys 1–7 pick a card, Q/W/E play it, Enter ends the turn, Esc cancels.</p>
  <div class="log-panel" aria-label="Battle log">${log || '<div>The sea is quiet… for now.</div>'}</div>
  ${passOverlay}`;
}

/* ---------------- end screen ---------------- */

function nextCaptainId() {
  const stops = campaignStops();
  const idx = stops.findIndex((s) => s.captainId === matchConfig.captainId);
  if (idx < 0 || idx + 1 >= stops.length) return null;
  return stops[idx + 1].captainId;
}

function endScreen() {
  const info = endInfo || { win: true, reason: '', newBadges: [], stats: {} };
  const stats = info.stats || {};
  const badgeById = new Map((BADGES || []).map((b) => [b.id, b]));
  const rewards = (info.newBadges || [])
    .map((id) => {
      const b = badgeById.get(id) || { glyph: '🎖️', name: id, text: '' };
      return `<div class="badge earned"><div class="g">${esc(b.glyph || '🎖️')}</div>
        <div><b>New badge: ${esc(b.name || id)}</b></div><div class="small">${esc(b.text || '')}</div></div>`;
    })
    .join('');
  const nextId = info.win && matchConfig.mode === 'campaign' ? nextCaptainId() : null;
  const nextCap = nextId ? captainById.get(nextId) : null;
  return `
  <div class="panel end-wrap">
    <div class="waves">≈ ≈ ≈ ≈ ≈</div>
    <div class="end-glyph">${info.win ? '🏆' : '🌧️'}</div>
    <h1 class="end-title ${info.win ? 'win' : 'lose'}">${info.win ? 'VICTORY' : 'DEFEAT'}</h1>
    <div class="subtitle">${info.win ? 'The tide answers to you' : 'The sea keeps its secret — this time'}</div>
    <p class="tagline">${esc(info.reason || '')}</p>
    <div class="chips">
      <span class="chip">🔁 Rounds <b>${esc(stats.turns ?? 1)}</b></span>
      <span class="chip">❤️ Your HP <b>${esc(stats.playerHp ?? 0)}</b></span>
      <span class="chip">🏴‍☠️ Rival HP <b>${esc(stats.enemyHp ?? 0)}</b></span>
      <span class="chip">🏆 Career wins <b>${esc(stats.wins ?? meta.wins ?? 0)}</b></span>
      <span class="chip">💀 Career losses <b>${esc(stats.losses ?? meta.losses ?? 0)}</b></span>
    </div>
    ${rewards ? `<h2 class="section">Rewards</h2><div class="badges-row">${rewards}</div>` : ''}
    ${info.win ? '<p class="small">Relics from this duel have been charted in your album.</p>' : '<p class="small">Study the tide dial, save a surge for the right round, and sail again.</p>'}
    <div class="controls">
      ${nextCap ? `<button class="btn primary" data-action="next-captain" data-id="${esc(nextId)}">⛵ Next Captain: ${esc(nextCap.name)}</button>` : ''}
      <button class="btn ${nextCap ? '' : 'primary'}" data-action="play-again">↻ Play Again</button>
      <button class="btn" data-action="goto-album">📖 Album</button>
      <button class="btn" data-action="goto-title">⌂ Title</button>
    </div>
  </div>`;
}

/* ---------------- render + events ---------------- */

function render() {
  if (!app) return;
  let html = '';
  if (screen === 'campaign') html = campaignScreen();
  else if (screen === 'album') html = albumScreen();
  else if (screen === 'battle' && match) html = battleScreen();
  else if (screen === 'end') html = endScreen();
  else html = titleScreen();
  app.innerHTML = html + howToPanel() + (toastText ? `<div class="toast" role="alert">${esc(toastText)}</div>` : '');
  const select = document.getElementById('difficulty-select');
  if (select) {
    select.addEventListener('change', (event) => {
      difficulty = event.target.value;
      playSfx('select');
    });
  }
  const logPanel = app.querySelector('.log-panel');
  if (logPanel) logPanel.scrollTop = logPanel.scrollHeight;
}

function handleAction(action, el) {
  switch (action) {
    case 'pick-hero':
      selectedHeroId = el.dataset.id;
      playSfx('select');
      render();
      break;
    case 'goto-title':
      screen = 'title';
      selectedUid = null;
      playSfx('click');
      render();
      break;
    case 'goto-campaign':
      screen = 'campaign';
      playSfx('click');
      render();
      break;
    case 'goto-album':
      screen = 'album';
      playSfx('click');
      render();
      break;
    case 'open-how':
      showHow = true;
      playSfx('click');
      render();
      break;
    case 'close-how':
      showHow = false;
      playSfx('click');
      render();
      break;
    case 'toggle-setting': {
      const key = el.dataset.key;
      meta.settings = { ...(meta.settings || {}), [key]: !(meta.settings || {})[key] };
      persistMeta();
      applySettings();
      playSfx('click');
      render();
      break;
    }
    case 'start-quick': {
      const cap = captainForDifficulty(difficulty);
      startMatch({ mode: 'quick', captainId: cap.id, difficulty });
      break;
    }
    case 'start-daily': {
      const seed = safe(() => dailySeed(), 'daily');
      const cap = captainForDifficulty('normal');
      startMatch({ mode: 'daily', captainId: cap.id, seed, difficulty: 'normal' });
      break;
    }
    case 'start-versus': {
      const cap = captainForDifficulty('normal');
      startMatch({ mode: 'versus', captainId: cap.id, difficulty: 'normal' });
      break;
    }
    case 'start-campaign':
      startMatch({ mode: 'campaign', captainId: el.dataset.id, difficulty });
      break;
    case 'next-captain':
      startMatch({ mode: 'campaign', captainId: el.dataset.id, difficulty });
      break;
    case 'play-again':
      startMatch({ ...matchConfig });
      break;
    case 'select-card':
      selectCard(el.dataset.uid);
      break;
    case 'play-lane':
      playSelectedToLane(Number(el.dataset.lane));
      break;
    case 'end-turn':
      doEndTurn();
      break;
    case 'forfeit':
      doForfeit();
      break;
    case 'pass-continue':
      passPending = null;
      playSfx('turn');
      render();
      break;
    default:
      break;
  }
}

if (app) {
  app.addEventListener('click', (event) => {
    const el = event.target.closest('[data-action]');
    if (!el || el.disabled) return;
    // Lane clicks bubble from mini-cards; card clicks must not also hit a lane.
    handleAction(el.dataset.action, el);
  });
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (showHow) {
      showHow = false;
      render();
    } else if (selectedUid) {
      selectedUid = null;
      render();
    }
    return;
  }
  if (screen !== 'battle' || !match || passPending || showHow) return;
  // Let form controls and focused buttons keep their native Enter/Space
  // behaviour so a focused End Turn button never fires twice.
  const target = event.target;
  if (target && target.closest && target.closest('select, input, textarea')) return;
  if ((event.key === 'Enter' || event.key === ' ') && target && target.closest && target.closest('button')) return;
  const key = event.key.toLowerCase();
  if (/^[1-7]$/.test(key)) {
    const side = matchConfig.mode === 'versus' ? activeSide : 'player';
    const entry = (match[side].hand || [])[Number(key) - 1];
    if (entry) selectCard(entryUid(entry, ''));
  } else if (key === 'q' || key === 'w' || key === 'e') {
    playSelectedToLane('qwe'.indexOf(key));
  } else if (key === 'enter' || key === ' ') {
    event.preventDefault();
    doEndTurn();
  }
});

/* ---------------- deterministic screenshot states (?shot=...) ---------------- */

function shotBattle() {
  const cap = CAPTAINS[1] || CAPTAINS[0] || {};
  matchConfig = { mode: 'campaign', captainId: cap.id, heroId: selectedHeroId, difficulty: 'normal', seed: 'arus-shot' };
  match = makeMatch(matchConfig);
  const pick = (i) => (CARDS[i % CARDS.length] || {}).id;
  const put = (uid, i) => ({ uid, cardId: pick(i) });
  match.turn = 4;
  match.tideIndex = 1;
  match.player.hp = Math.max(1, (match.player.maxHp || 30) - 8);
  match.enemy.hp = Math.max(1, (match.enemy.maxHp || 30) - 12);
  match.player.shield = 3;
  match.enemy.shield = 2;
  match.player.energy = 4;
  match.player.maxEnergy = Math.max(6, match.player.maxEnergy || 0);
  match.enemy.energy = 2;
  match.enemy.maxEnergy = Math.max(6, match.enemy.maxEnergy || 0);
  match.player.lanes = [[put('shot-p1', 0), put('shot-p2', 5)], [put('shot-p3', 9)], []];
  match.enemy.lanes = [[put('shot-e1', 3)], [put('shot-e2', 7), put('shot-e3', 11)], [put('shot-e4', 14)]];
  match.player.hand = [1, 4, 8, 12, 16, 20].map((i, n) => put(`shot-h${n + 1}`, i));
  match.enemy.hand = [2, 6, 10, 15].map((i, n) => put(`shot-x${n + 1}`, i));
  match.log = [
    '🌊 Round 4 — the tide turns and the relics stir.',
    `${(cardById.get(pick(9)) || {}).name || 'A relic'} anchors the Reef.`,
    `${cap.name || 'The captain'} raises a shield of woven rattan.`,
    'The Lighthouse lane crackles with stored storm-light.',
    'Your move, sailor — the archipelago is watching.',
  ];
  selectedUid = 'shot-h2';
  lastDamage = { player: 0, enemy: 5 };
  screen = 'battle';
}

function shotEnd(win) {
  const cap = CAPTAINS[0] || {};
  matchConfig = { mode: 'campaign', captainId: cap.id, heroId: selectedHeroId, difficulty: 'normal' };
  endInfo = {
    win,
    reason: win
      ? `${cap.name || 'The captain'} yields the relic. The archipelago breathes again.`
      : `${cap.name || 'The captain'} claims the relic this time. The tide will turn.`,
    newBadges: win && BADGES[0] ? [BADGES[0].id] : [],
    stats: { turns: 7, playerHp: win ? 14 : 0, enemyHp: win ? 0 : 9, wins: (meta.wins || 0) + (win ? 1 : 0), losses: meta.losses || 0 },
  };
  screen = 'end';
}

applySettings();
if (shot === 'battle') shotBattle();
else if (shot === 'campaign') screen = 'campaign';
else if (shot === 'victory') shotEnd(true);
else if (shot === 'defeat') shotEnd(false);
else screen = 'title';
render();
