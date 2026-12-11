/* ============================================================
   scrapbook.js — the scrapbook studio in the editor.
   Pieces (photos, notes, labels, tape, pins, stickers) sit on a
   layer over the page. Drag to move, the corner to resize, the
   dot to turn. Positions are stored in % of the page width
   (the same units the article page uses), so what you arrange
   here is what readers see.

   renderItem() mirrors views/partials/collage-item.ejs, and
   itemRatio() mirrors src/lib/collage.js. Keep them in step.
   ============================================================ */
(function () {
  'use strict';

  var STYLES = {
    photo: ['polaroid', 'plain', 'torn'],
    tape: ['pink', 'mint', 'lilac', 'kraft', 'check', 'dots'],
    pin: ['red', 'blue', 'yellow'],
    label: ['ransom', 'tag', 'type'],
    note: ['lemon', 'blush', 'sky', 'lined'],
    sticker: ['star', 'heart', 'flower', 'button', 'sparkle', 'dice', 'vinyl', 'bow'],
  };
  var DEFAULT_WIDTH = { photo: 30, tape: 16, pin: 4.5, label: 28, note: 20, sticker: 9 };
  var MAX_ITEMS = 40;

  var items = [];
  var selectedId = null;
  var page, layer, inspector, onChange, uploader;

  /* ---- helpers ------------------------------------------------- */
  function uid() { return Math.random().toString(36).slice(2, 10); }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function round(v) { return Math.round(v * 100) / 100; }
  function rand(lo, hi) { return lo + Math.random() * (hi - lo); }
  function find(id) { return items.filter(function (it) { return it.id === id; })[0] || null; }
  function topZ() { return items.reduce(function (m, it) { return Math.max(m, it.z || 0); }, 0); }
  function changed() { if (onChange) onChange(items.slice()); }

  function itemRatio(item) {
    switch (item.kind) {
      case 'photo': return item.style === 'polaroid' ? (item.a || 1) * 0.88 + 0.3 : (item.a || 1);
      case 'tape': return 0.3;
      case 'pin': return 1.25;
      case 'label': return 0.34;
      case 'note': return 0.9;
      default: return 1;
    }
  }

  function pageHeight() {
    var bottom = 0;
    items.forEach(function (it) { bottom = Math.max(bottom, it.y + it.w * itemRatio(it)); });
    return bottom ? Math.ceil(bottom + 4) : 0;
  }

  function pxPerUnit() { return page.getBoundingClientRect().width / 100; }

  /* ---- rendering ------------------------------------------------ */
  function applyGeometry(el, it) {
    el.style.left = it.x + 'cqw';
    el.style.top = it.y + 'cqw';
    el.style.width = it.w + 'cqw';
    el.style.setProperty('--r', it.r + 'deg');
    el.style.zIndex = String(it.z);
    if (it.kind === 'photo') el.style.setProperty('--a', String(it.a || 1));
  }

  function renderItem(it) {
    var el;
    if (it.kind === 'photo') {
      el = document.createElement('figure');
      el.className = 'ci ci-photo frame-' + it.style;
      var box = document.createElement('span');
      box.className = 'ci-img';
      var img = document.createElement('img');
      img.src = it.src; img.alt = it.caption || ''; img.draggable = false;
      box.appendChild(img);
      el.appendChild(box);
      if (it.style === 'polaroid') {
        var cap = document.createElement('figcaption');
        cap.textContent = it.caption || '';
        el.appendChild(cap);
      }
    } else if (it.kind === 'label') {
      el = document.createElement('div');
      el.className = 'ci ci-label label-' + it.style;
      var chars = it.style === 'ransom' ? Array.from(it.text || '') : [it.text || ''];
      chars.forEach(function (ch) {
        var s = document.createElement('span');
        s.textContent = ch;
        el.appendChild(s);
      });
    } else if (it.kind === 'note') {
      el = document.createElement('div');
      el.className = 'ci ci-note note-' + it.style;
      var p = document.createElement('p');
      p.textContent = it.text || '';
      el.appendChild(p);
    } else if (it.kind === 'sticker') {
      el = document.createElement('div');
      el.className = 'ci ci-sticker';
      var st = document.createElement('img');
      st.src = '/assets/stickers/' + it.style + '.svg'; st.alt = ''; st.draggable = false;
      el.appendChild(st);
    } else {
      el = document.createElement('div');
      el.className = 'ci ci-' + it.kind + ' ' + it.kind + '-' + it.style;
    }
    el.dataset.id = it.id;
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', it.kind + (it.text ? ': ' + it.text : it.caption ? ': ' + it.caption : ''));
    applyGeometry(el, it);

    // Handles, shown only when selected.
    var turn = document.createElement('span');
    turn.className = 'h h-turn'; turn.dataset.handle = 'turn'; turn.title = 'Drag to turn';
    var size = document.createElement('span');
    size.className = 'h h-size'; size.dataset.handle = 'size'; size.title = 'Drag to resize';
    el.appendChild(turn);
    el.appendChild(size);
    if (it.id === selectedId) el.classList.add('selected');
    return el;
  }

  function renderAll() {
    layer.textContent = '';
    items.slice().sort(function (a, b) { return a.z - b.z; }).forEach(function (it) {
      layer.appendChild(renderItem(it));
    });
    page.style.setProperty('--page-h', pageHeight() + 'cqw');
    renderInspector();
  }

  function rerender(it) {
    var old = layer.querySelector('[data-id="' + it.id + '"]');
    var next = renderItem(it);
    if (old) layer.replaceChild(next, old); else layer.appendChild(next);
    page.style.setProperty('--page-h', pageHeight() + 'cqw');
    return next;
  }

  /* ---- selection + inspector ----------------------------------- */
  function select(id) {
    selectedId = id;
    layer.querySelectorAll('.ci').forEach(function (el) {
      el.classList.toggle('selected', el.dataset.id === id);
    });
    renderInspector();
  }

  function renderInspector() {
    var it = find(selectedId);
    inspector.hidden = !it;
    if (!it) return;

    var textRow = inspector.querySelector('[data-row="text"]');
    var textInput = inspector.querySelector('[data-field="text"]');
    var wantsText = it.kind === 'label' || it.kind === 'note' || (it.kind === 'photo' && it.style === 'polaroid');
    textRow.hidden = !wantsText;
    if (wantsText && document.activeElement !== textInput) {
      textInput.value = it.kind === 'photo' ? (it.caption || '') : (it.text || '');
      textInput.maxLength = it.kind === 'photo' ? 60 : 80;
      textInput.placeholder = it.kind === 'photo' ? 'a caption' : 'your words';
    }

    var styles = inspector.querySelector('[data-row="styles"]');
    styles.textContent = '';
    STYLES[it.kind].forEach(function (style) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch swatch-' + it.kind + ' sw-' + style + (style === it.style ? ' on' : '');
      b.dataset.style = style;
      b.title = style;
      b.setAttribute('aria-pressed', style === it.style ? 'true' : 'false');
      if (it.kind === 'sticker') {
        var img = document.createElement('img');
        img.src = '/assets/stickers/' + style + '.svg'; img.alt = style;
        b.appendChild(img);
      } else {
        b.textContent = style;
      }
      styles.appendChild(b);
    });

    inspector.querySelector('[data-field="w"]').value = String(it.w);
    inspector.querySelector('[data-field="r"]').value = String(it.r);
    inspector.querySelector('[data-kind-label]').textContent = it.kind;
  }

  function update(it, patch, opts) {
    Object.keys(patch).forEach(function (k) { it[k] = patch[k]; });
    if (opts && opts.geometryOnly) {
      var el = layer.querySelector('[data-id="' + it.id + '"]');
      if (el) applyGeometry(el, it);
      page.style.setProperty('--page-h', pageHeight() + 'cqw');
    } else {
      rerender(it);
    }
    changed();
  }

  /* ---- adding pieces ------------------------------------------- */
  // Drop new pieces in the middle of what you can currently see of the page.
  function visibleSpot(w) {
    var r = page.getBoundingClientRect();
    var unit = r.width / 100;
    var top = Math.max(r.top, 0), bottom = Math.min(r.bottom, window.innerHeight);
    var cy = ((top + bottom) / 2 - r.top) / unit;
    return { x: clamp(50 - w / 2 + rand(-12, 12), 0, 100 - w), y: clamp(cy - w / 3 + rand(-6, 6), 0, 560) };
  }

  function add(kind, extra) {
    if (items.length >= MAX_ITEMS) {
      if (window.scribbl) window.scribbl.toast('A page holds up to ' + MAX_ITEMS + ' pieces.');
      return null;
    }
    var w = (extra && extra.w) || DEFAULT_WIDTH[kind];
    var spot = visibleSpot(w);
    var it = Object.assign({
      id: uid(), kind: kind, style: STYLES[kind][0],
      x: round(spot.x), y: round(spot.y), w: w,
      r: round(kind === 'tape' ? rand(-25, 25) : rand(-7, 7)),
      z: topZ() + 1,
    }, extra || {});
    if (kind === 'label' && !it.text) it.text = 'cutie';
    if (kind === 'note' && !it.text) it.text = 'a little note';
    items.push(it);
    var el = rerender(it);
    select(it.id);
    el.animate([{ transform: 'rotate(' + it.r + 'deg) scale(.6)', opacity: 0 }, { transform: 'rotate(' + it.r + 'deg) scale(1)', opacity: 1 }],
      { duration: 320, easing: 'cubic-bezier(.22,1.4,.36,1)' });
    changed();
    return it;
  }

  /** Shrink a photo in the browser so uploads stay small and EXIF is dropped. */
  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var max = 1600;
        var scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        canvas.toBlob(function (blob) {
          if (!blob) return reject(new Error('Could not read that image.'));
          resolve({ blob: blob, ratio: canvas.height / canvas.width });
        }, 'image/jpeg', 0.86);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Use a JPG, PNG or WebP image.')); };
      img.src = url;
    });
  }

  function addPhotos(files, at) {
    var list = Array.prototype.slice.call(files || []).filter(function (f) { return /^image\//.test(f.type); });
    var chain = Promise.resolve();
    list.forEach(function (file, i) {
      chain = chain.then(function () {
        return shrink(file).then(function (out) {
          return uploader(out.blob).then(function (path) {
            var extra = { src: path, a: round(clamp(out.ratio, 0.3, 3)), caption: '' };
            var it = add('photo', extra);
            if (it && at) {
              update(it, { x: round(clamp(at.x - it.w / 2 + i * 3, -5, 95)), y: round(clamp(at.y - it.w * 0.4 + i * 3, -5, 580)) }, { geometryOnly: true });
            }
          });
        });
      }).catch(function (error) {
        if (window.scribbl) window.scribbl.toast(error.message || 'That photo did not upload.');
      });
    });
    return chain;
  }

  /** The starter set for a fresh scrapbook page. */
  function starter() {
    var set = [
      { kind: 'label', style: 'ransom', text: 'today', x: 62, y: 4, w: 24, r: -4 },
      { kind: 'tape', style: 'pink', x: 4, y: 2, w: 15, r: -32 },
      { kind: 'pin', style: 'red', x: 47, y: 1.5, w: 4.5, r: 0 },
      { kind: 'sticker', style: 'star', x: 86, y: 30, w: 9, r: 12 },
      { kind: 'sticker', style: 'button', x: 3, y: 56, w: 8, r: 0 },
      { kind: 'note', style: 'lemon', text: 'drop your photos anywhere ✿', x: 74, y: 44, w: 20, r: 5 },
    ];
    set.forEach(function (it, i) { items.push(Object.assign({ id: uid(), z: i + 1 }, it)); });
    renderAll();
    changed();
  }

  /* ---- pointer: move, resize, turn ------------------------------ */
  var drag = null;

  function onPointerDown(event) {
    var el = event.target.closest('.ci');
    if (!el || !layer.contains(el)) {
      if (event.target.closest('.scrap-page')) select(null);
      return;
    }
    var it = find(el.dataset.id);
    if (!it) return;
    event.preventDefault();
    select(it.id);
    el.focus({ preventScroll: true });

    var unit = pxPerUnit();
    var rect = el.getBoundingClientRect();
    var cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    var handle = event.target.dataset && event.target.dataset.handle;

    drag = {
      it: it, el: el, unit: unit, handle: handle || 'move',
      sx: event.clientX, sy: event.clientY,
      x: it.x, y: it.y, w: it.w, r: it.r, cx: cx, cy: cy,
      dist: Math.hypot(event.clientX - cx, event.clientY - cy) || 1,
      ang: Math.atan2(event.clientY - cy, event.clientX - cx),
    };
    el.classList.add('dragging');
    el.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event) {
    if (!drag) return;
    var d = drag;
    if (d.handle === 'move') {
      var nx = d.x + (event.clientX - d.sx) / d.unit;
      var ny = d.y + (event.clientY - d.sy) / d.unit;
      update(d.it, { x: round(clamp(nx, -15, 98)), y: round(clamp(ny, -15, 590)) }, { geometryOnly: true });
    } else if (d.handle === 'size') {
      var dist = Math.hypot(event.clientX - d.cx, event.clientY - d.cy);
      var w = clamp(d.w * dist / d.dist, 3, 100);
      // Grow around the centre so the piece stays where you put it.
      var h = itemRatio(d.it);
      update(d.it, {
        w: round(w),
        x: round(d.x + (d.w - w) / 2),
        y: round(d.y + (d.w - w) * h / 2),
      }, { geometryOnly: true });
    } else if (d.handle === 'turn') {
      var ang = Math.atan2(event.clientY - d.cy, event.clientX - d.cx);
      var r = d.r + (ang - d.ang) * 180 / Math.PI;
      r = ((r + 180) % 360 + 360) % 360 - 180;
      r = clamp(r, -60, 60);
      if (Math.abs(r) < 2.5) r = 0; // a soft snap to straight
      update(d.it, { r: round(r) }, { geometryOnly: true });
    }
  }

  function onPointerUp() {
    if (!drag) return;
    drag.el.classList.remove('dragging');
    drag = null;
    renderInspector();
  }

  /* ---- keyboard ------------------------------------------------- */
  function onKey(event) {
    var it = find(selectedId);
    if (!it) return;
    if (event.target.closest && event.target.closest('input, textarea, select')) return;
    if (!page.contains(document.activeElement) && document.activeElement !== document.body) return;
    var step = event.shiftKey ? 2 : 0.5;
    var patch = null;
    switch (event.key) {
      case 'ArrowLeft': patch = { x: round(it.x - step) }; break;
      case 'ArrowRight': patch = { x: round(it.x + step) }; break;
      case 'ArrowUp': patch = { y: round(it.y - step) }; break;
      case 'ArrowDown': patch = { y: round(it.y + step) }; break;
      case '[': patch = { r: clamp(it.r - 3, -60, 60) }; break;
      case ']': patch = { r: clamp(it.r + 3, -60, 60) }; break;
      case 'Delete': case 'Backspace': remove(it.id); event.preventDefault(); return;
      case 'Escape': select(null); return;
      default: return;
    }
    event.preventDefault();
    update(it, patch, { geometryOnly: true });
    renderInspector();
  }

  function remove(id) {
    items = items.filter(function (it) { return it.id !== id; });
    var el = layer.querySelector('[data-id="' + id + '"]');
    if (el) el.remove();
    select(null);
    page.style.setProperty('--page-h', pageHeight() + 'cqw');
    changed();
  }

  /* ---- inspector events ----------------------------------------- */
  function wireInspector() {
    inspector.addEventListener('click', function (event) {
      var it = find(selectedId);
      if (!it) return;
      var sw = event.target.closest('[data-style]');
      if (sw) { update(it, { style: sw.dataset.style }); renderInspector(); return; }
      var act = event.target.closest('[data-act]');
      if (!act) return;
      switch (act.dataset.act) {
        case 'front': update(it, { z: topZ() + 1 }); renderAll(); break;
        case 'back':
          items.forEach(function (o) { o.z += 1; });
          it.z = 0; renderAll(); changed(); break;
        case 'copy': {
          var copy = Object.assign({}, it, { id: uid(), x: round(it.x + 3), y: round(it.y + 3), z: topZ() + 1 });
          if (items.length < MAX_ITEMS) { items.push(copy); rerender(copy); select(copy.id); changed(); }
          break;
        }
        case 'delete': remove(it.id); break;
        default: break;
      }
    });
    inspector.addEventListener('input', function (event) {
      var it = find(selectedId);
      if (!it) return;
      var field = event.target.dataset.field;
      if (field === 'text') {
        update(it, it.kind === 'photo' ? { caption: event.target.value } : { text: event.target.value });
        select(it.id);
      } else if (field === 'w') {
        var w = Number(event.target.value);
        update(it, { x: round(it.x + (it.w - w) / 2), w: w }, { geometryOnly: true });
      } else if (field === 'r') {
        update(it, { r: Number(event.target.value) }, { geometryOnly: true });
      }
    });
  }

  /* ---- public API ------------------------------------------------ */
  window.scribblStudio = {
    init: function (options) {
      page = options.page;
      layer = options.layer;
      inspector = options.inspector;
      onChange = options.onChange;
      uploader = options.upload;
      items = (options.items || []).map(function (it) { return Object.assign({}, it); });

      page.addEventListener('pointerdown', onPointerDown);
      page.addEventListener('pointermove', onPointerMove);
      page.addEventListener('pointerup', onPointerUp);
      page.addEventListener('pointercancel', onPointerUp);
      document.addEventListener('keydown', onKey);
      wireInspector();

      // Drop photos straight onto the page.
      page.addEventListener('dragover', function (event) { event.preventDefault(); page.classList.add('drop-ok'); });
      page.addEventListener('dragleave', function () { page.classList.remove('drop-ok'); });
      page.addEventListener('drop', function (event) {
        event.preventDefault();
        page.classList.remove('drop-ok');
        var r = page.getBoundingClientRect();
        var unit = r.width / 100;
        addPhotos(event.dataTransfer.files, { x: (event.clientX - r.left) / unit, y: (event.clientY - r.top) / unit });
      });

      renderAll();
    },
    add: add,
    addPhotos: addPhotos,
    starter: starter,
    clear: function () { items = []; select(null); renderAll(); changed(); },
    count: function () { return items.length; },
    items: function () { return items.slice(); },
    STYLES: STYLES,
  };
})();
