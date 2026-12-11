/* ============================================================
   editor.js — the writing desk.
   Autosaves a draft every 3 seconds, keeps a live preview,
   uploads a cover, and publishes with a confirm step.
   ============================================================ */
(function () {
  'use strict';

  var app = window.scribbl;
  var dataNode = document.getElementById('editorData');
  var data = dataNode ? JSON.parse(dataNode.textContent) : {};
  var state = { id: data.id || null, slug: data.slug || null, status: data.status || 'draft' };

  var form = document.getElementById('editorForm');
  if (!form) return;

  var title = document.getElementById('title');
  var dek = document.getElementById('dek');
  var category = document.getElementById('category');
  var body = document.getElementById('body');
  var cover = document.getElementById('cover');
  var saveState = document.getElementById('saveState');
  var wordCountNode = document.getElementById('wordCount');
  var previewBody = document.getElementById('previewBody');
  var split = document.getElementById('editorSplit');
  var toggle = document.getElementById('togglePreview');
  var publishBtn = document.getElementById('publishBtn');
  var unpublishBtn = document.getElementById('unpublishBtn');
  var modal = document.getElementById('publishModal');

  var saveTimer = null;
  var saving = false;
  var dirty = false;
  var lastSavedAt = null;

  /* ---- helpers ------------------------------------------------- */
  function words(text) {
    return String(text || '').trim().split(/\s+/).filter(Boolean).length;
  }

  function updateCounts() {
    var n = words(body.value);
    wordCountNode.textContent = n + ' words · ' + Math.max(1, Math.ceil(n / 220)) + ' min';
  }

  function setState(text) { saveState.textContent = text; }

  function payload() {
    return {
      title: title.value,
      dek: dek.value,
      category: category.value,
      body_md: body.value,
    };
  }

  /** Create the draft on the server the first time we need an id. */
  function ensureDraft() {
    if (state.id) return Promise.resolve(state.id);
    return app.api('/api/posts', { method: 'POST', body: {} }).then(function (result) {
      state.id = result.post.id;
      state.slug = result.post.slug;
      // Keep the id in the address bar so a reload finds the draft again.
      var url = '/write?id=' + state.id;
      window.history.replaceState({}, '', url);
      return state.id;
    });
  }

  /* ---- save ---------------------------------------------------- */
  function save(options) {
    options = options || {};
    if (saving) return Promise.resolve();
    saving = true;
    setState('Saving…');

    return ensureDraft()
      .then(function (id) {
        return app.api('/api/posts/' + id, { method: 'PATCH', body: payload() });
      })
      .then(function (result) {
        dirty = false;
        lastSavedAt = new Date();
        setState(options.quiet ? 'Saved just now' : 'Saved just now');
        if (result.post && result.post.slug) state.slug = result.post.slug;
        return result;
      })
      .catch(function (error) {
        setState('Not saved');
        if (!options.quiet) app.toast(error.message);
        throw error;
      })
      .finally(function () { saving = false; });
  }

  function scheduleSave() {
    dirty = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      if (dirty) save({ quiet: true }).catch(function () {});
    }, 3000);
  }

  [title, dek, body].forEach(function (field) {
    field.addEventListener('input', function () {
      scheduleSave();
      if (field === body) updateCounts();
      schedulePreview();
    });
  });
  category.addEventListener('change', scheduleSave);

  /* ---- live preview -------------------------------------------- */
  var previewTimer = null;
  function schedulePreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(renderPreview, 350);
  }

  function renderPreview() {
    if (!body.value.trim()) {
      previewBody.innerHTML = '<p class="empty-preview">Your note will appear here as you write.</p>';
      return;
    }
    app.api('/api/posts/preview', { method: 'POST', body: { body_md: body.value } })
      .then(function (result) { previewBody.innerHTML = result.html; })
      .catch(function () { /* keep the last good preview */ });
  }

  /* ---- toolbar ------------------------------------------------- */
  var SNIPPETS = {
    bold: ['**', '**', 'bold words'],
    italic: ['*', '*', 'italic words'],
    heading: ['## ', '', 'A heading'],
    quote: ['> ', '', 'A line worth keeping.'],
    link: ['[', '](https://example.com)', 'link text'],
    image: ['![', '](/uploads/your-image.jpg)', 'describe the image'],
    list: ['- ', '', 'first item'],
  };

  function wrap(kind) {
    var start = body.selectionStart;
    var end = body.selectionEnd;
    var selected = body.value.slice(start, end);
    var snippet = SNIPPETS[kind];
    var text = selected || snippet[2];
    var insert = snippet[0] + text + snippet[1];

    body.setRangeText(insert, start, end, 'end');
    body.focus();
    body.selectionStart = start + snippet[0].length;
    body.selectionEnd = start + snippet[0].length + text.length;
    scheduleSave();
    schedulePreview();
    updateCounts();
  }

  document.querySelectorAll('[data-md]').forEach(function (button) {
    button.addEventListener('click', function () { wrap(button.getAttribute('data-md')); });
  });

  /* ---- mobile write/preview toggle ----------------------------- */
  if (toggle) {
    toggle.addEventListener('click', function () {
      var showing = split.dataset.mode === 'preview';
      split.dataset.mode = showing ? 'write' : 'preview';
      toggle.textContent = showing ? 'Preview' : 'Write';
      toggle.setAttribute('aria-pressed', showing ? 'false' : 'true');
      if (!showing) renderPreview();
    });
  }

  /* ---- cover upload -------------------------------------------- */
  if (cover) {
    cover.addEventListener('change', function () {
      if (!cover.files || !cover.files[0]) return;
      var file = cover.files[0];
      setState('Uploading cover…');

      ensureDraft()
        .then(function (id) {
          var formData = new FormData();
          formData.append('cover', file);
          return app.api('/api/posts/' + id + '/cover', { method: 'POST', body: formData });
        })
        .then(function (result) {
          setState('Cover saved');
          var row = cover.closest('.cover-row');
          var thumb = row.querySelector('.cover-thumb');
          if (!thumb) {
            thumb = document.createElement('img');
            thumb.className = 'cover-thumb';
            thumb.alt = 'Current cover';
            row.appendChild(thumb);
          }
          thumb.src = result.cover_path + '?v=' + Date.now();
          return result;
        })
        .catch(function (error) {
          setState('Cover not saved');
          app.toast(error.message);
        });
    });
  }

  /* ---- publish ------------------------------------------------- */
  function openModal() {
    document.getElementById('confirmTitle').textContent = title.value.trim() || 'Untitled';
    document.getElementById('confirmCategory').textContent = category.value;
    document.getElementById('confirmSlug').textContent = '/p/' + (state.slug || 'your-title');
    modal.classList.add('open');
    document.getElementById('cancelPublish').focus();
  }

  function closeModal() { modal.classList.remove('open'); }

  publishBtn.addEventListener('click', openModal);
  document.getElementById('cancelPublish').addEventListener('click', closeModal);
  modal.addEventListener('click', function (event) {
    if (event.target === modal) closeModal();
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && modal.classList.contains('open')) closeModal();
  });

  document.getElementById('confirmPublish').addEventListener('click', function () {
    var button = this;
    button.disabled = true;
    setState('Publishing…');

    save({ quiet: true })
      .then(function () {
        return app.api('/api/posts/' + state.id + '/publish', {
          method: 'POST',
          body: { title: title.value, category: category.value },
        });
      })
      .then(function (result) {
        state.status = 'published';
        state.slug = result.post.slug;
        unpublishBtn.hidden = false;
        closeModal();
        window.location.href = '/p/' + result.post.slug;
      })
      .catch(function (error) {
        button.disabled = false;
        app.showErrors(form, error.fields, error.message);
        setState('Not published');
        closeModal();
      });
  });

  if (unpublishBtn) {
    unpublishBtn.addEventListener('click', function () {
      if (!state.id) return;
      if (!window.confirm('Unpublish this note? It goes back to your drafts.')) return;
      unpublishBtn.disabled = true;
      app.api('/api/posts/' + state.id + '/unpublish', { method: 'POST', body: {} })
        .then(function () {
          state.status = 'draft';
          unpublishBtn.hidden = true;
          app.toast('Moved back to drafts.');
        })
        .catch(function (error) {
          app.toast(error.message);
          unpublishBtn.disabled = false;
        });
    });
  }

  /* ---- warn before leaving with unsaved text -------------------- */
  window.addEventListener('beforeunload', function (event) {
    if (dirty) {
      event.preventDefault();
      event.returnValue = '';
    }
  });

  /* ---- start --------------------------------------------------- */
  updateCounts();
  if (body.value.trim()) renderPreview();
  if (!state.id) setState('New note');
})();
