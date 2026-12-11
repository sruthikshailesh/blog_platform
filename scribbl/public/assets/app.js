/* ============================================================
   app.js — shared page behaviour: nav drawer, CSRF fetch, toast.
   ============================================================ */
(function () {
  'use strict';

  var csrfMeta = document.querySelector('meta[name="csrf-token"]');
  var csrf = csrfMeta ? csrfMeta.getAttribute('content') : '';

  /**
   * Call the JSON API. Throws an Error with .fields and .code on failure.
   */
  function api(path, options) {
    options = options || {};
    var headers = Object.assign({ 'X-CSRF-Token': csrf }, options.headers || {});
    var body = options.body;

    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }

    return fetch(path, {
      method: options.method || 'GET',
      headers: headers,
      body: body,
      credentials: 'same-origin',
    }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (data) {
        if (!response.ok) {
          var info = data.error || {};
          var error = new Error(info.message || 'Something went wrong.');
          error.code = info.code;
          error.fields = info.fields || {};
          error.status = response.status;
          throw error;
        }
        return data;
      });
    });
  }

  var toastTimer;
  function toast(message) {
    var node = document.querySelector('.toast');
    if (!node) {
      node = document.createElement('div');
      node.className = 'toast';
      node.setAttribute('role', 'status');
      document.body.appendChild(node);
    }
    node.textContent = message;
    node.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { node.classList.remove('show'); }, 2600);
  }

  /* ---- Mobile drawer ------------------------------------------- */
  var burger = document.getElementById('burger');
  var drawer = document.getElementById('drawer');

  function setDrawer(open) {
    if (!drawer || !burger) return;
    drawer.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }

  if (burger && drawer) {
    burger.addEventListener('click', function () {
      setDrawer(!drawer.classList.contains('open'));
    });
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
  }

  /* ---- Nav shadow ---------------------------------------------- */
  var nav = document.getElementById('siteNav');
  if (nav) {
    var onScroll = function () { nav.classList.toggle('scrolled', window.scrollY > 10); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---- Field error helpers ------------------------------------- */
  function clearErrors(form) {
    form.querySelectorAll('[data-error-for]').forEach(function (node) {
      node.hidden = true;
      node.textContent = '';
    });
    form.querySelectorAll('[data-form-error]').forEach(function (node) {
      node.hidden = true;
      node.textContent = '';
    });
    form.querySelectorAll('input, textarea, select').forEach(function (field) {
      field.removeAttribute('aria-invalid');
    });
  }

  function showErrors(form, fields, message) {
    clearErrors(form);
    Object.keys(fields || {}).forEach(function (key) {
      var node = form.querySelector('[data-error-for="' + key + '"]');
      var input = form.querySelector('[name="' + key + '"]');
      if (node) {
        node.textContent = fields[key];
        node.hidden = false;
      }
      if (input) input.setAttribute('aria-invalid', 'true');
      if (input && !form.dataset.focusSet) {
        input.focus();
        form.dataset.focusSet = '1';
      }
    });
    delete form.dataset.focusSet;
    var errorBox = form.querySelector('[data-form-error]');
    if (errorBox && message) {
      errorBox.textContent = message;
      errorBox.hidden = false;
    }
  }

  function showOk(form, message) {
    var box = form.querySelector('[data-form-ok]');
    if (!box) return toast(message);
    box.textContent = message;
    box.hidden = false;
  }

  /**
   * Lined scrapbook paper: shift the rules so the text sits on them,
   * wherever the text starts (titles can wrap to any height).
   */
  function alignRules() {
    document.querySelectorAll('.scrap-page.paper-lined').forEach(function (page) {
      var prose = page.querySelector('.scrap-prose');
      if (!prose) return;
      var rule = parseFloat(getComputedStyle(prose).lineHeight) || 0;
      if (!rule) return;
      var top = prose.getBoundingClientRect().top - page.getBoundingClientRect().top;
      var offset = ((top - rule * 0.22) % rule + rule) % rule;
      page.style.setProperty('--rule-y', offset.toFixed(2) + 'px');
    });
  }
  var alignTimer;
  window.addEventListener('resize', function () {
    clearTimeout(alignTimer);
    alignTimer = setTimeout(alignRules, 80);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(alignRules);
  alignRules();

  window.scribbl = { api: api, toast: toast, clearErrors: clearErrors, showErrors: showErrors, showOk: showOk, csrf: csrf, alignRules: alignRules };
})();
