/* ============================================================
   article.js — reading progress, comments, replies, deletes.
   ============================================================ */
(function () {
  'use strict';

  var app = window.scribbl;

  /* ---- Reading progress ---------------------------------------- */
  var bar = document.getElementById('progress');
  if (bar) {
    var updateProgress = function () {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? window.scrollY / max : 0;
      bar.style.width = Math.min(100, Math.max(0, ratio * 100)) + '%';
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);
    updateProgress();
  }

  /* ---- Comment forms ------------------------------------------- */
  function bindForm(form) {
    var count = form.querySelector('[data-count]');
    var textarea = form.querySelector('textarea');

    if (textarea && count) {
      textarea.addEventListener('input', function () { count.textContent = textarea.value.length; });
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      app.clearErrors(form);

      var parentId = form.dataset.parentId ? Number(form.dataset.parentId) : null;

      app.api('/api/posts/' + form.dataset.postId + '/comments', {
        method: 'POST',
        body: { body: form.body.value, parent_id: parentId },
      }).then(function () {
        window.location.reload();
      }).catch(function (error) {
        app.showErrors(form, error.fields, error.message);
        button.disabled = false;
      });
    });
  }

  document.querySelectorAll('[data-comment-form]').forEach(bindForm);

  /* ---- Reply --------------------------------------------------- */
  document.querySelectorAll('[data-reply-to]').forEach(function (button) {
    button.addEventListener('click', function () {
      var id = button.getAttribute('data-reply-to');
      var name = button.getAttribute('data-reply-name');
      var slot = document.querySelector('[data-reply-slot="' + id + '"]');
      if (!slot) return;
      if (slot.querySelector('form')) {
        slot.innerHTML = '';
        return;
      }

      var mainForm = document.querySelector('[data-comment-form]');
      if (!mainForm) return;

      slot.innerHTML =
        '<form class="form reply-form" data-comment-form data-post-id="' + mainForm.dataset.postId + '" data-parent-id="' + id + '">' +
          '<div class="field">' +
            '<label for="reply-' + id + '">Reply to ' + name + '</label>' +
            '<textarea id="reply-' + id + '" name="body" maxlength="1000" rows="2" required></textarea>' +
          '</div>' +
          '<p class="form-error" data-form-error hidden></p>' +
          '<button class="btn btn-ghost" type="submit">Post reply</button>' +
        '</form>';

      var form = slot.querySelector('form');
      bindForm(form);
      form.querySelector('textarea').focus();
    });
  });

  /* ---- Delete -------------------------------------------------- */
  document.querySelectorAll('[data-delete-comment]').forEach(function (button) {
    button.addEventListener('click', function () {
      if (!window.confirm('Delete this note?')) return;
      button.disabled = true;
      app.api('/api/comments/' + button.getAttribute('data-delete-comment'), { method: 'DELETE' })
        .then(function () { window.location.reload(); })
        .catch(function (error) {
          app.toast(error.message);
          button.disabled = false;
        });
    });
  });
})();
