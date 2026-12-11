/* ============================================================
   scribbl landing page script
   - plays the loader once per browser session
     (?loader=crush or ?loader=lift forces one exit, for testing)
   - "Replay loader" runs it again
   - nav scroll state, mobile drawer, scroll reveals
   ============================================================ */
(function () {
  'use strict';

  var STORAGE_KEY = 'scribbl:loaderSeen';
  var loader = document.getElementById('loader');
  var pad = document.getElementById('pad');
  var paper = document.getElementById('paper');
  var toss = document.getElementById('toss');
  var pen = document.getElementById('pen');
  var creases = document.getElementById('creases');
  var nextSheet = document.getElementById('nextSheet');
  var svg = document.getElementById('scribblSvg');
  var fill = document.getElementById('loaderFill');
  var label = document.getElementById('loaderLabel');
  var nav = document.getElementById('siteNav');
  var burger = document.getElementById('burger');
  var drawer = document.getElementById('drawer');

  // Timings in ms.
  var TIMING = { start: 650, write: 2100, hop: 110, settle: 260 };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var runToken = 0;
  var running = [];   // Web Animations to cancel on replay
  var timers = [];

  function later(fn, ms) { timers.push(window.setTimeout(fn, ms)); }

  function seen() {
    try { return window.sessionStorage.getItem(STORAGE_KEY) === '1'; } catch (e) { return false; }
  }
  function markSeen() {
    try { window.sessionStorage.setItem(STORAGE_KEY, '1'); } catch (e) { /* private mode */ }
  }
  function forgetSeen() {
    try { window.sessionStorage.removeItem(STORAGE_KEY); } catch (e) { /* private mode */ }
  }

  function animate(el, frames, options) {
    var a = el.animate(frames, Object.assign({ fill: 'forwards' }, options));
    running.push(a);
    return a;
  }

  function rand(min, max) { return min + Math.random() * (max - min); }

  /* ---- Entrance ------------------------------------------------ */
  function playEntrance() {
    document.body.classList.add('ready');
    document.dispatchEvent(new CustomEvent('loaderDone'));
  }
  window.playEntrance = playEntrance;

  /* ---- Loader: reset ------------------------------------------- */
  var strokes = svg ? Array.prototype.slice.call(svg.querySelectorAll('.ink')) : [];

  function resetLoader() {
    runToken += 1;
    timers.forEach(clearTimeout); timers = [];
    running.forEach(function (a) { a.cancel(); }); running = [];
    loader.className = 'loader';
    loader.style.display = '';
    loader.style.opacity = '';
    creases.innerHTML = '';
    paper.style.transformOrigin = '';
    creases.style.background = '';
    pen.style.opacity = '0';
    strokes.forEach(function (path) {
      var len = path.getTotalLength() || 1;
      path.style.strokeDasharray = len + ' ' + len;
      path.style.strokeDashoffset = String(len);
    });
    fill.style.width = '0%';
    label.textContent = 'writing your page 0%';
    void loader.offsetWidth;
  }

  /* ---- Loader: the pencil -------------------------------------- */
  // Screen position of a point on a stroke, relative to the pad.
  function padPoint(path, at) {
    var p = path.getPointAtLength(at);
    var m = path.getScreenCTM();
    var r = pad.getBoundingClientRect();
    var pt = new DOMPoint(p.x, p.y).matrixTransform(m);
    return { x: pt.x - r.left, y: pt.y - r.top };
  }

  function placePen(x, y, lift) {
    // The pencil tip sits at the bottom-centre of the element.
    // SVG elements have no offsetWidth, so read the CSS size.
    var cs = window.getComputedStyle(pen);
    var w = parseFloat(cs.width) || 30, h = parseFloat(cs.height) || 150;
    var wobble = Math.sin(x * 0.09) * 2.5;
    pen.style.transform = 'translate(' + (x - w / 2) + 'px,' + (y - h - (lift || 0)) + 'px) rotate(' + (26 + wobble) + 'deg)';
  }

  /* ---- Loader: write "scribbl" stroke by stroke ---------------- */
  function write(token, done) {
    var lengths = strokes.map(function (s) { return s.getTotalLength(); });
    var total = lengths.reduce(function (a, b) { return a + b; }, 0);
    var hops = strokes.length - 1;
    var drawTime = TIMING.write - hops * TIMING.hop;

    // Build the timeline: draw, hop, draw, hop ...
    var plan = [];
    strokes.forEach(function (path, i) {
      plan.push({ kind: 'draw', path: path, len: lengths[i], dur: Math.max(70, lengths[i] / total * drawTime) });
      if (i < hops) plan.push({ kind: 'hop', from: path, to: strokes[i + 1], dur: TIMING.hop });
    });
    var planTotal = plan.reduce(function (a, b) { return a + b.dur; }, 0);

    loader.classList.add('writing');
    var first = padPoint(strokes[0], 0);
    placePen(first.x, first.y, 26);
    animate(pen, [{ opacity: 0 }, { opacity: 1 }], { duration: 220 });

    var startAt = performance.now();
    var drawn = 0;

    function frame(now) {
      if (token !== runToken) return;
      var t = now - startAt;
      var acc = 0;
      var inkDone = 0;

      for (var i = 0; i < plan.length; i++) {
        var step = plan[i];
        var local = Math.min(1, Math.max(0, (t - acc) / step.dur));
        if (step.kind === 'draw') {
          // Ease in and out a little inside each stroke, like a hand.
          var e = local < 0.5 ? 2 * local * local : 1 - Math.pow(-2 * local + 2, 2) / 2;
          var shown = step.len * (local >= 1 ? 1 : e);
          step.path.style.strokeDashoffset = String(step.len - shown);
          inkDone += shown;
          if (local > 0 && local < 1) {
            var p = padPoint(step.path, shown);
            placePen(p.x, p.y, 0);
          }
        } else if (local > 0 && local < 1) {
          var a = padPoint(step.from, step.from.getTotalLength());
          var b = padPoint(step.to, 0);
          var k = local * local * (3 - 2 * local);
          placePen(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, Math.sin(local * Math.PI) * 16);
        }
        acc += step.dur;
      }

      var pct = Math.round(Math.min(1, inkDone / total) * 100);
      if (pct !== drawn) {
        drawn = pct;
        fill.style.width = pct + '%';
        label.textContent = 'writing your page ' + pct + '%';
      }

      if (t < planTotal) {
        requestAnimationFrame(frame);
      } else {
        fill.style.width = '100%';
        label.textContent = 'writing your page 100%';
        loader.classList.remove('writing');
        loader.classList.add('written');
        var end = padPoint(strokes[strokes.length - 1], lengths[lengths.length - 1]);
        // The pencil lifts away.
        animate(pen, [
          { transform: pen.style.transform, opacity: 1 },
          { transform: 'translate(' + (end.x + 40) + 'px,' + (end.y - 230) + 'px) rotate(38deg)', opacity: 0 }
        ], { duration: 520, easing: 'cubic-bezier(.5,0,.75,0)' });
        done();
      }
    }
    requestAnimationFrame(frame);
  }

  /* ---- Exit 1: crumple and toss --------------------------------- */
  function rectPoints(n) {
    // n points walking the rectangle edge, clockwise from the top-left.
    var pts = [];
    for (var i = 0; i < n; i++) {
      var d = (i / n) * 4;
      var side = Math.floor(d), f = d - side;
      if (side === 0) pts.push([f * 100, 0]);
      else if (side === 1) pts.push([100, f * 100]);
      else if (side === 2) pts.push([100 - f * 100, 100]);
      else pts.push([0, 100 - f * 100]);
    }
    return pts;
  }

  function ballPoints(rect, radiusPx, w, h, jag) {
    // Same points pulled onto a lumpy circle, so clip-path can tween.
    // Two slow waves give it lumps; a little jitter gives it torn edges.
    var p1 = rand(0, 6.28), p2 = rand(0, 6.28);
    return rect.map(function (p) {
      var ang = Math.atan2((p[1] - 50) * h, (p[0] - 50) * w);
      var lump = Math.sin(ang * 3 + p1) * 0.6 + Math.sin(ang * 5 + p2) * 0.4;
      var r = radiusPx * (1 + jag * lump + rand(-jag, jag) * 0.35);
      return [50 + (Math.cos(ang) * r / w) * 100, 50 + (Math.sin(ang) * r / h) * 100];
    });
  }

  function mix(a, b, k, noise) {
    return a.map(function (p, i) {
      return [p[0] + (b[i][0] - p[0]) * k + rand(-noise, noise), p[1] + (b[i][1] - p[1]) * k + rand(-noise, noise)];
    });
  }

  function poly(points) {
    return 'polygon(' + points.map(function (p) { return p[0].toFixed(2) + '% ' + p[1].toFixed(2) + '%'; }).join(',') + ')';
  }

  function drawCreases() {
    // Faceted light and shade plus a web of fold lines, different every time.
    var facets = [];
    for (var i = 0; i < 7; i++) {
      var x = rand(10, 90).toFixed(0), y = rand(10, 90).toFixed(0), a = rand(0, 360).toFixed(0);
      facets.push('conic-gradient(from ' + a + 'deg at ' + x + '% ' + y + '%, rgba(59,48,41,.16), rgba(255,255,255,0) 18%, rgba(59,48,41,.1) 31%, rgba(255,255,255,0) 52%, rgba(59,48,41,.14) 70%, rgba(255,255,255,0) 86%, rgba(59,48,41,.16))');
    }
    creases.style.background = facets.join(',');
    var lines = '';
    for (var j = 0; j < 16; j++) {
      var pts = [];
      var px = rand(0, 100), py = rand(0, 100);
      for (var k = 0; k < 4; k++) {
        pts.push(px.toFixed(1) + ',' + py.toFixed(1));
        px += rand(-30, 30); py += rand(-30, 30);
      }
      lines += '<polyline points="' + pts.join(' ') + '" />';
    }
    creases.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%">' +
      '<g fill="none" stroke="rgba(59,48,41,.35)" stroke-width=".35" vector-effect="non-scaling-stroke">' + lines + '</g></svg>';
  }

  function crush(token) {
    var w = paper.offsetWidth, h = paper.offsetHeight;
    var rect = rectPoints(32);
    var ball = ballPoints(rect, h * 0.5, w, h, 0.14);
    var tight = ballPoints(rect, h * 0.46, w, h, 0.1);
    drawCreases();

    var D = 900;
    paper.style.transformOrigin = '50% 50%';
    animate(paper, [
      { clipPath: poly(rect), transform: 'scale(1) rotate(0deg)', offset: 0 },
      { clipPath: poly(mix(rect, ball, 0.12, 1.6)), transform: 'scale(.97, .95) rotate(-2deg)', offset: 0.16 },
      { clipPath: poly(mix(rect, ball, 0.55, 3.5)), transform: 'scale(.72) rotate(6deg)', offset: 0.45 },
      { clipPath: poly(mix(rect, ball, 0.9, 2)), transform: 'scale(.46) rotate(-4deg)', offset: 0.72 },
      { clipPath: poly(tight), transform: 'scale(.34) rotate(10deg)', offset: 1 }
    ], { duration: D, easing: 'cubic-bezier(.55,.05,.4,1)' });

    animate(creases, [
      { opacity: 0 }, { opacity: 0.55, offset: 0.3 }, { opacity: 1 }
    ], { duration: D, easing: 'ease-in' });

    // Squeeze darkens the paper as folds catch the light.
    animate(paper.querySelector('.paper-face'), [
      { filter: 'brightness(1)' }, { filter: 'brightness(.93) contrast(1.05)' }
    ], { duration: D });

    // Then a little bounce and a toss, off the bottom right.
    later(function () {
      if (token !== runToken) return;
      loader.classList.add('done');
      playEntrance();
      var vw = window.innerWidth, vh = window.innerHeight;
      animate(toss, [
        { transform: 'translate(0,0) rotate(0deg)' },
        { transform: 'translate(0,' + (-0.03 * vh) + 'px) rotate(-12deg)', offset: 0.12 },
        { transform: 'translate(' + (0.24 * vw) + 'px,' + (-0.26 * vh) + 'px) rotate(160deg)', offset: 0.5 },
        { transform: 'translate(' + (0.46 * vw) + 'px,' + (0.8 * vh) + 'px) rotate(380deg)' }
      ], { duration: 900, easing: 'cubic-bezier(.3,.1,.6,1)' });
      animate(loader, [{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' })
        .onfinish = function () { finish(token); };
    }, D + 60);
  }

  /* ---- Exit 2: lift over the top, reveal the next page --------- */
  function lift(token) {
    var D = 1150;
    var P = 'perspective(1500px) ';
    animate(paper, [
      { transform: P + 'rotateX(0deg)', offset: 0 },
      { transform: P + 'rotateX(10deg) translateZ(6px)', offset: 0.14 },
      { transform: P + 'rotateX(80deg) translateY(-1%) rotateZ(-1.5deg)', offset: 0.5 },
      { transform: P + 'rotateX(150deg) translateY(-3%) rotateZ(-3deg)', offset: 0.82 },
      { transform: P + 'rotateX(178deg) translateY(-4%) rotateZ(-3deg)', offset: 1 }
    ], { duration: D, easing: 'cubic-bezier(.45,.02,.25,1)' });

    animate(paper.querySelector('.curl-shade'), [
      { opacity: 0 }, { opacity: 0.9, offset: 0.4 }, { opacity: 0, offset: 0.55 }, { opacity: 0 }
    ], { duration: D });

    // The page underneath catches the shadow of the lifting sheet.
    animate(nextSheet, [
      { filter: 'brightness(.9)' }, { filter: 'brightness(.94)', offset: 0.4 }, { filter: 'brightness(1)' }
    ], { duration: D });

    // The lifted sheet slides away over the top.
    later(function () {
      if (token !== runToken) return;
      animate(toss, [
        { transform: 'translateY(0)', opacity: 1 },
        { transform: 'translateY(-90vh)', opacity: 0 }
      ], { duration: 650, easing: 'cubic-bezier(.6,0,.8,.4)' });
    }, D * 0.78);

    // Then the next page grows into the site.
    later(function () {
      if (token !== runToken) return;
      loader.classList.add('done');
      var r = nextSheet.getBoundingClientRect();
      var s = Math.max(window.innerWidth / r.width, window.innerHeight / r.height) * 1.15;
      animate(nextSheet, [
        { transform: 'translate(2px, 4px) rotate(.4deg) scale(1)', backgroundColor: '#FFFDF8', borderRadius: '6px' },
        { transform: 'translate(0,0) rotate(0deg) scale(' + s.toFixed(2) + ')', backgroundColor: '#FAF5EE', borderRadius: '0px' }
      ], { duration: 700, easing: 'cubic-bezier(.65,0,.35,1)' });
      later(playEntrance, 380);
      animate(loader, [{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: 760 })
        .onfinish = function () { finish(token); };
    }, D + 120);
  }

  function finish(token) {
    if (token !== runToken) return;
    loader.style.display = 'none';
    document.body.classList.remove('loading');
    markSeen();
  }

  /* ---- Loader: run --------------------------------------------- */
  function runLoader() {
    resetLoader();

    if (reduced.matches || !loader.animate) {
      loader.style.display = 'none';
      document.body.classList.remove('loading');
      playEntrance();
      markSeen();
      return;
    }

    var token = runToken;
    document.body.classList.add('loading');
    document.body.classList.remove('ready');

    later(function () {
      write(token, function () {
        later(function () {
          if (token !== runToken) return;
          var mode = loader.dataset.mode || (Math.random() < 0.5 ? 'lift' : 'crush');
          loader.classList.add(mode);
          if (mode === 'crush') crush(token); else lift(token);
        }, TIMING.settle);
      });
    }, TIMING.start);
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
  var forced = /[?&]loader=(crush|lift)/.exec(window.location.search);
  if (forced) { loader.dataset.mode = forced[1]; forgetSeen(); }
  if (seen()) {
    if (loader) loader.style.display = 'none';
    document.body.classList.remove('loading');
    playEntrance();
  } else {
    runLoader();
  }
})();
