/* ARUS — fx.js · lapisan juice self-mounting (offline total, tanpa network)
 *
 * Tidak menyentuh app/engine/data: efek dipasang dari luar lewat
 * MutationObserver pada body + event custom opsional:
 *   window.dispatchEvent(new CustomEvent('arus:victory' | 'arus:surge' | 'arus:damage'))
 * Fallback aman: bila struktur DOM berubah, efek diam saja (tanpa error).
 * Hormati prefers-reduced-motion DAN setting in-game (body.reduced-motion):
 * saat aktif partikel digambar statis sekali, tanpa shake/flash/confetti.
 * Tanpa label/ribbon tambahan — presentasi dijaga ramping untuk screenshot.
 */
(() => {
  'use strict';
  if (window.__arusFxMounted) return;
  window.__arusFxMounted = true;

  const mq = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  const reducedMotion = () =>
    !!((mq && mq.matches) ||
      (document.body && document.body.classList.contains('reduced-motion')));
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
  layer('fx-atmosphere');
  layer('fx-vignette');
  const flash = layer('fx-flash');
  const confettiCanvas = layer('fx-confetti', 'canvas');

  function fit(canvas) {
    canvas.width = Math.round(window.innerWidth * DPR);
    canvas.height = Math.round(window.innerHeight * DPR);
  }
  fit(ambient); fit(confettiCanvas);

  /* ---------------- partikel ambient: plankton + gelembung halus ----------------
   * Premium = sedikit, kecil, lambat, berlapis kedalaman. Batas keras 54
   * partikel (1280x800 -> ~39) supaya tidak ramai di atas UI yang padat. */
  const actx = ambient.getContext('2d');
  const COLORS = ['127,240,212', '255,209,102', '168,230,255', '255,199,168'];
  let motes = [];
  function seedMotes() {
    const n = Math.min(54, Math.max(24,
      Math.round(window.innerWidth * window.innerHeight / 26000)));
    motes = Array.from({ length: n }, () => {
      const depth = Math.random(); // 0 jauh (kecil/redup) .. 1 dekat
      return {
        x: Math.random(), y: Math.random(),
        r: 0.7 + depth * 1.9,
        bubble: Math.random() < 0.22,
        speed: 0.006 + depth * 0.02, // fraksi layar/detik, naik perlahan
        sway: rand(0.35, 1.1), phase: rand(0, Math.PI * 2),
        color: COLORS[(Math.random() * COLORS.length) | 0],
        alpha: 0.13 + depth * 0.34,
      };
    });
  }
  seedMotes();

  function drawMotes(dt, animate) {
    const W = ambient.width, H = ambient.height;
    actx.clearRect(0, 0, W, H);
    for (const m of motes) {
      if (animate) {
        m.y -= m.speed * dt;
        m.phase += dt * m.sway;
        if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
      }
      const x = (m.x + Math.sin(m.phase) * 0.005) * W;
      const y = m.y * H;
      const twinkle = animate ? 0.78 + 0.22 * Math.sin(m.phase * 2.1) : 0.9;
      if (m.bubble) {
        actx.beginPath();
        actx.arc(x, y, m.r * 1.8 * DPR, 0, Math.PI * 2);
        actx.strokeStyle = `rgba(${m.color},${(m.alpha * 0.5 * twinkle).toFixed(3)})`;
        actx.lineWidth = DPR;
        actx.stroke();
        actx.beginPath();
        actx.arc(x - m.r * 0.9 * DPR, y - m.r * 0.9 * DPR, m.r * 0.4 * DPR, 0, Math.PI * 2);
        actx.fillStyle = `rgba(255,255,255,${(m.alpha * 0.65 * twinkle).toFixed(3)})`;
        actx.fill();
      } else {
        actx.beginPath();
        actx.arc(x, y, m.r * 2.4 * DPR, 0, Math.PI * 2);
        actx.fillStyle = `rgba(${m.color},${(m.alpha * 0.11 * twinkle).toFixed(3)})`;
        actx.fill();
        actx.beginPath();
        actx.arc(x, y, m.r * DPR, 0, Math.PI * 2);
        actx.fillStyle = `rgba(${m.color},${(m.alpha * twinkle).toFixed(3)})`;
        actx.fill();
      }
    }
  }

  /* ---------------- confetti kemenangan (dibatasi) ---------------- */
  const cctx = confettiCanvas.getContext('2d');
  const MAX_DROPS = 240;
  let drops = [];
  let confettiUntil = 0;
  function burstConfetti() {
    if (reducedMotion()) return;
    const W = confettiCanvas.width, H = confettiCanvas.height;
    for (let i = 0; i < 130; i++) {
      drops.push({
        x: W * rand(0.05, 0.95),
        y: H * rand(0.94, 1.06),
        vx: rand(-2.2, 2.2) * DPR,
        vy: rand(-13, -7.5) * DPR,
        r: rand(2, 4.8) * DPR,
        rect: Math.random() < 0.4,
        rot: rand(0, Math.PI), spin: rand(-0.14, 0.14),
        color: COLORS[(Math.random() * COLORS.length) | 0],
        alpha: rand(0.55, 0.95),
        wobble: rand(0, Math.PI * 2),
      });
    }
    if (drops.length > MAX_DROPS) drops.splice(0, drops.length - MAX_DROPS);
    confettiUntil = performance.now() + 3200;
    startLoop();
  }

  function drawConfetti(now, dt) {
    const W = confettiCanvas.width, H = confettiCanvas.height;
    cctx.clearRect(0, 0, W, H);
    const fade = Math.min(1, Math.max(0, (confettiUntil + 900 - now) / 900));
    drops = drops.filter((d) => d.y < H + 24 && now < confettiUntil + 900);
    for (const d of drops) {
      d.vy += 0.2 * DPR * (dt * 60); // gravitasi lembut ala tetes air
      d.vx *= 0.992;
      d.wobble += dt * 6;
      d.rot += d.spin;
      d.x += d.vx + Math.sin(d.wobble) * 0.7 * DPR;
      d.y += d.vy * (dt * 60) * 0.6 + d.vy * 0.4;
      cctx.save();
      cctx.translate(d.x, d.y);
      cctx.rotate(d.rot);
      cctx.fillStyle = `rgba(${d.color},${(d.alpha * fade).toFixed(3)})`;
      cctx.beginPath();
      if (d.rect) cctx.rect(-d.r * 0.8, -d.r * 0.45, d.r * 1.6, d.r * 0.9);
      else cctx.ellipse(0, 0, d.r * 0.72, d.r, 0, 0, Math.PI * 2);
      cctx.fill();
      cctx.restore();
    }
    if (!drops.length) cctx.clearRect(0, 0, W, H);
  }

  /* ---------------- loop render tunggal ----------------
   * Ambient digambar ~30fps (cukup untuk gerak selambat ini); confetti 60fps.
   * Reduced-motion: satu frame statis lalu loop berhenti total. */
  let raf = 0;
  let last = performance.now();
  let lastDraw = 0;
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (reducedMotion() && !drops.length) {
      drawMotes(0, false);
      return; // loop berhenti; dihidupkan lagi saat setting berubah
    }
    if (drops.length) {
      drawMotes(dt, true);
      drawConfetti(now, dt);
      lastDraw = now;
    } else if (now - lastDraw >= 33) {
      drawMotes(dt, true);
      lastDraw = now;
    }
    raf = requestAnimationFrame(frame);
  }
  function startLoop() {
    if (raf || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stopLoop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }
  startLoop();

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else startLoop();
  });
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      fit(ambient); fit(confettiCanvas); seedMotes();
      if (reducedMotion()) drawMotes(0, false);
    }, 160);
  });

  /* ---------------- flash + shake (surge / damage) ---------------- */
  let lastSurgeFx = 0;
  let lastHitFx = 0;
  function flashOn(cls) {
    flash.classList.remove('fx-flash-on', 'fx-flash-damage');
    void flash.offsetWidth; // restart animasi
    flash.classList.add(cls);
  }
  function surgeFx() {
    const now = performance.now();
    if (reducedMotion() || now - lastSurgeFx < 900) return;
    lastSurgeFx = now;
    const app = document.getElementById('app');
    if (app) {
      app.classList.remove('fx-shake');
      void app.offsetWidth;
      app.classList.add('fx-shake');
      app.addEventListener('animationend',
        () => app.classList.remove('fx-shake'), { once: true });
      app.querySelectorAll('.surge-chip:not(.foe-surge)').forEach((chip) => {
        chip.classList.remove('fx-chip-pop');
        void chip.offsetWidth;
        chip.classList.add('fx-chip-pop');
        chip.addEventListener('animationend',
          () => chip.classList.remove('fx-chip-pop'), { once: true });
      });
    }
    flashOn('fx-flash-on');
  }
  function hitFx(bars) {
    const now = performance.now();
    if (reducedMotion() || now - lastHitFx < 650) return;
    lastHitFx = now;
    (bars || []).forEach((bar) => {
      bar.classList.remove('fx-hit');
      void bar.offsetWidth;
      bar.classList.add('fx-hit');
      bar.addEventListener('animationend',
        () => bar.classList.remove('fx-hit'), { once: true });
    });
    flashOn('fx-flash-damage');
  }

  /* ---------------- deteksi layar & momen game ---------------- */
  const HAND_SEL = '.hand .game-card, .voy-hand .voy-card, .mon-hand .mon-card';
  const MINI_SEL = '#app .lane-cards .mini-card, .mon-lane-cards .mon-mini';
  const state = {
    title: false, battle: false, celebrated: false,
    surgeCount: 0, handCount: 0, miniCount: 0, damageSig: null,
  };

  function animateIn(cards, cls, staggerMs) {
    if (reducedMotion()) return;
    cards.slice(0, 10).forEach((card, i) => {
      card.style.animationDelay = `${i * staggerMs}ms`;
      card.classList.add(cls);
      card.addEventListener('animationend', () => {
        card.classList.remove(cls);
        card.style.animationDelay = '';
      }, { once: true });
    });
  }

  function scan() {
    const app = document.getElementById('app');
    if (!app) return;
    try {
      // Layar judul: elemen naik bergantian (sekali per kemunculan)
      const onTitle = !!app.querySelector('.title-strip');
      if (onTitle && !state.title) {
        animateIn([...app.querySelectorAll('.hero-card, .mode-card')], 'fx-rise', 40);
      }
      state.title = onTitle;

      // Battle (semua mode): deal saat masuk, kartu draw ikut meluncur,
      // kartu yang baru dimainkan ke lane pop halus.
      const hand = [...document.querySelectorAll(HAND_SEL)];
      const minis = [...document.querySelectorAll(MINI_SEL)];
      const onBattle = hand.length > 0 ||
        !!app.querySelector('.battle, .lanes');
      if (onBattle && !state.battle) {
        animateIn(hand, 'fx-deal', 55);
        state.surgeCount = app.querySelectorAll('.surge-chip:not(.foe-surge)').length;
        state.damageSig = null; // damage di frame pertama bukan event baru
      } else if (onBattle) {
        if (hand.length > state.handCount && state.handCount > 0) {
          animateIn(hand.slice(state.handCount), 'fx-deal', 55);
        }
        if (minis.length > state.miniCount && state.miniCount > 0) {
          animateIn(minis.slice(state.miniCount), 'fx-play', 0);
        }
      }
      state.battle = onBattle;
      state.handCount = hand.length;
      state.miniCount = minis.length;

      // Surge milik pemain bertambah -> glow + shake halus
      const surge = app.querySelectorAll('.surge-chip:not(.foe-surge)').length;
      if (onBattle && surge > state.surgeCount) surgeFx();
      state.surgeCount = surge;

      // Damage baru: signature dari bar yang menampilkan damage-float
      // (termasuk teks HP, jadi damage bernilai sama tetap terdeteksi).
      const hitBars = [...app.querySelectorAll('.fighter-bar')]
        .filter((bar) => bar.querySelector('.damage-float'));
      const sig = hitBars.map((bar) => bar.textContent.replace(/\s+/g, ' ')).join('|');
      if (onBattle && state.damageSig !== null && sig && sig !== state.damageSig) {
        hitFx(hitBars);
      }
      state.damageSig = sig;

      // Kemenangan: sekali per layar akhir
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
  let observer = null;
  if (window.MutationObserver && document.body) {
    observer = new MutationObserver(queueScan);
    // body (bukan hanya #app): Voyage/Monsoon render di root sendiri.
    // Hanya childList -> class fx yang kami tambah tidak memicu loop.
    observer.observe(document.body, { childList: true, subtree: true });
  }
  // Setting reduced-motion in-game bisa berubah kapan pun.
  function onReducedChange() {
    if (reducedMotion()) {
      drops = [];
      cctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      stopLoop();
      drawMotes(0, false);
    } else {
      startLoop();
    }
  }
  let bodyObserver = null;
  if (window.MutationObserver && document.body) {
    bodyObserver = new MutationObserver(onReducedChange);
    bodyObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
  if (mq && mq.addEventListener) mq.addEventListener('change', onReducedChange);
  queueScan();

  /* Event custom opsional dari engine/app di masa depan */
  window.addEventListener('arus:victory', burstConfetti);
  window.addEventListener('arus:surge', surgeFx);
  window.addEventListener('arus:damage', () => hitFx([]));

  window.addEventListener('pagehide', () => {
    stopLoop();
    clearTimeout(resizeTimer);
    if (observer) observer.disconnect();
    if (bodyObserver) bodyObserver.disconnect();
  }, { once: true });

  /* API kecil untuk debugging manual di console */
  window.ARUS_FX = { confetti: burstConfetti, surge: surgeFx, hit: () => hitFx([]), rescan: scan };
})();
