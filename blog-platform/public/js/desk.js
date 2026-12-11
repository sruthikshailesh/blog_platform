/* ============================================================
   desk.js — the pull-down "Your desk" panel.
   Opens with the button, the "d" key, or a swipe from the top.
   ============================================================ */
(() => {
  const trigger = document.getElementById('desk-trigger');
  const panel = document.getElementById('desk-panel');
  if (!trigger || !panel) return;

  const sheet = panel.querySelector('[data-desk-sheet]');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let isOpen = false;
  let lastFocus = null;
  let savedScrollY = 0;
  let loaded = false;

  /* ---------- Small helpers ---------- */
  function relativeTime(value) {
    if (!value) return '';
    const then = new Date(String(value).replace(' ', 'T') + (String(value).length === 10 ? 'T00:00:00' : ''));
    const seconds = Math.round((Date.now() - then.getTime()) / 1000);
    if (seconds < 90) return 'just now';
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
    const days = Math.round(hours / 24);
    if (days === 1) return 'yesterday';
    if (days < 30) return `${days} days ago`;
    return then.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  }

  function setText(selector, text) {
    const node = panel.querySelector(selector);
    if (node) node.textContent = text;
  }

  /* ---------- Fill the four cards ---------- */
  function render(data) {
    /* Reading */
    const readingCard = panel.querySelector('[data-desk-card="reading"]');
    const readingLink = panel.querySelector('[data-reading-link]');
    if (data.reading) {
      readingCard.hidden = false;
      setText('[data-reading-title]', data.reading.title);
      const percent = Math.round(Math.min(1, Math.max(0, data.reading.progress)) * 100);
      const fill = panel.querySelector('[data-reading-fill]');
      if (fill) fill.style.width = percent + '%';
      const bar = panel.querySelector('[data-reading-bar]');
      if (bar) bar.setAttribute('aria-label', `Reading progress ${percent} percent`);
      setText('[data-reading-meta]', `${percent}% read · ${relativeTime(data.reading.updated_at)}`);
      if (readingLink) {
        readingLink.hidden = false;
        readingLink.href = `/read/${data.reading.slug}#resume`;
      }
    } else {
      readingCard.hidden = true;
    }

    /* Draft */
    const draft = data.draft;
    if (draft) {
      setText('[data-draft-title]', draft.title);
      setText('[data-draft-meta]', `${draft.words} words · saved ${relativeTime(draft.updated_at)}`);
      const draftLink = panel.querySelector('[data-draft-link]');
      if (draftLink) {
        draftLink.href = `/write/${draft.id}/edit`;
        draftLink.textContent = 'Keep writing →';
      }
    } else {
      setText('[data-draft-title]', 'Nothing in progress');
      setText('[data-draft-meta]', 'Start a new note when you are ready.');
      const draftLink = panel.querySelector('[data-draft-link]');
      if (draftLink) {
        draftLink.href = '/write';
        draftLink.textContent = 'Start writing →';
      }
    }

    /* Week */
    setText('[data-week-words]', String(data.week.words));
    const dayWord = data.week.days === 1 ? 'day' : 'days';
    setText('[data-week-days]', `across ${data.week.days} ${dayWord}`);

    /* Following */
    const list = panel.querySelector('[data-following-list]');
    const empty = panel.querySelector('[data-following-empty]');
    list.innerHTML = '';
    if (data.following && data.following.length) {
      empty.hidden = true;
      data.following.forEach((note) => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = `/read/${note.slug}`;

        const title = document.createElement('span');
        title.className = 'desk-note-title';
        title.textContent = note.title;

        const by = document.createElement('span');
        by.className = 'desk-note-by';
        by.textContent = `${note.author_name} · ${note.read_minutes} min`;

        link.append(title, by);
        item.appendChild(link);
        list.appendChild(item);
      });
    } else {
      empty.hidden = false;
    }
  }

  async function loadDesk() {
    try {
      const response = await fetch('/api/desk', { headers: { Accept: 'application/json' } });
      if (!response.ok) return;
      render(await response.json());
      loaded = true;
    } catch (error) {
      /* Keep the skeleton text if the request fails. */
    }
  }

  /* ---------- Scroll lock ---------- */
  function lockScroll() {
    savedScrollY = window.scrollY;
    document.body.style.position = 'fixed';
    document.body.style.top = `-${savedScrollY}px`;
    document.body.style.width = '100%';
    document.body.style.overflow = 'hidden';
  }

  function unlockScroll() {
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.width = '';
    document.body.style.overflow = '';
    window.scrollTo(0, savedScrollY);
  }

  /* ---------- Focus ---------- */
  function focusable() {
    return [...panel.querySelectorAll('a[href], button:not([disabled])')]
      .filter((node) => node.offsetParent !== null && !node.hidden);
  }

  function focusFirst() {
    const first = panel.querySelector('.desk-card a, .desk-card button');
    if (first) first.focus();
  }

  /* ---------- Open and close ---------- */
  function open() {
    if (isOpen) return;
    isOpen = true;
    lastFocus = document.activeElement;

    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    lockScroll();

    if (!loaded) loadDesk();

    requestAnimationFrame(() => {
      panel.classList.add('is-open');
      panel.classList.remove('is-closing');
      focusFirst();
    });
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    trigger.setAttribute('aria-expanded', 'false');

    panel.classList.remove('is-open');
    panel.classList.add('is-closing');

    const done = () => {
      panel.classList.remove('is-closing');
      panel.hidden = true;
      unlockScroll();
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    };

    if (reduceMotion.matches) {
      setTimeout(done, 200);
    } else {
      setTimeout(done, 400);
    }
  }

  trigger.addEventListener('click', () => (isOpen ? close() : open()));
  panel.querySelectorAll('[data-desk-close]').forEach((button) => {
    button.addEventListener('click', close);
  });

  /* ---------- Escape and the "d" key ---------- */
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      close();
      return;
    }

    if ((event.key === 'd' || event.key === 'D') && !isOpen
        && !event.metaKey && !event.ctrlKey && !event.altKey) {
      const target = event.target;
      const typing = target && (
        target.tagName === 'INPUT' || target.tagName === 'TEXTAREA'
        || target.tagName === 'SELECT' || target.isContentEditable
      );
      if (typing) return;
      event.preventDefault();
      open();
    }
  });

  /* ---------- Focus trap ---------- */
  panel.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab' || !isOpen) return;
    const nodes = focusable();
    if (!nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  /* ---------- Swipe down from the top edge ---------- */
  let touchStartY = null;
  let touchStartX = null;

  document.addEventListener('touchstart', (event) => {
    if (isOpen || event.touches.length !== 1) return;
    const touch = event.touches[0];
    if (touch.clientY <= 40) {
      touchStartY = touch.clientY;
      touchStartX = touch.clientX;
    }
  }, { passive: true });

  document.addEventListener('touchend', (event) => {
    if (touchStartY === null) return;
    const touch = event.changedTouches[0];
    const down = touch.clientY - touchStartY;
    const sideways = Math.abs(touch.clientX - touchStartX);
    touchStartY = null;
    touchStartX = null;

    if (down > 60 && sideways < 60) open();
  }, { passive: true });

  /* ---------- Drag the handle up to close ---------- */
  let dragStartY = null;

  const handle = panel.querySelector('.desk-handle');
  if (handle) {
    handle.addEventListener('pointerdown', (event) => {
      dragStartY = event.clientY;
      handle.setPointerCapture(event.pointerId);
    });

    handle.addEventListener('pointermove', (event) => {
      if (dragStartY === null) return;
      const moved = dragStartY - event.clientY; // positive when dragged up
      const height = sheet.getBoundingClientRect().height;
      if (moved > height * 0.3) {
        dragStartY = null;
        close();
      }
    });

    const stopDrag = () => { dragStartY = null; };
    handle.addEventListener('pointerup', stopDrag);
    handle.addEventListener('pointercancel', stopDrag);
  }

  /* ---------- Refresh the week number after writing ---------- */
  window.addEventListener('focus', () => {
    if (loaded) loadDesk();
  });
})();
