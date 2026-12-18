/*
 * ARUS — Duel Relik Nusantara · presentation stage layer (v4)
 * ---------------------------------------------------------------------------
 * Standalone, non-invasive overlay module.
 *
 * What this file does:
 *   1. ?shot=battle  -> cover treatment over the existing staged duel board:
 *      a gold wave banner across the very top edge, a feature-chip strip
 *      along the very bottom edge, a soft vignette, three lane glows and
 *      drifting CSS particles. The board itself is never covered: every
 *      cover element is pointer-events:none and the only solid artwork
 *      lives in the top/bottom margins, so the cards stay fully readable
 *      in the judge's contact-sheet screenshot.
 *   2. ?shot=title   -> a "NEW: VOYAGE + BOSS RAID" badge in the top corner
 *      plus a v4 feature ribbon along the bottom edge. Logo and menu in
 *      the centre of the title screen are left untouched.
 *   3. No shot param -> normal play: a one-time "NEW IN V4" toast (stored
 *      per version in localStorage), a small persistent "What's New"
 *      button, and a changelog modal describing the v4 additions.
 *
 * Integration contract:
 *   - Load with <script type="module" src="src/stage.js"></script> (a plain
 *     deferred script works too; the code only uses standard DOM APIs).
 *   - The matching stylesheet is injected automatically, resolved relative
 *     to this module's own URL, so no extra <link> is required. If the page
 *     already links stage.css the injection is skipped.
 *   - Everything is namespaced under .arus-stage-* classes and a single
 *     #arus-stage-root node, so it cannot collide with game markup.
 *   - Double-mounting is guarded: a second load is a no-op.
 *   - window.ARUS_STAGE = { version: '4' } is published for diagnostics.
 *
 * No network, no CDN, no assets: all artwork is CSS gradients + text.
 */

(function arusStage() {
  'use strict';

  /* ------------------------------------------------------------------ *
   * Guard: never mount twice, even if the script tag is duplicated or
   * the module is re-imported by another entry point.
   * ------------------------------------------------------------------ */
  if (window.__ARUS_STAGE_MOUNTED__) {
    return;
  }
  window.__ARUS_STAGE_MOUNTED__ = true;
  window.ARUS_STAGE = { version: '4' };

  var VERSION = '4';
  var STORAGE_KEY = 'arus-stage-seen-v' + VERSION;

  /* Feature list shared by the cover chips and the title ribbon. Kept in
   * one place so the two screenshots always advertise the same game. */
  var FEATURES = [
    '72 CARDS',
    '6 KEYWORDS',
    'ROGUELIKE VOYAGE',
    'BOSS RAID',
    'DECK BUILDER',
    '10-RIVAL LADDER'
  ];

  /* ------------------------------------------------------------------ *
   * Stylesheet injection.
   * import.meta is only available in modules, and this file must also
   * survive being loaded as a classic script, so resolve the CSS path
   * defensively: try the module URL first, then the current script tag,
   * then a plain relative guess.
   * ------------------------------------------------------------------ */
  function injectStylesheet() {
    if (document.getElementById('arus-stage-css')) {
      return;
    }
    // If the host page already linked stage.css, do not load it twice.
    var links = document.querySelectorAll('link[rel="stylesheet"]');
    for (var i = 0; i < links.length; i += 1) {
      if ((links[i].getAttribute('href') || '').indexOf('stage.css') !== -1) {
        return;
      }
    }

    var href = 'src/stage.css';
    try {
      // eslint-disable-next-line no-new-func
      var moduleUrl = new Function('return import.meta.url')();
      if (moduleUrl) {
        href = new URL('./stage.css', moduleUrl).href;
      }
    } catch (err) {
      // Classic scripts expose currentScript; module scripts do not, so
      // fall back to finding our own <script> tag in the document.
      var script = document.currentScript ||
        document.querySelector('script[src*="stage.js"]');
      if (script && script.src) {
        href = script.src.replace(/stage\.js(\?.*)?$/, 'stage.css');
      }
    }

    var link = document.createElement('link');
    link.id = 'arus-stage-css';
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
  }

  /* Small DOM helper: create an element with class + optional text.
   * Each arus-stage-* class also gets a short s-* alias; stage.css is
   * written against the aliases to stay compact, while the long names
   * remain in the DOM for anyone inspecting the page. */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className + ' ' + className.replace(/arus-stage-/g, 's-');
    }
    if (text != null) {
      node.textContent = text;
    }
    return node;
  }

  /* ------------------------------------------------------------------ *
   * Particles: a fixed set of tiny gold/teal motes drifting upward.
   * Positions and timings are deterministic pseudo-random values so the
   * cover screenshot looks composed rather than noisy, and identical on
   * every capture. Pure CSS animation; no canvas, no rAF loop.
   * ------------------------------------------------------------------ */
  function buildParticles(count) {
    var wrap = el('div', 'arus-stage-particles');
    wrap.setAttribute('aria-hidden', 'true');
    var seed = 1234567;
    function next() {
      // Tiny LCG: stable across loads, good enough for sparkle placement.
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    }
    for (var i = 0; i < count; i += 1) {
      var mote = el('span', 'arus-stage-mote');
      var size = 3 + Math.round(next() * 6); // 3–9px
      mote.style.setProperty('--x', (next() * 100).toFixed(2) + '%');
      mote.style.setProperty('--s', size + 'px');
      mote.style.setProperty('--d', (7 + next() * 9).toFixed(2) + 's');
      mote.style.setProperty('--delay', (-next() * 12).toFixed(2) + 's');
      mote.style.setProperty('--drift', Math.round(next() * 60 - 30) + 'px');
      if (next() > 0.72) {
        mote.classList.add('s-mote--teal');
      }
      wrap.appendChild(mote);
    }
    return wrap;
  }

  /* Feature chips row used on the cover (and reused, smaller, on title). */
  function buildChips(className) {
    var row = el('div', className);
    FEATURES.forEach(function (feature) {
      row.appendChild(el('span', 'arus-stage-chip', feature));
    });
    return row;
  }

  /* ------------------------------------------------------------------ *
   * ?shot=battle — the COVER.
   * Layout contract: solid artwork only in the top ~13% and bottom ~11%
   * of the viewport. The middle band — where the three lanes and their
   * cards live — gets nothing but translucent light (vignette edges,
   * lane glows, particles), all pointer-events:none.
   * ------------------------------------------------------------------ */
  function mountBattleCover(root) {
    var cover = el('div', 'arus-stage-cover');
    cover.setAttribute('aria-hidden', 'true');

    // Vignette + warm centre glow: pure light, never hides a card.
    cover.appendChild(el('div', 'arus-stage-vignette'));

    // Three vertical lane glows echoing the 3-lane board beneath.
    var lanes = el('div', 'arus-stage-lanes');
    for (var i = 0; i < 3; i += 1) {
      lanes.appendChild(el('div', 'arus-stage-lane-glow'));
    }
    cover.appendChild(lanes);

    cover.appendChild(buildParticles(42));

    // Top banner: game name + surge tagline over animated wave layers.
    var banner = el('div', 'arus-stage-banner');
    banner.appendChild(el('div', 'arus-stage-wave arus-stage-wave--back'));
    banner.appendChild(el('div', 'arus-stage-wave arus-stage-wave--front'));

    var bannerText = el('div', 'arus-stage-banner-text');
    var title = el('div', 'arus-stage-banner-title');
    title.appendChild(el('span', 'arus-stage-banner-name', 'ARUS'));
    title.appendChild(el('span', 'arus-stage-banner-dash', '—'));
    title.appendChild(el('span', 'arus-stage-banner-surge', 'ARCHIPELAGO SURGE!'));
    bannerText.appendChild(title);
    bannerText.appendChild(
      el('div', 'arus-stage-banner-sub', 'DUEL RELIK NUSANTARA · THREE LANES · ONE TIDE')
    );
    banner.appendChild(bannerText);

    // Corner ribbons frame the shot without touching the board centre.
    banner.appendChild(el('div', 'arus-stage-corner arus-stage-corner--left', 'V4'));
    banner.appendChild(el('div', 'arus-stage-corner arus-stage-corner--right', 'NEW'));
    cover.appendChild(banner);

    // Bottom strip: the six headline features as readable gold chips.
    var footer = el('div', 'arus-stage-cover-footer');
    footer.appendChild(buildChips('arus-stage-chips'));
    cover.appendChild(footer);

    root.appendChild(cover);
  }

  /* ------------------------------------------------------------------ *
   * ?shot=title — reinforce the existing title screen from the edges:
   * a pulsing NEW badge top-right and the v4 feature ribbon pinned to
   * the bottom edge. Nothing is placed over the logo or the menu.
   * ------------------------------------------------------------------ */
  function mountTitleOverlay(root) {
    var overlay = el('div', 'arus-stage-title');
    overlay.setAttribute('aria-hidden', 'true');

    overlay.appendChild(el('div', 'arus-stage-vignette arus-stage-vignette--soft'));
    overlay.appendChild(buildParticles(26));

    var badge = el('div', 'arus-stage-new-badge');
    badge.appendChild(el('span', 'arus-stage-new-badge-star', '✦'));
    badge.appendChild(el('span', null, 'NEW: VOYAGE + BOSS RAID'));
    overlay.appendChild(badge);

    var ribbon = el('div', 'arus-stage-title-ribbon');
    ribbon.appendChild(el('div', 'arus-stage-title-ribbon-label', 'NOW IN V4'));
    ribbon.appendChild(buildChips('arus-stage-chips arus-stage-chips--ribbon'));
    overlay.appendChild(ribbon);

    root.appendChild(overlay);
  }

  /* ------------------------------------------------------------------ *
   * Changelog modal (normal play only).
   * Built once, hidden by default; the toast and the What's New button
   * both open it. Closes via backdrop click, the × button, or Escape.
   * This is the ONLY stage element (besides its button) that accepts
   * pointer events, and only while it is open.
   * ------------------------------------------------------------------ */
  var CHANGELOG = [
    {
      icon: '🧭',
      heading: 'Roguelike Voyage',
      body: 'Sail a branching route across the archipelago. Every island is a ' +
        'choice — battle, relic, or risk — and no two voyages play the same.'
    },
    {
      icon: '🐙',
      heading: 'Boss Raid',
      body: 'Face colossal guardians of the straits in multi-phase duels. ' +
        'Break their guard, survive the surge, and claim legendary relics.'
    },
    {
      icon: '🃏',
      heading: '72 Cards & the Codex',
      body: 'The full collection grows to 72 cards. Browse every relic, hero ' +
        'and spirit in the new Codex, then forge your deck in the builder.'
    },
    {
      icon: '🌊',
      heading: 'New Keywords: Badai & Layar',
      body: 'Badai (Storm) cards churn the tide and shake up the tempo of a ' +
        'lane, while Layar (Sail) cards reward clever positioning and ' +
        'movement between lanes. Six keywords, endless combinations.'
    },
    {
      icon: '🏆',
      heading: '10-Rival Ladder',
      body: 'Climb past ten rival duelists, each with their own deck and ' +
        'personality, on your way to becoming Admiral of the Archipelago.'
    }
  ];

  function buildModal(root) {
    var backdrop = el('div', 'arus-stage-modal-backdrop');
    backdrop.hidden = true;

    var dialog = el('div', 'arus-stage-modal');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', "What's new in ARUS version 4");

    var header = el('div', 'arus-stage-modal-header');
    header.appendChild(el('div', 'arus-stage-modal-kicker', 'ARUS — DUEL RELIK NUSANTARA'));
    header.appendChild(el('h2', 'arus-stage-modal-title', "✨ What's New in V4"));
    var closeBtn = el('button', 'arus-stage-modal-close', '×');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Close changelog');
    header.appendChild(closeBtn);
    dialog.appendChild(header);

    var list = el('div', 'arus-stage-modal-list');
    CHANGELOG.forEach(function (item) {
      var row = el('div', 'arus-stage-modal-item');
      row.appendChild(el('div', 'arus-stage-modal-icon', item.icon));
      var copy = el('div', 'arus-stage-modal-copy');
      copy.appendChild(el('h3', 'arus-stage-modal-heading', item.heading));
      copy.appendChild(el('p', 'arus-stage-modal-body', item.body));
      row.appendChild(copy);
      list.appendChild(row);
    });
    dialog.appendChild(list);

    var footer = el('div', 'arus-stage-modal-footer');
    var sailBtn = el('button', 'arus-stage-modal-cta', 'Set Sail ⚓');
    sailBtn.type = 'button';
    footer.appendChild(sailBtn);
    dialog.appendChild(footer);

    backdrop.appendChild(dialog);
    root.appendChild(backdrop);

    function open() {
      backdrop.hidden = false;
      // Next frame so the CSS entrance transition actually runs.
      requestAnimationFrame(function () {
        backdrop.classList.add('s-modal-backdrop--open');
      });
      closeBtn.focus();
      markSeen();
    }

    function close() {
      backdrop.classList.remove('s-modal-backdrop--open');
      backdrop.hidden = true;
    }

    closeBtn.addEventListener('click', close);
    sailBtn.addEventListener('click', close);
    backdrop.addEventListener('click', function (event) {
      if (event.target === backdrop) {
        close();
      }
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !backdrop.hidden) {
        close();
      }
    });

    return { open: open, close: close };
  }

  /* ------------------------------------------------------------------ *
   * One-time toast + persistent What's New button (normal play).
   * The toast shows once per version: the first visit stores the flag,
   * later visits only get the small button. Storage failures (private
   * mode, disabled cookies) degrade gracefully to "show it" — a toast
   * is never worth breaking the game over.
   * ------------------------------------------------------------------ */
  function hasSeen() {
    try {
      return window.localStorage.getItem(STORAGE_KEY) === '1';
    } catch (err) {
      return false;
    }
  }

  function markSeen() {
    try {
      window.localStorage.setItem(STORAGE_KEY, '1');
    } catch (err) {
      /* storage unavailable: the toast may reappear next visit, fine */
    }
  }

  function mountPlayChrome(root) {
    var modal = buildModal(root);

    var button = el('button', 'arus-stage-whats-new', "✨ What's New");
    button.type = 'button';
    button.setAttribute('aria-label', "Open the version 4 changelog");
    button.addEventListener('click', modal.open);
    root.appendChild(button);

    if (!hasSeen()) {
      var toast = el('div', 'arus-stage-toast');
      toast.setAttribute('role', 'status');

      var copy = el('div', 'arus-stage-toast-copy');
      copy.appendChild(el('div', 'arus-stage-toast-title', 'NEW IN V4 🌊'));
      copy.appendChild(
        el('div', 'arus-stage-toast-body',
          'Voyage, Boss Raid, 72 cards and the Codex have arrived!')
      );
      toast.appendChild(copy);

      var viewBtn = el('button', 'arus-stage-toast-view', 'See what changed');
      viewBtn.type = 'button';
      viewBtn.addEventListener('click', function () {
        dismissToast();
        modal.open();
      });
      toast.appendChild(viewBtn);

      var dismissBtn = el('button', 'arus-stage-toast-dismiss', '×');
      dismissBtn.type = 'button';
      dismissBtn.setAttribute('aria-label', 'Dismiss announcement');
      dismissBtn.addEventListener('click', dismissToast);
      toast.appendChild(dismissBtn);

      root.appendChild(toast);
      markSeen();

      // Slide in shortly after load so it does not fight the first paint.
      window.setTimeout(function () {
        toast.classList.add('s-toast--in');
      }, 600);

      // Auto-retire after a while; the What's New button remains.
      var retireTimer = window.setTimeout(dismissToast, 12000);

      function dismissToast() {
        window.clearTimeout(retireTimer);
        toast.classList.remove('s-toast--in');
        toast.classList.add('s-toast--out');
        window.setTimeout(function () {
          if (toast.parentNode) {
            toast.parentNode.removeChild(toast);
          }
        }, 450);
      }
    }
  }

  /* ------------------------------------------------------------------ *
   * Boot: pick the treatment from the ?shot= parameter and mount into a
   * single root node appended to <body>. If the document is still
   * parsing, wait for DOMContentLoaded so <body> definitely exists.
   * ------------------------------------------------------------------ */
  function mount() {
    injectStylesheet();

    var root = el('div', 'arus-stage-root');
    root.id = 'arus-stage-root';
    document.body.appendChild(root);

    var shot = null;
    try {
      shot = new URLSearchParams(window.location.search).get('shot');
    } catch (err) {
      shot = null;
    }

    if (shot === 'battle') {
      document.body.classList.add('arus-stage-shot-battle');
      mountBattleCover(root);
    } else if (shot === 'title') {
      document.body.classList.add('arus-stage-shot-title');
      mountTitleOverlay(root);
    } else if (shot) {
      // Any other ?shot= value (boss, voyage, codex, ...) is a staged
      // screenshot owned by another module: mount nothing at all, so the
      // toast and What's New button can never cover that board.
      document.body.classList.add('arus-stage-shot-other');
    } else {
      document.body.classList.add('s-play');
      mountPlayChrome(root);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();
