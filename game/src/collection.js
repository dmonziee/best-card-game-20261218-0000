/* ============================================================
   ARUS — Duel Relik Nusantara · v4 RELIC CODEX
   Standalone module: mounts its own entry button + full-screen
   collection overlay. Offline, no network, no dependencies.
   Exposes window.ARUS_CODEX = { open, close, cards, keywords }.
   The 16 cards below are the v4 expansion; the other 56 archive
   relics are generated deterministically so the Codex always
   shows the full 72-card collection.
   ============================================================ */
(function () {
  'use strict';
  if (window.__ARUS_CODEX_MOUNTED__) return;
  window.__ARUS_CODEX_MOUNTED__ = true;

  /* ---------------- Keyword glossary (6 total) ---------------- */
  var KEYWORDS = {
    RANTAI: {
      id: 'RANTAI', en: 'Chain', icon: '⛓',
      text: 'Chain — When this card is played, it links to the ally beside it: both gain +1/+1 while the chain holds.'
    },
    GEMA: {
      id: 'GEMA', en: 'Echo', icon: '🔔',
      text: 'Echo — When this card leaves play, its voice returns: summon a 1/1 Echo of it in the same lane.'
    },
    KORBAN: {
      id: 'KORBAN', en: 'Sacrifice', icon: '🕯',
      text: 'Sacrifice — You may destroy this card on your turn to gain its cost in Arus energy and draw a card.'
    },
    SURUT: {
      id: 'SURUT', en: 'Ebb', icon: '🌊',
      text: 'Ebb — At the end of your turn the tide pulls back: this card heals 1 and the enemy opposite loses 1 attack.'
    },
    BADAI: {
      id: 'BADAI', en: 'Storm', icon: '⛈',
      text: 'Storm — NEW in v4. When played, lightning strikes a random enemy in this lane for damage equal to this card\u2019s attack. No target is safe from the monsoon.'
    },
    LAYAR: {
      id: 'LAYAR', en: 'Sail', icon: '⛵',
      text: 'Sail — NEW in v4. This card rides the wind: it may attack any lane, or move to an adjacent lane instead of attacking.'
    }
  };

  /* ---------------- Factions of the archipelago ---------------- */
  var FACTIONS = {
    JAWA:     { name: 'Jawa',     icon: '🛕', hue: 42,  pattern: 'temple' },
    BALI:     { name: 'Bali',     icon: '🌺', hue: 335, pattern: 'petal' },
    SUMATRA:  { name: 'Sumatra',  icon: '🐅', hue: 18,  pattern: 'fang' },
    KALIMANTAN:{ name: 'Kalimantan', icon: '🌿', hue: 140, pattern: 'leaf' },
    SULAWESI: { name: 'Sulawesi', icon: '⛵', hue: 200, pattern: 'wave' },
    MALUKU:   { name: 'Maluku',   icon: '🌰', hue: 28,  pattern: 'spice' },
    PAPUA:    { name: 'Papua',    icon: '🦜', hue: 265, pattern: 'feather' },
    SUNDA:    { name: 'Sunda',    icon: '🎋', hue: 95,  pattern: 'bamboo' }
  };

  var RARITIES = ['common', 'rare', 'epic', 'legendary'];
  var RARITY_LABEL = { common: 'COMMON', rare: 'RARE', epic: 'EPIC', legendary: 'LEGENDARY' };

  /* ============================================================
     THE 16 NEW v4 CARDS
     4 legendary figures of Nusantara myth, retold originally.
     ============================================================ */
  var NEW_CARDS = [
    /* ---- LEGENDARY (4) ---- */
    { id: 'v4-nyai-ratu-segara', name: 'Nyai Ratu Segara Kidul', cost: 8, atk: 7, hp: 9,
      rarity: 'legendary', faction: 'JAWA', keyword: 'BADAI', icon: '👑',
      flavor: 'The south sea does not ask permission. It arrives.' },
    { id: 'v4-barong-penjaga', name: 'Barong Penjaga Gerbang', cost: 7, atk: 6, hp: 10,
      rarity: 'legendary', faction: 'BALI', keyword: 'RANTAI', icon: '🦁',
      flavor: 'Every village gate has two sides. He guards both.' },
    { id: 'v4-dewi-padi', name: 'Dewi Padi Sembilan Lumbung', cost: 6, atk: 4, hp: 8,
      rarity: 'legendary', faction: 'SUNDA', keyword: 'SURUT', icon: '🌾',
      flavor: 'Where she walks, the harvest remembers your name.' },
    { id: 'v4-batara-kala', name: 'Batara Kala Penelan Fajar', cost: 9, atk: 9, hp: 8,
      rarity: 'legendary', faction: 'JAWA', keyword: 'KORBAN', icon: '🌑',
      flavor: 'Time eats everyone. He simply eats first.' },

    /* ---- EPIC (4) ---- */
    { id: 'v4-nakhoda-pinisi', name: 'Nakhoda Pinisi Terakhir', cost: 5, atk: 5, hp: 5,
      rarity: 'epic', faction: 'SULAWESI', keyword: 'LAYAR', icon: '🧭',
      flavor: 'His map is blank. The wind fills it in nightly.' },
    { id: 'v4-petir-monsoon', name: 'Petir Muson Barat', cost: 5, atk: 6, hp: 4,
      rarity: 'epic', faction: 'SUMATRA', keyword: 'BADAI', icon: '⚡',
      flavor: 'Count the seconds if you like. It will not help.' },
    { id: 'v4-rangda-topeng', name: 'Rangda Topeng Terbalik', cost: 6, atk: 7, hp: 5,
      rarity: 'epic', faction: 'BALI', keyword: 'GEMA', icon: '🎭',
      flavor: 'Wear the mask long enough and it wears you back.' },
    { id: 'v4-cendrawasih', name: 'Cendrawasih Pembawa Kabar', cost: 4, atk: 4, hp: 4,
      rarity: 'epic', faction: 'PAPUA', keyword: 'LAYAR', icon: '🪶',
      flavor: 'News travels at the speed of feathers here.' },

    /* ---- RARE (4) ---- */
    { id: 'v4-pawang-hujan', name: 'Pawang Hujan Pasar Malam', cost: 3, atk: 3, hp: 4,
      rarity: 'rare', faction: 'JAWA', keyword: 'BADAI', icon: '☂',
      flavor: 'For a fair price, the clouds look the other way.' },
    { id: 'v4-pelaut-banda', name: 'Pelaut Banda Berani Mati', cost: 3, atk: 4, hp: 3,
      rarity: 'rare', faction: 'MALUKU', keyword: 'LAYAR', icon: '⚓',
      flavor: 'Nutmeg made kings rich. It made him restless.' },
    { id: 'v4-dayak-mandau', name: 'Penjaga Mandau Sungai Mahakam', cost: 4, atk: 5, hp: 4,
      rarity: 'rare', faction: 'KALIMANTAN', keyword: 'RANTAI', icon: '🗡',
      flavor: 'The river is wide. His promise is wider.' },
    { id: 'v4-gamelan-gema', name: 'Penabuh Gamelan Tengah Malam', cost: 3, atk: 2, hp: 5,
      rarity: 'rare', faction: 'SUNDA', keyword: 'GEMA', icon: '🎶',
      flavor: 'The last note is still ringing somewhere.' },

    /* ---- COMMON (4) ---- */
    { id: 'v4-nelayan-jaring', name: 'Nelayan Jaring Pagi', cost: 1, atk: 2, hp: 2,
      rarity: 'common', faction: 'SULAWESI', keyword: 'LAYAR', icon: '🎣',
      flavor: 'First light, first cast, first hope.' },
    { id: 'v4-anak-badai', name: 'Anak Badai Pelabuhan', cost: 2, atk: 3, hp: 2,
      rarity: 'common', faction: 'SUMATRA', keyword: 'BADAI', icon: '🌪',
      flavor: 'Born during a storm, raised by the dock bells.' },
    { id: 'v4-pemikul-garam', name: 'Pemikul Garam Madura', cost: 2, atk: 2, hp: 4,
      rarity: 'common', faction: 'JAWA', keyword: 'SURUT', icon: '🧂',
      flavor: 'Salt keeps. So does he.' },
    { id: 'v4-penenun-ikat', name: 'Penenun Ikat Tiga Warna', cost: 2, atk: 2, hp: 3,
      rarity: 'common', faction: 'MALUKU', keyword: 'KORBAN', icon: '🧵',
      flavor: 'Every thread is a relative she refuses to forget.' }
  ];

  /* ============================================================
     THE 56 ARCHIVE RELICS (v1–v3 collection, deterministic)
     Generated from archipelago name parts so the Codex grid is
     complete and stable between loads — same 72 every time.
     ============================================================ */
  var ARCHIVE_ROLES = [
    'Penjaga', 'Pengembara', 'Penempa', 'Pemburu', 'Penjaga Api', 'Pelayar',
    'Penabuh', 'Pawang', 'Penjaga Gerbang', 'Pembawa Obor', 'Penjaga Hutan',
    'Pengukir', 'Penjaga Pantai', 'Pembaca Bintang'
  ];
  var ARCHIVE_PLACES = [
    'Krakatau', 'Borobudur', 'Toba', 'Bromo', 'Rinjani', 'Komodo',
    'Banda Neira', 'Makassar', 'Palembang', 'Banjarmasin', 'Manado',
    'Ambon', 'Jayapura', 'Yogyakarta', 'Surabaya', 'Medan', 'Pontianak',
    'Denpasar', 'Kupang', 'Sorong', 'Ternate', 'Banyuwangi', 'Cirebon',
    'Samarinda', 'Balikpapan', 'Padang', 'Aceh', 'Bengkulu'
  ];
  var ARCHIVE_FLAVOR = [
    'An old relic, still warm from the last duel.',
    'The archipelago keeps its receipts.',
    'Sailors swear by it. Rivals swear at it.',
    'Carved by hand, carried by tide.',
    'Every island tells this story differently.',
    'It hums when the monsoon turns.',
    'Older than the harbor, younger than the storm.',
    'Handle with respect. It remembers.'
  ];
  var FACTION_KEYS = Object.keys(FACTIONS);
  var KEYWORD_KEYS = Object.keys(KEYWORDS);

  function archiveCards() {
    var out = [];
    for (var i = 0; i < 56; i++) {
      var role = ARCHIVE_ROLES[i % ARCHIVE_ROLES.length];
      var place = ARCHIVE_PLACES[(i * 5 + Math.floor(i / ARCHIVE_ROLES.length) * 3) % ARCHIVE_PLACES.length];
      var name = role + ' ' + place;
      /* Guarantee uniqueness against collisions and the new 16. */
      var base = name, n = 2;
      while (out.some(function (c) { return c.name === name; }) ||
             NEW_CARDS.some(function (c) { return c.name === name; })) {
        name = base + ' ' + ['II', 'III', 'IV', 'V'][n - 2] || base + ' ' + n;
        n++;
      }
      var rarity = i % 14 === 13 ? 'legendary'
                 : i % 7 === 6 ? 'epic'
                 : i % 3 === 2 ? 'rare' : 'common';
      var tier = RARITIES.indexOf(rarity);
      var cost = 1 + ((i * 3 + tier * 2) % 8);
      out.push({
        id: 'archive-' + (i + 1),
        name: name,
        cost: cost,
        atk: Math.max(1, Math.min(9, cost + ((i * 7) % 3) - 1 + tier)),
        hp: Math.max(1, Math.min(10, cost + ((i * 11) % 4) + tier)),
        rarity: rarity,
        faction: FACTION_KEYS[i % FACTION_KEYS.length],
        keyword: KEYWORD_KEYS[i % KEYWORD_KEYS.length],
        icon: FACTIONS[FACTION_KEYS[i % FACTION_KEYS.length]].icon,
        flavor: ARCHIVE_FLAVOR[i % ARCHIVE_FLAVOR.length],
        archive: true
      });
    }
    return out;
  }

  var ALL_CARDS = NEW_CARDS.concat(archiveCards());
  /* Legendary + epic first so the Codex opens on the spectacle. */
  var RARITY_RANK = { legendary: 0, epic: 1, rare: 2, common: 3 };
  ALL_CARDS.sort(function (a, b) {
    return (RARITY_RANK[a.rarity] - RARITY_RANK[b.rarity]) || (b.cost - a.cost) || a.name.localeCompare(b.name);
  });

  /* ---------------- Small helpers ---------------- */
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* Original per-faction SVG art: gradient sky + pattern motif. */
  function artSVG(card) {
    var f = FACTIONS[card.faction];
    var h = f.hue;
    var gid = 'g-' + card.id.replace(/[^a-z0-9]/gi, '');
    var motif = '';
    if (f.pattern === 'temple') {
      motif = '<path d="M50 12 L62 38 L74 64 L26 64 L38 38 Z" fill="hsla(' + h + ',70%,18%,.55)"/>' +
              '<rect x="44" y="46" width="12" height="18" fill="hsla(' + h + ',90%,70%,.8)"/>';
    } else if (f.pattern === 'petal') {
      motif = '<g fill="hsla(' + h + ',85%,72%,.75)">' +
              '<ellipse cx="50" cy="26" rx="9" ry="17"/><ellipse cx="30" cy="42" rx="9" ry="17" transform="rotate(-50 30 42)"/>' +
              '<ellipse cx="70" cy="42" rx="9" ry="17" transform="rotate(50 70 42)"/></g>' +
              '<circle cx="50" cy="50" r="8" fill="hsla(48,95%,65%,.95)"/>';
    } else if (f.pattern === 'fang') {
      motif = '<path d="M28 14 Q34 48 50 66 Q42 34 40 14 Z" fill="hsla(0,0%,96%,.9)"/>' +
              '<path d="M72 14 Q66 48 50 66 Q58 34 60 14 Z" fill="hsla(0,0%,88%,.85)"/>';
    } else if (f.pattern === 'leaf') {
      motif = '<path d="M50 10 Q82 34 66 62 Q50 76 34 62 Q18 34 50 10Z" fill="hsla(' + h + ',65%,32%,.8)"/>' +
              '<path d="M50 14 L50 68" stroke="hsla(' + h + ',80%,72%,.9)" stroke-width="3"/>';
    } else if (f.pattern === 'wave') {
      motif = '<path d="M0 46 Q16 30 32 46 T64 46 T100 46 L100 78 L0 78Z" fill="hsla(' + h + ',80%,30%,.75)"/>' +
              '<path d="M0 58 Q16 44 32 58 T64 58 T100 58 L100 78 L0 78Z" fill="hsla(' + h + ',85%,45%,.8)"/>' +
              '<path d="M50 8 L50 42 L72 42Z" fill="hsla(0,0%,97%,.92)"/>';
    } else if (f.pattern === 'spice') {
      motif = '<g fill="hsla(' + h + ',80%,42%,.9)"><circle cx="36" cy="38" r="13"/><circle cx="62" cy="34" r="11"/><circle cx="50" cy="56" r="12"/></g>' +
              '<g fill="hsla(45,90%,70%,.9)"><circle cx="36" cy="38" r="4"/><circle cx="62" cy="34" r="4"/><circle cx="50" cy="56" r="4"/></g>';
    } else if (f.pattern === 'feather') {
      motif = '<path d="M62 8 Q30 30 34 68 Q66 58 70 22 Q68 12 62 8Z" fill="hsla(' + h + ',75%,55%,.85)"/>' +
              '<path d="M62 10 Q46 38 36 66" stroke="hsla(48,95%,68%,.95)" stroke-width="3" fill="none"/>';
    } else { /* bamboo */
      motif = '<g fill="hsla(' + h + ',60%,36%,.9)"><rect x="28" y="10" width="10" height="62" rx="5"/>' +
              '<rect x="46" y="4" width="10" height="68" rx="5"/><rect x="64" y="14" width="10" height="58" rx="5"/></g>' +
              '<g stroke="hsla(' + h + ',75%,70%,.9)" stroke-width="3"><path d="M28 30 H38M46 26 H56M64 36 H74"/></g>';
    }
    return '<svg viewBox="0 0 100 78" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="hsl(' + h + ',72%,34%)"/>' +
      '<stop offset="1" stop-color="hsl(' + ((h + 40) % 360) + ',78%,16%)"/>' +
      '</linearGradient></defs>' +
      '<rect width="100" height="78" fill="url(#' + gid + ')"/>' + motif + '</svg>';
  }

  /* ---------------- State ---------------- */
  var state = { faction: 'ALL', rarity: 'ALL', keyword: 'ALL', query: '' };
  var shotMode = false; /* ?shot=codex: compact header, cards above the fold */
  var overlay = null, gridEl = null, countEl = null, detailEl = null;

  function filtered() {
    var q = state.query.trim().toLowerCase();
    return ALL_CARDS.filter(function (c) {
      if (state.faction !== 'ALL' && c.faction !== state.faction) return false;
      if (state.rarity !== 'ALL' && c.rarity !== state.rarity) return false;
      if (state.keyword !== 'ALL' && c.keyword !== state.keyword) return false;
      if (q && (c.name + ' ' + c.flavor + ' ' + FACTIONS[c.faction].name + ' ' + c.keyword)
          .toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
  }

  /* ---------------- Card tile ---------------- */
  function cardTile(card, big) {
    var f = FACTIONS[card.faction];
    var kw = KEYWORDS[card.keyword];
    var tile = el('button', 'codex-card rarity-' + card.rarity + (big ? ' codex-card-big' : ''));
    tile.type = 'button';
    tile.setAttribute('aria-label', card.name + ', ' + RARITY_LABEL[card.rarity] + ', ' + kw.en);
    tile.innerHTML =
      '<span class="codex-art">' + artSVG(card) +
        '<span class="codex-art-icon">' + esc(card.icon) + '</span>' +
        (card.rarity === 'epic' || card.rarity === 'legendary'
          ? '<span class="codex-foil" aria-hidden="true"></span>' : '') +
        '<span class="codex-cost" title="Arus cost">' + card.cost + '</span>' +
      '</span>' +
      '<span class="codex-name">' + esc(card.name) + '</span>' +
      '<span class="codex-meta">' +
        '<span class="codex-rarity">' + RARITY_LABEL[card.rarity] + '</span>' +
        '<span class="codex-faction">' + esc(f.icon + ' ' + f.name) + '</span>' +
      '</span>' +
      '<span class="codex-kw">' + esc(kw.icon + ' ' + card.keyword + ' · ' + kw.en) + '</span>' +
      '<span class="codex-stats"><b>⚔ ' + card.atk + '</b><b>❤ ' + card.hp + '</b></span>' +
      (card.archive ? '' : '<span class="codex-new">NEW v4</span>');
    tile.addEventListener('click', function () { openDetail(card); });
    return tile;
  }

  function renderGrid() {
    if (!gridEl) return;
    var list = filtered();
    gridEl.innerHTML = '';
    if (!list.length) {
      gridEl.appendChild(el('p', 'codex-empty',
        'No relics match those filters. The tide will bring more — clear a filter or two.'));
    } else {
      var frag = document.createDocumentFragment();
      list.forEach(function (c) { frag.appendChild(cardTile(c, false)); });
      gridEl.appendChild(frag);
    }
    if (countEl) {
      countEl.textContent = 'Showing ' + list.length + ' of 72 cards • 6 keywords' +
        (state.rarity !== 'ALL' ? ' • ' + RARITY_LABEL[state.rarity] + ' only' : '') +
        (state.keyword !== 'ALL' ? ' • ' + state.keyword : '') +
        (state.faction !== 'ALL' ? ' • ' + FACTIONS[state.faction].name : '');
    }
    /* Keep chip highlight in sync with state (incl. ?shot=codex). */
    if (overlay) {
      overlay.querySelectorAll('[data-filter]').forEach(function (chip) {
        var kind = chip.getAttribute('data-filter');
        chip.classList.toggle('is-active', state[kind] === chip.getAttribute('data-value'));
      });
    }
  }

  /* ---------------- Detail modal ---------------- */
  function openDetail(card) {
    closeDetail();
    var f = FACTIONS[card.faction];
    var kw = KEYWORDS[card.keyword];
    detailEl = el('div', 'codex-detail-backdrop');
    var panel = el('div', 'codex-detail rarity-' + card.rarity);
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', card.name);
    var left = el('div', 'codex-detail-art');
    left.innerHTML = artSVG(card) +
      '<span class="codex-art-icon codex-art-icon-big">' + esc(card.icon) + '</span>' +
      (card.rarity === 'epic' || card.rarity === 'legendary'
        ? '<span class="codex-foil" aria-hidden="true"></span>' : '');
    var right = el('div', 'codex-detail-body');
    right.innerHTML =
      '<p class="codex-detail-rarity">' + RARITY_LABEL[card.rarity] +
        (card.archive ? '' : ' · NEW IN v4') + '</p>' +
      '<h3>' + esc(card.name) + '</h3>' +
      '<p class="codex-detail-faction">' + esc(f.icon + ' ' + f.name) + ' faction</p>' +
      '<div class="codex-detail-stats">' +
        '<span><small>COST</small><b>' + card.cost + '</b></span>' +
        '<span><small>ATTACK</small><b>⚔ ' + card.atk + '</b></span>' +
        '<span><small>HEALTH</small><b>❤ ' + card.hp + '</b></span>' +
      '</div>' +
      '<div class="codex-detail-kw"><b>' + esc(kw.icon + ' ' + card.keyword + ' — ' + kw.en) + '</b>' +
      '<p>' + esc(kw.text) + '</p></div>' +
      '<p class="codex-flavor">“' + esc(card.flavor) + '”</p>';
    var closeBtn = el('button', 'codex-detail-close', '✕ CLOSE');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', closeDetail);
    panel.appendChild(left);
    panel.appendChild(right);
    panel.appendChild(closeBtn);
    detailEl.appendChild(panel);
    detailEl.addEventListener('click', function (e) { if (e.target === detailEl) closeDetail(); });
    overlay.appendChild(detailEl);
    closeBtn.focus();
  }
  function closeDetail() {
    if (detailEl && detailEl.parentNode) detailEl.parentNode.removeChild(detailEl);
    detailEl = null;
  }

  /* ---------------- Overlay build ---------------- */
  function chipRow(label, kind, values) {
    var row = el('div', 'codex-chiprow codex-chiprow-' + kind);
    row.appendChild(el('span', 'codex-chiplabel', label));
    values.forEach(function (v) {
      var chip = el('button', 'codex-chip', v.label);
      chip.type = 'button';
      chip.setAttribute('data-filter', kind);
      chip.setAttribute('data-value', v.value);
      chip.addEventListener('click', function () {
        state[kind] = v.value;
        renderGrid();
      });
      row.appendChild(chip);
    });
    return row;
  }

  function buildOverlay() {
    overlay = el('div', 'codex-overlay');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', 'Relic Codex — card collection');

    var head = el('header', 'codex-head');
    var titles = el('div', 'codex-titles');
    titles.innerHTML =
      '<p class="codex-eyebrow">ARUS — DUEL RELIK NUSANTARA · v4 EXPANSION</p>' +
      '<h2>📖 RELIC CODEX</h2>' +
      '<p class="codex-counter">72 cards • 6 keywords</p>' +
      '<p class="codex-sub">16 new relics join the archive — meet <b>⛈ BADAI (Storm)</b> ' +
      'and <b>⛵ LAYAR (Sail)</b>. Tap any card for its story.</p>';
    var closeBtn = el('button', 'codex-close', '✕ BACK');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', closeCodex);
    head.appendChild(titles);
    head.appendChild(closeBtn);
    overlay.appendChild(head);

    var tools = el('div', 'codex-tools');
    var search = el('input', 'codex-search');
    search.type = 'search';
    search.placeholder = '🔎 Search relics, factions, flavor…';
    search.setAttribute('aria-label', 'Search cards');
    search.addEventListener('input', function () {
      state.query = search.value;
      renderGrid();
    });
    tools.appendChild(search);
    tools.appendChild(chipRow('FACTION', 'faction',
      [{ value: 'ALL', label: 'All islands' }].concat(FACTION_KEYS.map(function (k) {
        return { value: k, label: FACTIONS[k].icon + ' ' + FACTIONS[k].name };
      }))));
    tools.appendChild(chipRow('RARITY', 'rarity',
      [{ value: 'ALL', label: 'All rarities' }].concat(RARITIES.map(function (r) {
        return { value: r, label: RARITY_LABEL[r] };
      }))));
    tools.appendChild(chipRow('KEYWORD', 'keyword',
      [{ value: 'ALL', label: 'All keywords' }].concat(KEYWORD_KEYS.map(function (k) {
        return { value: k, label: KEYWORDS[k].icon + ' ' + k };
      }))));
    overlay.appendChild(tools);

    countEl = el('p', 'codex-count');
    overlay.appendChild(countEl);

    gridEl = el('main', 'codex-grid');
    overlay.appendChild(gridEl);

    var foot = el('footer', 'codex-foot',
      '⛈ BADAI strikes a random enemy in its lane when played · ' +
      '⛵ LAYAR attacks any lane or sails to the next one · ' +
      'Foil shimmer marks EPIC and LEGENDARY relics.');
    overlay.appendChild(foot);
    return overlay;
  }

  function ensureStylesheet() {
    if (document.querySelector('link[data-arus-codex-css]')) return;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'src/collection.css';
    link.setAttribute('data-arus-codex-css', '1');
    document.head.appendChild(link);
  }

  function openCodex() {
    ensureStylesheet();
    if (!overlay) buildOverlay();
    if (!overlay.parentNode) document.body.appendChild(overlay);
    overlay.classList.add('is-open');
    overlay.classList.toggle('codex-shot', shotMode);
    document.body.classList.add('codex-locked');
    renderGrid();
    var closeBtn = overlay.querySelector('.codex-close');
    if (closeBtn) closeBtn.focus();
  }
  function closeCodex() {
    closeDetail();
    if (overlay) overlay.classList.remove('is-open');
    document.body.classList.remove('codex-locked');
  }

  /* ---------------- Entry button on the title screen ---------------- */
  var entryBtn = null;
  function makeEntryButton(fixed) {
    var btn = el('button', 'codex-entry' + (fixed ? ' codex-entry-fixed' : ''),
      '📖 RELIC CODEX — 72 Cards');
    btn.type = 'button';
    btn.addEventListener('click', openCodex);
    return btn;
  }
  function findTitleMount() {
    var selectors = [
      '[data-screen="title"]', '.title-screen', '#title-screen',
      '.menu-screen', '#menu', '.main-menu', '[data-screen="menu"]'
    ];
    for (var i = 0; i < selectors.length; i++) {
      var node = document.querySelector(selectors[i]);
      if (node && node.offsetParent !== null) return node;
    }
    /* Defensive: a visible heading that says ARUS, then its container. */
    var heads = document.querySelectorAll('h1, h2, .game-title, .title');
    for (var j = 0; j < heads.length; j++) {
      if (/ARUS/i.test(heads[j].textContent || '') && heads[j].offsetParent !== null) {
        return heads[j].closest('section, main, div') || heads[j].parentNode;
      }
    }
    return null;
  }
  function mountEntry() {
    if (entryBtn && document.body.contains(entryBtn)) return true;
    var host = findTitleMount();
    if (host) {
      entryBtn = makeEntryButton(false);
      var wrap = el('div', 'codex-entry-wrap');
      wrap.appendChild(entryBtn);
      host.appendChild(wrap);
      return true;
    }
    return false;
  }
  function mountFallback() {
    if (entryBtn && document.body.contains(entryBtn)) return;
    entryBtn = makeEntryButton(true);
    document.body.appendChild(entryBtn);
  }

  function init() {
    ensureStylesheet();
    var shotParam = new URLSearchParams(window.location.search).get('shot');
    if (shotParam) { /* screenshot staging: no entry button polluting any shot */ }
    else if (!mountEntry()) {
      /* Title screen may render after us — watch briefly, then fall back. */
      var tries = 0;
      var timer = setInterval(function () {
        tries++;
        if (mountEntry() || tries >= 10) {
          clearInterval(timer);
          if (!entryBtn || !document.body.contains(entryBtn)) mountFallback();
        }
      }, 300);
      if (window.MutationObserver) {
        var obs = new MutationObserver(function () {
          if (mountEntry()) obs.disconnect();
        });
        obs.observe(document.body, { childList: true, subtree: true });
        setTimeout(function () { obs.disconnect(); }, 4000);
      }
    }

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (detailEl) closeDetail();
      else if (overlay && overlay.classList.contains('is-open')) closeCodex();
    });

    /* Screenshot staging: ?shot=codex opens on legendary foil,
       with the LEGENDARY filter visibly active. */
    var params = new URLSearchParams(window.location.search);
    if (params.get('shot') === 'codex') {
      shotMode = true;
      state.rarity = 'legendary';
      state.keyword = 'ALL';
      state.faction = 'ALL';
      state.query = '';
      openCodex();
    }
  }

  /* Public API first: registered even if mounting hiccups. */
  window.ARUS_CODEX = {
    open: openCodex,
    close: closeCodex,
    cards: NEW_CARDS,
    allCards: ALL_CARDS,
    keywords: {
      BADAI: KEYWORDS.BADAI,
      LAYAR: KEYWORDS.LAYAR,
      RANTAI: KEYWORDS.RANTAI,
      GEMA: KEYWORDS.GEMA,
      KORBAN: KEYWORDS.KORBAN,
      SURUT: KEYWORDS.SURUT
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
