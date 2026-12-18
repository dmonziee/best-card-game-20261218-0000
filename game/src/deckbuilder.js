// ARUS — Deck Builder (self-mounting overlay, no app.js changes needed).
//
// A floating "Deck Builder" button is injected into <body>; opening it
// shows a full-screen builder over the game: all 70 relics with
// rarity / keyword / element / set filters + search, click to add,
// a live mana curve, validation, random/reset, a shareable deck code,
// and saving to localStorage. engine.js reads the saved deck
// ("arus-deck-builder-v1") and deals it as the player's deck in the
// next duel, so a built deck is immediately playable.
//
// Pure helpers (validateDeck / encodeDeck / decodeDeck / randomDeck)
// are exported and DOM-free so they can be unit-tested under Node.

import { CARDS, ELEMENTS, ELEMENT_ORDER, RARITIES, STARTER_DECK } from "./data.js";

export const DECK_SIZE = 20;
export const MAX_COPIES = 3;
export const LEGENDARY_MAX = 1;
export const SAVED_DECK_KEY = "arus-deck-builder-v1";
const DRAFT_KEY = "arus-deck-builder-draft-v1";
const KEYWORDS = ["rantai", "gema", "korban", "surut", "badai", "layar"];
const KEYWORD_LABEL = {
  rantai: "⛓️ Rantai — +2 bila ada Rantai lain di lane yang sama",
  gema: "🫧 Gema — salin kekuatan relic terlemah lain di lane (maks +4)",
  korban: "🕯️ Korban — hancurkan relic sendiri terlemah, ambil kekuatannya +1",
  surut: "🦀 Surut — +4 saat air surut (pasang elemen yang mengalahkan elemen kartu)",
  badai: "⛈️ Badai — petir menghantam relic rival terkuat di lane (2), lane kosong: hero rival kena 1",
  layar: "⛵ Layar — +1 power per lane tetangga yang berisi relic-mu (maks +2)",
};

const cardById = new Map(CARDS.map((c) => [c.id, c]));
const cardIndex = new Map(CARDS.map((c, i) => [c.id, i]));

export function keywordOfCard(card) {
  if (!card) return null;
  if (KEYWORDS.includes(card.keyword)) return card.keyword;
  if (KEYWORDS.includes(card.ability)) return card.ability;
  return null;
}

export function maxCopies(card) {
  return card && card.rarity === "legendary" ? LEGENDARY_MAX : MAX_COPIES;
}

export function curveOf(ids) {
  const curve = [0, 0, 0, 0, 0, 0]; // costs 1..6 (6 = 6+)
  for (const id of ids || []) {
    const card = cardById.get(id);
    if (card) curve[Math.min(6, Math.max(1, card.cost)) - 1] += 1;
  }
  return curve;
}

export function validateDeck(ids) {
  const errors = [];
  const warnings = [];
  const list = Array.isArray(ids) ? ids : [];
  const counts = new Map();
  for (const id of list) {
    if (!cardById.has(id)) errors.push(`Kartu tidak dikenal: ${id}`);
    counts.set(id, (counts.get(id) || 0) + 1);
  }
  if (list.length !== DECK_SIZE) {
    errors.push(`Deck harus tepat ${DECK_SIZE} kartu (sekarang ${list.length}).`);
  }
  for (const [id, n] of counts) {
    const card = cardById.get(id);
    if (card && n > maxCopies(card)) {
      errors.push(`${card.name}: maks ${maxCopies(card)} salinan (sekarang ${n}).`);
    }
  }
  const known = list.filter((id) => cardById.has(id));
  const curve = curveOf(known);
  const avgCost = known.length
    ? known.reduce((sum, id) => sum + cardById.get(id).cost, 0) / known.length
    : 0;
  const cheap = curve[0] + curve[1];
  if (known.length === DECK_SIZE && cheap < 5) {
    warnings.push("Kurva berat: kartu biaya 1–2 kurang dari 5, awal duel bisa macet.");
  }
  if (avgCost > 3.4) warnings.push(`Rata-rata biaya ${avgCost.toFixed(1)} — deck ini lambat panas.`);
  if (known.length === DECK_SIZE && !known.some((id) => keywordOfCard(cardById.get(id)))) {
    warnings.push("Tidak ada kartu keyword (Rantai/Gema/Korban/Surut/Badai/Layar).");
  }
  const elements = new Set(known.map((id) => cardById.get(id).element));
  if (known.length === DECK_SIZE && elements.size === 1) {
    warnings.push("Satu elemen saja: Archipelago Surge gampang, tapi pasang lawan menyakitkan.");
  }
  return { ok: errors.length === 0, errors, warnings, total: list.length, curve, avgCost };
}

// Deck code: ARUS1-<2-char base36 catalogue index per card>-<checksum>.
// Catalogue order is data.js order; codes stay valid while CARDS only
// ever grows by appending (Relik Dalam was appended, never inserted).
export function encodeDeck(ids) {
  const list = Array.isArray(ids) ? ids : [];
  if (list.some((id) => !cardIndex.has(id))) return null;
  const body = list
    .map((id) => cardIndex.get(id).toString(36).toUpperCase().padStart(2, "0"))
    .join("");
  const check = (list.reduce((sum, id) => sum + cardIndex.get(id), 0) % 36)
    .toString(36)
    .toUpperCase();
  return `ARUS1-${body}-${check}`;
}

export function decodeDeck(code) {
  if (typeof code !== "string") return null;
  const match = code.trim().toUpperCase().replace(/\s+/g, "").match(/^ARUS1-([0-9A-Z]+)-([0-9A-Z])$/);
  if (!match || match[1].length % 2 !== 0) return null;
  const ids = [];
  for (let i = 0; i < match[1].length; i += 2) {
    const idx = parseInt(match[1].slice(i, i + 2), 36);
    if (!CARDS[idx]) return null;
    ids.push(CARDS[idx].id);
  }
  if (encodeDeck(ids) !== `ARUS1-${match[1]}-${match[2]}`) return null; // checksum
  return ids;
}

// Random legal deck with a sane curve: 4/5/4/3/2/2 across costs 1..6.
export function randomDeck(rng = Math.random) {
  const targets = [4, 5, 4, 3, 2, 2];
  const counts = new Map();
  const deck = [];
  const tryAdd = (card) => {
    if (!card || deck.length >= DECK_SIZE) return false;
    if ((counts.get(card.id) || 0) >= maxCopies(card)) return false;
    counts.set(card.id, (counts.get(card.id) || 0) + 1);
    deck.push(card.id);
    return true;
  };
  // Shuffled-pool scan (not blind re-rolls) so even a degenerate rng
  // still yields a full legal deck instead of stalling on copy caps.
  const shuffled = (list) => {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1)) % (i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  for (let cost = 1; cost <= 6; cost++) {
    const pool = shuffled(CARDS.filter((c) => Math.min(6, c.cost) === cost));
    let i = 0;
    while (curveOf(deck)[cost - 1] < targets[cost - 1] && i < pool.length * MAX_COPIES) {
      tryAdd(pool[i++ % pool.length]);
    }
  }
  const rest = shuffled(CARDS);
  let i = 0;
  while (deck.length < DECK_SIZE && i < rest.length * MAX_COPIES) {
    tryAdd(rest[i++ % rest.length]);
  }
  return deck;
}

/* ------------------------------------------------------------------ */
/* UI (browser only)                                                   */
/* ------------------------------------------------------------------ */

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function storageGet(key) {
  try {
    const raw = globalThis.localStorage && globalThis.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function storageSet(key, value) {
  try {
    if (!globalThis.localStorage) return false;
    globalThis.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const CSS = `
#arus-db-open{position:fixed;right:16px;bottom:76px;z-index:9000;border:1px solid #f5c451;
 background:linear-gradient(160deg,#0b2a44,#071a2e);color:#ffe9b0;border-radius:999px;
 padding:11px 18px;font:700 15px/1.1 system-ui,sans-serif;cursor:pointer;
 box-shadow:0 6px 24px rgba(0,0,0,.55),0 0 0 1px rgba(245,196,81,.25),0 0 18px rgba(27,154,170,.35);
 transition:transform .15s ease,box-shadow .15s ease}
#arus-db-open:hover{transform:translateY(-2px) scale(1.03);
 box-shadow:0 10px 30px rgba(0,0,0,.6),0 0 26px rgba(245,196,81,.45)}
@media(max-width:640px){#arus-db-open{right:8px;bottom:68px;padding:8px 13px;font-size:13px;opacity:.94}}
#arus-db-overlay{position:fixed;inset:0;z-index:9500;display:none;overflow:auto;
 background:radial-gradient(1100px 600px at 50% -10%,#14486e 0%,#071a2e 55%,#04101e 100%);
 color:#eaf4ff;font:15px/1.45 system-ui,sans-serif}
#arus-db-overlay.open{display:block;animation:arusDbFade .22s ease}
@keyframes arusDbFade{from{opacity:0}to{opacity:1}}
@keyframes arusDbRise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.arus-db-wrap{max-width:1320px;margin:0 auto;padding:20px 16px 48px;animation:arusDbRise .3s ease}
.arus-db-head{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end;justify-content:space-between}
.arus-db-title{font-size:clamp(26px,4vw,40px);font-weight:900;letter-spacing:.04em;margin:0;
 background:linear-gradient(90deg,#ffe9b0,#f5c451,#1b9aaa);-webkit-background-clip:text;
 background-clip:text;color:transparent}
.arus-db-sub{color:#a9c6de;margin:4px 0 0;max-width:760px}
.arus-db-close{border:1px solid #f5c451;background:rgba(245,196,81,.12);color:#ffe9b0;
 border-radius:12px;padding:10px 16px;font-weight:800;cursor:pointer}
.arus-db-close:hover{background:rgba(245,196,81,.28)}
.arus-db-keywords{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 4px}
.arus-db-kw{border:1px solid rgba(76,201,240,.5);background:rgba(27,154,170,.14);color:#cdeffd;
 border-radius:999px;padding:6px 12px;font-size:13px;cursor:pointer;transition:all .15s ease}
.arus-db-kw:hover,.arus-db-kw.active{background:rgba(245,196,81,.25);border-color:#f5c451;color:#fff3d6;
 box-shadow:0 0 14px rgba(245,196,81,.35)}
.arus-db-layout{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:18px;margin-top:14px;align-items:start}
@media(max-width:920px){.arus-db-layout{grid-template-columns:1fr}}
.arus-db-filters{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}
.arus-db-filters input,.arus-db-filters select{background:#0b2a44;color:#eaf4ff;
 border:1px solid rgba(169,198,222,.4);border-radius:10px;padding:9px 11px;font:inherit}
.arus-db-filters input[type=search]{flex:1 1 200px}
.arus-db-count{color:#a9c6de;font-size:13px;align-self:center}
.arus-db-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:12px}
.arus-db-card{position:relative;border-radius:16px;padding:12px 12px 10px;cursor:pointer;
 border:2px solid var(--rarity);color:#10233a;min-height:196px;display:flex;flex-direction:column;gap:5px;
 box-shadow:0 4px 16px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.55);
 transition:transform .16s ease,box-shadow .16s ease}
.arus-db-card:hover{transform:translateY(-5px) rotate(-.4deg);
 box-shadow:0 14px 30px rgba(0,0,0,.55),0 0 22px var(--rarity)}
.arus-db-card.maxed{filter:saturate(.45) brightness(.82)}
.arus-db-card .top{display:flex;justify-content:space-between;align-items:center}
.arus-db-cost{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-weight:900;
 background:radial-gradient(circle at 35% 30%,#bdefff,#1b9aaa 65%,#0b5a66);color:#fff;
 box-shadow:0 2px 8px rgba(0,0,0,.4)}
.arus-db-power{font-weight:900;background:rgba(7,26,46,.85);color:#ffd166;border-radius:999px;padding:3px 10px}
.arus-db-glyph{font-size:40px;text-align:center;line-height:1.15;filter:drop-shadow(0 4px 6px rgba(0,0,0,.35))}
.arus-db-name{font-weight:900;text-align:center;font-size:15px}
.arus-db-text{font-size:12px;text-align:center;color:#243b55;flex:1}
.arus-db-tags{display:flex;flex-wrap:wrap;gap:4px;justify-content:center}
.arus-db-tag{font-size:10.5px;font-weight:800;letter-spacing:.03em;border-radius:999px;
 padding:2px 8px;background:rgba(7,26,46,.78);color:#eaf4ff;text-transform:uppercase}
.arus-db-tag.kw{background:#f5c451;color:#3a2a05}
.arus-db-tag.set{background:rgba(179,136,255,.9);color:#1d1038}
.arus-db-badge{position:absolute;top:-9px;right:-7px;background:#ef476f;color:#fff;font-weight:900;
 border-radius:999px;padding:3px 10px;box-shadow:0 4px 12px rgba(0,0,0,.5);border:2px solid #fff}
.arus-db-stepper{display:flex;justify-content:center;gap:10px;margin-top:4px}
.arus-db-stepper button{width:34px;height:30px;border-radius:9px;border:none;cursor:pointer;
 font-weight:900;font-size:17px;background:rgba(7,26,46,.88);color:#ffe9b0}
.arus-db-stepper button:disabled{opacity:.3;cursor:default}
.arus-db-panel{position:sticky;top:14px;background:rgba(6,24,42,.88);border:1px solid rgba(245,196,81,.45);
 border-radius:18px;padding:16px;box-shadow:0 12px 34px rgba(0,0,0,.5)}
@media(max-width:920px){.arus-db-panel{position:static}}
.arus-db-panel h2{margin:0 0 4px;font-size:20px;color:#ffe9b0}
.arus-db-progress{height:12px;border-radius:999px;background:#0b2a44;overflow:hidden;margin:8px 0 4px;
 border:1px solid rgba(169,198,222,.35)}
.arus-db-progress>div{height:100%;border-radius:999px;transition:width .25s ease;
 background:linear-gradient(90deg,#1b9aaa,#06d6a0,#f5c451)}
.arus-db-curve{display:flex;align-items:flex-end;gap:8px;height:92px;margin:12px 2px 2px}
.arus-db-bar{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end}
.arus-db-bar i{display:block;width:100%;border-radius:7px 7px 3px 3px;min-height:3px;
 background:linear-gradient(180deg,#ffd166,#ef476f);box-shadow:0 0 12px rgba(239,71,111,.45);
 transition:height .25s ease}
.arus-db-bar b{font-size:13px}.arus-db-bar span{font-size:11px;color:#a9c6de}
.arus-db-stats{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0;font-size:12.5px}
.arus-db-stats span{background:#0b2a44;border:1px solid rgba(169,198,222,.3);border-radius:999px;padding:3px 9px}
.arus-db-list{max-height:300px;overflow:auto;display:flex;flex-direction:column;gap:5px;margin:8px 0}
.arus-db-row{display:flex;align-items:center;gap:8px;background:rgba(11,42,68,.75);
 border-left:4px solid var(--rarity);border-radius:9px;padding:6px 9px;font-size:13.5px}
.arus-db-row .grow{flex:1}.arus-db-row button{border:none;border-radius:7px;width:26px;height:26px;
 cursor:pointer;font-weight:900;background:#14486e;color:#ffe9b0}
.arus-db-empty{color:#a9c6de;font-style:italic;padding:10px 2px}
.arus-db-msg{font-size:13px;border-radius:10px;padding:8px 11px;margin:6px 0}
.arus-db-msg.err{background:rgba(239,71,111,.16);border:1px solid rgba(239,71,111,.6);color:#ffd3df}
.arus-db-msg.warn{background:rgba(245,196,81,.13);border:1px solid rgba(245,196,81,.55);color:#ffedbe}
.arus-db-msg.ok{background:rgba(6,214,160,.14);border:1px solid rgba(6,214,160,.6);color:#c9ffef}
.arus-db-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
.arus-db-actions button{border-radius:11px;padding:11px 8px;font-weight:800;cursor:pointer;font:inherit;
 border:1px solid rgba(169,198,222,.45);background:#0b2a44;color:#eaf4ff;transition:all .15s ease}
.arus-db-actions button:hover:not(:disabled){border-color:#f5c451;transform:translateY(-1px)}
.arus-db-actions button:disabled{opacity:.4;cursor:default}
.arus-db-actions .primary{grid-column:1/-1;background:linear-gradient(90deg,#f5c451,#ef476f);
 color:#2a1405;border:none;box-shadow:0 6px 20px rgba(239,71,111,.4)}
.arus-db-code{width:100%;box-sizing:border-box;background:#04101e;color:#9be7ff;border:1px dashed rgba(76,201,240,.6);
 border-radius:10px;padding:9px;font:12px ui-monospace,monospace;margin-top:10px;word-break:break-all}
.arus-db-status{min-height:20px;color:#9be7ff;font-size:13px;margin-top:8px}
`;

function mount() {
  if (typeof document === "undefined" || globalThis.__arusDeckBuilder) return;
  globalThis.__arusDeckBuilder = true;

  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);

  const openBtn = document.createElement("button");
  openBtn.id = "arus-db-open";
  openBtn.type = "button";
  openBtn.textContent = "🂠 Deck Builder";
  openBtn.setAttribute("aria-haspopup", "dialog");
  if (/[?&]shot=/.test(window.location.search)) openBtn.style.display = "none";
  document.body.appendChild(openBtn);

  const overlay = document.createElement("div");
  overlay.id = "arus-db-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Deck Builder ARUS");
  overlay.innerHTML = `
    <div class="arus-db-wrap">
      <div class="arus-db-head">
        <div>
          <h1 class="arus-db-title">🂠 DECK BUILDER</h1>
          <p class="arus-db-sub">Racik deck <b>${DECK_SIZE} kartu</b> dari ${CARDS.length} relic (termasuk set
          <b>Relik Dalam</b> &amp; <b>Musim Badai</b>). Maks ${MAX_COPIES} salinan per kartu, Legendary maks ${LEGENDARY_MAX}.
          Deck yang disimpan otomatis dipakai di duel berikutnya.</p>
        </div>
        <button type="button" class="arus-db-close" data-db-action="close">✕ Tutup (Esc)</button>
      </div>
      <div class="arus-db-keywords" id="arus-db-keywords"></div>
      <div class="arus-db-layout">
        <section>
          <div class="arus-db-filters">
            <input type="search" id="arus-db-search" placeholder="🔎 Cari nama / teks / flavor…" aria-label="Cari kartu">
            <select id="arus-db-rarity" aria-label="Filter rarity">
              <option value="">Semua rarity</option>
              ${Object.entries(RARITIES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}
            </select>
            <select id="arus-db-ability" aria-label="Filter keyword / ability">
              <option value="">Semua keyword/ability</option>
              ${KEYWORDS.map((k) => `<option value="${k}">${k.toUpperCase()}</option>`).join("")}
              ${["surge", "shield", "pierce", "heal", "storm", "draw", "none"].map((k) => `<option value="${k}">${k}</option>`).join("")}
            </select>
            <select id="arus-db-element" aria-label="Filter elemen">
              <option value="">Semua elemen</option>
              ${ELEMENT_ORDER.map((k) => `<option value="${k}">${ELEMENTS[k].glyph} ${ELEMENTS[k].label}</option>`).join("")}
            </select>
            <select id="arus-db-set" aria-label="Filter set">
              <option value="">Semua set</option>
              ${[...new Set(CARDS.map((c) => c.set || "Set Inti"))].map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join("")}
            </select>
            <select id="arus-db-sort" aria-label="Urutkan">
              <option value="cost">Biaya ↑</option>
              <option value="power">Power ↓</option>
              <option value="rarity">Rarity ↓</option>
              <option value="name">Nama A–Z</option>
            </select>
            <span class="arus-db-count" id="arus-db-count"></span>
          </div>
          <div class="arus-db-grid" id="arus-db-grid"></div>
        </section>
        <aside class="arus-db-panel" id="arus-db-panel"></aside>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  const $ = (id) => overlay.querySelector(`#${id}`);
  const gridEl = $("arus-db-grid");
  const panelEl = $("arus-db-panel");
  const filters = { q: "", rarity: "", ability: "", element: "", set: "", sort: "cost" };

  // Initial deck: saved deck > autosaved draft > starter.
  const saved = storageGet(SAVED_DECK_KEY);
  const draft = storageGet(DRAFT_KEY);
  let deck = [];
  let deckSource = "starter";
  // Engine accepts both {deck:[...]} and a bare [...] saved deck;
  // mirror that here so builder and engine never disagree.
  const savedIds = Array.isArray(saved) ? saved : saved && saved.deck;
  if (savedIds && validateDeck(savedIds).ok) { deck = savedIds.slice(); deckSource = "tersimpan"; }
  else if (draft && Array.isArray(draft.deck) && draft.deck.every((id) => cardById.has(id))) {
    // Clamp copy counts too: a corrupt draft of 20 legendaries must
    // not load as a (displayed) deck the rules would never allow.
    const seen = new Map();
    deck = draft.deck.filter((id) => {
      const n = (seen.get(id) || 0) + 1;
      seen.set(id, n);
      return n <= maxCopies(cardById.get(id));
    }).slice(0, DECK_SIZE);
    deckSource = "draf terakhir";
  } else deck = STARTER_DECK.slice();

  const counts = () => {
    const map = new Map();
    for (const id of deck) map.set(id, (map.get(id) || 0) + 1);
    return map;
  };
  let status = `Deck dimuat dari ${deckSource}.`;

  function persistDraft() {
    storageSet(DRAFT_KEY, { deck: deck.slice(), savedAt: Date.now() });
  }

  function filteredCards() {
    const q = filters.q.trim().toLowerCase();
    const list = CARDS.filter((card) => {
      if (filters.rarity && card.rarity !== filters.rarity) return false;
      if (filters.element && card.element !== filters.element) return false;
      if (filters.set && (card.set || "Set Inti") !== filters.set) return false;
      if (filters.ability && (keywordOfCard(card) || card.ability) !== filters.ability) return false;
      if (q && !`${card.name} ${card.id} ${card.text} ${card.flavor}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const rarityRank = (c) => (RARITIES[c.rarity] || {}).rank || 0;
    if (filters.sort === "power") list.sort((a, b) => b.power - a.power || a.cost - b.cost);
    else if (filters.sort === "rarity") list.sort((a, b) => rarityRank(b) - rarityRank(a) || a.cost - b.cost);
    else if (filters.sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    else list.sort((a, b) => a.cost - b.cost || rarityRank(b) - rarityRank(a) || a.name.localeCompare(b.name));
    return list;
  }

  function renderKeywords() {
    $("arus-db-keywords").innerHTML = KEYWORDS.map((k) =>
      `<button type="button" class="arus-db-kw ${filters.ability === k ? "active" : ""}"
        data-db-action="keyword" data-kw="${k}" title="Filter kartu ${k}">${esc(KEYWORD_LABEL[k])}</button>`
    ).join("");
  }

  function renderGrid() {
    const list = filteredCards();
    const inDeck = counts();
    $("arus-db-count").textContent = `Menampilkan ${list.length} dari ${CARDS.length} kartu · klik kartu untuk menambah`;
    gridEl.innerHTML = list.map((card) => {
      const n = inDeck.get(card.id) || 0;
      const maxed = n >= maxCopies(card) || deck.length >= DECK_SIZE;
      const el = ELEMENTS[card.element] || {};
      const rarity = RARITIES[card.rarity] || {};
      const kw = keywordOfCard(card);
      return `<article class="arus-db-card ${maxed && n ? "maxed" : ""}" data-db-action="add" data-id="${card.id}"
          style="--rarity:${rarity.color || "#9fb3c8"};background:linear-gradient(165deg,${el.color || "#14486e"} 0%,#fef9c3 135%)"
          title="${esc(card.name)} — ${esc(card.text)} “${esc(card.flavor)}”">
        ${n ? `<span class="arus-db-badge">×${n} di deck</span>` : ""}
        <div class="top"><span class="arus-db-cost" title="Biaya energi">${card.cost}</span>
          <span class="arus-db-power" title="Power">⚔ ${card.power}</span></div>
        <div class="arus-db-glyph">${esc(card.glyph || el.glyph || "🂠")}</div>
        <div class="arus-db-name">${esc(card.name)}</div>
        <div class="arus-db-text">${esc(card.text)}</div>
        <div class="arus-db-tags">
          <span class="arus-db-tag">${esc(el.glyph || "")} ${esc(String(el.label || card.element).split("·")[0].trim())}</span>
          <span class="arus-db-tag" style="background:${rarity.color || "#9fb3c8"};color:#10233a">${esc(rarity.label || card.rarity)}</span>
          ${kw ? `<span class="arus-db-tag kw">${kw.toUpperCase()}</span>` : `<span class="arus-db-tag">${esc(card.ability)}</span>`}
          ${card.set ? `<span class="arus-db-tag set">${esc(card.set)}</span>` : ""}
        </div>
        <div class="arus-db-stepper">
          <button type="button" data-db-action="remove" data-id="${card.id}" ${n ? "" : "disabled"} aria-label="Kurangi ${esc(card.name)}">−</button>
          <button type="button" data-db-action="add" data-id="${card.id}" ${maxed ? "disabled" : ""} aria-label="Tambah ${esc(card.name)}">+</button>
        </div>
      </article>`;
    }).join("") || `<p class="arus-db-empty">Tidak ada kartu cocok dengan filter. Longgarkan filternya, nakhoda.</p>`;
  }

  function renderPanel() {
    const v = validateDeck(deck);
    const inDeck = counts();
    const maxBar = Math.max(1, ...v.curve);
    const elCounts = ELEMENT_ORDER.map((k) => {
      const n = deck.filter((id) => cardById.get(id) && cardById.get(id).element === k).length;
      return `<span>${ELEMENTS[k].glyph} ${n}</span>`;
    }).join("");
    const kwCounts = KEYWORDS.map((k) => {
      const n = deck.filter((id) => keywordOfCard(cardById.get(id)) === k).length;
      return n ? `<span>${k.toUpperCase()} ×${n}</span>` : "";
    }).join("");
    const rows = [...inDeck.entries()]
      .map(([id, n]) => ({ card: cardById.get(id), n }))
      .filter((r) => r.card)
      .sort((a, b) => a.card.cost - b.card.cost || a.card.name.localeCompare(b.card.name))
      .map(({ card, n }) => `<div class="arus-db-row" style="--rarity:${(RARITIES[card.rarity] || {}).color || "#9fb3c8"}">
          <b>${card.cost}</b><span>${esc(card.glyph || "")}</span>
          <span class="grow">${esc(card.name)}${keywordOfCard(card) ? ` <small>· ${keywordOfCard(card).toUpperCase()}</small>` : ""}</span>
          <b>×${n}</b>
          <button type="button" data-db-action="remove" data-id="${card.id}" aria-label="Kurangi ${esc(card.name)}">−</button>
          <button type="button" data-db-action="add" data-id="${card.id}"
            ${n >= maxCopies(card) || deck.length >= DECK_SIZE ? "disabled" : ""} aria-label="Tambah ${esc(card.name)}">+</button>
        </div>`).join("");
    panelEl.innerHTML = `
      <h2>Deck Kamu · ${deck.length}/${DECK_SIZE}</h2>
      <div class="arus-db-progress"><div style="width:${Math.min(100, (deck.length / DECK_SIZE) * 100)}%"></div></div>
      <div class="arus-db-curve" title="Kurva biaya (mana curve)">
        ${v.curve.map((n, i) => `<div class="arus-db-bar"><b>${n || ""}</b>
          <i style="height:${Math.max(4, (n / maxBar) * 58)}px"></i><span>${i + 1}${i === 5 ? "+" : ""}</span></div>`).join("")}
      </div>
      <div class="arus-db-stats">
        <span>Ø biaya ${v.avgCost.toFixed(1)}</span>${elCounts}${kwCounts}
      </div>
      ${v.errors.map((e) => `<div class="arus-db-msg err">⚠ ${esc(e)}</div>`).join("")}
      ${v.warnings.map((w) => `<div class="arus-db-msg warn">💡 ${esc(w)}</div>`).join("")}
      ${v.ok ? `<div class="arus-db-msg ok">✅ Deck legal — siap disimpan &amp; dipakai duel.</div>` : ""}
      <div class="arus-db-list">${rows || `<p class="arus-db-empty">Deck kosong. Klik kartu di kiri untuk mulai meracik.</p>`}</div>
      <div class="arus-db-actions">
        <button type="button" class="primary" data-db-action="save" ${v.ok ? "" : "disabled"}>💾 Simpan &amp; Pakai di Duel</button>
        <button type="button" data-db-action="random">🎲 Acak</button>
        <button type="button" data-db-action="reset">↩ Reset Starter</button>
        <button type="button" data-db-action="clear">🧹 Kosongkan</button>
        <button type="button" data-db-action="copy" ${deck.length ? "" : "disabled"}>📋 Salin Kode Deck</button>
      </div>
      <input class="arus-db-code" id="arus-db-code" value="${esc(encodeDeck(deck) || "")}"
        placeholder="ARUS1-… (tempel kode deck di sini untuk impor)"
        aria-label="Kode deck" title="Kode deck — bagikan, atau tempel kode lain lalu klik Impor">
      <div class="arus-db-actions">
        <button type="button" data-db-action="import" style="grid-column:1/-1">📥 Impor dari Kode di Atas (tempel lalu klik)</button>
      </div>
      <div class="arus-db-status" role="status">${esc(status)}</div>`;
  }

  function render() {
    renderKeywords();
    renderGrid();
    renderPanel();
  }

  function setDeck(next, message) {
    deck = next.slice(0, DECK_SIZE);
    status = message;
    persistDraft();
    render();
  }

  function addCard(id) {
    const card = cardById.get(id);
    if (!card) return;
    if (deck.length >= DECK_SIZE) { status = `Deck sudah ${DECK_SIZE} kartu — kurangi dulu sebelum menambah.`; renderPanel(); return; }
    if ((counts().get(id) || 0) >= maxCopies(card)) {
      status = `${card.name} sudah maks ${maxCopies(card)} salinan.`; renderPanel(); return;
    }
    setDeck([...deck, id], `${card.glyph || ""} ${card.name} masuk deck (${deck.length + 1}/${DECK_SIZE}).`);
  }

  function removeCard(id) {
    const idx = deck.lastIndexOf(id);
    if (idx < 0) return;
    const next = deck.slice();
    next.splice(idx, 1);
    const card = cardById.get(id);
    setDeck(next, `${card ? card.name : id} dikeluarkan (${next.length}/${DECK_SIZE}).`);
  }

  overlay.addEventListener("click", (event) => {
    const target = event.target.closest("[data-db-action]");
    if (!target) return;
    const action = target.dataset.dbAction;
    const id = target.dataset.id;
    if (action === "close") close();
    else if (action === "add") addCard(id);
    else if (action === "remove") { event.stopPropagation(); removeCard(id); }
    else if (action === "keyword") {
      filters.ability = filters.ability === target.dataset.kw ? "" : target.dataset.kw;
      $("arus-db-ability").value = filters.ability;
      render();
    } else if (action === "random") setDeck(randomDeck(), "🎲 Deck acak legal dibuat — simpan kalau sreg.");
    else if (action === "reset") setDeck(STARTER_DECK.slice(), "↩ Kembali ke starter deck (draf; deck tersimpan belum berubah).");
    else if (action === "clear") setDeck([], "🧹 Deck dikosongkan. Kanvas bersih, nakhoda.");
    else if (action === "save") {
      const v = validateDeck(deck);
      if (!v.ok) { status = "Deck belum legal — perbaiki peringatan merah dulu."; renderPanel(); return; }
      const ok = storageSet(SAVED_DECK_KEY, { deck: deck.slice(), savedAt: Date.now() });
      status = ok
        ? "💾 Tersimpan! Duel berikutnya memakai deck ini."
        : "⚠ Browser menolak localStorage — deck hanya hidup di sesi ini.";
      renderPanel();
    } else if (action === "copy") {
      const code = encodeDeck(deck) || "";
      const input = $("arus-db-code");
      if (input) { input.value = code; input.select(); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code)
          .then(() => { status = "📋 Kode deck tersalin — bagikan ke rivalmu."; renderPanel(); })
          .catch(() => { status = "Kode terpilih — tekan Ctrl+C untuk menyalin."; renderPanel(); });
      } else {
        status = "Kode terpilih — tekan Ctrl+C untuk menyalin.";
        renderPanel();
      }
    } else if (action === "import") {
      const input = $("arus-db-code");
      const ids = decodeDeck(input ? input.value : "");
      if (!ids) { status = "⚠ Kode tidak valid (format/checksum salah)."; renderPanel(); return; }
      const v = validateDeck(ids);
      if (!v.ok) { status = `⚠ Kode terbaca tapi deck ilegal: ${v.errors[0]}`; renderPanel(); return; }
      setDeck(ids, "📥 Deck impor berhasil — simpan untuk memakainya di duel.");
    }
  });

  $("arus-db-search").addEventListener("input", (e) => { filters.q = e.target.value; renderGrid(); });
  for (const [id, key] of [["arus-db-rarity", "rarity"], ["arus-db-ability", "ability"],
    ["arus-db-element", "element"], ["arus-db-set", "set"], ["arus-db-sort", "sort"]]) {
    $(id).addEventListener("change", (e) => { filters[key] = e.target.value; render(); });
  }

  function open() {
    overlay.classList.add("open");
    document.body.style.overflow = "hidden";
    render();
    const search = $("arus-db-search");
    if (search) search.focus({ preventScroll: true });
  }
  function close() {
    overlay.classList.remove("open");
    document.body.style.overflow = "";
    openBtn.focus({ preventScroll: true });
  }
  openBtn.addEventListener("click", open);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && overlay.classList.contains("open")) close();
  });

  // Small public handle for debugging / future app integration.
  globalThis.ARUSDeckBuilder = { open, close, validateDeck, encodeDeck, decodeDeck, randomDeck };
}

mount();
