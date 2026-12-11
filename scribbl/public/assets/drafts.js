/* ============================================================
   drafts.js — delete a note from the desk.
   ============================================================ */
(function () {
  'use strict';

  var app = window.scribbl;

  document.querySelectorAll('[data-delete-post]').forEach(function (button) {
    button.addEventListener('click', function () {
      var id = button.getAttribute('data-delete-post');
      var title = button.getAttribute('data-title') || 'this note';
      if (!window.confirm('Delete “' + title + '” for good?')) return;

      button.disabled = true;
      app.api('/api/posts/' + id, { method: 'DELETE' })
        .then(function () {
          var row = document.querySelector('[data-post-row="' + id + '"]');
          if (row) row.remove();
          app.toast('Note deleted.');
        })
        .catch(function (error) {
          app.toast(error.message);
          button.disabled = false;
        });
    });
  });
})();
