/* ARUS — fx.js · lapisan polish self-mounting (offline total, tanpa network)
 *
 * Tidak menyentuh app/engine/data: semua efek dipasang dari luar lewat
 * MutationObserver pada #app + event custom opsional:
 *   window.dispatchEvent(new CustomEvent('arus:victory'))
 *   window.dispatchEvent(new CustomEvent('arus:surge'))
 * Fallback aman: bila struktur DOM berubah, efek diam saja (tanpa error).
 * Hormati prefers-reduced-motion; pause saat tab tersembunyi.
 */
(() => {
  'use strict';
  if (window.__arusFxMounted) return;
  window.__arusFxMounted = true;

  const reduced = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  const rand = (a, b) => a + Math.random() * (b - a);

  /* ---------------- lapisan DOM ---------------- */
  function layer(id, tag) {
    const el = document.createElement(tag || 'div');
    el.id = id;
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    return el;
  }
  const ambient = layer('fx-ambient', 'canvas');
  const atmosphere = layer('fx-atmosphere');
  const vignette = layer('fx-vignette');
  const flash = layer('fx-flash');
  const confettiCanvas = layer('fx-confetti', 'canvas');
  void atmosphere; void vignette;

  function fit(canvas) {
    canvas.width = Math.round(window.innerWidth * DPR);
    canvas.height = Math.round(window.innerHeight * DPR);
  }
  fit(ambient); fit(confettiCanvas);

  /* ---------------- partikel ambient: gelembung + plankton ---------------- */
  const actx = ambient.getContext('2d');
  const COLORS = ['127,240,212', '255,209,102', '168,230,255', '255,177,153'];
  let motes = [];
  function seedMotes() {
    const n = Math.min(90, Math.max(34, Math.round(window.innerWidth * window.innerHeight / 22000)));
    motes = Array.from({ length: n }, () => ({
      x: Math.random(), y: Math.random(),
      r: rand(0.8, 3.1),                 // plankton kecil … gelembung
      bubble: Math.random() < 0.3,
      speed: rand(0.008, 0.032),         // naik perlahan (fraksi layar/detik)
      sway: rand(0.4, 1.6), phase: rand(0, Math.PI * 2),
      color: COLORS[(Math.random() * COLORS.length) | 0],
      alpha: rand(0.22, 0.75),
    }));
  }
  seedMotes();

  /* ---------------- confetti air (kemenangan) ---------------- */
  const cctx = confettiCanvas.getContext('2d');
  let drops = [];
  let confettiUntil = 0;
  function burstConfetti() {
    if (reduced) return;
    const W = confettiCanvas.width, H = confettiCanvas.height;
    for (let i = 0; i < 150; i++) {
      drops.push({
        x: W * rand(0.04, 0.96),
        y: H * rand(0.92, 1.05),
        vx: rand(-2.4, 2.4) * DPR,
        vy: rand(-13.5, -7.5) * DPR,
        r: rand(2, 5.2) * DPR,
        color: COLORS[(Math.random() * COLORS.length) | 0],
        alpha: rand(0.55, 1),
        wobble: rand(0, Math.PI * 2),
      });
    }
    confettiUntil = performance.now() + 3400;
  }

  /* ---------------- loop render tunggal (ringan) ---------------- */
  let last = performance.now();
  let raf = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    // ambient
    const W = ambient.width, H = ambient.height;
    actx.clearRect(0, 0, W, H);
    if (!reduced) {
      for (const m of motes) {
        m.y -= m.speed * dt;
        m.phase += dt * m.sway;
        if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
        const x = (m.x + Math.sin(m.phase) * 0.006) * W;
        const y = m.y * H;
        const twinkle = 0.72 + 0.28 * Math.sin(m.phase * 2.3);
        if (m.bubble) {
          actx.beginPath();
          actx.arc(x, y, m.r * 1.9 * DPR, 0, Math.PI * 2);
          actx.strokeStyle = `rgba(${m.color},${(m.alpha * 0.55 * twinkle).toFixed(3)})`;
          actx.lineWidth = DPR;
          actx.stroke();
          actx.beginPath();
          actx.arc(x - m.r * DPR, y - m.r * DPR, m.r * 0.45 * DPR, 0, Math.PI * 2);
          actx.fillStyle = `rgba(255,255,255,${(m.alpha * 0.7 * twinkle).toFixed(3)})`;
          actx.fill();
        } else {
          actx.beginPath();
          actx.arc(x, y, m.r * DPR, 0, Math.PI * 2);
          actx.fillStyle = `rgba(${m.color},${(m.alpha * twinkle).toFixed(3)})`;
          actx.fill();
          actx.beginPath();
          actx.arc(x, y, m.r * 2.6 * DPR, 0, Math.PI * 2);
          actx.fillStyle = `rgba(${m.color},${(m.alpha * 0.13 * twinkle).toFixed(3)})`;
          actx.fill();
        }
      }
    }

    // confetti
    if (drops.length) {
      cctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      drops = drops.filter((d) => d.y < confettiCanvas.height + 24 && now < confettiUntil + 1600);
      for (const d of drops) {
        d.vy += 0.22 * DPR;              // gravitasi lembut ala tetes air
        d.vx *= 0.992;
        d.wobble += dt * 6;
        d.x += d.vx + Math.sin(d.wobble) * 0.7 * DPR;
        d.y += d.vy;
        cctx.beginPath();
        cctx.ellipse(d.x, d.y, d.r * 0.72, d.r, 0, 0, Math.PI * 2);
        cctx.fillStyle = `rgba(${d.color},${d.alpha.toFixed(3)})`;
        cctx.fill();
      }
      if (!drops.length) cctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    }
  }
  raf = requestAnimationFrame(frame);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  });
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { fit(ambient); fit(confettiCanvas); seedMotes(); }, 160);
  });

  /* ---------------- shake + flash surge ---------------- */
  let lastShake = 0;
  function surgeFx() {
    const now = performance.now();
    if (reduced || now - lastShake < 900) return;
    lastShake = now;
    const app = document.getElementById('app');
    if (app) {
      app.classList.remove('fx-shake');
      void app.offsetWidth;              // restart animasi
      app.classList.add('fx-shake');
      app.addEventListener('animationend', () => app.classList.remove('fx-shake'), { once: true });
    }
    flash.classList.remove('fx-flash-on');
    void flash.offsetWidth;
    flash.classList.add('fx-flash-on');
  }

  /* ---------------- ribbon fitur di layar judul ---------------- */
  const RIBBON_TEXT = '70 KARTU • MONSOON SEASON • DECK BUILDER • LADDER 10 RIVAL • DAILY • VERSUS';
  function mountRibbon(app) {
    // .title-strip hanya ada di layar judul (Campaign/Album juga punya
    // .logo + .tagline, ribbon tidak boleh ikut muncul di sana).
    const anchor = app.querySelector('.title-strip');
    if (!anchor) return false;
    if (app.querySelector('.fx-ribbon')) return true;      // sudah terpasang
    const ribbon = document.createElement('div');
    ribbon.className = 'fx-ribbon';
    ribbon.setAttribute('role', 'note');
    ribbon.setAttribute('aria-label', 'Fitur: 70 kartu, monsoon season, deck builder, ladder 10 rival, daily, versus');
    ribbon.textContent = RIBBON_TEXT;
    anchor.insertAdjacentElement('afterend', ribbon);      // in-flow: tidak menutupi tombol
    return true;
  }

  /* ---------------- deteksi layar & momen game ---------------- */
  const state = { title: false, battle: false, celebrated: false, surgeCount: 0, handCount: 0 };

  function deal(cards) {
    if (reduced) return;
    cards.forEach((card, i) => {
      card.style.animationDelay = `${Math.min(i, 9) * 45}ms`;
      card.classList.add('fx-deal');
      card.addEventListener('animationend', () => {
        card.classList.remove('fx-deal');
        card.style.animationDelay = '';
      }, { once: true });
    });
  }

  function scan() {
    const app = document.getElementById('app');
    if (!app) return;
    try {
      // Layar judul: ribbon + elemen naik bergantian (sekali per kemunculan)
      const onTitle = !!app.querySelector('.title-strip');
      if (onTitle) mountRibbon(app);
      if (onTitle && !state.title && !reduced) {
        app.querySelectorAll('.hero-card, .mode-card').forEach((el, i) => {
          el.style.animationDelay = `${Math.min(i, 10) * 40}ms`;
          el.classList.add('fx-rise');
          el.addEventListener('animationend', () => {
            el.classList.remove('fx-rise');
            el.style.animationDelay = '';
          }, { once: true });
        });
      }
      state.title = onTitle;

      // Battle: deal saat masuk; kartu baru (draw) ikut meluncur
      const onBattle = !!app.querySelector('.battle, .lanes, .hand');
      const hand = app.querySelectorAll('.hand .game-card');
      if (onBattle && !state.battle) {
        deal([...hand]);
        state.surgeCount = app.querySelectorAll('.surge-chip:not(.foe-surge)').length;
      } else if (onBattle && hand.length > state.handCount && state.handCount > 0) {
        deal([...hand].slice(state.handCount));
      }
      state.battle = onBattle;
      state.handCount = hand.length;

      // Surge milik pemain bertambah → shake halus + kilat emas
      const surge = app.querySelectorAll('.surge-chip:not(.foe-surge)').length;
      if (onBattle && surge > state.surgeCount) surgeFx();
      state.surgeCount = surge;

      // Kemenangan: .end-title.win atau teks VICTORY/MENANG (sekali per layar akhir)
      const endTitle = app.querySelector('.end-title');
      const won = !!app.querySelector('.end-title.win, .victory') ||
        (!!endTitle && /VICTORY|MENANG/i.test(endTitle.textContent || ''));
      if (won && !state.celebrated) { state.celebrated = true; burstConfetti(); }
      if (!endTitle) state.celebrated = false;
    } catch (err) {
      /* fallback aman: polish tidak boleh mengganggu game */
    }
  }

  let scanQueued = false;
  function queueScan() {
    if (scanQueued) return;
    scanQueued = true;
    requestAnimationFrame(() => { scanQueued = false; scan(); });
  }
  const appRoot = document.getElementById('app');
  if (appRoot && window.MutationObserver) {
    new MutationObserver(queueScan).observe(appRoot, { childList: true, subtree: true });
  }
  queueScan();

  /* Event custom opsional dari engine/app di masa depan */
  window.addEventListener('arus:victory', burstConfetti);
  window.addEventListener('arus:surge', surgeFx);

  /* API kecil untuk debugging manual di console */
  window.ARUS_FX = { confetti: burstConfetti, surge: surgeFx, rescan: scan };
})();
