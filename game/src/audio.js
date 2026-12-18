// ARUS — Duel Relik Nusantara
// Seluruh suara disintesis langsung dengan WebAudio: tidak ada berkas
// audio eksternal, jadi game tetap ringan dan bisa dimainkan luring.
// Setiap fungsi aman dipanggil kapan pun — bila peramban belum memberi
// izin AudioContext, suara diam saja dan game tidak pernah crash.

let ctx = null;
let masterGain = null;
let muted = false;
let ambience = null; // { nodes: [...], gain } saat pad latar menyala

function audioContextCtor() {
  try {
    return globalThis.AudioContext || globalThis.webkitAudioContext || null;
  } catch {
    return null;
  }
}

// Buat (atau bangunkan) AudioContext. Panggil dari gestur pengguna
// pertama, misalnya klik tombol "Mulai Berlayar".
export function ensureAudio() {
  try {
    if (!ctx) {
      const Ctor = audioContextCtor();
      if (!Ctor) return null;
      ctx = new Ctor();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.9;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      // resume() mengembalikan Promise; abaikan penolakannya dengan tenang.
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
    if (ctx && masterGain) {
      const t = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(t);
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.9, t, 0.03);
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
function tone({ freq = 440, endFreq = null, type = 'sine', start = 0, dur = 0.2, vol = 0.2 }) {
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(masterGain);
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
    // Decay bawaan supaya noise tidak berhenti mendadak.
    data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  source.connect(filter).connect(gain).connect(masterGain);
  source.start(t0);
}

// Tangga nada pentatonik pelog-ish untuk bunyi kemenangan/kekalahan,
// supaya terasa Nusantara tanpa meniru melodi lagu mana pun.
const PELOG = [261.63, 293.66, 349.23, 392.0, 466.16, 523.25];

const SFX = {
  click() {
    tone({ freq: 660, endFreq: 520, type: 'triangle', dur: 0.07, vol: 0.12 });
  },
  play() {
    // Kartu meluncur ke meja: whoosh pendek + ketukan kayu.
    noiseBurst({ dur: 0.16, vol: 0.1, filterFreq: 1800, type: 'bandpass' });
    tone({ freq: 220, endFreq: 160, type: 'triangle', start: 0.05, dur: 0.1, vol: 0.14 });
  },
  hit() {
    noiseBurst({ dur: 0.22, vol: 0.3, filterFreq: 700 });
    tone({ freq: 150, endFreq: 60, type: 'sine', dur: 0.25, vol: 0.32 });
  },
  shield() {
    // Dentang perisai: dua nada logam berdekatan.
    tone({ freq: 880, type: 'square', dur: 0.18, vol: 0.05 });
    tone({ freq: 1318, type: 'sine', dur: 0.3, vol: 0.1 });
  },
  heal() {
    [PELOG[0], PELOG[2], PELOG[4]].forEach((freq, i) => {
      tone({ freq, type: 'sine', start: i * 0.09, dur: 0.35, vol: 0.14 });
    });
  },
  storm() {
    noiseBurst({ dur: 0.9, vol: 0.28, filterFreq: 500 });
    tone({ freq: 90, endFreq: 45, type: 'sawtooth', dur: 0.8, vol: 0.08 });
  },
  win() {
    PELOG.forEach((freq, i) => {
      tone({ freq, type: 'triangle', start: i * 0.11, dur: 0.5, vol: 0.16 });
    });
    tone({ freq: PELOG[5] * 2, type: 'sine', start: PELOG.length * 0.11, dur: 0.7, vol: 0.1 });
  },
  lose() {
    [PELOG[3], PELOG[2], PELOG[1], PELOG[0]].forEach((freq, i) => {
      tone({ freq, type: 'triangle', start: i * 0.16, dur: 0.45, vol: 0.14 });
    });
  },
  draw() {
    tone({ freq: PELOG[1], type: 'sine', dur: 0.3, vol: 0.13 });
    tone({ freq: PELOG[1], type: 'sine', start: 0.22, dur: 0.4, vol: 0.13 });
  },
  turn() {
    // Lonceng kapal kecil menandai giliran berganti.
    tone({ freq: 1174.66, type: 'sine', dur: 0.35, vol: 0.09 });
    tone({ freq: 1760, type: 'sine', start: 0.02, dur: 0.22, vol: 0.04 });
  },
};

export function sfx(name) {
  try {
    if (muted) return false;
    if (!ensureAudio() || !ctx || !masterGain) return false;
    // Konteks masih suspended (belum ada gestur): jangan jadwalkan nada,
    // nanti semuanya meledak bersamaan saat konteks akhirnya berjalan.
    if (ctx.state !== 'running') return false;
    const fn = SFX[name];
    if (!fn) return false;
    fn();
    return true;
  } catch {
    return false;
  }
}

// Pad latar: dua osilator rendah yang bernapas perlahan lewat LFO,
// menyerupai dengung laut jauh. Sangat pelan, di bawah semua SFX.
export function startAmbience() {
  try {
    if (ambience) return true;
    if (!ensureAudio() || !ctx || !masterGain) return false;

    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(0.045, ctx.currentTime, 1.2);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;

    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.value = 130.81; // C3
    const oscB = ctx.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.value = 196.0; // G3, kwint di atasnya

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.07; // satu napas ombak ±14 detik
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.018;
    lfo.connect(lfoGain).connect(gain.gain);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain).connect(masterGain);
    oscA.start();
    oscB.start();
    lfo.start();

    ambience = { nodes: [oscA, oscB, lfo], gain };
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
    const { nodes, gain } = ambience;
    ambience = null;
    const t = ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setTargetAtTime(0.0001, t, 0.4);
    for (const node of nodes) {
      try {
        node.stop(t + 1.6);
      } catch {
        // Node sudah berhenti; abaikan.
      }
    }
    return true;
  } catch {
    ambience = null;
    return false;
  }
}
