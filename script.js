/* Om Visuals — script.js
   No dependencies. Every feature fails safe: if anything here breaks, the page stays fully readable.
   Loaded with `defer`, so the DOM is ready. The theme and .js flag are already set inline in <head>. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Theme toggle ---------- */
  var toggle = document.getElementById('theme-toggle');
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  var THEME_COLORS = { dark: '#101312', light: '#f4f6f3' };

  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    if (themeMeta) themeMeta.setAttribute('content', THEME_COLORS[t]);
    if (toggle) toggle.setAttribute('aria-pressed', String(t === 'light'));
  }
  applyTheme(root.getAttribute('data-theme') === 'light' ? 'light' : 'dark');

  if (toggle) {
    toggle.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      applyTheme(next);
      try { localStorage.setItem('theme', next); } catch (e) {}
    });
  }

  /* ---------- Nav: border once scrolled + current section ---------- */
  var nav = document.querySelector('.nav');
  function onScroll() { if (nav) nav.classList.toggle('is-scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if ('IntersectionObserver' in window) {
    var links = document.querySelectorAll('.nav-links a[href^="#"]');
    var map = {};
    links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.removeAttribute('aria-current'); });
        var a = map[e.target.id];
        if (a) a.setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(map).forEach(function (id) {
      var s = document.getElementById(id);
      if (s) spy.observe(s);
    });
  }

  /* ---------- Scroll reveal ----------
     Content is only hidden (via .reveal-on) when IntersectionObserver exists and motion is allowed.
     Anything already in view is revealed straight away, so nothing waits on a late event.
     A timeout failsafe reveals everything if the observer never fires. */
  var items = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window && !reduceMotion && items.length) {
    root.classList.add('reveal-on');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
    window.setTimeout(function () {
      items.forEach(function (el) { el.classList.add('in'); });
    }, 4000);
  }

  /* ---------- Click-to-play video (no YouTube code loads until a visitor asks for it) ---------- */
  function playVideo(tile) {
    var id = tile.getAttribute('data-yt');
    if (!id || tile.classList.contains('is-playing')) return;
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0&modestbranding=1&playsinline=1';
    f.title = tile.getAttribute('data-title') || 'Video';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    tile.classList.add('is-playing');
    tile.appendChild(f);
    tile.removeAttribute('href');       /* stops the link re-firing while playing */
    tile.setAttribute('role', 'group');
    f.focus();
  }
  document.querySelectorAll('.vid[data-yt]').forEach(function (tile) {
    tile.addEventListener('click', function (e) { e.preventDefault(); playVideo(tile); });
  });

  /* ---------- Work page: category filter ---------- */
  var chips = document.querySelectorAll('.chip[data-filter]');
  if (chips.length) {
    var groups = document.querySelectorAll('.work-group');
    var none = document.querySelector('.filter-empty');
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var f = chip.getAttribute('data-filter');
        chips.forEach(function (c) {
          var on = c === chip;
          c.classList.toggle('is-active', on);
          c.setAttribute('aria-pressed', String(on));
        });
        groups.forEach(function (g) {
          g.hidden = !(f === 'all' || g.getAttribute('data-cat') === f);
        });
        if (none) none.hidden = true;
      });
    });
  }

  /* ---------- Enquiry form: Web3Forms (sends straight to your inbox) ---------- */
  var form = document.getElementById('enquiry');
  if (form) {
    var status = form.querySelector('.form-status');
    var btn = form.querySelector('button[type="submit"]');
    var label = btn ? btn.textContent : '';

    function say(msg, bad) {
      if (!status) return;
      status.textContent = msg;
      status.style.color = bad ? '#ff8a7a' : '';
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }

      /* Spam trap: real visitors never tick this hidden box. */
      var trap = form.querySelector('input[name="botcheck"]');
      if (trap && trap.checked) return;

      if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
      say('');

      fetch(form.action, {
        method: 'POST',
        headers: { 'Accept': 'application/json' },
        body: new FormData(form)
      })
        .then(function (r) { return r.json().catch(function () { return { success: false }; }); })
        .then(function (d) {
          if (d && d.success) {
            form.reset();
            say('Thank you. Your enquiry has been sent and I will reply by email.');
          } else {
            say('Something went wrong sending the form. Please email omwaghmare664@gmail.com directly.', true);
          }
        })
        .catch(function () {
          say('Could not reach the server. Check your connection or email omwaghmare664@gmail.com directly.', true);
        })
        .then(function () {
          if (btn) { btn.disabled = false; btn.textContent = label; }
        });
    });
  }

  /* ---------- Ambient background: parallax, inertia and light response ----------
     The endless drifting is pure CSS. This only adds the pointer/touch layer on top.
     Tweak the numbers in BG below. The loop sleeps whenever everything has settled. */
  var bg = document.querySelector('.bg');
  if (bg) {
    /* Pause the CSS loops while the tab is hidden */
    document.addEventListener('visibilitychange', function () {
      bg.classList.toggle('is-paused', document.hidden);
      if (document.hidden) stop(); else if (!settled()) start();
    });
  }
  if (bg && !reduceMotion) {
    var BG = {
      strength: 1,       /* overall parallax distance multiplier (0 = off, 2 = double) */
      speedBoost: 0.7,   /* extra strength when the pointer moves fast (0 = none) */
      tint: 0.55,        /* max opacity of the warm / cool colour lean */
      arcBright: 0.3,    /* how much the white arcs brighten with movement */
      holdMs: 120,       /* pointer counts as "moving" for this long after the last move */
      fadeHalfLife: 1100,/* ms for the effect to halve once the pointer stops (higher = lingers) */
      energyHalfLife: 500/* ms for the speed boost to halve */
    };

    var layers = Array.prototype.map.call(bg.querySelectorAll('.bg-p'), function (el) {
      return {
        el: el,
        depth: parseFloat(el.getAttribute('data-depth')) || 0,   /* px of travel; sign sets direction */
        lag: parseFloat(el.getAttribute('data-lag')) || 0.05,    /* 0..1 per frame; lower = more inertia */
        rot: parseFloat(el.getAttribute('data-rot')) || 0,       /* degrees of tilt (arcs) */
        arc: el.hasAttribute('data-arc'),
        x: 0, y: 0, r: 0
      };
    });
    var warm = bg.querySelector('.bg-warm');
    var cool = bg.querySelector('.bg-cool');

    var px = 0, py = 0;            /* pointer, -1..1 */
    var sx = 0, sy = 0;            /* smoothed pointer for colour lean */
    var presence = 0;              /* 1 while moving, fades to 0 after stopping */
    var energy = 0;                /* pointer speed, 0..1 */
    var lastMove = 0, lastX = null, lastY = 0, lastT = 0;
    var raf = 0, prev = 0;

    function settled() {
      if (presence > 0.002 || energy > 0.002) return false;
      for (var i = 0; i < layers.length; i++) {
        if (Math.abs(layers[i].x) > 0.05 || Math.abs(layers[i].y) > 0.05) return false;
      }
      return Math.abs(sx) < 0.002 && Math.abs(sy) < 0.002;
    }

    function start() { if (!raf && !document.hidden) { prev = performance.now(); raf = requestAnimationFrame(frame); } }
    function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

    function frame(now) {
      raf = 0;
      var dt = Math.min(64, now - prev); prev = now;
      var k = dt / 16.67;

      if (now - lastMove > BG.holdMs) presence *= Math.pow(0.5, dt / BG.fadeHalfLife);
      else presence += (1 - presence) * Math.min(1, 0.12 * k);
      energy *= Math.pow(0.5, dt / BG.energyHalfLife);

      var amp = BG.strength * (1 + energy * BG.speedBoost);
      var gx = px * presence, gy = py * presence;

      for (var i = 0; i < layers.length; i++) {
        var L = layers[i];
        var f = 1 - Math.pow(1 - L.lag, k);
        L.x += (gx * L.depth * amp - L.x) * f;
        L.y += (gy * L.depth * amp - L.y) * f;
        L.r += (gx * L.rot * amp - L.r) * f;
        L.el.style.transform = 'translate3d(' + L.x.toFixed(2) + 'px,' + L.y.toFixed(2) + 'px,0) rotate(' + L.r.toFixed(3) + 'deg)';
        if (L.arc) {
          var lit = Math.min(1, energy * 1.2 + presence * 0.3);
          L.el.style.opacity = (1 - BG.arcBright + BG.arcBright * lit).toFixed(3);
        }
      }

      /* colour lean: right/bottom = warmer, left/top = cooler */
      var sf = 1 - Math.pow(0.96, k);
      sx += (gx - sx) * sf; sy += (gy - sy) * sf;
      var t = (sx * 0.7 + sy * 0.3);
      if (warm) warm.style.opacity = (Math.max(0, t) * BG.tint).toFixed(3);
      if (cool) cool.style.opacity = (Math.max(0, -t) * BG.tint).toFixed(3);

      if (!settled()) raf = requestAnimationFrame(frame);
    }

    function point(x, y, t) {
      px = Math.max(-1, Math.min(1, (x / window.innerWidth) * 2 - 1));
      py = Math.max(-1, Math.min(1, (y / window.innerHeight) * 2 - 1));
      if (lastX !== null && t > lastT) {
        var speed = Math.sqrt((x - lastX) * (x - lastX) + (y - lastY) * (y - lastY)) / (t - lastT); /* px per ms */
        energy += (Math.min(1, speed * 0.8) - energy) * 0.15;
      }
      lastX = x; lastY = y; lastT = t; lastMove = t;
      start();
    }

    window.addEventListener('pointermove', function (e) { point(e.clientX, e.clientY, e.timeStamp); }, { passive: true });
    window.addEventListener('pointerdown', function (e) { lastX = null; point(e.clientX, e.clientY, e.timeStamp); }, { passive: true });
    document.documentElement.addEventListener('mouseleave', function () { lastMove = 0; lastX = null; start(); });

    /* Touch: scrolling nudges the light a little, so phones still feel alive */
    var lastScroll = window.scrollY;
    window.addEventListener('scroll', function () {
      var d = window.scrollY - lastScroll; lastScroll = window.scrollY;
      if (!d) return;
      py = Math.max(-1, Math.min(1, py + d / 600));
      energy = Math.min(1, energy + Math.min(0.4, Math.abs(d) / 120));
      lastMove = performance.now();
      start();
    }, { passive: true });
  }
})();
