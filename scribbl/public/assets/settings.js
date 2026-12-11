/* ============================================================
   settings.js — profile, password and account deletion.
   ============================================================ */
(function () {
  'use strict';

  var app = window.scribbl;
  var profileForm = document.getElementById('profileForm');
  var passwordForm = document.getElementById('passwordForm');
  var deleteForm = document.getElementById('deleteForm');

  if (profileForm) {
    profileForm.addEventListener('submit', function (event) {
      event.preventDefault();
      app.clearErrors(profileForm);
      var button = profileForm.querySelector('button[type="submit"]');
      button.disabled = true;

      app.api('/api/me', {
        method: 'PATCH',
        body: {
          name: profileForm.name.value.trim(),
          username: profileForm.username.value.trim(),
          bio: profileForm.bio.value.trim(),
        },
      }).then(function (result) {
        app.showOk(profileForm, 'Profile saved.');
        button.disabled = false;
        if (result.user) {
          window.history.replaceState({}, '', '/settings');
        }
      }).catch(function (error) {
        app.showErrors(profileForm, error.fields, error.message);
        button.disabled = false;
      });
    });
  }

  if (passwordForm) {
    passwordForm.addEventListener('submit', function (event) {
      event.preventDefault();
      app.clearErrors(passwordForm);
      var button = passwordForm.querySelector('button[type="submit"]');
      button.disabled = true;

      app.api('/api/me/password', {
        method: 'POST',
        body: {
          current_password: passwordForm.current_password.value,
          new_password: passwordForm.new_password.value,
        },
      }).then(function () {
        app.showOk(passwordForm, 'Password updated.');
        passwordForm.reset();
        button.disabled = false;
      }).catch(function (error) {
        app.showErrors(passwordForm, error.fields, error.message);
        button.disabled = false;
      });
    });
  }

  if (deleteForm) {
    deleteForm.addEventListener('submit', function (event) {
      event.preventDefault();
      app.clearErrors(deleteForm);

      if (!window.confirm('Delete your account, your notes and your comments? This cannot be undone.')) return;

      var button = deleteForm.querySelector('button[type="submit"]');
      button.disabled = true;

      app.api('/api/me', {
        method: 'DELETE',
        body: { password: deleteForm.password.value },
      }).then(function () {
        window.location.href = '/';
      }).catch(function (error) {
        app.showErrors(deleteForm, error.fields, error.message);
        button.disabled = false;
      });
    });
  }
})();
