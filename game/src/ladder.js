// ARUS — Duel Relik Nusantara · Ladder 10 Rival + Tutorial + Statistik + Daily
// Self-mounting, offline total, tanpa dependensi. File ini TIDAK mengubah
// engine/app: ia membaca statistik dari 'arus-meta-v1' (meta.js) bila ada,
// dan menyimpan progres ladder-nya sendiri di 'arus-ladder-v1'.
// Hasil duel ladder dicatat manual oleh pemain lewat tombol Tantang,
// karena rival ladder adalah tangga prestise di luar duel kapten biasa.
(function () {
  'use strict';
  if (window.__arusLadderMounted) return;
  window.__arusLadderMounted = true;

  var LADDER_KEY = 'arus-ladder-v1';
  var META_KEY = 'arus-meta-v1';

  var RANKS = {
    Perunggu: { color: '#e08a4c', soft: 'rgba(224,138,76,.18)', medal: '🥉' },
    Perak:    { color: '#d7e6f2', soft: 'rgba(215,230,242,.16)', medal: '🥈' },
    Emas:     { color: '#ffd166', soft: 'rgba(255,209,102,.18)', medal: '🥇' },
    Platina:  { color: '#7ff0d4', soft: 'rgba(127,240,212,.16)', medal: '💠' },
    Berlian:  { color: '#8ecbff', soft: 'rgba(142,203,255,.18)', medal: '💎' },
    Legenda:  { color: '#ff9de2', soft: 'rgba(255,157,226,.18)', medal: '👑' }
  };

  // 10 rival orisinal bertema maritim Nusantara, dari dermaga fajar
  // sampai gerbang samudra. `power` = rating ancaman 1–100 untuk UI.
  var RIVALS = [
    { id: 'bimo-jangkar', name: 'Bimo Jangkar', title: 'Penjaga Dermaga Fajar', rank: 'Perunggu', glyph: '⚓', hue: 196, port: 'Dermaga Fajar, pesisir utara Jawa', style: 'Bertahan sabar — menumpuk Shield lalu menang tipis di lane tengah.', deck: 'Ombak · Shield & relik murah', reward: 'Relik: Jangkar Fajar', power: 32, hp: 18, quote: 'Pelan saja. Dermaga ini tidak pernah terburu-buru.', tip: 'Jangan habiskan kartu besar untuk menembus Shield-nya; menangkan dua lane lain.' },
    { id: 'sinta-karang', name: 'Sinta Karang', title: 'Pembisik Terumbu', rank: 'Perunggu', glyph: '🪸', hue: 174, port: 'Terumbu Bisik, perairan dangkal timur', style: 'Kontrol lane — Heal dan Draw membuatnya tak pernah kehabisan jawaban.', deck: 'Ombak/Daun · Heal & Draw', reward: 'Relik: Karang Berbisik', power: 40, hp: 20, quote: 'Karang mendengar semua rencanamu sebelum kamu memainkannya.', tip: 'Tekan sejak awal; makin lama duel, makin penuh tangannya.' },
    { id: 'raka-layar', name: 'Raka Layar', title: 'Pemburu Angin Pasat', rank: 'Perak', glyph: '⛵', hue: 205, port: 'Selat Angin Pasat', style: 'Agresif cepat — Surge beruntun untuk memainkan satu kartu ekstra tiap ronde.', deck: 'Ombak · Surge tempo', reward: 'Relik: Layar Pasat', power: 48, hp: 21, quote: 'Angin tidak menunggu nakhoda yang ragu.', tip: 'Samakan temponya: simpan kartu Surge untuk ronde saat tide berpihak padamu.' },
    { id: 'dewi-muara', name: 'Dewi Muara', title: 'Penjaga Arus Balik', rank: 'Perak', glyph: '🐢', hue: 152, port: 'Muara sungai besar, Kalimantan', style: 'Manipulasi tide — Storm memutar dial tepat saat kamu merasa aman.', deck: 'Ombak/Batu · Storm & kontrol', reward: 'Relik: Cangkang Muara', power: 55, hp: 23, quote: 'Sungai selalu pulang. Pertanyaannya: kamu ikut atau melawan?', tip: 'Jangan bergantung pada satu elemen; Storm-nya menghukum deck satu warna.' },
    { id: 'bima-kawah', name: 'Bima Kawah', title: 'Duelis Lereng Api', rank: 'Emas', glyph: '🌋', hue: 14, port: 'Lereng gunung api, cincin api timur', style: 'Ledakan Api — Pierce menembus lane dan langsung mengincar hero-mu.', deck: 'Api · Pierce & power besar', reward: 'Relik: Bara Kawah', power: 63, hp: 24, quote: 'Lane-mu boleh menang. Hero-mu tetap terbakar.', tip: 'Heal dan Shield bernilai dobel melawan Pierce; jangan biarkan HP di bawah 6.' },
    { id: 'nadia-rimba', name: 'Nadia Rimba Pesisir', title: 'Penjaga Hutan Bakau', rank: 'Emas', glyph: '🌿', hue: 132, port: 'Hutan bakau, pesisir Sumatra', style: 'Tumbuh perlahan — relik Daun murah berubah jadi Archipelago Surge raksasa.', deck: 'Daun · Surge elemen & Heal', reward: 'Relik: Akar Bakau Emas', power: 70, hp: 26, quote: 'Bakau tidak melawan ombak. Bakau membuat ombak lelah.', tip: 'Hancurkan relik Daun ketiganya sebelum Surge menyala di semua lane.' },
    { id: 'surya-gong', name: 'Surya Gong Samudra', title: 'Pemukul Nada Terakhir', rank: 'Platina', glyph: '🔔', hue: 42, port: 'Balairung gong, pelabuhan rempah', style: 'Ritme sempurna — energi selalu pas, kartu selalu datang tepat waktu.', deck: 'Batu · Surge energi & Draw', reward: 'Relik: Gong Samudra', power: 78, hp: 27, quote: 'Satu pukulan gong. Satu ronde. Satu kesalahanmu.', tip: 'Paksa dia memakai dua jawaban dalam satu ronde; ritmenya retak bila dipaksa boros.' },
    { id: 'ratna-topeng', name: 'Ratna Topeng Arus', title: 'Penari Seribu Wajah', rank: 'Platina', glyph: '🎭', hue: 282, port: 'Panggung terapung, danau kawah', style: 'Tak terbaca — deck campuran empat elemen, tide apa pun menguntungkannya.', deck: 'Campuran · semua keyword', reward: 'Relik: Topeng Seribu Arus', power: 85, hp: 29, quote: 'Kamu menebak wajahku. Aku sudah menggantinya tiga kali.', tip: 'Mainkan rencana lane-mu sendiri; jangan bereaksi pada setiap topengnya.' },
    { id: 'danu-naga', name: 'Danu Naga Selat', title: 'Penunggu Gerbang Karang', rank: 'Berlian', glyph: '🐉', hue: 222, port: 'Gerbang karang, selat dalam Sulawesi', style: 'Tembok hidup — relik Batu raksasa yang menang hanya dengan bertahan.', deck: 'Batu · power 8–9 & Shield', reward: 'Relik: Sisik Naga Selat', power: 92, hp: 31, quote: 'Seribu kapal mencoba lewat. Karang ini masih di sini.', tip: 'Menangkan lane yang ia abaikan; jangan adu power melawan naga di lane-nya.' },
    { id: 'kirana-purnama', name: 'Kirana Pasang Purnama', title: 'Penjaga Gerbang Samudra', rank: 'Legenda', glyph: '👑', hue: 318, port: 'Gerbang Samudra, ujung peta Nusantara', style: 'Legenda hidup — membaca tide tiga ronde ke depan dan menghukum setiap celah.', deck: 'Legendaris · empat elemen sempurna', reward: 'Relik: Mahkota Pasang Purnama', power: 100, hp: 34, quote: 'Pasang naik untuk semua orang, nakhoda. Hanya yang siap yang terangkat.', tip: 'Tidak ada trik tunggal: Surge, tide, dan keyword harus menyala bersamaan.' }
  ];

  var TUTORIAL = [
    { glyph: '🛣️', title: 'Tiga Lane, Satu Samudra', body: 'Papan duel punya 3 lane. Mainkan relik ke lane mana pun (maksimal 4 per lane). Saat ronde berakhir, total power tiap lane dibandingkan: selisihnya menjadi damage ke hero yang kalah lane itu.', visual: 'lanes' },
    { glyph: '🧭', title: 'Tide Dial Berputar', body: 'Dial pasang menunjukkan elemen yang sedang naik: Ombak 🌊 → Api 🔥 → Daun 🍃 → Batu 🪨, lalu berputar tiap ronde. Relik yang elemennya sama dengan tide mendapat +2 power. Rencanakan kartu besarmu untuk ronde tide-nya tiba.', visual: 'tide' },
    { glyph: '🌊', title: 'Archipelago Surge', body: 'Turunkan 3 relik berelemen sama di papanmu (lane mana pun) dan mereka beresonansi: setiap lane yang memuat elemen itu mendapat +3 power. Surge adalah cara tercepat membalikkan lane yang kalah.', visual: 'surge' },
    { glyph: '✨', title: 'Keyword Relik', body: 'Surge +1 energi · Shield menahan 3 damage · Pierce 2 damage langsung ke hero · Heal pulihkan 3 HP · Storm putar tide + hantam lane terlemah · Draw ambil 1 kartu. Set Relik Dalam menambah empat keyword: Rantai ⛓️ +2 bila ada Rantai lain di lane yang sama · Gema 🫧 menyalin power relic terlemah lain di lane (maks +4) · Korban 🕯️ menghancurkan relic sendiri terlemah dan mengambil power-nya +1 · Surut 🦀 +4 saat tide adalah elemen yang mengalahkan elemen kartu itu · Badai ⛈️ petir menghantam relic rival terkuat di lane · Layar ⛵ +1 per lane tetangga berisi relic-mu. Racik kombinasinya di Deck Builder, asah satu giliran sempurna di Daily Puzzle!', visual: 'keywords' },
    { glyph: '🏆', title: 'Cara Menang', body: 'Kurangi HP hero rival sampai 0 — lewat selisih power lane dan Pierce — sebelum HP-mu habis. Relik yang bertahan kehilangan 1 power tiap ronde, jadi jangan menunda serangan penentu. Selamat berlayar, nakhoda!', visual: 'win' }
  ];

  function todayKey(d) {
    d = d || new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }
  function shiftKey(key, delta) {
    var p = key.split('-').map(Number);
    var d = new Date(p[0], p[1] - 1, p[2] + delta);
    return todayKey(d);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function readJSON(key) {
    try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; }
    catch (e) { return null; }
  }

  var state = normalize(readJSON(LADDER_KEY));
  function normalize(raw) {
    var s = { beaten: [], hall: {}, attempts: {}, manualPlays: 0, manualWins: 0, manualStreak: 0, days: [], tutorialSeen: false };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return s;
    // Ladder berurutan: progres sah selalu berupa awalan (prefix) daftar
    // rival. Duplikat/lompatan dari storage korup dipotong ke prefix
    // terpanjang yang benar-benar berurutan.
    if (Array.isArray(raw.beaten)) {
      var seen = {};
      raw.beaten.forEach(function (id) { seen[id] = true; });
      for (var i = 0; i < RIVALS.length && seen[RIVALS[i].id]; i++) s.beaten.push(RIVALS[i].id);
    }
    if (raw.hall && typeof raw.hall === 'object' && !Array.isArray(raw.hall)) {
      s.beaten.forEach(function (id) {
        var when = raw.hall[id];
        if (typeof when === 'string' && !Number.isNaN(Date.parse(when))) s.hall[id] = when;
      });
    }
    if (raw.attempts && typeof raw.attempts === 'object' && !Array.isArray(raw.attempts)) {
      RIVALS.forEach(function (r) {
        var n = raw.attempts[r.id];
        if (Number.isFinite(n) && n > 0) s.attempts[r.id] = Math.trunc(n);
      });
    }
    ['manualPlays', 'manualWins', 'manualStreak'].forEach(function (k) { if (Number.isFinite(raw[k])) s[k] = Math.max(0, Math.trunc(raw[k])); });
    s.manualWins = Math.min(s.manualWins, s.manualPlays);
    if (Array.isArray(raw.days)) {
      var daySet = {};
      s.days = raw.days.filter(function (d) {
        if (typeof d !== 'string' || daySet[d]) return false;
        var p = d.split('-').map(Number);
        if (p.length !== 3 || p.some(function (n) { return !Number.isInteger(n); })) return false;
        var dt = new Date(p[0], p[1] - 1, p[2]);
        if (dt.getFullYear() !== p[0] || dt.getMonth() !== p[1] - 1 || dt.getDate() !== p[2]) return false;
        daySet[d] = true;
        return true;
      }).sort().slice(-60);
    }
    s.tutorialSeen = Boolean(raw.tutorialSeen);
    return s;
  }
  function save() {
    try { localStorage.setItem(LADDER_KEY, JSON.stringify(state)); } catch (e) { /* mode privat: sesi ini saja */ }
  }

  // Statistik: utamakan meta game asli ('arus-meta-v1'); bila belum ada
  // duel tercatat di sana, pakai hitungan manual dari aksi ladder.
  function stats() {
    var meta = readJSON(META_KEY) || {};
    var plays = Number(meta.plays) || 0;
    var useMeta = plays > 0;
    var collection = Array.isArray(meta.collection) ? meta.collection.length : 0;
    var total = useMeta ? plays : state.manualPlays;
    return {
      total: total,
      wins: Math.min(total, Math.max(0, useMeta ? (Number(meta.wins) || 0) : state.manualWins)),
      streak: Math.max(0, useMeta ? (Number(meta.streak) || 0) : state.manualStreak),
      cards: Math.min(72, collection > 0 ? collection : state.beaten.length),
      source: useMeta ? 'Dari progres duelmu di ARUS' : 'Dari catatan ladder (mainkan duel untuk statistik penuh)'
    };
  }

  function dailyStreak() {
    var set = {};
    state.days.forEach(function (d) { set[d] = true; });
    var cursor = todayKey();
    if (!set[cursor]) cursor = shiftKey(cursor, -1); // streak kemarin masih hidup hari ini
    var n = 0;
    while (set[cursor]) { n += 1; cursor = shiftKey(cursor, -1); }
    return n;
  }
  function checkIn() {
    var t = todayKey();
    if (state.days.indexOf(t) === -1) { state.days.push(t); save(); }
  }

  function beatenCount() { return state.beaten.length; }
  function nextRival() { return RIVALS[beatenCount()] || null; }
  function playerRank() {
    var n = beatenCount();
    if (n >= 10) return 'Legenda';
    if (n >= 9) return 'Berlian';
    if (n >= 7) return 'Platina';
    if (n >= 5) return 'Emas';
    if (n >= 3) return 'Perak';
    if (n >= 1) return 'Perunggu';
    return 'Perunggu';
  }

  var CSS = [
    '.arl-dock{position:fixed;right:12px;top:50%;transform:translateY(-50%);z-index:9000;display:flex;flex-direction:column;gap:8px}',
    '.arl-dock button{cursor:pointer;border:1.5px solid rgba(255,209,102,.65);color:#fff7d6;background:linear-gradient(160deg,rgba(13,51,79,.96),rgba(5,22,39,.97));box-shadow:0 12px 28px rgba(0,0,0,.5),0 0 18px rgba(45,212,191,.25);font:800 13px "Trebuchet MS",system-ui,sans-serif;transition:transform .15s,box-shadow .15s}',
    '.arl-dock button:hover{transform:translateX(-3px);box-shadow:0 14px 32px rgba(0,0,0,.55),0 0 26px rgba(255,209,102,.45)}',
    '.arl-open{border-radius:16px;padding:11px 10px;writing-mode:vertical-rl;letter-spacing:.14em}',
    '.arl-help{border-radius:50%;width:42px;height:42px;margin:0 auto;font-size:18px!important}',
    '.arl-overlay{position:fixed;inset:0;z-index:9500;overflow:auto;padding:20px 14px 40px;background:radial-gradient(900px 480px at 50% -8%,rgba(45,212,191,.28),transparent 62%),radial-gradient(700px 420px at 92% 108%,rgba(255,122,89,.2),transparent 60%),rgba(2,8,18,.9);backdrop-filter:blur(8px) saturate(1.15);color:#f4fbff;font-family:"Trebuchet MS","Segoe UI",system-ui,sans-serif}',
    '.arl-wrap{max-width:1080px;margin:0 auto;animation:arlIn .35s cubic-bezier(.22,1.2,.36,1) both}',
    '@keyframes arlIn{from{opacity:0;transform:translateY(18px) scale(.985)}to{opacity:1;transform:none}}',
    '.arl-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin:6px 2px 16px}',
    '.arl-head h2{margin:0;font-family:Georgia,"Palatino Linotype",serif;font-size:clamp(1.9rem,5vw,3rem);letter-spacing:.05em;color:#ffe9a8;text-shadow:0 3px 22px rgba(255,209,102,.35)}',
    '.arl-head p{margin:4px 0 0;color:#c9e6f2;max-width:620px}',
    '.arl-close{flex:none;cursor:pointer;width:44px;height:44px;border-radius:50%;border:1.5px solid rgba(127,240,212,.5);background:rgba(8,35,58,.9);color:#fff;font-size:18px;font-weight:900}',
    '.arl-panel{border:1.5px solid rgba(255,209,102,.4);border-radius:24px;padding:20px;background:radial-gradient(520px 220px at 50% -30%,rgba(255,209,102,.22),transparent 65%),linear-gradient(160deg,rgba(16,54,90,.95),rgba(5,22,39,.97));box-shadow:0 24px 60px rgba(0,0,0,.55);margin-bottom:18px}',
    '.arl-hero{display:grid;grid-template-columns:auto 1fr;gap:20px;align-items:center}',
    '.arl-medallion{width:118px;height:118px;border-radius:50%;display:grid;place-items:center;font-size:56px;border:3px solid var(--rc,#ffd166);background:radial-gradient(circle at 34% 28%,rgba(255,255,255,.35),transparent 46%),var(--rs,rgba(255,209,102,.18));box-shadow:0 0 0 6px rgba(255,255,255,.06),0 0 38px var(--rs,rgba(255,209,102,.4))}',
    '.arl-rankname{font-family:Georgia,serif;font-size:1.7rem;color:var(--rc,#ffd166);margin:0}',
    '.arl-sub{color:#8fb4c7;margin:2px 0 12px;font-size:.92rem}',
    '.arl-bar{height:16px;border-radius:999px;background:rgba(255,255,255,.09);border:1px solid rgba(127,240,212,.35);overflow:hidden}',
    '.arl-bar i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#14b8a6,#7ff0d4 55%,#ffd166);box-shadow:0 0 16px rgba(127,240,212,.7);transition:width .6s cubic-bezier(.22,1,.36,1)}',
    '.arl-stats{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-top:18px}',
    '.arl-stat{text-align:center;padding:16px 6px 12px;border-radius:18px;border:1px solid rgba(127,240,212,.28);background:rgba(255,255,255,.045)}',
    '.arl-stat b{display:block;font-family:Georgia,serif;font-size:clamp(1.8rem,4.5vw,2.6rem);line-height:1;color:#ffe9a8;text-shadow:0 2px 16px rgba(255,209,102,.4)}',
    '.arl-stat span{display:block;margin-top:6px;font-size:.78rem;letter-spacing:.08em;text-transform:uppercase;color:#8fb4c7}',
    '.arl-grid2{display:grid;grid-template-columns:1.25fr 1fr;gap:18px}',
    '.arl-h3{margin:0 0 12px;font-family:Georgia,serif;font-size:1.25rem;color:#ffe9a8;letter-spacing:.04em}',
    '.arl-cal{display:grid;grid-template-columns:repeat(7,1fr);gap:8px}',
    '.arl-day{text-align:center;padding:10px 2px;border-radius:14px;border:1px solid rgba(127,240,212,.25);background:rgba(255,255,255,.04);color:#8fb4c7}',
    '.arl-day b{display:block;font-size:1.15rem;color:#f4fbff}',
    '.arl-day small{font-size:.68rem;letter-spacing:.06em;text-transform:uppercase}',
    '.arl-day.on{background:linear-gradient(165deg,rgba(244,81,60,.85),rgba(183,121,31,.9));border-color:#ffb199;color:#fff7d6;box-shadow:0 8px 20px rgba(244,81,60,.35)}',
    '.arl-day.today{outline:2px solid #7ff0d4;outline-offset:2px}',
    '.arl-fire{display:flex;align-items:center;gap:12px;margin-bottom:12px}',
    '.arl-fire .flame{font-size:2.4rem;filter:drop-shadow(0 4px 14px rgba(244,81,60,.75));animation:arlFlick 1.6s ease-in-out infinite alternate}',
    '@keyframes arlFlick{from{transform:scale(1) rotate(-2deg)}to{transform:scale(1.1) rotate(2deg)}}',
    '.arl-fire b{font-family:Georgia,serif;font-size:1.9rem;color:#ffb199;line-height:1}',
    '.arl-btn{cursor:pointer;border:1.5px solid rgba(255,209,102,.7);border-radius:999px;padding:10px 20px;font:850 .95rem "Trebuchet MS",system-ui,sans-serif;color:#231303;background:linear-gradient(180deg,#ffe9a8,#f5b942);box-shadow:0 10px 24px rgba(245,185,66,.35);transition:transform .15s,filter .15s}',
    '.arl-btn:hover{transform:translateY(-2px);filter:brightness(1.06)}',
    '.arl-btn.ghost{background:rgba(8,35,58,.85);color:#c9e6f2;border-color:rgba(127,240,212,.5);box-shadow:none}',
    '.arl-btn.danger{background:linear-gradient(180deg,#ffb199,#f4513c);color:#fff;border-color:#ffb199}',
    '.arl-btn:disabled{opacity:.45;cursor:not-allowed;transform:none}',
    '.arl-medals{display:flex;flex-wrap:wrap;gap:10px}',
    '.arl-medal{display:flex;align-items:center;gap:8px;padding:9px 14px;border-radius:999px;border:1.5px solid var(--rc);background:var(--rs);font-weight:800;font-size:.9rem}',
    '.arl-medal.locked{opacity:.38;filter:grayscale(.8)}',
    '.arl-rivals{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px}',
    '.arl-card{position:relative;border-radius:22px;overflow:hidden;border:1.5px solid var(--rc);background:linear-gradient(165deg,rgba(16,54,90,.96),rgba(5,22,39,.98));box-shadow:0 18px 40px rgba(0,0,0,.5);transition:transform .18s,box-shadow .18s}',
    '.arl-card:hover{transform:translateY(-4px);box-shadow:0 26px 52px rgba(0,0,0,.58),0 0 28px var(--rs)}',
    '.arl-card.locked{filter:saturate(.45) brightness(.72)}',
    '.arl-card.next{box-shadow:0 18px 44px rgba(0,0,0,.55),0 0 0 2px rgba(255,209,102,.55),0 0 36px rgba(255,209,102,.35)}',
    '.arl-portrait{position:relative;height:158px;display:grid;place-items:center;overflow:hidden;background:radial-gradient(320px 180px at 50% 0%,hsla(var(--hue),90%,72%,.5),transparent 66%),linear-gradient(170deg,hsl(var(--hue),72%,30%),hsl(var(--hue),80%,13%))}',
    '.arl-portrait svg{position:absolute;inset:auto 0 0 0;width:100%;height:74px;opacity:.85}',
    '.arl-portrait .glyph{position:relative;font-size:76px;line-height:1;filter:drop-shadow(0 12px 22px rgba(0,0,0,.6));animation:arlBob 3.4s ease-in-out infinite}',
    '@keyframes arlBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}',
    '.arl-num{position:absolute;top:12px;left:12px;font-family:Georgia,serif;font-size:1.5rem;font-weight:900;color:rgba(255,255,255,.92);text-shadow:0 2px 10px rgba(0,0,0,.7)}',
    '.arl-ribbon{position:absolute;top:12px;right:-34px;transform:rotate(38deg);padding:5px 42px;background:var(--rc);color:#231303;font-weight:950;font-size:.72rem;letter-spacing:.14em;text-transform:uppercase;box-shadow:0 6px 16px rgba(0,0,0,.4)}',
    '.arl-stamp{position:absolute;bottom:12px;right:12px;transform:rotate(-9deg);padding:5px 12px;border:2.5px solid #7ff0d4;border-radius:10px;color:#7ff0d4;font-weight:950;letter-spacing:.12em;background:rgba(2,20,18,.55)}',
    '.arl-body{padding:16px 18px 18px}',
    '.arl-body h4{margin:0;font-family:Georgia,serif;font-size:1.42rem;color:#fff}',
    '.arl-title{color:var(--rc);font-weight:850;margin:2px 0 8px}',
    '.arl-meta{color:#8fb4c7;font-size:.88rem;margin:0 0 10px}',
    '.arl-style{color:#c9e6f2;margin:0 0 12px;font-size:.95rem}',
    '.arl-rows{display:grid;gap:6px;font-size:.9rem;margin-bottom:14px}',
    '.arl-rows div{display:flex;justify-content:space-between;gap:12px;border-bottom:1px dashed rgba(127,240,212,.2);padding-bottom:5px}',
    '.arl-rows span{color:#8fb4c7}.arl-rows b{text-align:right;color:#ffe9a8}',
    '.arl-power{height:9px;border-radius:999px;background:rgba(255,255,255,.1);overflow:hidden;margin:4px 0 14px}',
    '.arl-power i{display:block;height:100%;background:linear-gradient(90deg,var(--rc),#fff3c4)}',
    '.arl-card .arl-btn{width:100%}',
    '.arl-hall{display:grid;gap:10px}',
    '.arl-hallrow{display:flex;align-items:center;gap:14px;padding:12px 16px;border-radius:16px;border:1px solid rgba(255,209,102,.4);background:linear-gradient(90deg,rgba(255,209,102,.14),rgba(255,255,255,.03))}',
    '.arl-hallrow .g{font-size:1.9rem}.arl-hallrow b{color:#ffe9a8}.arl-hallrow span{color:#8fb4c7;font-size:.88rem}',
    '.arl-empty{color:#8fb4c7;text-align:center;padding:22px 10px;border:1.5px dashed rgba(127,240,212,.35);border-radius:16px}',
    '.arl-detail{position:fixed;inset:0;z-index:9600;display:grid;place-items:center;padding:16px;background:rgba(2,8,18,.82);backdrop-filter:blur(7px)}',
    '.arl-sheet{width:min(560px,100%);max-height:calc(100vh - 32px);overflow:auto;border-radius:26px;border:1.5px solid var(--rc,#ffd166);background:radial-gradient(460px 220px at 50% -20%,var(--rs,rgba(255,209,102,.25)),transparent 65%),linear-gradient(165deg,#10365a,#051627);box-shadow:0 30px 70px rgba(0,0,0,.65);padding:26px;animation:arlIn .3s cubic-bezier(.22,1.2,.36,1) both;color:#f4fbff;font-family:"Trebuchet MS",system-ui,sans-serif}',
    '.arl-sheet .glyph{font-size:72px;text-align:center;display:block;filter:drop-shadow(0 12px 22px rgba(0,0,0,.6))}',
    '.arl-sheet h3{margin:6px 0 0;text-align:center;font-family:Georgia,serif;font-size:2rem;color:#fff}',
    '.arl-quote{text-align:center;font-style:italic;color:#ffe9a8;margin:12px 6px}',
    '.arl-tip{border-left:4px solid #2dd4bf;background:rgba(45,212,191,.12);border-radius:0 14px 14px 0;padding:12px 14px;color:#c9e6f2}',
    '.arl-actions{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:20px}',
    '.arl-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:9700;max-width:min(620px,calc(100vw - 32px));padding:14px 22px;border-radius:999px;border:1.5px solid #ffd166;background:linear-gradient(90deg,rgba(15,118,110,.97),rgba(10,39,66,.98) 55%,rgba(124,45,18,.97));color:#fff;font:850 1rem "Trebuchet MS",system-ui,sans-serif;text-align:center;box-shadow:0 18px 42px rgba(0,0,0,.58),0 0 26px rgba(255,209,102,.4);animation:arlIn .3s both}',
    '.arl-tut{width:min(600px,100%);text-align:center}',
    '.arl-tut .step-glyph{font-size:64px;display:block;margin:4px 0}',
    '.arl-tut h3{font-size:1.8rem}.arl-tut p{color:#c9e6f2;font-size:1.04rem;line-height:1.6;text-align:left}',
    '.arl-dots{display:flex;gap:8px;justify-content:center;margin:16px 0 4px}',
    '.arl-dots i{width:11px;height:11px;border-radius:50%;background:rgba(255,255,255,.22)}',
    '.arl-dots i.on{background:#ffd166;box-shadow:0 0 12px rgba(255,209,102,.8)}',
    '.arl-visual{display:flex;gap:10px;justify-content:center;align-items:stretch;margin:16px 0 4px;flex-wrap:wrap}',
    '.arl-lane{width:88px;padding:14px 4px;border-radius:16px;border:1.5px solid rgba(127,240,212,.5);background:linear-gradient(180deg,rgba(45,212,191,.22),rgba(8,35,58,.9));font-size:1.7rem}',
    '.arl-lane small{display:block;font-size:.68rem;letter-spacing:.1em;color:#8fb4c7;margin-top:6px;text-transform:uppercase}',
    '.arl-dial{width:132px;height:132px;border-radius:50%;display:grid;place-items:center;font-size:2rem;border:3px solid #ffd166;background:conic-gradient(from -45deg,rgba(27,154,170,.75) 0 25%,rgba(239,71,111,.75) 0 50%,rgba(6,214,160,.75) 0 75%,rgba(255,209,102,.8) 0);box-shadow:0 0 34px rgba(255,209,102,.4);animation:arlSpin 9s linear infinite}',
    '@keyframes arlSpin{to{transform:rotate(360deg)}}',
    '.arl-chip{padding:9px 14px;border-radius:999px;border:1.5px solid rgba(127,240,212,.55);background:rgba(45,212,191,.14);font-weight:850;color:#d9fff4}',
    '.arl-hpbar{width:min(420px,100%);height:22px;border-radius:999px;border:1.5px solid rgba(255,177,153,.7);background:rgba(255,255,255,.08);overflow:hidden}',
    '.arl-hpbar i{display:block;height:100%;width:18%;background:linear-gradient(90deg,#f4513c,#ffb199)}',
    '@media(max-width:760px){.arl-stats{grid-template-columns:repeat(3,1fr)}.arl-grid2{grid-template-columns:1fr}.arl-hero{grid-template-columns:1fr;text-align:center;justify-items:center}}',
    // Layar sempit: dock pindah ke pojok kanan bawah (di atas tombol Deck
    // Builder) dan menyusut, supaya tidak menutupi lane/tide/kartu hero.
    '@media(max-width:640px){.arl-dock{right:8px;top:auto;bottom:62px;transform:none;flex-direction:row;align-items:center}.arl-open{writing-mode:horizontal-tb;padding:8px 11px;font-size:11px;letter-spacing:.08em;border-radius:999px}.arl-help{width:34px;height:34px;font-size:15px!important}}',
    '@media(prefers-reduced-motion:reduce){.arl-wrap,.arl-sheet,.arl-portrait .glyph,.arl-dial,.arl-fire .flame{animation:none!important}}'
  ].join('\n');

  function portraitSVG(r) {
    return '<svg viewBox="0 0 320 74" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="M0 44 Q40 26 80 44 T160 44 T240 44 T320 44 V74 H0 Z" fill="hsla(' + r.hue + ',85%,65%,.35)"/>' +
      '<path d="M0 58 Q40 42 80 58 T160 58 T240 58 T320 58 V74 H0 Z" fill="hsla(' + r.hue + ',90%,78%,.45)"/>' +
      '<circle cx="42" cy="14" r="2.4" fill="#fff" opacity=".8"/><circle cx="278" cy="10" r="2" fill="#fff" opacity=".7"/>' +
      '<circle cx="238" cy="24" r="1.6" fill="#fff" opacity=".6"/><circle cx="86" cy="8" r="1.6" fill="#fff" opacity=".6"/></svg>';
  }

  var overlay = null;
  function closeOverlay() { if (overlay) { overlay.remove(); overlay = null; } }
  function toast(msg) {
    var t = document.createElement('div');
    t.className = 'arl-toast'; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 3400);
  }

  function medalRow() {
    var n = beatenCount();
    var tiers = [['Perunggu', 1], ['Perak', 3], ['Emas', 5], ['Platina', 7], ['Berlian', 9], ['Legenda', 10]];
    return tiers.map(function (t) {
      var r = RANKS[t[0]];
      var earned = n >= t[1];
      return '<span class="arl-medal' + (earned ? '' : ' locked') + '" style="--rc:' + r.color + ';--rs:' + r.soft + '">' +
        r.medal + ' ' + t[0] + (earned ? ' ✓' : ' · ' + t[1] + ' rival') + '</span>';
    }).join('');
  }

  function calendarHTML() {
    var names = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    var set = {}; state.days.forEach(function (d) { set[d] = true; });
    var today = todayKey();
    var cells = '';
    for (var i = 6; i >= 0; i--) {
      var key = shiftKey(today, -i);
      var p = key.split('-').map(Number);
      var d = new Date(p[0], p[1] - 1, p[2]);
      cells += '<div class="arl-day' + (set[key] ? ' on' : '') + (key === today ? ' today' : '') + '">' +
        '<small>' + names[d.getDay()] + '</small><b>' + (set[key] ? '🔥' : p[2]) + '</b><small>' + p[2] + '/' + p[1] + '</small></div>';
    }
    return cells;
  }

  function rivalCard(r, i) {
    var beaten = state.beaten.indexOf(r.id) !== -1;
    var isNext = i === beatenCount();
    var locked = i > beatenCount();
    var rank = RANKS[r.rank];
    var attempts = state.attempts[r.id] || 0;
    return '<article class="arl-card' + (locked ? ' locked' : '') + (isNext ? ' next' : '') + '" style="--rc:' + rank.color + ';--rs:' + rank.soft + ';--hue:' + r.hue + '">' +
      '<div class="arl-portrait">' + portraitSVG(r) +
        '<span class="arl-num">#' + (i + 1) + '</span><span class="arl-ribbon">' + r.rank + '</span>' +
        '<span class="glyph" aria-hidden="true">' + r.glyph + '</span>' +
        (beaten ? '<span class="arl-stamp">TUMBANG ✓</span>' : locked ? '<span class="arl-stamp" style="border-color:#8fb4c7;color:#c9e6f2">🔒 TERKUNCI</span>' : '') +
      '</div><div class="arl-body">' +
        '<h4>' + esc(r.name) + '</h4><p class="arl-title">' + rank.medal + ' ' + esc(r.title) + '</p>' +
        '<p class="arl-meta">📍 ' + esc(r.port) + (attempts ? ' · ' + attempts + '× ditantang' : '') + '</p>' +
        '<p class="arl-style">' + esc(r.style) + '</p>' +
        '<div class="arl-rows"><div><span>Deck tema</span><b>' + esc(r.deck) + '</b></div>' +
        '<div><span>HP hero</span><b>' + r.hp + '</b></div>' +
        '<div><span>Hadiah</span><b>🎁 ' + esc(r.reward) + '</b></div></div>' +
        '<span class="arl-meta">Rating ancaman ' + r.power + '/100</span>' +
        '<div class="arl-power"><i style="width:' + r.power + '%"></i></div>' +
        '<button class="arl-btn' + (locked ? ' ghost' : '') + '" data-challenge="' + r.id + '"' + (locked ? ' disabled' : '') + '>' +
          (locked ? '🔒 Kalahkan rival #' + i + ' dulu' : beaten ? '⚔️ Tantang Ulang' : '⚔️ Tantang ' + esc(r.name.split(' ')[0])) +
        '</button></div></article>';
  }

  function hallHTML() {
    if (!state.beaten.length) {
      return '<div class="arl-empty">🏛️ Hall of Fame masih kosong.<br>Kalahkan rival pertamamu dan namamu terukir di sini selamanya.</div>';
    }
    return '<div class="arl-hall">' + state.beaten.map(function (id, i) {
      var r = RIVALS.find(function (x) { return x.id === id; });
      if (!r) return '';
      var when = state.hall[id] ? new Date(state.hall[id]).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
      return '<div class="arl-hallrow"><span class="g">' + r.glyph + '</span><div><b>' + (i + 1) + '. ' + esc(r.name) + '</b> — ' + esc(r.title) +
        '<br><span>' + RANKS[r.rank].medal + ' Rank ' + r.rank + ' · 🎁 ' + esc(r.reward) + (when ? ' · tumbang ' + when : '') + '</span></div></div>';
    }).join('') + '</div>';
  }

  function renderLadder() {
    closeOverlay();
    var n = beatenCount();
    var rankName = playerRank();
    var rank = RANKS[rankName];
    var nxt = nextRival();
    var st = stats();
    var winrate = st.total ? Math.round((st.wins / st.total) * 100) : 0;
    var streak = dailyStreak();
    var checkedToday = state.days.indexOf(todayKey()) !== -1;

    overlay = document.createElement('div');
    overlay.className = 'arl-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', 'Ladder 10 Rival ARUS');
    overlay.innerHTML =
      '<div class="arl-wrap">' +
      '<div class="arl-head"><div><h2>🏆 Ladder 10 Rival</h2>' +
      '<p>Sepuluh nakhoda legendaris menjaga gerbang samudra Nusantara. Kalahkan mereka satu per satu — dari Perunggu sampai Legenda — dan ukir namamu di Hall of Fame.</p></div>' +
      '<button class="arl-close" data-close aria-label="Tutup ladder">✕</button></div>' +

      '<section class="arl-panel"><div class="arl-hero" style="--rc:' + rank.color + ';--rs:' + rank.soft + '">' +
        '<div class="arl-medallion">' + rank.medal + '</div><div>' +
        '<p class="arl-rankname">Rank Kamu: ' + rankName + '</p>' +
        '<p class="arl-sub">' + (n >= 10
          ? '👑 Semua rival tumbang. Kamu Legenda Pasang Purnama berikutnya!'
          : n + ' dari 10 rival tumbang · rival berikutnya: <b style="color:#ffe9a8">' + esc(nxt.name) + '</b> (' + nxt.rank + ')') + '</p>' +
        '<div class="arl-bar" role="progressbar" aria-valuenow="' + n * 10 + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + n * 10 + '%"></i></div>' +
        '<p class="arl-sub" style="margin:8px 0 0">' + n * 10 + '% menuju Legenda' + (nxt ? ' · hadiah berikutnya: 🎁 ' + esc(nxt.reward) : '') + '</p>' +
        '</div></div>' +
        '<div class="arl-stats">' +
          '<div class="arl-stat"><b>' + st.total + '</b><span>Total Duel</span></div>' +
          '<div class="arl-stat"><b>' + st.wins + '</b><span>Menang · ' + winrate + '%</span></div>' +
          '<div class="arl-stat"><b>🔥 ' + st.streak + '</b><span>Streak Menang</span></div>' +
          '<div class="arl-stat"><b>🃏 ' + st.cards + '</b><span>Kartu Terkumpul</span></div>' +
          '<div class="arl-stat"><b>' + n + '/10</b><span>Rival Tumbang</span></div>' +
        '</div><p class="arl-sub" style="margin:10px 0 0;text-align:right">' + esc(st.source) + '</p></section>' +

      '<div class="arl-grid2">' +
        '<section class="arl-panel"><h3 class="arl-h3">📅 Daily Streak</h3>' +
          '<div class="arl-fire"><span class="flame">🔥</span><div><b>' + streak + ' hari</b><div class="arl-sub" style="margin:0">beruntun berlayar di Nusantara</div></div>' +
          '<button class="arl-btn" data-checkin style="margin-left:auto" ' + (checkedToday ? 'disabled' : '') + '>' + (checkedToday ? '✓ Sudah check-in' : 'Check-in hari ini') + '</button></div>' +
          '<div class="arl-cal">' + calendarHTML() + '</div>' +
          '<p class="arl-sub" style="margin:10px 0 0">Check-in atau catat hasil duel tiap hari untuk menjaga api streak tetap menyala.</p></section>' +
        '<section class="arl-panel"><h3 class="arl-h3">🎖️ Medali Rank</h3><div class="arl-medals">' + medalRow() + '</div>' +
          '<p class="arl-sub" style="margin:12px 0 0">Medali menyala permanen begitu jumlah rival tumbang mencapai syaratnya. Tidak ada yang bisa mengambilnya darimu.</p></section>' +
      '</div>' +

      '<section class="arl-panel"><h3 class="arl-h3">⚔️ Tangga Rival</h3><div class="arl-rivals">' +
        RIVALS.map(rivalCard).join('') + '</div></section>' +

      '<section class="arl-panel"><h3 class="arl-h3">🏛️ Hall of Fame</h3>' + hallHTML() + '</section>' +
      '</div>';

    document.body.appendChild(overlay);
    overlay.querySelector('[data-close]').addEventListener('click', closeOverlay);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) closeOverlay(); });
    var checkBtn = overlay.querySelector('[data-checkin]');
    if (checkBtn) checkBtn.addEventListener('click', function () {
      checkIn(); renderLadder();
      toast('🔥 Check-in tercatat! Streak harianmu sekarang ' + dailyStreak() + ' hari.');
    });
    overlay.querySelectorAll('[data-challenge]').forEach(function (btn) {
      btn.addEventListener('click', function () { openChallenge(btn.getAttribute('data-challenge')); });
    });
  }

  function openChallenge(id) {
    var idx = RIVALS.findIndex(function (x) { return x.id === id; });
    var r = RIVALS[idx];
    if (!r || idx > beatenCount()) return; // locked rivals stay locked
    var rank = RANKS[r.rank];
    var beaten = state.beaten.indexOf(r.id) !== -1;
    var box = document.createElement('div');
    box.className = 'arl-detail';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Tantangan ' + r.name);
    box.innerHTML =
      '<div class="arl-sheet" style="--rc:' + rank.color + ';--rs:' + rank.soft + '">' +
      '<span class="glyph">' + r.glyph + '</span>' +
      '<h3>' + esc(r.name) + '</h3>' +
      '<p class="arl-title" style="text-align:center">' + rank.medal + ' ' + esc(r.title) + ' · Rank ' + r.rank + '</p>' +
      '<p class="arl-quote">“' + esc(r.quote) + '”</p>' +
      '<div class="arl-rows">' +
        '<div><span>📍 Pelabuhan asal</span><b>' + esc(r.port) + '</b></div>' +
        '<div><span>🃏 Deck tema</span><b>' + esc(r.deck) + '</b></div>' +
        '<div><span>❤️ HP hero</span><b>' + r.hp + '</b></div>' +
        '<div><span>⚡ Rating ancaman</span><b>' + r.power + '/100</b></div>' +
        '<div><span>🎁 Hadiah relik</span><b>' + esc(r.reward) + '</b></div>' +
      '</div>' +
      '<p style="color:#c9e6f2"><b>Gaya main:</b> ' + esc(r.style) + '</p>' +
      '<p class="arl-tip">💡 <b>Tips nakhoda:</b> ' + esc(r.tip) + '</p>' +
      '<p class="arl-sub" style="text-align:center">Mainkan duelmu di mode Campaign/Versus, lalu catat hasilnya di sini untuk naik tangga.</p>' +
      '<div class="arl-actions">' +
        '<button class="arl-btn" data-result="win">🏆 Catat Menang</button>' +
        '<button class="arl-btn danger" data-result="lose">🌊 Catat Kalah</button>' +
        '<button class="arl-btn ghost" data-cancel>Batal</button>' +
      '</div></div>';
    document.body.appendChild(box);

    function done() { box.remove(); }
    box.addEventListener('click', function (e) { if (e.target === box) done(); });
    box.querySelector('[data-cancel]').addEventListener('click', done);
    box.querySelectorAll('[data-result]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var won = btn.getAttribute('data-result') === 'win';
        state.attempts[r.id] = (state.attempts[r.id] || 0) + 1;
        state.manualPlays += 1;
        checkIn();
        var firstBlood = false;
        if (won) {
          state.manualWins += 1;
          state.manualStreak += 1;
          if (!beaten) {
            firstBlood = true;
            state.beaten.push(r.id);
            state.hall[r.id] = new Date().toISOString();
          }
        } else {
          state.manualStreak = 0;
        }
        save();
        done();
        renderLadder();
        if (won && firstBlood && beatenCount() >= 10) {
          toast('👑 LEGENDA! ' + r.name + ' tumbang — kamu menaklukkan seluruh Ladder 10 Rival!');
        } else if (won && firstBlood) {
          toast('🏆 ' + r.name + ' tumbang! Hadiah: ' + r.reward + ' · Rank kamu sekarang ' + playerRank() + '.');
        } else if (won) {
          toast('⚔️ Kemenangan ulang atas ' + r.name + ' tercatat. Streak menang: ' + state.manualStreak + '.');
        } else {
          toast('🌊 ' + r.name + ' masih terlalu kuat. Baca tipsnya, ubah deck, tantang lagi!');
        }
      });
    });
  }

  function tutorialVisual(kind) {
    if (kind === 'lanes') {
      return '<div class="arl-visual">' +
        '<div class="arl-lane">🌊<small>Lane 1</small></div>' +
        '<div class="arl-lane">🔥<small>Lane 2</small></div>' +
        '<div class="arl-lane">🍃<small>Lane 3</small></div></div>';
    }
    if (kind === 'tide') {
      return '<div class="arl-visual"><div class="arl-dial">🧭</div>' +
        '<div style="align-self:center;text-align:left"><span class="arl-chip">🌊 Ombak</span> <span class="arl-chip">🔥 Api</span><br><br>' +
        '<span class="arl-chip">🍃 Daun</span> <span class="arl-chip">🪨 Batu</span>' +
        '<p class="arl-sub" style="margin:10px 0 0">Elemen se-tide: <b style="color:#ffe9a8">+2 power</b></p></div></div>';
    }
    if (kind === 'surge') {
      return '<div class="arl-visual">' +
        '<div class="arl-lane">🌊<small>Relik 1</small></div><div class="arl-lane">🌊<small>Relik 2</small></div>' +
        '<div class="arl-lane" style="border-color:#ffd166;box-shadow:0 0 22px rgba(255,209,102,.55)">🌊<small>Relik 3</small></div>' +
        '<div style="align-self:center;font-family:Georgia,serif;font-size:1.6rem;color:#ffe9a8">= +3 ⚡</div></div>';
    }
    if (kind === 'keywords') {
      return '<div class="arl-visual">' +
        ['⚡ Surge', '🛡️ Shield', '🗡️ Pierce', '💚 Heal', '🌀 Storm', '🃏 Draw',
         '⛓️ Rantai', '🫧 Gema', '🕯️ Korban', '🦀 Surut']
          .map(function (k) { return '<span class="arl-chip">' + k + '</span>'; }).join('') + '</div>';
    }
    return '<div class="arl-visual"><div style="text-align:left"><div class="arl-sub" style="margin:0 0 6px">❤️ HP hero rival</div>' +
      '<div class="arl-hpbar"><i></i></div><div class="arl-sub" style="margin:6px 0 0">Turunkan sampai 0 untuk menang 🏆</div></div></div>';
  }

  var tutStep = 0;
  function openTutorial() {
    tutStep = 0;
    renderTutorial();
  }
  function renderTutorial() {
    var old = document.querySelector('.arl-tutbox');
    if (old) old.remove();
    var step = TUTORIAL[tutStep];
    var last = tutStep === TUTORIAL.length - 1;
    var box = document.createElement('div');
    box.className = 'arl-detail arl-tutbox';
    box.style.zIndex = '9650';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Tutorial ARUS langkah ' + (tutStep + 1) + ' dari ' + TUTORIAL.length);
    box.innerHTML =
      '<div class="arl-sheet arl-tut">' +
      '<p class="arl-sub" style="margin:0;letter-spacing:.14em;text-transform:uppercase">⛵ Tutorial · Langkah ' + (tutStep + 1) + '/' + TUTORIAL.length + '</p>' +
      '<span class="step-glyph">' + step.glyph + '</span>' +
      '<h3>' + esc(step.title) + '</h3>' +
      tutorialVisual(step.visual) +
      '<p>' + esc(step.body) + '</p>' +
      '<div class="arl-dots">' + TUTORIAL.map(function (_, i) {
        return '<i class="' + (i === tutStep ? 'on' : '') + '"></i>';
      }).join('') + '</div>' +
      '<div class="arl-actions">' +
        '<button class="arl-btn ghost" data-tut="skip">Lewati</button>' +
        (tutStep > 0 ? '<button class="arl-btn ghost" data-tut="back">← Kembali</button>' : '') +
        '<button class="arl-btn" data-tut="next">' + (last ? '⚔️ Mulai Duel!' : tutStep === 0 ? 'Mulai →' : 'Lanjut →') + '</button>' +
      '</div></div>';
    document.body.appendChild(box);

    function finish() {
      state.tutorialSeen = true;
      save();
      box.remove();
    }
    box.querySelector('[data-tut="skip"]').addEventListener('click', finish);
    var back = box.querySelector('[data-tut="back"]');
    if (back) back.addEventListener('click', function () { tutStep -= 1; renderTutorial(); });
    box.querySelector('[data-tut="next"]').addEventListener('click', function () {
      if (last) { finish(); toast('⛵ Selamat berlayar, nakhoda! Ladder 10 Rival menunggumu di tombol 🏆.'); }
      else { tutStep += 1; renderTutorial(); }
    });
  }

  function mount() {
    var style = document.createElement('style');
    style.id = 'arus-ladder-style';
    style.textContent = CSS;
    document.head.appendChild(style);

    var dock = document.createElement('div');
    dock.className = 'arl-dock';
    dock.innerHTML =
      '<button class="arl-open" aria-label="Buka Ladder 10 Rival">🏆 LADDER</button>' +
      '<button class="arl-help" aria-label="Buka tutorial cara bermain" title="Cara bermain">?</button>';
    document.body.appendChild(dock);
    dock.querySelector('.arl-open').addEventListener('click', renderLadder);
    dock.querySelector('.arl-help').addEventListener('click', openTutorial);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        var tut = document.querySelector('.arl-tutbox');
        if (tut) { state.tutorialSeen = true; save(); tut.remove(); return; }
        closeOverlay();
      }
    });

    // Tutorial first-run: muncul sekali saja, beri jeda agar layar
    // judul game sempat tampil lebih dulu.
    var shotMode = /[?&]shot=/.test(window.location.search);
    if (!state.tutorialSeen && !shotMode) setTimeout(openTutorial, 700);

    // API kecil untuk integrasi builder lain (opsional, tanpa kewajiban).
    window.ARUS_LADDER = {
      open: renderLadder,
      tutorial: openTutorial,
      rivals: RIVALS,
      progress: function () { return { beaten: beatenCount(), rank: playerRank(), dailyStreak: dailyStreak() }; }
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
