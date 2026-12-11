/* ============================================================
   app.js — shared browser code for every page
   Likes, shares, comments, Load more, reveals, logout, page fade.
   ============================================================ */
(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  async function sendJson(url, options = {}) {
    const response = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    let data = null;
    try { data = await response.json(); } catch (err) { data = null; }
    if (response.status === 401) {
      window.location.href = '/login?next=' + encodeURIComponent(location.pathname);
      throw new Error('login');
    }
    if (!response.ok) throw new Error((data && data.error) || 'Something went wrong.');
    return data || {};
  }

  /* ---------- Feed cards fade up as they scroll into view ---------- */
  const cards = [...document.querySelectorAll('[data-card]')];
  if (reduceMotion || !('IntersectionObserver' in window)) {
    cards.forEach((card) => card.classList.add('in-view'));
  } else {
    // Hide the cards only now, because the observer below will show them.
    cards.forEach((card) => card.classList.add('pre-reveal'));

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const card = entry.target;
        // 60ms stagger, based on the card's place in the grid.
        const order = cards.indexOf(card);
        card.style.animationDelay = (order % 3) * 60 + 'ms';
        card.classList.add('in-view');
        observer.unobserve(card);
      });
    }, { rootMargin: '0px 0px -40px 0px' });

    cards.forEach((card) => observer.observe(card));

    // Safety net: a hidden tab can delay the observer, so show
    // every card after a moment no matter what.
    setTimeout(() => {
      cards.forEach((card) => {
        card.classList.remove('pre-reveal');
        card.classList.add('in-view');
      });
    }, 1200);
  }

  /* ---------- Likes ---------- */
  document.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-like]');
    if (!button) return;

    event.preventDefault();
    event.stopPropagation();
    if (button.dataset.busy === '1') return;
    button.dataset.busy = '1';

    try {
      const result = await sendJson('/api/posts/' + button.dataset.like + '/like', { method: 'POST' });
      const liked = result.liked ? 'true' : 'false';
      document.querySelectorAll('[data-like="' + button.dataset.like + '"]').forEach((other) => {
        other.setAttribute('aria-pressed', liked);
        const count = other.querySelector('[data-like-count]');
        if (count) count.textContent = result.count;
      });

      if (result.liked && !reduceMotion) {
        button.classList.remove('pop');
        void button.offsetWidth;
        button.classList.add('pop');
      }
    } catch (err) {
      if (err.message !== 'login') console.error(err);
    } finally {
      button.dataset.busy = '';
    }
  });

  /* ---------- Share ---------- */
  document.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-share]');
    if (!button) return;

    try {
      const result = await sendJson('/api/posts/' + button.dataset.share + '/share', { method: 'POST' });
      const url = result.link || button.dataset.url || location.href;

      if (navigator.share) {
        await navigator.share({ title: document.title, url });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        const label = button.lastChild;
        const oldText = button.textContent;
        button.textContent = 'Link copied';
        setTimeout(() => { button.textContent = oldText; }, 1600);
      }
    } catch (err) {
      if (err.name !== 'AbortError' && err.message !== 'login') console.error(err);
    }
  });

  /* ---------- Comments ---------- */
  const commentForm = document.getElementById('comment-form');
  const commentCounter = document.getElementById('comment-counter');

  if (commentForm && commentCounter) {
    const textarea = document.getElementById('comment-body');
    textarea.addEventListener('input', () => {
      commentCounter.textContent = textarea.value.length + ' / 1000';
    });

    commentForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const errorSlot = document.getElementById('comment-error');
      errorSlot.textContent = '';

      const text = textarea.value.trim();
      if (!text) { errorSlot.textContent = 'Write something first.'; return; }
      if (text.length > 1000) { errorSlot.textContent = 'Comments can be 1,000 characters or fewer.'; return; }

      const button = commentForm.querySelector('button[type="submit"]');
      button.disabled = true;

      try {
        const result = await sendJson('/api/posts/' + commentForm.dataset.post + '/comments', {
          method: 'POST',
          body: JSON.stringify({ body: text }),
        });
        appendComment(result.comment);
        textarea.value = '';
        commentCounter.textContent = '0 / 1000';
      } catch (err) {
        if (err.message !== 'login') errorSlot.textContent = err.message;
      } finally {
        button.disabled = false;
      }
    });
  }

  function appendComment(comment) {
    const list = document.getElementById('comment-list');
    const empty = document.getElementById('comments-empty');
    const template = document.createElement('template');
    template.innerHTML = `
      <li class="comment is-new" data-comment-id="${comment.id}">
        <p class="comment-head">
          <span class="comment-name"></span>
          <time>${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</time>
          <button class="link-button comment-delete" type="button" data-delete-comment="${comment.id}">Delete</button>
        </p>
        <p class="comment-body"></p>
      </li>`;
    const item = template.content.firstElementChild;
    // Text is set with textContent, so a comment can never inject HTML.
    item.querySelector('.comment-name').textContent = comment.author_name;
    item.querySelector('.comment-body').textContent = comment.body;
    list.appendChild(item);
    if (empty) empty.classList.add('hidden');
    updateCommentCounts(1);
  }

  document.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-delete-comment]');
    if (!button) return;

    try {
      await sendJson('/api/comments/' + button.dataset.deleteComment, { method: 'DELETE' });
      const item = button.closest('.comment');
      item.remove();
      updateCommentCounts(-1);
      const list = document.getElementById('comment-list');
      if (list && !list.children.length) document.getElementById('comments-empty')?.classList.remove('hidden');
    } catch (err) {
      if (err.message !== 'login') console.error(err);
    }
  });

  function updateCommentCounts(delta) {
    document.querySelectorAll('[data-comment-count]').forEach((slot) => {
      slot.textContent = Math.max(0, Number(slot.textContent) + delta);
    });
  }

  /* ---------- Load more ---------- */
  const loadMore = document.getElementById('load-more');
  const feedList = document.getElementById('feed-list');

  if (loadMore && feedList) {
    loadMore.addEventListener('click', async () => {
      loadMore.disabled = true;
      const nextPage = Number(feedList.dataset.page) + 1;
      const category = feedList.dataset.category || 'All';
      const url = '/read?page=' + nextPage + '&category=' + encodeURIComponent(category);

      try {
        const response = await fetch(url, { headers: { 'X-Feed-Partial': '1' } });
        const html = await response.text();
        const template = document.createElement('template');
        template.innerHTML = html;
        const newCards = [...template.content.querySelectorAll('[data-card]')];

        newCards.forEach((card, index) => {
          card.style.animationDelay = index * 60 + 'ms';
          card.classList.add('pre-reveal', 'in-view');
          feedList.appendChild(card);
        });

        feedList.dataset.page = String(nextPage);
        if (newCards.length < 10) loadMore.hidden = true;
      } catch (err) {
        console.error(err);
      } finally {
        loadMore.disabled = false;
      }
    });
  }

  /* ---------- Log out ---------- */
  document.querySelectorAll('[data-logout]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        await fetch('/api/auth/logout', { method: 'POST', headers: { Accept: 'application/json' } });
      } finally {
        window.location.href = '/';
      }
    });
  });

  /* ---------- Reading progress (signed-in readers) ---------- */
  const article = document.querySelector('[data-post-id]');
  if (article && article.dataset.authed === '1') {
    const postId = Number(article.dataset.postId);
    const resume = Number(article.dataset.resume || 0);
    let lastSent = 0;

    function progressNow() {
      const top = window.scrollY + article.getBoundingClientRect().top;
      const distance = article.offsetHeight - window.innerHeight;
      if (distance <= 0) return 1;
      return Math.min(1, Math.max(0, (window.scrollY - top) / distance));
    }

    function sendProgress(useBeacon) {
      const progress = Number(progressNow().toFixed(3));
      const body = JSON.stringify({ postId, progress });
      lastSent = Date.now();

      if (useBeacon && navigator.sendBeacon) {
        navigator.sendBeacon('/api/reading-progress', new Blob([body], { type: 'application/json' }));
        return;
      }
      fetch('/api/reading-progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      }).catch(() => {});
    }

    // At most one save every five seconds.
    window.addEventListener('scroll', () => {
      if (Date.now() - lastSent > 5000) sendProgress(false);
    }, { passive: true });

    // On page leave, send once more with a beacon.
    window.addEventListener('pagehide', () => sendProgress(true));

    // The desk's "Resume" link lands on #resume.
    if (location.hash === '#resume' && resume > 0) {
      requestAnimationFrame(() => {
        const top = window.scrollY + article.getBoundingClientRect().top;
        const distance = Math.max(0, article.offsetHeight - window.innerHeight);
        window.scrollTo({ top: top + distance * resume, behavior: reduceMotion ? 'auto' : 'smooth' });
      });
    }
  }

  /* ---------- Page fade between pages ---------- */
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (!link) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    if (link.target === '_blank' || link.hasAttribute('download')) return;

    const href = link.getAttribute('href');
    if (!href || !href.startsWith('/') || href.startsWith('//')) return;
    if (link.closest('[data-no-fade]')) return;

    if (reduceMotion) return; // the browser navigates at once

    event.preventDefault();
    document.body.classList.add('page-leaving');
    setTimeout(() => { window.location.href = href; }, 180);
  });
})();
