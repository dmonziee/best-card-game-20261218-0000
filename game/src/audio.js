// ARUS — Duel Relik Nusantara
// Seluruh suara disintesis langsung dengan WebAudio: tidak ada berkas
// audio eksternal, jadi game tetap ringan dan bisa dimainkan luring.
// Setiap fungsi aman dipanggil kapan pun — bila peramban belum memberi
// izin AudioContext, suara diam saja dan game tidak pernah crash.
//
// Aturan autoplay: AudioContext hanya dibuat setelah gestur pengguna
// pertama (klik/tombol), jadi tidak ada peringatan autoplay di console.
// Ambience berganti tema mengikuti scene (judul/battle/boss/voyage/
// monsoon) lewat pengamat DOM ringan; mute dari setting game dihormati.

let ctx = null;
let masterGain = null;
let muted = false;
let ambience = null; // { oscA, oscB, lfo, lfoGain, filter, gain, theme }
let currentTheme = 'calm';
let unlocked = false;

const MASTER_VOL = 0.8;

function audioContextCtor() {
  try {
    return globalThis.AudioContext || globalThis.webkitAudioContext || null;
  } catch {
    return null;
  }
}

// True hanya setelah pengguna benar-benar berinteraksi dengan halaman.
function hasActivation() {
  try {
    const ua = globalThis.navigator && globalThis.navigator.userActivation;
    // Peramban lama tanpa userActivation: biarkan ensureAudio mencoba,
    // konteks akan suspended dan sfx() tetap diam sampai running.
    if (!ua) return unlocked;
    return !!(ua.hasBeenActive || ua.isActive);
  } catch {
    return unlocked;
  }
}

// Buat (atau bangunkan) AudioContext. Tidak pernah membuat konteks
// sebelum gestur pertama, supaya tidak melanggar kebijakan autoplay.
export function ensureAudio() {
  try {
    if (!ctx) {
      if (!hasActivation()) return null;
      const Ctor = audioContextCtor();
      if (!Ctor) return null;
      ctx = new Ctor();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : MASTER_VOL;
      // Limiter lembut: tumpukan SFX tidak pernah clipping/pecah.
      if (typeof ctx.createDynamicsCompressor === 'function') {
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -18;
        limiter.knee.value = 18;
        limiter.ratio.value = 6;
        limiter.attack.value = 0.004;
        limiter.release.value = 0.18;
        masterGain.connect(limiter).connect(ctx.destination);
      } else {
        masterGain.connect(ctx.destination);
      }
    }
    if (ctx.state === 'suspended') {
      const p = ctx.resume();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
    return ctx;
  } catch {
    return null;
  }
}

export function setMuted(value) {
  muted = Boolean(value);
  try {
    if (!muted && hasActivation()) {
      // Unmute dari klik toggle: bangunkan audio + ambience scene ini.
      ensureAudio();
      startAmbience(currentTheme);
    }
    if (ctx && masterGain) {
      const t = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(t);
      masterGain.gain.setTargetAtTime(muted ? 0 : MASTER_VOL, t, 0.03);
    }
  } catch {
    // Diam saja; status muted tetap tersimpan untuk panggilan berikutnya.
  }
  return muted;
}

export function isMuted() {
  return muted;
}

// Satu nada osilator dengan selubung lembut (attack singkat, decay halus).
// Node dibersihkan saat selesai supaya tidak menumpuk.
function tone({ freq = 440, endFreq = null, type = 'sine', start = 0, dur = 0.2, vol = 0.2 }) {
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(Math.min(vol, 0.3), t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(masterGain);
  osc.onended = () => { try { osc.disconnect(); gain.disconnect(); } catch { /* abaikan */ } };
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// Semburan noise terfilter, untuk hantaman dan badai.
function noiseBurst({ start = 0, dur = 0.3, vol = 0.25, filterFreq = 900, type = 'lowpass' }) {
  const t0 = ctx.currentTime + start;
  const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.min(vol, 0.3), t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  source.connect(filter).connect(gain).connect(masterGain);
  source.onended = () => {
    try { source.disconnect(); filter.disconnect(); gain.disconnect(); } catch { /* abaikan */ }
  };
  source.start(t0);
}

// Tangga nada pentatonik pelog-ish untuk bunyi kemenangan/kekalahan,
// supaya terasa Nusantara tanpa meniru melodi lagu mana pun.
const PELOG = [261.63, 293.66, 349.23, 392.0, 466.16, 523.25];

const SFX = {
  click() {
    tone({ freq: 660, endFreq: 520, type: 'triangle', dur: 0.07, vol: 0.1 });
  },
  select() {
    // Kartu terangkat dari tangan: gesekan kertas + nada naik lembut.
    noiseBurst({ dur: 0.08, vol: 0.05, filterFreq: 2400, type: 'bandpass' });
    tone({ freq: 523.25, endFreq: 659.25, type: 'sine', dur: 0.1, vol: 0.08 });
  },
  error() {
    tone({ freq: 196, type: 'triangle', dur: 0.14, vol: 0.12 });
    tone({ freq: 185, type: 'triangle', start: 0.1, dur: 0.18, vol: 0.12 });
  },
  start() {
    // Duel dimulai: kartu dibagikan + genderang pelan.
    noiseBurst({ dur: 0.22, vol: 0.08, filterFreq: 1600, type: 'bandpass' });
    tone({ freq: 130.81, endFreq: 98, type: 'sine', start: 0.06, dur: 0.4, vol: 0.2 });
    tone({ freq: PELOG[2], type: 'triangle', start: 0.12, dur: 0.35, vol: 0.1 });
  },
  deal() {
    noiseBurst({ dur: 0.12, vol: 0.07, filterFreq: 2000, type: 'bandpass' });
    tone({ freq: 392, endFreq: 330, type: 'triangle', start: 0.04, dur: 0.08, vol: 0.07 });
  },
  play() {
    // Kartu meluncur ke meja: whoosh pendek + ketukan kayu.
    noiseBurst({ dur: 0.16, vol: 0.1, filterFreq: 1800, type: 'bandpass' });
    tone({ freq: 220, endFreq: 160, type: 'triangle', start: 0.05, dur: 0.1, vol: 0.14 });
  },
  hit() {
    noiseBurst({ dur: 0.22, vol: 0.26, filterFreq: 700 });
    tone({ freq: 150, endFreq: 60, type: 'sine', dur: 0.25, vol: 0.28 });
  },
  damage() {
    // Hantaman ke hero: lebih dalam dari hit biasa, tetap aman volume.
    noiseBurst({ dur: 0.28, vol: 0.24, filterFreq: 520 });
    tone({ freq: 120, endFreq: 48, type: 'sine', dur: 0.34, vol: 0.3 });
    tone({ freq: 73.42, type: 'triangle', start: 0.02, dur: 0.3, vol: 0.14 });
  },
  shield() {
    tone({ freq: 880, type: 'square', dur: 0.18, vol: 0.04 });
    tone({ freq: 1318, type: 'sine', dur: 0.3, vol: 0.09 });
  },
  heal() {
    [PELOG[0], PELOG[2], PELOG[4]].forEach((freq, i) => {
      tone({ freq, type: 'sine', start: i * 0.09, dur: 0.35, vol: 0.12 });
    });
  },
  surge() {
    // Arus naik: whoosh ombak + arpeggio pelog menanjak.
    noiseBurst({ dur: 0.45, vol: 0.09, filterFreq: 1100, type: 'bandpass' });
    [PELOG[0], PELOG[2], PELOG[3], PELOG[5]].forEach((freq, i) => {
      tone({ freq, type: 'triangle', start: i * 0.07, dur: 0.4, vol: 0.11 });
    });
  },
  storm() {
    noiseBurst({ dur: 0.9, vol: 0.24, filterFreq: 500 });
    tone({ freq: 90, endFreq: 45, type: 'sawtooth', dur: 0.8, vol: 0.07 });
  },
  boss() {
    // Genderang dalam + dengung rendah: boss masuk arena.
    tone({ freq: 65.41, endFreq: 49, type: 'sine', dur: 0.9, vol: 0.3 });
    tone({ freq: 98, type: 'sawtooth', start: 0.05, dur: 0.8, vol: 0.05 });
    tone({ freq: 65.41, endFreq: 49, type: 'sine', start: 0.45, dur: 0.9, vol: 0.26 });
    noiseBurst({ start: 0.45, dur: 0.5, vol: 0.1, filterFreq: 380 });
  },
  win() {
    PELOG.forEach((freq, i) => {
      tone({ freq, type: 'triangle', start: i * 0.11, dur: 0.5, vol: 0.14 });
    });
    tone({ freq: PELOG[5] * 2, type: 'sine', start: PELOG.length * 0.11, dur: 0.7, vol: 0.09 });
  },
  lose() {
    [PELOG[3], PELOG[2], PELOG[1], PELOG[0]].forEach((freq, i) => {
      tone({ freq, type: 'triangle', start: i * 0.16, dur: 0.45, vol: 0.12 });
    });
  },
  forfeit() {
    tone({ freq: PELOG[2], endFreq: PELOG[0], type: 'triangle', dur: 0.5, vol: 0.11 });
  },
  draw() {
    tone({ freq: PELOG[1], type: 'sine', dur: 0.3, vol: 0.11 });
    tone({ freq: PELOG[1], type: 'sine', start: 0.22, dur: 0.4, vol: 0.11 });
  },
  turn() {
    // Lonceng kapal kecil menandai giliran berganti.
    tone({ freq: 1174.66, type: 'sine', dur: 0.35, vol: 0.08 });
    tone({ freq: 1760, type: 'sine', start: 0.02, dur: 0.22, vol: 0.035 });
  },
};
// Nama yang dipakai app.js untuk momen yang sama.
SFX.victory = SFX.win;
SFX.defeat = SFX.lose;
SFX.card = SFX.play;

const lastSfxAt = new Map();
let sfxWindowStart = 0;
let sfxWindowCount = 0;

export function sfx(name) {
  try {
    if (muted) return false;
    const fn = SFX[name];
    if (!fn) return false;
    // Anti-tumpuk: nama sama maks ~18x/detik, total maks 10 per 300ms.
    const now = Date.now();
    if (now - (lastSfxAt.get(name) || 0) < 55) return false;
    if (now - sfxWindowStart > 300) { sfxWindowStart = now; sfxWindowCount = 0; }
    if (sfxWindowCount >= 10) return false;
    if (!ensureAudio() || !ctx || !masterGain) return false;
    // Konteks masih suspended (belum ada gestur): jangan jadwalkan nada,
    // nanti semuanya meledak bersamaan saat konteks akhirnya berjalan.
    if (ctx.state !== 'running') return false;
    lastSfxAt.set(name, now);
    sfxWindowCount += 1;
    fn();
    return true;
  } catch {
    return false;
  }
}

/* ---------------- ambience per scene ----------------
 * Satu pad yang sama (2 osilator + LFO napas ombak) di-retune halus
 * antar tema — tidak ada node baru tiap ganti scene, tidak bocor. */
const THEMES = {
  calm:    { a: 130.81, b: 196.0,  filter: 420, gain: 0.04,  lfo: 0.07, lfoGain: 0.016 },
  battle:  { a: 146.83, b: 220.0,  filter: 540, gain: 0.045, lfo: 0.09, lfoGain: 0.018 },
  boss:    { a: 65.41,  b: 98.0,   filter: 300, gain: 0.06,  lfo: 0.05, lfoGain: 0.022 },
  voyage:  { a: 164.81, b: 246.94, filter: 480, gain: 0.042, lfo: 0.08, lfoGain: 0.017 },
  monsoon: { a: 110.0,  b: 164.81, filter: 380, gain: 0.05,  lfo: 0.12, lfoGain: 0.024 },
  victory: { a: 174.61, b: 261.63, filter: 560, gain: 0.04,  lfo: 0.07, lfoGain: 0.015 },
};

function applyTheme(name) {
  const theme = THEMES[name] ? name : 'calm';
  currentTheme = theme;
  if (!ambience || !ctx) return;
  const t = THEMES[theme];
  const now = ctx.currentTime;
  const tc = 1.4; // crossfade pelan antar scene
  ambience.oscA.frequency.setTargetAtTime(t.a, now, tc);
  ambience.oscB.frequency.setTargetAtTime(t.b, now, tc);
  ambience.filter.frequency.setTargetAtTime(t.filter, now, tc);
  ambience.gain.gain.setTargetAtTime(t.gain, now, tc);
  ambience.lfo.frequency.setTargetAtTime(t.lfo, now, tc);
  ambience.lfoGain.gain.setTargetAtTime(t.lfoGain, now, tc);
  ambience.theme = theme;
}

export function setAmbienceTheme(name) {
  try {
    if (THEMES[name]) applyTheme(name);
    return currentTheme;
  } catch {
    return currentTheme;
  }
}

export function startAmbience(theme) {
  try {
    if (theme && THEMES[theme]) currentTheme = theme;
    if (ambience) {
      if (theme) applyTheme(theme);
      return true;
    }
    if (!ensureAudio() || !ctx || !masterGain) return false;

    const t = THEMES[currentTheme] || THEMES.calm;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(t.gain, ctx.currentTime, 1.2);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = t.filter;

    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.value = t.a;
    const oscB = ctx.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.value = t.b;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = t.lfo;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = t.lfoGain;
    lfo.connect(lfoGain).connect(gain.gain);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain).connect(masterGain);
    oscA.start();
    oscB.start();
    lfo.start();

    ambience = { oscA, oscB, lfo, lfoGain, filter, gain, theme: currentTheme };
    return true;
  } catch {
    ambience = null;
    return false;
  }
}

export function stopAmbience() {
  try {
    if (!ambience || !ctx) {
      ambience = null;
      return false;
    }
    const nodes = ambience;
    ambience = null;
    const t = ctx.currentTime;
    nodes.gain.gain.cancelScheduledValues(t);
    nodes.gain.gain.setTargetAtTime(0.0001, t, 0.4);
    for (const osc of [nodes.oscA, nodes.oscB, nodes.lfo]) {
      osc.onended = () => {
        try {
          osc.disconnect();
          nodes.filter.disconnect();
          nodes.gain.disconnect();
          nodes.lfoGain.disconnect();
        } catch { /* abaikan */ }
      };
      try { osc.stop(t + 1.6); } catch { /* sudah berhenti */ }
    }
    return true;
  } catch {
    ambience = null;
    return false;
  }
}

/* ---------------- pengamat scene + momen ----------------
 * Hanya aktif di peramban. Mengganti tema ambience mengikuti layar dan
 * membunyikan momen yang tidak dicakup app.js (surge menyala, damage
 * ke hero, boss masuk). Scan pertama hanya mencatat state awal, jadi
 * screenshot/state awal tidak memicu bunyi. Semua bunyi tetap lewat
 * sfx(): mute + gestur + throttle berlaku. */
function detectScene(doc) {
  const mon = doc.getElementById('arus-monsoon-root');
  if (mon && !mon.classList.contains('mon-hidden')) {
    return mon.querySelector('.mon-weather-boss') ? 'boss' : 'monsoon';
  }
  const voy = doc.getElementById('arus-voyage-root');
  if (voy && !voy.classList.contains('voy-hidden')) {
    return voy.querySelector('.voy-boss-phase1, .voy-boss-phase2') ? 'boss' : 'voyage';
  }
  const app = doc.getElementById('app');
  if (app) {
    if (app.querySelector('.end-title.win')) return 'victory';
    if (app.querySelector('.end-title')) return 'calm';
    if (app.querySelector('.lanes, .hand')) return 'battle';
  }
  return 'calm';
}

function installSceneWatcher() {
  const doc = globalThis.document;
  if (!doc || !doc.body || typeof globalThis.MutationObserver !== 'function') return;
  const seen = { scene: null, surge: 0, damageSig: null, primed: false };
  let queued = false;

  function scan() {
    queued = false;
    try {
      const scene = detectScene(doc);
      const app = doc.getElementById('app');
      const surge = app
        ? app.querySelectorAll('.surge-chip:not(.foe-surge)').length
        : 0;
      const hitBars = app
        ? [...app.querySelectorAll('.fighter-bar')]
            .filter((bar) => bar.querySelector('.damage-float'))
        : [];
      const sig = hitBars
        .map((bar) => bar.textContent.replace(/\s+/g, ' '))
        .join('|');

      if (!seen.primed) {
        seen.primed = true;
        seen.scene = scene;
        seen.surge = surge;
        seen.damageSig = sig;
        currentTheme = scene;
        return;
      }
      if (scene !== seen.scene) {
        if (scene === 'boss') sfx('boss');
        applyTheme(scene);
        if (unlocked && !ambience) startAmbience(scene);
        seen.scene = scene;
        seen.surge = surge;
        seen.damageSig = sig;
        return;
      }
      if (surge > seen.surge) sfx('surge');
      seen.surge = surge;
      if (sig && sig !== seen.damageSig) sfx('damage');
      seen.damageSig = sig;
    } catch {
      /* pengamat tidak boleh mengganggu game */
    }
  }
  function queueScan() {
    if (queued) return;
    queued = true;
    globalThis.requestAnimationFrame(scan);
  }
  const observer = new globalThis.MutationObserver(queueScan);
  observer.observe(doc.body, { childList: true, subtree: true });
  queueScan();

  // Gestur pertama: bangunkan konteks + ambience scene saat ini.
  const unlock = () => {
    unlocked = true;
    doc.removeEventListener('pointerdown', unlock, true);
    doc.removeEventListener('keydown', unlock, true);
    ensureAudio();
    startAmbience(detectScene(doc));
  };
  doc.addEventListener('pointerdown', unlock, true);
  doc.addEventListener('keydown', unlock, true);

  // Tab tersembunyi: bekukan konteks (ambience tidak berdengung di latar).
  doc.addEventListener('visibilitychange', () => {
    try {
      if (!ctx) return;
      if (doc.hidden && ctx.state === 'running') {
        const p = ctx.suspend();
        if (p && p.catch) p.catch(() => {});
      } else if (!doc.hidden && ctx.state === 'suspended' && unlocked) {
        const p = ctx.resume();
        if (p && p.catch) p.catch(() => {});
      }
    } catch { /* abaikan */ }
  });

  globalThis.addEventListener('pagehide', () => {
    observer.disconnect();
    doc.removeEventListener('pointerdown', unlock, true);
    doc.removeEventListener('keydown', unlock, true);
    stopAmbience();
  }, { once: true });
}

try {
  installSceneWatcher();
} catch {
  /* audio tetap bisa dipakai manual lewat sfx()/startAmbience() */
}
