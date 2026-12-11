/* ============================================================
   scribbl landing page script
   - plays the loader once per browser session
   - "Replay loader" runs it again
   - nav scroll state, mobile drawer, scroll reveals
   ============================================================ */
(function () {
  'use strict';

  var STORAGE_KEY = 'scribbl:loaderSeen';
  var loader = document.getElementById('loader');
  var paper = document.getElementById('paper');
  var fill = document.getElementById('loaderFill');
  var label = document.getElementById('loaderLabel');
  var nav = document.getElementById('siteNav');
  var burger = document.getElementById('burger');
  var drawer = document.getElementById('drawer');

  // Timings for the loader, in ms.
  var TIMING = { wipeStart: 500, wipeLength: 2000, play: 600, remove: 1100 };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var timers = [];
  var runToken = 0;

  function later(fn, ms) {
    timers.push(window.setTimeout(fn, ms));
  }

  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  function seen() {
    try { return window.sessionStorage.getItem(STORAGE_KEY) === '1'; } catch (e) { return false; }
  }

  function markSeen() {
    try { window.sessionStorage.setItem(STORAGE_KEY, '1'); } catch (e) { /* private mode */ }
  }

  function forgetSeen() {
    try { window.sessionStorage.removeItem(STORAGE_KEY); } catch (e) { /* private mode */ }
  }

  /* ---- Entrance ------------------------------------------------ */
  function playEntrance() {
    document.body.classList.add('ready');
    document.dispatchEvent(new CustomEvent('loaderDone'));
  }
  window.playEntrance = playEntrance;

  /* ---- Loader -------------------------------------------------- */
  function resetLoader() {
    clearTimers();
    runToken += 1;
    loader.className = 'loader';
    loader.style.display = '';
    paper.style.animation = '';
    fill.style.width = '0%';
    label.textContent = 'writing your page 0%';
    void loader.offsetWidth;
  }

  function runProgress() {
    var token = runToken;
    var start = window.performance.now();
    function step(now) {
      if (token !== runToken) return;
      var p = Math.max(0, Math.min(1, (now - start - TIMING.wipeStart) / TIMING.wipeLength));
      fill.style.width = Math.round(p * 100) + '%';
      label.textContent = 'writing your page ' + Math.round(p * 100) + '%';
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function runLoader() {
    resetLoader();

    if (reduced.matches) {
      loader.style.display = 'none';
      document.body.classList.remove('loading');
      playEntrance();
      markSeen();
      return;
    }

    document.body.classList.add('loading');
    document.body.classList.remove('ready');
    void document.body.offsetWidth;
    runProgress();

    later(function () {
      var mode = Math.random() < 0.5 ? 'lift' : 'crush';
      loader.classList.add(mode);
      paper.classList.add(mode);
    }, TIMING.wipeStart + TIMING.wipeLength);

    later(playEntrance, TIMING.wipeStart + TIMING.wipeLength + TIMING.play);

    later(function () {
      loader.style.display = 'none';
      document.body.classList.remove('loading');
      markSeen();
    }, TIMING.wipeStart + TIMING.wipeLength + TIMING.remove);
  }

  /* ---- Nav ----------------------------------------------------- */
  function onScroll() {
    nav.classList.toggle('scrolled', window.scrollY > 10);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  function setDrawer(open) {
    drawer.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  burger.addEventListener('click', function () { setDrawer(!drawer.classList.contains('open')); });
  drawer.addEventListener('click', function (event) {
    if (event.target.closest('a')) setDrawer(false);
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && drawer.classList.contains('open')) {
      setDrawer(false);
      burger.focus();
    }
  });
  window.addEventListener('resize', function () {
    if (window.innerWidth > 768) setDrawer(false);
  });

  /* ---- Reveals ------------------------------------------------- */
  var items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window) || reduced.matches) {
    items.forEach(function (el) { el.classList.add('in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    items.forEach(function (el) { io.observe(el); });
  }

  /* ---- Replay -------------------------------------------------- */
  var replay = document.getElementById('replayLoader');
  if (replay) {
    replay.addEventListener('click', function () {
      forgetSeen();
      window.scrollTo({ top: 0, behavior: 'auto' });
      runLoader();
    });
  }

  /* ---- Start --------------------------------------------------- */
  if (seen()) {
    if (loader) loader.style.display = 'none';
    document.body.classList.remove('loading');
    playEntrance();
  } else {
    runLoader();
  }
})();
