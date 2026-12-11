/* ============================================================
   auth.js — sign in and create account on the auth page
   Validation runs on blur and on submit, never while typing.
   ============================================================ */
(() => {
  const form = document.getElementById('auth-form');
  if (!form) return;

  const mode = form.dataset.mode; // "signin" or "signup"
  const next = form.dataset.next || '/read';
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const name = document.getElementById('name');
  const errorSlot = document.getElementById('auth-error');
  const submit = document.getElementById('auth-submit');
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function setFieldError(input, message) {
    const slot = document.getElementById(input.id + '-error');
    if (slot) slot.textContent = message || '';
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    return !message;
  }

  function check(input) {
    const value = input.value.trim();
    if (!value) return setFieldError(input, 'Fill in this field.');
    if (input === email && !EMAIL_RE.test(value)) return setFieldError(input, 'Enter a valid email address.');
    if (input === password && mode === 'signup' && value.length < 8) {
      return setFieldError(input, 'Use at least 8 characters.');
    }
    return setFieldError(input, '');
  }

  [name, email, password].filter(Boolean).forEach((input) => {
    input.addEventListener('blur', () => check(input));
    input.addEventListener('input', () => {
      if (input.getAttribute('aria-invalid') === 'true') setFieldError(input, '');
    });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorSlot.textContent = '';

    const checks = [name, email, password].filter(Boolean).map(check);
    if (checks.includes(false)) {
      [name, email, password].filter(Boolean)[checks.indexOf(false)].focus();
      return;
    }

    submit.disabled = true;
    submit.classList.add('is-loading');

    const body = { email: email.value.trim(), password: password.value };
    if (name) body.name = name.value.trim();
    if (mode === 'signin') body.next = next;

    try {
      const response = await fetch(mode === 'signin' ? '/api/auth/login' : '/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        errorSlot.textContent = data.error || 'That did not work. Try again.';
        return;
      }

      // A short fade, then the redirect.
      document.getElementById('auth-layout').style.transition = 'opacity 300ms ease';
      document.getElementById('auth-layout').style.opacity = '0';
      setTimeout(() => { window.location.href = data.redirect || next; }, 250);
    } catch (err) {
      errorSlot.textContent = 'Cannot reach the server. Try again.';
    } finally {
      submit.disabled = false;
      submit.classList.remove('is-loading');
    }
  });
})();
