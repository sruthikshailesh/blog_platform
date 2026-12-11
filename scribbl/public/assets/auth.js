/* ============================================================
   auth.js — join and sign-in forms.
   ============================================================ */
(function () {
  'use strict';

  var joinForm = document.getElementById('joinForm');
  var signinForm = document.getElementById('signinForm');
  var app = window.scribbl;

  if (joinForm) {
    joinForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var button = joinForm.querySelector('button[type="submit"]');
      button.disabled = true;
      app.clearErrors(joinForm);

      app.api('/api/auth/signup', {
        method: 'POST',
        body: {
          name: joinForm.name.value.trim(),
          username: joinForm.username.value.trim(),
          email: joinForm.email.value.trim(),
          password: joinForm.password.value,
        },
      }).then(function () {
        window.location.href = '/write';
      }).catch(function (error) {
        app.showErrors(joinForm, error.fields, error.message);
        button.disabled = false;
      });
    });
  }

  if (signinForm) {
    signinForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var button = signinForm.querySelector('button[type="submit"]');
      button.disabled = true;
      app.clearErrors(signinForm);

      app.api('/api/auth/login', {
        method: 'POST',
        body: {
          identifier: signinForm.identifier.value.trim(),
          password: signinForm.password.value,
          remember: signinForm.remember.checked,
        },
      }).then(function () {
        var next = signinForm.dataset.next || '/read';
        window.location.href = next.charAt(0) === '/' ? next : '/read';
      }).catch(function (error) {
        app.showErrors(signinForm, error.fields, error.message);
        button.disabled = false;
      });
    });
  }
})();
