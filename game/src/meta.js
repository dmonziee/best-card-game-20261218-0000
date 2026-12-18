// ARUS — Duel Relik Nusantara
// Meta-progresi: badge, tantangan harian, koleksi, dan peta kampanye.
// Semua tersimpan lokal di peramban pemain; tidak ada server, tidak ada akun.

import { CARDS } from './data.js';

const STORAGE_KEY = 'arus-meta-v1';

// Cadangan di memori bila localStorage ditolak peramban
// (mode privat, kuota penuh, atau konteks non-peramban).
let memoryFallback = null;

// Delapan lencana yang bisa dikejar pemain. `glyph` dipakai sebagai
// ikon teks di UI, `text` menjelaskan cara mendapatkannya.
export const BADGES = [
  { id: 'langkah-pertama', name: 'Langkah Pertama', glyph: '⚓', text: 'Play your first duel in Nusantara waters.' },
  { id: 'kemenangan-pertama', name: 'Fajar Pertama', glyph: '☀', text: 'Win your first duel.' },
  { id: 'arus-tiga', name: 'Arus Tiga', glyph: '🌊', text: 'Win three duels in a row.' },
  { id: 'penakluk-samudra', name: 'Penakluk Samudra', glyph: '🐚', text: 'Collect ten victories.' },
  { id: 'penjaga-relik', name: 'Penjaga Relik', glyph: '🗝', text: 'Own sixteen relic cards in your collection.' },
  { id: 'fajar-harian', name: 'Pemburu Fajar', glyph: '🌅', text: 'Win the Daily Tide challenge.' },
  { id: 'penjelajah-peta', name: 'Penjelajah Peta', glyph: '🧭', text: 'Win a Campaign duel.' },
  { id: 'pantang-mundur', name: 'Pantang Mundur', glyph: '🔥', text: 'Rise and win after three straight defeats.' },
  { id: 'pemecah-arus', name: 'Pemecah Arus', glyph: '🧩', text: 'Solve the Daily Puzzle — one perfect turn against the tide.' },
  { id: 'bintang-tiga', name: 'Bintang Tiga', glyph: '⭐', text: 'Earn three stars on a Daily Puzzle (near-optimal line, no hints).' },
  { id: 'penakluk-lima', name: 'Penakluk Lima Pelabuhan', glyph: '🏴‍☠️', text: 'Defeat all five campaign captains.' },
];

// Lima pemberhentian kampanye di peta Nusantara.
// x/y adalah posisi persen pada gambar peta (0–100).
export const CAMPAIGN_STOPS = [
  { name: 'Pelabuhan Sunda Kelapa', desc: 'The old wharf where the first sails were raised.', x: 24, y: 68 },
  { name: 'Selat Malaka', desc: 'The busiest spice strait; merchant captains guard its current.', x: 14, y: 34 },
  { name: 'Muara Mahakam', desc: 'A wide, misty river — river relics wait on its bed.', x: 46, y: 44 },
  { name: 'Teluk Bone', desc: 'Deep Sulawesi waters whose waves never truly rest.', x: 62, y: 56 },
  { name: 'Laut Banda', desc: 'Heart of the nutmeg world — the last duel before dawn.', x: 82, y: 62 },
];

// Benih harian: bilangan bulat deterministik dari tanggal UTC,
// contoh 18 Desember 2026 -> 20261218. Semua pemain di seluruh
// dunia mendapat tantangan yang sama pada hari yang sama.
export function dailySeed(date = new Date()) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  return year * 10000 + month * 100 + day;
}

// Nama puitis untuk tantangan hari itu, dipilih dari benihnya
// supaya terasa seperti peristiwa, bukan sekadar tanggal.
export function dailyName(seed) {
  const pembuka = ['Current', 'Dawn', 'Swell', 'Wind', 'Tide', 'Mist', 'Star', 'Sail'];
  const penutup = ['Nutmeg Drift', 'Narrow Strait', 'Silent Reef', 'Far Estuary', 'Harbor Lantern', 'Deep Whirlpool', 'Last Salt', 'Torn Chart'];
  const n = Math.abs(Math.trunc(Number(seed) || 0));
  const a = pembuka[n % pembuka.length];
  const b = penutup[Math.floor(n / pembuka.length) % penutup.length];
  return `${a} ${b}`;
}

function starterCardIds() {
  if (!Array.isArray(CARDS)) return [];
  return CARDS.slice(0, 8).map((card) => card.id).filter(Boolean);
}

export function defaultMeta() {
  return {
    wins: 0,
    losses: 0,
    plays: 0,
    streak: 0,
    lossStreak: 0,
    dailyWins: 0,
    campaignWins: 0,
    puzzleWins: 0,
    puzzlePerfect: 0,
    captainsBeaten: [],
    unlockedCaptains: 1,
    collection: starterCardIds(),
    badges: [],
    settings: {
      largeText: false,
      colorblind: false,
      reducedMotion: false,
      muted: false,
    },
  };
}

// Gabungkan data tersimpan dengan bawaan, supaya field baru di versi
// berikutnya tidak membuat simpanan lama rusak.
function normalizeMeta(raw) {
  const base = defaultMeta();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const merged = { ...base, ...raw };
  // Angka korup (string/NaN/negatif dari localStorage yang diutak-atik)
  // tidak boleh meracuni statistik jadi NaN selamanya.
  const count = (v, fallback = 0) =>
    Number.isFinite(v) ? Math.max(0, Math.trunc(v)) : fallback;
  for (const key of ['wins', 'losses', 'plays', 'streak', 'lossStreak', 'dailyWins', 'campaignWins', 'puzzleWins', 'puzzlePerfect']) {
    merged[key] = count(merged[key]);
  }
  merged.plays = Math.max(merged.plays, merged.wins + merged.losses);
  const rawSettings = raw.settings && typeof raw.settings === 'object' && !Array.isArray(raw.settings)
    ? raw.settings : {};
  merged.settings = { ...base.settings };
  for (const key of Object.keys(base.settings)) {
    if (typeof rawSettings[key] === 'boolean') merged.settings[key] = rawSettings[key];
  }
  // Salin semua array supaya meta hasil normalisasi tidak berbagi
  // referensi dengan input — recordResult tidak boleh mengubah meta lama.
  // Isi array juga disaring ke id yang benar-benar dikenal.
  const knownCards = new Set((CARDS || []).map((c) => c.id));
  const collection = Array.isArray(merged.collection)
    ? [...new Set(merged.collection.filter((id) => knownCards.has(id)))]
    : [];
  merged.collection = collection.length > 0 ? collection : base.collection;
  const knownBadges = new Set(BADGES.map((b) => b.id));
  merged.badges = Array.isArray(merged.badges)
    ? [...new Set(merged.badges.filter((id) => knownBadges.has(id)))]
    : [];
  merged.captainsBeaten = Array.isArray(merged.captainsBeaten)
    ? [...new Set(merged.captainsBeaten.filter(
        (n) => Number.isInteger(n) && n >= 0 && n < CAMPAIGN_STOPS.length))]
    : [];
  merged.unlockedCaptains = Math.max(1, Math.min(
    CAMPAIGN_STOPS.length, count(merged.unlockedCaptains, 1) || 1));
  return merged;
}

export function loadMeta() {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (raw) return normalizeMeta(JSON.parse(raw));
  } catch {
    // Jatuh ke cadangan memori di bawah.
  }
  if (memoryFallback) return normalizeMeta(memoryFallback);
  return defaultMeta();
}

export function saveMeta(meta) {
  const clean = normalizeMeta(meta);
  memoryFallback = clean;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // localStorage gagal: salinan memori di atas tetap menjaga
    // progres selama sesi ini berjalan.
  }
  return clean;
}

// Syarat tiap badge, dievaluasi setelah hasil duel dicatat.
// `ctx` membawa konteks duel barusan (mis. rentetan kalah sebelum menang).
const BADGE_RULES = {
  'langkah-pertama': (m) => m.plays >= 1,
  'kemenangan-pertama': (m) => m.wins >= 1,
  'arus-tiga': (m) => m.streak >= 3,
  'penakluk-samudra': (m) => m.wins >= 10,
  'penjaga-relik': (m) => m.collection.length >= 16,
  'fajar-harian': (m) => m.dailyWins >= 1,
  'penjelajah-peta': (m) => m.campaignWins >= 1,
  'pantang-mundur': (m, ctx) => ctx.won && ctx.lossStreakBefore >= 3,
  'pemecah-arus': (m) => m.puzzleWins >= 1,
  'bintang-tiga': (m) => m.puzzlePerfect >= 1,
  'penakluk-lima': (m) => Array.isArray(m.captainsBeaten) && m.captainsBeaten.length >= CAMPAIGN_STOPS.length,
};

function captainIndex(captainId) {
  if (typeof captainId === 'number' && Number.isFinite(captainId)) return Math.trunc(captainId);
  const match = String(captainId ?? '').match(/(\d+)\s*$/);
  return match ? Number(match[1]) : null;
}

// Catat hasil satu duel. Mengembalikan meta baru (input tidak diubah),
// badge yang baru terbuka, dan id kartu yang baru terbuka (atau null).
export function recordResult(meta, { won, captainId, mode } = {}) {
  const next = normalizeMeta(meta);
  const lossStreakBefore = next.lossStreak;

  next.plays += 1;
  if (won) {
    next.wins += 1;
    next.streak += 1;
    next.lossStreak = 0;
    if (mode === 'daily') next.dailyWins += 1;
    if (mode === 'campaign') next.campaignWins += 1;

    const idx = captainIndex(captainId);
    if (idx !== null) {
      if (!next.captainsBeaten.includes(idx)) next.captainsBeaten.push(idx);
      // Mengalahkan kapten terdepan membuka kapten berikutnya di peta.
      if (idx + 1 >= next.unlockedCaptains) {
        next.unlockedCaptains = Math.min(CAMPAIGN_STOPS.length, idx + 2);
      }
    }
  } else {
    next.losses += 1;
    next.streak = 0;
    next.lossStreak += 1;
  }

  // Setiap kemenangan membuka satu relik baru dari kolam kartu,
  // berurutan mengikuti data.js, sampai koleksi lengkap.
  let unlockedCard = null;
  if (won && Array.isArray(CARDS)) {
    const fresh = CARDS.find((card) => card.id && !next.collection.includes(card.id));
    if (fresh) {
      next.collection = [...next.collection, fresh.id];
      unlockedCard = fresh.id;
    }
  }

  const newBadges = [];
  for (const badge of BADGES) {
    if (next.badges.includes(badge.id)) continue;
    const rule = BADGE_RULES[badge.id];
    if (rule && rule(next, { won: Boolean(won), lossStreakBefore })) {
      next.badges = [...next.badges, badge.id];
      newBadges.push(badge.id);
    }
  }

  return { meta: next, newBadges, unlockedCard };
}

// Catat penyelesaian Daily Puzzle. Sengaja terpisah dari recordResult
// supaya statistik duel (wins/losses/plays) tidak tercemar mode teka-teki;
// yang bergerak hanya penghitung puzzle dan badge terkait.
export function recordPuzzle(meta, { stars, countWin = true } = {}) {
  const next = normalizeMeta(meta);
  const earned = Number.isFinite(stars) ? Math.max(0, Math.min(3, Math.trunc(stars))) : 0;
  if (earned > 0) {
    if (countWin) next.puzzleWins += 1;
    if (earned >= 3) next.puzzlePerfect += 1;
  }
  const newBadges = [];
  for (const badge of BADGES) {
    if (next.badges.includes(badge.id)) continue;
    const rule = BADGE_RULES[badge.id];
    if (rule && rule(next, { won: earned > 0, lossStreakBefore: 0 })) {
      next.badges = [...next.badges, badge.id];
      newBadges.push(badge.id);
    }
  }
  return { meta: next, newBadges };
}
