/* ARUS v4 — VOYAGE OF TIDES: roguelike draft run + Boss Raid.
   Standalone plain script. Mounts its own ribbon + full-screen overlay.
   API: window.ARUS_VOYAGE = { open, close, version:'4' }
   Screenshot staging: ?shot=voyage (mid-run map) · ?shot=boss (Boss Raid) */
(function () {
  'use strict';
  if (window.__arusVoyageMounted) return;
  window.__arusVoyageMounted = true;

  var RUN_KEY = 'arus_voyage_run_v4';
  var STAT_KEY = 'arus_voyage_stats_v4';

  /* ---------------- Card pool: 18 Voyage-only cards ---------------- */
  // [id, name, cost, atk, hp, rarity, icon, keyword, rules text]
  var RAW = [
    ['keris',   'Keris of the Tide',   2, 3, 2, 'rare',      '🗡️', 'Swift',   'Strikes before slower foes.'],
    ['perahu',  'Perahu Scout',        1, 2, 1, 'common',    '⛵', 'Swift',   'First across every strait.'],
    ['naga',    'Naga of Krakatau',    6, 7, 6, 'legendary', '🐉', 'Surge',   'When played, the sea itself attacks.'],
    ['garuda',  'Garuda Stormwing',    5, 6, 4, 'epic',      '🦅', 'Skybound','Only skybound foes can block it.'],
    ['banda',   'Banda Spice Runner',  2, 2, 3, 'common',    '🌶️', 'Trade',   'Worth its weight in nutmeg.'],
    ['borneo',  'Borneo River Guard',  3, 3, 5, 'rare',      '🛡️', 'Guard',   'Foes must face the river first.'],
    ['sunda',   'Sunda Strait Serpent',4, 5, 4, 'epic',      '🐍', 'Venom',   'One bite ends any duel.'],
    ['bali',    'Bali Temple Dancer',  3, 2, 4, 'rare',      '🌺', 'Blessing','Her dance mends the crew.'],
    ['ternate', 'Ternate Clove King',  4, 4, 5, 'epic',      '👑', 'Command', 'Every island bows to spice.'],
    ['makassar','Makassar Wave Rider', 2, 3, 2, 'common',    '🌊', 'Swift',   'Rides the monsoon home.'],
    ['papua',   'Papua Reef Titan',    6, 5, 9, 'legendary', '🪸', 'Guard',   'A living reef that walks.'],
    ['java',    'Java Volcano Smith',  3, 4, 3, 'rare',      '🌋', 'Forge',   'Forges blades in lava.'],
    ['sumatra', 'Sumatra Tiger Spirit',4, 6, 3, 'epic',      '🐅', 'Pounce',  'Seen only when it strikes.'],
    ['flores',  'Flores Dragon Kin',   3, 4, 4, 'rare',      '🦎', 'Venom',   'Ancient blood, patient jaws.'],
    ['aceh',    'Aceh Harbor Cannon',  4, 5, 3, 'common',    '💣', 'Bombard', 'The harbor speaks thunder.'],
    ['maluku',  'Maluku Pearl Diver',  1, 1, 3, 'common',    '🤿', 'Trade',   'Brings up pearls and secrets.'],
    ['sulawesi','Sulawesi Wind Caller',5, 4, 6, 'epic',      '🌀', 'Surge',   'Calls the trade winds by name.'],
    ['timor',   'Timor Dawn Archer',   2, 3, 2, 'rare',      '🏹', 'Pierce',  'Arrows fly before sunrise.']
  ];
  var CARDS = {};
  RAW.forEach(function (r) {
    CARDS[r[0]] = { id: r[0], name: r[1], cost: r[2], atk: r[3], hp: r[4],
      rarity: r[5], icon: r[6], kw: r[7], text: r[8] };
  });
  var POOL = RAW.map(function (r) { return r[0]; });
  var STARTER = ['perahu', 'banda', 'makassar', 'maluku', 'keris', 'borneo', 'timor', 'aceh'];

  var NODES = [
    { type: 'battle', icon: '⚔️', name: 'Coral Ambush',     x: 7,  y: 66 },
    { type: 'event',  icon: '🧭', name: 'Drift Market',     x: 20, y: 34 },
    { type: 'battle', icon: '🏴‍☠️', name: 'Pirate Strait',    x: 33, y: 64 },
    { type: 'elite',  icon: '💀', name: 'Elite: Reef Warden', x: 46, y: 32 },
    { type: 'rest',   icon: '🏝️', name: 'Hidden Lagoon',    x: 58, y: 62 },
    { type: 'battle', icon: '🦑', name: 'Kraken Shoals',    x: 70, y: 34 },
    { type: 'elite',  icon: '🔥', name: 'Elite: Ash Admiral', x: 81, y: 60 },
    { type: 'boss',   icon: '🐙', name: 'BOSS RAID',        x: 92, y: 44 }
  ];
  var FOES = {
    battle: [['Reef Raider', '🦀', 2, 3], ['Strait Corsair', '🏴‍☠️', 3, 3], ['Tide Witch', '🧜‍♀️', 3, 4]],
    elite:  [['Reef Warden', '🗿', 4, 7], ['Ash Admiral', '🔥', 5, 6], ['Drowned Captain', '💀', 4, 8]],
    boss:   [['Leviathan Spawn', '🦑', 4, 6], ['Abyss Herald', '🐙', 5, 5]]
  };
  var EVENTS = [
    { title: '🧭 The Drift Market', text: 'A floating market of a hundred boats. The spice merchant grins: "Gold for glory, captain?"',
      a: ['Sell cargo (+40 gold)', 'gold'], b: ['Buy a blessing (heal 8)', 'heal'] },
    { title: '🌋 Shrine of the Volcano', text: 'Steam curls from a stone shrine. An offering bowl waits, carved with waves.',
      a: ['Offer 30 gold, gain a rare card', 'card'], b: ['Pray quietly (heal 6)', 'heal6'] },
    { title: '🐚 The Singing Shell', text: 'A shell the size of a boat hums an old sea-song. Your crew looks to you.',
      a: ['Listen (+25 gold in pearls)', 'gold25'], b: ['Rest in its shade (heal 10)', 'heal10'] }
  ];

  /* ---------------- State ---------------- */
  var run = null;          // {hp,maxHp,gold,deck:[ids],depth,done:[bool],drafted}
  var shotStaged = false;  // ?shot= staging must never overwrite a real save
  var stats = sanitizeStats(load(STAT_KEY, null));
  function sanitizeStats(raw) {
    var s = { runs: 0, wins: 0, bestDepth: 0 };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return s;
    ['runs', 'wins', 'bestDepth'].forEach(function (k) {
      if (Number.isFinite(raw[k])) s[k] = Math.max(0, Math.trunc(raw[k]));
    });
    s.bestDepth = Math.min(NODES.length, s.bestDepth);
    s.wins = Math.min(s.wins, s.runs);
    return s;
  }
  var view = 'map';        // map | draft | battle | reward | event | rest | end
  var battle = null;
  var choices = [];        // draft / reward options
  var endInfo = null;
  var selectedHand = -1;
  var flash = '';

  function load(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v || fallback; }
    catch (e) { return fallback; }
  }
  function save() {
    if (shotStaged) return; // screenshot staging is not a real run
    try {
      if (run) {
        // Persist a pending draft/reward so closing mid-pick cannot
        // reroll the choices or silently eat the reward.
        run._view = (view === 'draft' || view === 'reward') ? view : 'map';
        run._choices = choices.slice();
        localStorage.setItem(RUN_KEY, JSON.stringify(run));
      }
      else localStorage.removeItem(RUN_KEY);
      localStorage.setItem(STAT_KEY, JSON.stringify(stats));
    } catch (e) { /* storage unavailable: run continues in memory */ }
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function pick3(weighted) {
    var bag = [];
    POOL.forEach(function (id) {
      var r = CARDS[id].rarity;
      var w = weighted ? (r === 'common' ? 5 : r === 'rare' ? 3 : r === 'epic' ? 2 : 1) : 1;
      for (var i = 0; i < w; i++) bag.push(id);
    });
    var out = [], guard = 0;
    while (out.length < 3 && guard++ < 200) {
      var id = bag[Math.floor(Math.random() * bag.length)];
      if (out.indexOf(id) < 0) out.push(id);
    }
    return out;
  }
  function newRun() {
    run = { hp: 30, maxHp: 30, gold: 50, deck: STARTER.slice(), depth: 0,
      done: NODES.map(function () { return false; }), drafted: false };
    stats.runs++;
    choices = pick3(false);
    view = 'draft';
    save();
  }
  function resume() {
    var saved = load(RUN_KEY, null);
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return false;
    // Repair a corrupt/hand-edited save instead of crashing on it
    // (done:null used to throw in viewMap and blank the overlay).
    var deck = Array.isArray(saved.deck)
      ? saved.deck.filter(function (id) { return !!CARDS[id]; }) : [];
    var depth = Number.isFinite(saved.depth) ? Math.trunc(saved.depth) : -1;
    if (!deck.length || !(saved.hp > 0) || depth < 0 || depth >= NODES.length) return false;
    var maxHp = Number.isFinite(saved.maxHp) && saved.maxHp > 0 ? Math.trunc(saved.maxHp) : 30;
    run = {
      hp: Math.min(maxHp, Math.max(1, Math.trunc(saved.hp))),
      maxHp: maxHp,
      gold: Number.isFinite(saved.gold) ? Math.max(0, Math.trunc(saved.gold)) : 0,
      deck: deck,
      depth: depth,
      // Progress is a prefix: nodes before depth are done, the rest not.
      // A done[] that disagrees could leave no active node (soft-lock).
      done: NODES.map(function (_, i) { return i < depth; }),
      drafted: !!saved.drafted
    };
    var savedChoices = Array.isArray(saved._choices)
      ? saved._choices.filter(function (id) { return !!CARDS[id]; }) : [];
    if (!run.drafted) {
      view = 'draft';
      choices = savedChoices.length === 3 ? savedChoices : pick3(false);
    } else if (saved._view === 'reward' && savedChoices.length === 3) {
      view = 'reward';
      choices = savedChoices;
    } else {
      view = 'map';
      choices = [];
    }
    return true;
  }

  /* ---------------- DOM scaffolding ---------------- */
  var root, ribbon;
  function build() {
    root = document.createElement('div');
    root.id = 'arus-voyage-root';
    root.className = 'voy-root voy-hidden';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Voyage of Tides');
    document.body.appendChild(root);
    root.addEventListener('click', onClick);

    ribbon = document.createElement('button');
    ribbon.id = 'arus-voyage-ribbon';
    ribbon.className = 'voy-ribbon';
    ribbon.type = 'button';
    ribbon.innerHTML = '⚓ VOYAGE <span>Roguelike Draft Run</span>';
    ribbon.addEventListener('click', function () { open(); });
    document.body.appendChild(ribbon);
    dockRibbon();

    // Keep the ribbon alive if the host app re-renders its screens.
    var mo = new MutationObserver(function () {
      if (!document.body.contains(ribbon)) document.body.appendChild(ribbon);
      if (!document.body.contains(root)) document.body.appendChild(root);
      dockRibbon();
    });
    mo.observe(document.body, { childList: true, subtree: false });
  }
  function dockRibbon() {
    if (!ribbon) return;
    var shotP = null;
    try { shotP = new URLSearchParams(location.search).get('shot'); } catch (e) {}
    if (shotP && shotP !== 'voyage' && shotP !== 'boss') { ribbon.classList.add('voy-hidden'); return; }
    // Defensive title-screen detection: any heading / title-ish node
    // mentioning the game. If found, ribbon docks bottom-center over it;
    // otherwise it stays as a fixed corner button.
    var found = null;
    var nodes = document.querySelectorAll('h1,h2,[class*="title"],[id*="title"],[class*="menu"],[id*="menu"]');
    for (var i = 0; i < nodes.length; i++) {
      var t = (nodes[i].textContent || '').toUpperCase();
      if (t.indexOf('ARUS') >= 0 || t.indexOf('DUEL') >= 0 || t.indexOf('RELIK') >= 0) { found = nodes[i]; break; }
    }
    ribbon.classList.toggle('voy-ribbon-docked', !!found);
    ribbon.classList.toggle('voy-hidden', !!(root && !root.classList.contains('voy-hidden')));
  }

  function open() {
    if (!root) build();
    if (!run && !resume()) newRun();
    root.classList.remove('voy-hidden');
    ribbon.classList.add('voy-hidden');
    render();
  }
  function close() {
    if (root) root.classList.add('voy-hidden');
    if (ribbon) ribbon.classList.remove('voy-hidden');
    dockRibbon();
  }

  /* ---------------- Rendering helpers ---------------- */
  function hud() {
    return '<div class="voy-hud">' +
      '<span class="voy-chip voy-chip-hp">❤️ ' + run.hp + '/' + run.maxHp + '</span>' +
      '<span class="voy-chip voy-chip-gold">🪙 ' + run.gold + ' gold</span>' +
      '<span class="voy-chip">🃏 Deck ' + run.deck.length + '</span>' +
      '<span class="voy-chip">🗺️ Node ' + Math.min(run.depth + 1, 8) + '/8</span>' +
      '<span class="voy-chip voy-chip-stat">🏆 Wins ' + stats.wins + ' · Best depth ' + stats.bestDepth + '/8</span>' +
      '</div>';
  }
  function shell(title, sub, body) {
    return '<div class="voy-sea"></div>' +
      '<header class="voy-head">' +
        '<div class="voy-title-wrap"><div class="voy-kicker">⚓ ARUS · ROGUELIKE DRAFT RUN</div>' +
        '<h1 class="voy-title">' + title + '</h1>' +
        (sub ? '<div class="voy-sub">' + sub + '</div>' : '') + '</div>' +
        '<button class="voy-close" data-act="close" aria-label="Close Voyage">✕ Back</button>' +
      '</header>' + hud() +
      (flash ? '<div class="voy-flash">' + esc(flash) + '</div>' : '') +
      '<main class="voy-main">' + body + '</main>';
  }
  function cardHTML(id, act, idx, extra) {
    var c = CARDS[id];
    return '<button class="voy-card voy-r-' + c.rarity + (extra || '') + '"' +
      (act ? ' data-act="' + act + '" data-i="' + idx + '"' : ' disabled') + '>' +
      '<span class="voy-cost">' + c.cost + '</span>' +
      '<span class="voy-card-icon">' + c.icon + '</span>' +
      '<span class="voy-card-name">' + esc(c.name) + '</span>' +
      '<span class="voy-card-kw">' + esc(c.kw) + ' · ' + c.rarity.toUpperCase() + '</span>' +
      '<span class="voy-card-text">' + esc(c.text) + '</span>' +
      '<span class="voy-card-stats"><b class="voy-atk">⚔ ' + c.atk + '</b><b class="voy-hp">❤ ' + c.hp + '</b></span>' +
      '</button>';
  }
  function minionHTML(m, side, lane) {
    if (!m) return '<div class="voy-lane voy-lane-empty" data-act="lane" data-i="' + lane + '">' +
      '<span>' + (side === 'me' ? '＋ play here' : '·') + '</span></div>';
    return '<div class="voy-lane voy-minion voy-r-' + m.rarity + (m.sick ? ' voy-sick' : '') + '">' +
      '<span class="voy-min-icon">' + m.icon + '</span>' +
      '<span class="voy-min-name">' + esc(m.name) + '</span>' +
      '<span class="voy-card-stats"><b class="voy-atk">⚔ ' + m.atk + '</b>' +
      '<b class="voy-hp' + (m.hp < m.maxHp ? ' voy-hurt' : '') + '">❤ ' + m.hp + '</b></span></div>';
  }

  function render() {
    if (!root || root.classList.contains('voy-hidden')) return;
    var html = '';
    if (view === 'draft') html = viewDraft();
    else if (view === 'battle') html = viewBattle();
    else if (view === 'reward') html = viewReward();
    else if (view === 'event') html = viewEvent();
    else if (view === 'rest') html = viewRest();
    else if (view === 'end') html = viewEnd();
    else html = viewMap();
    root.innerHTML = html;
    if (flash) { var f = flash; flash = ''; setTimeout(function () {
      var el = root.querySelector('.voy-flash'); if (el && el.textContent === f) el.remove();
    }, 2600); }
  }

  function viewDraft() {
    return shell('VOYAGE OF TIDES', 'Draft your flagship card — pick 1 of 3 to begin the run', 
      '<div class="voy-pick-row">' + choices.map(function (id, i) {
        return cardHTML(id, 'draft', i, ' voy-card-big');
      }).join('') + '</div>' +
      '<p class="voy-note">Your starter deck of ' + run.deck.length + ' cards sails with you. ' +
      'Clear 8 nodes. Sink the Leviathan. Every run drafts a different deck.</p>');
  }

  function viewMap() {
    var lines = '';
    for (var i = 0; i < NODES.length - 1; i++) {
      var a = NODES[i], b = NODES[i + 1];
      var done = run.done[i];
      lines += '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y +
        '" class="voy-route' + (done ? ' voy-route-done' : '') + '"/>';
      // dashed alternate branch for the branching-path feel
      var midY = (a.y + b.y) / 2 + (i % 2 ? 16 : -16);
      lines += '<path d="M' + a.x + ' ' + a.y + ' Q ' + ((a.x + b.x) / 2) + ' ' + midY +
        ' ' + b.x + ' ' + b.y + '" class="voy-route voy-route-alt"/>';
    }
    var nodes = NODES.map(function (n, i) {
      var state = run.done[i] ? 'done' : (i === run.depth ? 'active' : 'locked');
      return '<button class="voy-node voy-node-' + n.type + ' voy-node-' + state + '"' +
        ' style="left:' + n.x + '%;top:' + n.y + '%"' +
        (state === 'active' ? ' data-act="node" data-i="' + i + '"' : ' disabled') + '>' +
        '<span class="voy-node-icon">' + (state === 'done' ? '✓' : n.icon) + '</span>' +
        '<span class="voy-node-name">' + esc(n.name) + '</span>' +
        '<span class="voy-node-tag">' + (state === 'active' ? '▶ SAIL HERE' :
          state === 'done' ? 'CLEARED' : n.type.toUpperCase()) + '</span></button>';
    }).join('');
    /* Painted chart scenery behind the nodes: volcano island, palm
       islet, sea-serpent humps and wave crests fill the empty sea. */
    var scene = '<svg class="voy-scene" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<g fill="#fff7d6" opacity=".7"><circle cx="420" cy="52" r="2"/><circle cx="640" cy="36" r="1.7"/>' +
      '<circle cx="1020" cy="60" r="2"/><circle cx="300" cy="96" r="1.6"/></g>' +
      '<path d="M-40 300 L52 168 L118 66 L152 108 L258 300 Z" fill="#0a3a56" opacity=".95"/>' +
      '<path d="M100 92 L118 66 L138 94 L126 106 L117 92 L108 108 Z" fill="#ff7a3c"/>' +
      '<path d="M118 108 q-8 56 2 106" fill="none" stroke="#ff7a3c" stroke-width="6" stroke-linecap="round" opacity=".85"/>' +
      '<path d="M118 66 q-18 -34 2 -58" fill="none" stroke="#e8d8ff" stroke-width="10" stroke-linecap="round" opacity=".3"/>' +
      '<ellipse cx="108" cy="304" rx="170" ry="18" fill="#7ff0d4" opacity=".16"/>' +
      '<g stroke="#9fd0ee" stroke-width="3" fill="none" stroke-linecap="round" opacity=".75">' +
      '<path d="M470 84 q12 -12 26 0 q14 -12 26 0"/><path d="M560 118 q10 -10 22 0 q12 -10 22 0"/></g>' +
      '<g transform="translate(742 82)" fill="#ffd166" opacity=".85">' +
      '<polygon points="0,-44 9,0 0,44 -9,0"/><polygon points="-44,0 0,9 44,0 0,-9"/>' +
      '<circle r="7" fill="#fff3c4"/></g>' +
      '<path d="M352 600 Q452 478 588 510 Q712 538 776 600 Z" fill="#0a3a56" opacity=".95"/>' +
      '<path d="M352 600 Q452 478 588 510 Q712 538 776 600" fill="none" stroke="#d4af37" stroke-width="4" opacity=".55"/>' +
      '<g stroke="#0f766e" stroke-width="8" fill="none" stroke-linecap="round">' +
      '<path d="M512 548 q6 -52 -14 -86"/><path d="M628 556 q-4 -48 16 -78"/></g>' +
      '<g stroke="#2dd4bf" stroke-width="7" fill="none" stroke-linecap="round">' +
      '<path d="M498 462 q-40 -24 -68 -8 M498 462 q-10 -42 16 -64 M498 462 q32 -30 64 -18 M498 462 q42 -4 58 22"/>' +
      '<path d="M644 478 q-38 -22 -64 -6 M644 478 q-6 -40 20 -60 M644 478 q32 -26 62 -14 M644 478 q40 0 54 24"/></g>' +
      '<ellipse cx="566" cy="592" rx="220" ry="16" fill="#7ff0d4" opacity=".15"/>' +
      '<g fill="none" stroke="#0e7490" stroke-width="17" stroke-linecap="round" opacity=".85">' +
      '<path d="M838 586 q40 -62 92 -58 q50 4 62 58"/><path d="M1010 592 q34 -50 80 -46 q44 4 54 46"/></g>' +
      '<g fill="#ffd166"><polygon points="884,522 898,494 904,526"/><polygon points="1048,540 1062,514 1068,544"/></g>' +
      '<circle cx="1152" cy="528" r="17" fill="#0e7490"/><circle cx="1158" cy="524" r="3.4" fill="#fff7d6"/>' +
      '<g fill="none" stroke="#7ff0d4" stroke-width="4" stroke-linecap="round" opacity=".5">' +
      '<path d="M60 520 q36 -20 72 0 q36 20 72 0"/><path d="M240 562 q36 -20 72 0 q36 20 72 0"/>' +
      '<path d="M880 150 q32 -18 64 0 q32 18 64 0"/><path d="M120 330 q30 -16 60 0 q30 16 60 0"/></g>' +
      '</svg>';
    return shell('VOYAGE OF TIDES', 'Chart your course across the archipelago — node ' +
        Math.min(run.depth + 1, 8) + ' of 8 awaits',
      '<div class="voy-map">' + scene + '<svg class="voy-routes" viewBox="0 0 100 100" preserveAspectRatio="none">' +
        lines + '</svg>' + nodes +
        '<div class="voy-map-legend">⚔️ Battle &nbsp; 💀 Elite &nbsp; 🧭 Event &nbsp; 🏝️ Rest &nbsp; 🐙 Boss Raid</div>' +
      '</div>' +
      '<div class="voy-map-actions">' +
        '<button class="voy-btn voy-btn-ghost" data-act="abandon">Abandon run</button>' +
        '<span class="voy-note">Progress auto-saves — close anytime and resume this voyage.</span>' +
      '</div>');
  }

  /* ---------------- Battle ---------------- */
  function startBattle(nodeIdx) {
    var node = NODES[nodeIdx];
    var boss = node.type === 'boss';
    var elite = node.type === 'elite';
    battle = {
      nodeIdx: nodeIdx, boss: boss, elite: elite,
      enemyName: boss ? 'THE LEVIATHAN' : node.name.replace('Elite: ', ''),
      enemyIcon: boss ? '🐙' : node.icon,
      enemyHp: boss ? 45 : elite ? 22 : 14 + nodeIdx * 2,
      enemyMax: boss ? 45 : elite ? 22 : 14 + nodeIdx * 2,
      mana: 3, maxMana: 3, turn: 1, intentIdx: 0, phase: 1,
      pile: shuffle(run.deck), hand: [], board: [null, null, null],
      foe: [null, null, null], log: boss ? 'The sea rises. The Leviathan has come for your relics!'
        : 'Enemy sails on the horizon!'
    };
    for (var i = 0; i < 4; i++) drawCard();
    if (!boss) { spawnFoe(); if (elite) spawnFoe(); }
    battle.foe.forEach(function (x) { if (x) x.sick = false; });
    selectedHand = -1;
    view = 'battle';
  }
  function drawCard() {
    if (!battle.pile.length) battle.pile = shuffle(run.deck);
    if (battle.hand.length < 6 && battle.pile.length) battle.hand.push(battle.pile.pop());
  }
  function bossIntent() {
    if (!battle || !battle.boss) return null;
    var cycle = battle.phase === 2
      ? [['🌊 TIDAL WAVE', '3 damage to ALL your lanes'], ['💥 ABYSSAL SLAM', '8 damage to your hero'],
         ['🦑 SUMMON SPAWN', 'Calls a Leviathan Spawn'], ['🌀 MAELSTROM', '5 damage to your hero + draw denied']]
      : [['💥 ABYSSAL SLAM', '6 damage to your hero'], ['🦑 SUMMON SPAWN', 'Calls a Leviathan Spawn'],
         ['🌊 TIDAL WAVE', '2 damage to ALL your lanes']];
    return cycle[battle.intentIdx % cycle.length];
  }
  function viewBattle() {
    var b = battle;
    var intent = bossIntent();
    var enemyPct = Math.max(0, Math.round(100 * b.enemyHp / b.enemyMax));
    var heroPct = Math.max(0, Math.round(100 * run.hp / run.maxHp));
    var bossCard = b.boss
      ? '<div class="voy-boss voy-boss-phase' + b.phase + '">' +
          '<div class="voy-boss-icon">' + b.enemyIcon + '</div>' +
          '<div class="voy-boss-info"><div class="voy-boss-name">🐙 THE LEVIATHAN' +
          (b.phase === 2 ? ' <span class="voy-phase2">PHASE 2 — ENRAGED</span>' : '') + '</div>' +
          '<div class="voy-bar voy-bar-boss"><i style="width:' + enemyPct + '%"></i>' +
          '<b>' + b.enemyHp + ' / ' + b.enemyMax + ' HP</b></div>' +
          (intent ? '<div class="voy-intent">⚠️ INTENT: <b>' + intent[0] + '</b> — ' + intent[1] + '</div>' : '') +
          '</div></div>'
      : '<div class="voy-enemy"><span class="voy-enemy-icon">' + b.enemyIcon + '</span>' +
          '<div class="voy-boss-info"><div class="voy-boss-name">' + esc(b.enemyName) +
          (b.elite ? ' <span class="voy-phase2">ELITE</span>' : '') + '</div>' +
          '<div class="voy-bar voy-bar-boss"><i style="width:' + enemyPct + '%"></i>' +
          '<b>' + b.enemyHp + ' / ' + b.enemyMax + ' HP</b></div></div></div>';

    var foeRow = b.foe.map(function (m, i) { return minionHTML(m, 'foe', i); }).join('');
    var myRow = b.board.map(function (m, i) { return minionHTML(m, 'me', i); }).join('');
    var hand = b.hand.map(function (id, i) {
      var c = CARDS[id];
      var afford = c.cost <= b.mana;
      return cardHTML(id, afford ? 'hand' : '', i,
        (afford ? '' : ' voy-unafford') + (i === selectedHand ? ' voy-selected' : ''));
    }).join('') || '<p class="voy-note">Hand empty — end your turn to draw.</p>';

    return shell(b.boss ? '🐙 BOSS RAID' : '⚔️ ' + b.enemyName.toUpperCase(),
      'Turn ' + b.turn + ' · Play cards into lanes, then End Turn to attack',
      bossCard +
      '<div class="voy-lanes voy-lanes-foe">' + foeRow + '</div>' +
      '<div class="voy-vs">— lanes clash head-on · empty lane = hero takes the hit —</div>' +
      '<div class="voy-lanes voy-lanes-me">' + myRow + '</div>' +
      '<div class="voy-hero-row">' +
        '<div class="voy-hero">🧭 <b>Your Hero</b>' +
          '<div class="voy-bar voy-bar-hero"><i style="width:' + heroPct + '%"></i>' +
          '<b>' + run.hp + ' / ' + run.maxHp + ' HP</b></div></div>' +
        '<div class="voy-mana" title="Mana">' + '◆'.repeat(b.mana) + '◇'.repeat(Math.max(0, b.maxMana - b.mana)) +
          ' <b>' + b.mana + '/' + b.maxMana + '</b></div>' +
        '<button class="voy-btn voy-btn-end" data-act="endturn">END TURN ▶</button>' +
      '</div>' +
      '<div class="voy-log">' + esc(b.log) + '</div>' +
      '<div class="voy-hand-label">' + (selectedHand >= 0
        ? '👆 Now tap an empty lane to play ' + esc(CARDS[b.hand[selectedHand]].name)
        : '🃏 YOUR HAND — tap a card, then a lane') + '</div>' +
      '<div class="voy-hand">' + hand + '</div>');
  }
  function spawnFoe() {
    var b = battle;
    var empty = [0, 1, 2].filter(function (i) { return !b.foe[i]; });
    if (!empty.length) return null;
    var pool = FOES[b.boss ? 'boss' : b.elite ? 'elite' : 'battle'];
    var f = pool[Math.floor(Math.random() * pool.length)];
    var lane = empty[Math.floor(Math.random() * empty.length)];
    var scale = Math.floor(b.nodeIdx / 3);
    b.foe[lane] = { name: f[0], icon: f[1], atk: f[2] + (b.boss ? 1 : 0),
      hp: f[3] + scale, maxHp: f[3] + scale, rarity: b.elite || b.boss ? 'epic' : 'common', sick: true };
    return f[0];
  }
  function cleanup() {
    var b = battle;
    for (var i = 0; i < 3; i++) {
      if (b.board[i] && b.board[i].hp <= 0) b.board[i] = null;
      if (b.foe[i] && b.foe[i].hp <= 0) b.foe[i] = null;
    }
  }
  function endTurn() {
    var b = battle, notes = [];
    // Capture the telegraphed intent BEFORE combat: if this turn's
    // damage triggers phase 2, the boss must still do what it showed,
    // not silently swap to the phase-2 cycle's first move.
    var pendingIntent = b.boss ? bossIntent() : null;
    var pendingPhase = b.phase;
    // 1) Your lanes attack.
    for (var i = 0; i < 3; i++) {
      var m = b.board[i]; if (!m) continue;
      if (b.foe[i]) {
        b.foe[i].hp -= m.atk; m.hp -= b.foe[i].atk;
        notes.push(m.name + ' clashes in lane ' + (i + 1) + '.');
      } else {
        b.enemyHp -= m.atk;
        notes.push(m.name + ' hits ' + b.enemyName + ' for ' + m.atk + '!');
      }
    }
    cleanup();
    if (b.enemyHp <= 0) return winBattle();
    if (b.boss && b.phase === 1 && b.enemyHp < b.enemyMax / 2) {
      b.phase = 2; b.intentIdx = 0;
      notes.push('🐙 THE LEVIATHAN ENRAGES — PHASE 2!');
    }
    // 2) Boss intent / enemy reinforcements.
    if (b.boss) {
      var intent = pendingIntent;
      if (b.phase === pendingPhase) b.intentIdx++;
      if (intent[0].indexOf('SLAM') >= 0) { var d = pendingPhase === 2 ? 8 : 6; run.hp -= d; notes.push('💥 Slam! Your hero takes ' + d + '.'); }
      else if (intent[0].indexOf('WAVE') >= 0) {
        var w = pendingPhase === 2 ? 3 : 2;
        b.board.forEach(function (x) { if (x) x.hp -= w; });
        notes.push('🌊 Tidal wave deals ' + w + ' to all your lanes.');
      } else if (intent[0].indexOf('MAELSTROM') >= 0) { run.hp -= 5; b.drawDenied = true; notes.push('🌀 Maelstrom! Your hero takes 5 and your draw is denied.'); }
      else { var s = spawnFoe(); notes.push(s ? '🦑 ' + s + ' rises from the deep!' : '🦑 The deep stirs, but lanes are full.'); }
      cleanup();
    } else {
      var spawned = spawnFoe();
      if (spawned) notes.push(spawned + ' joins the enemy line.');
      if (b.elite && Math.random() < 0.5) { var s2 = spawnFoe(); if (s2) notes.push(s2 + ' also arrives!'); }
    }
    // 3) Enemy lanes attack (new arrivals are sick and wait).
    for (var j = 0; j < 3; j++) {
      var f = b.foe[j]; if (!f || f.sick) continue;
      if (b.board[j]) { b.board[j].hp -= f.atk; f.hp -= b.board[j].atk; }
      else { run.hp -= f.atk; notes.push(f.name + ' hits your hero for ' + f.atk + '!'); }
    }
    b.foe.forEach(function (x) { if (x) x.sick = false; });
    cleanup();
    if (run.hp <= 0) { run.hp = 0; return loseRun(); }
    // 4) New turn.
    b.turn++; b.maxMana = Math.min(8, b.maxMana + 1); b.mana = b.maxMana;
    if (b.drawDenied) b.drawDenied = false; else drawCard();
    selectedHand = -1;
    b.log = notes.slice(-3).join(' ') || 'The tide turns…';
    save(); render();
  }
  function winBattle() {
    var b = battle;
    run.done[b.nodeIdx] = true;
    run.depth = b.nodeIdx + 1;
    stats.bestDepth = Math.max(stats.bestDepth, run.depth);
    var gold = b.boss ? 150 : b.elite ? 60 : 35;
    run.gold += gold;
    battle = null; selectedHand = -1;
    if (b.boss) {
      stats.wins++; endInfo = { win: true, gold: gold };
      view = 'end'; save(); render(); return;
    }
    choices = pick3(true);
    flash = '🏆 Victory! +' + gold + ' gold — draft a reward card.';
    view = 'reward'; save(); render();
  }
  function loseRun() {
    stats.bestDepth = Math.max(stats.bestDepth, run.depth);
    endInfo = { win: false };
    battle = null; view = 'end'; save(); render();
  }

  /* ---------------- Other node views ---------------- */
  function viewReward() {
    return shell('🏆 SPOILS OF THE TIDE', 'Pick 1 of 3 reward cards — it joins your deck for the rest of the run',
      '<div class="voy-pick-row">' + choices.map(function (id, i) {
        return cardHTML(id, 'reward', i, ' voy-card-big');
      }).join('') + '</div>' +
      '<div class="voy-map-actions"><button class="voy-btn voy-btn-ghost" data-act="skipreward">Skip (+15 gold)</button></div>');
  }
  function currentEvent() { return EVENTS[run.depth % EVENTS.length]; }
  function viewEvent() {
    var ev = currentEvent();
    return shell('🧭 EVENT', 'The archipelago offers a choice',
      '<div class="voy-panel"><h2>' + esc(ev.title) + '</h2><p>' + esc(ev.text) + '</p>' +
      '<div class="voy-choice-row">' +
        '<button class="voy-btn voy-btn-choice" data-act="event" data-i="0">' + esc(ev.a[0]) + '</button>' +
        '<button class="voy-btn voy-btn-choice" data-act="event" data-i="1">' + esc(ev.b[0]) + '</button>' +
      '</div></div>');
  }
  function viewRest() {
    return shell('🏝️ HIDDEN LAGOON', 'Calm water, soft sand, no enemies — choose how to recover',
      '<div class="voy-panel"><div class="voy-rest-icon">🏝️</div>' +
      '<p>Your crew repairs the hull and shares stories of the relics still ahead.</p>' +
      '<div class="voy-choice-row">' +
        '<button class="voy-btn voy-btn-choice" data-act="rest" data-i="0">❤️ Heal 12 HP</button>' +
        '<button class="voy-btn voy-btn-choice" data-act="rest" data-i="1">🪙 Salvage wreck (+50 gold)</button>' +
        '<button class="voy-btn voy-btn-choice" data-act="rest" data-i="2">🃏 Train: draft a card</button>' +
      '</div></div>');
  }
  function viewEnd() {
    var win = endInfo && endInfo.win;
    return shell(win ? '🏆 VOYAGE COMPLETE!' : '🌊 THE TIDE CLAIMS YOU',
      win ? 'The Leviathan sinks. The relics of Nusantara are yours, captain.'
          : 'Your ship breaks on node ' + (run.depth + 1) + ' of 8 — but every tide returns.',
      '<div class="voy-panel voy-end-panel">' +
        '<div class="voy-end-icon">' + (win ? '👑' : '⚓') + '</div>' +
        '<div class="voy-end-stats">' +
          '<span>🗺️ Depth<b>' + run.depth + '/8</b></span>' +
          '<span>🃏 Deck<b>' + run.deck.length + ' cards</b></span>' +
          '<span>🪙 Gold<b>' + run.gold + '</b></span>' +
          '<span>🏆 Total wins<b>' + stats.wins + '</b></span>' +
          '<span>📈 Best depth<b>' + stats.bestDepth + '/8</b></span>' +
          '<span>⛵ Runs<b>' + stats.runs + '</b></span>' +
        '</div>' +
        '<div class="voy-choice-row">' +
          '<button class="voy-btn voy-btn-end" data-act="newrun">⚓ NEW VOYAGE</button>' +
          '<button class="voy-btn voy-btn-ghost" data-act="close">Back to title</button>' +
        '</div></div>');
  }
  function finishNode() {
    run.done[run.depth] = true;
    run.depth++;
    stats.bestDepth = Math.max(stats.bestDepth, run.depth);
    view = 'map'; save(); render();
  }

  /* ---------------- Input ---------------- */
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!t || t.disabled) return;
    var act = t.getAttribute('data-act');
    var i = parseInt(t.getAttribute('data-i') || '-1', 10);

    if (act === 'close') return close();
    if (act === 'newrun') { newRun(); return render(); }
    if (act === 'abandon') {
      stats.bestDepth = Math.max(stats.bestDepth, run.depth);
      run = null; battle = null; save(); newRun(); return render();
    }
    if (act === 'draft') {
      run.deck.push(choices[i]); run.drafted = true;
      flash = '⚓ ' + CARDS[choices[i]].name + ' joins your deck. Fair winds!';
      view = 'map'; save(); return render();
    }
    if (act === 'node') {
      var node = NODES[i];
      if (node.type === 'event') { view = 'event'; return render(); }
      if (node.type === 'rest') { view = 'rest'; return render(); }
      startBattle(i); return render();
    }
    if (act === 'hand' && battle) {
      selectedHand = (selectedHand === i) ? -1 : i;
      return render();
    }
    if (act === 'lane' && battle && selectedHand >= 0 && !battle.board[i]) {
      var id = battle.hand[selectedHand], c = CARDS[id];
      if (c.cost > battle.mana) return;
      battle.mana -= c.cost;
      battle.hand.splice(selectedHand, 1);
      battle.board[i] = { name: c.name, icon: c.icon, atk: c.atk, hp: c.hp,
        maxHp: c.hp, rarity: c.rarity, sick: false };
      battle.log = c.icon + ' ' + c.name + ' takes lane ' + (i + 1) + '!';
      selectedHand = -1;
      return render();
    }
    if (act === 'endturn' && battle) return endTurn();
    if (act === 'reward') {
      run.deck.push(choices[i]);
      flash = '🃏 ' + CARDS[choices[i]].name + ' added — deck now ' + run.deck.length + ' cards.';
      view = 'map'; save(); return render();
    }
    if (act === 'skipreward') {
      run.gold += 15; flash = '🪙 +15 gold instead of a card.';
      view = 'map'; save(); return render();
    }
    if (act === 'event') {
      var ev = currentEvent();
      var kind = (i === 0 ? ev.a : ev.b)[1];
      if (kind === 'gold') { run.gold += 40; flash = '🪙 +40 gold from the Drift Market.'; }
      if (kind === 'gold25') { run.gold += 25; flash = '🐚 Pearls sold for +25 gold.'; }
      if (kind === 'heal') { run.hp = Math.min(run.maxHp, run.hp + 8); flash = '❤️ Blessing restores 8 HP.'; }
      if (kind === 'heal6') { run.hp = Math.min(run.maxHp, run.hp + 6); flash = '🌋 The shrine restores 6 HP.'; }
      if (kind === 'heal10') { run.hp = Math.min(run.maxHp, run.hp + 10); flash = '🐚 You rest and recover 10 HP.'; }
      if (kind === 'card') {
        if (run.gold >= 30) {
          run.gold -= 30;
          var rares = POOL.filter(function (x) { return CARDS[x].rarity !== 'common'; });
          var got = rares[Math.floor(Math.random() * rares.length)];
          run.deck.push(got);
          flash = '🌋 Offering accepted — ' + CARDS[got].name + ' joins your deck!';
        } else flash = '🌋 Not enough gold — the shrine stays silent.';
      }
      return finishNode();
    }
    if (act === 'rest') {
      if (i === 0) { run.hp = Math.min(run.maxHp, run.hp + 12); flash = '❤️ Healed 12 HP at the lagoon.'; return finishNode(); }
      if (i === 1) { run.gold += 50; flash = '🪙 Salvaged +50 gold from the wreck.'; return finishNode(); }
      choices = pick3(true);
      run.done[run.depth] = true; run.depth++;
      stats.bestDepth = Math.max(stats.bestDepth, run.depth);
      flash = '🃏 Training complete — draft a card.';
      view = 'reward'; save(); return render();
    }
  }

  /* ---------------- Screenshot staging ---------------- */
  function stageShot(kind) {
    shotStaged = true;
    run = { hp: 21, maxHp: 30, gold: 135,
      deck: STARTER.concat(['naga', 'garuda', 'sunda', 'bali', 'ternate']),
      depth: kind === 'boss' ? 7 : 4,
      done: NODES.map(function (_, i) { return i < (kind === 'boss' ? 7 : 4); }),
      drafted: true };
    if (kind === 'boss') {
      startBattle(7);
      battle.enemyHp = 31; battle.turn = 5; battle.mana = 6; battle.maxMana = 7;
      battle.hand = ['naga', 'garuda', 'keris', 'papua'];
      battle.board = [
        { name: 'Sunda Strait Serpent', icon: '🐍', atk: 5, hp: 4, maxHp: 4, rarity: 'epic', sick: false },
        { name: 'Borneo River Guard', icon: '🛡️', atk: 3, hp: 5, maxHp: 5, rarity: 'rare', sick: false },
        { name: 'Makassar Wave Rider', icon: '🌊', atk: 3, hp: 2, maxHp: 2, rarity: 'common', sick: false }
      ];
      battle.foe = [
        { name: 'Leviathan Spawn', icon: '🦑', atk: 5, hp: 6, maxHp: 6, rarity: 'epic', sick: false },
        null,
        { name: 'Abyss Herald', icon: '🐙', atk: 6, hp: 5, maxHp: 5, rarity: 'epic', sick: false }
      ];
      battle.log = '🐙 The Leviathan rears above the waves — its next move is telegraphed!';
      view = 'battle';
    } else {
      view = 'map';
      flash = '⚓ Mid-voyage: 4 nodes cleared, the Boss Raid waits at the end of the chart.';
    }
    root.classList.remove('voy-hidden');
    root.classList.add('voy-shot'); /* compact: whole boss fight fits 800px */
    ribbon.classList.add('voy-hidden');
    render();
  }

  /* ---------------- Boot ---------------- */
  function boot() {
    build();
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && root && !root.classList.contains('voy-hidden')) close();
    });
    var shot = null;
    try { shot = new URLSearchParams(location.search).get('shot'); } catch (e) { /* ignore */ }
    if (shot === 'voyage' || shot === 'boss') stageShot(shot);
    else if (!shot) dockRibbon();
    else ribbon.classList.add('voy-hidden'); /* other modules' shots stay clean */
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.ARUS_VOYAGE = { open: open, close: close, version: '4' };
})();
