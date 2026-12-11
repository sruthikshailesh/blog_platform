/* ============================================================
   read.js — "Load more" adds the next page of notes.
   ============================================================ */
(function () {
  'use strict';

  var button = document.getElementById('loadMore');
  if (!button) return;

  var app = window.scribbl;
  var grid = document.querySelector('.feed-grid');

  function coverStyle(category) {
    var palettes = {
      Essays: ['#F1E6D9', '#E3CFBA'], Travel: ['#E9D8C3', '#CDB59B'],
      Tech: ['#F4EBE0', '#E6D2BE'], Food: ['#F2E6D6', '#E0C7AE'],
      Poetry: ['#EFE3D3', '#D9BFA4'], Notes: ['#F3E8DC', '#DCC3A8'],
    };
    var p = palettes[category] || palettes.Essays;
    return '--a:' + p[0] + ';--b:' + p[1] + ';';
  }

  function card(post) {
    var article = document.createElement('article');
    article.className = 'card';
    var cover = post.cover_path
      ? '<img class="card-cover-img" src="' + post.cover_path + '" alt="">'
      : '<span class="wave"></span>';
    article.innerHTML =
      '<a class="card-link" href="/p/' + post.slug + '">' +
        '<div class="cover" style="' + coverStyle(post.category) + '">' + cover + '</div>' +
        '<div class="card-body">' +
          '<span class="tag"></span>' +
          '<div class="meta"><span class="avatar"></span><span class="author"></span><span>·</span><span class="date"></span></div>' +
          '<h3></h3>' +
          '<p class="card-excerpt"></p>' +
          '<span class="read-more"></span>' +
        '</div>' +
      '</a>';

    article.querySelector('.tag').textContent = post.category;
    article.querySelector('.avatar').textContent = (post.author_name || '?').trim().charAt(0).toUpperCase();
    article.querySelector('.author').textContent = post.author_name;
    article.querySelector('.date').textContent = new Date(post.published_at.replace(' ', 'T') + 'Z')
      .toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    article.querySelector('h3').textContent = post.title;
    article.querySelector('.card-excerpt').textContent = post.dek || '';
    article.querySelector('.read-more').textContent = post.read_minutes + ' min read →';
    return article;
  }

  button.addEventListener('click', function () {
    var page = Number(button.dataset.next);
    var category = button.dataset.category || '';
    button.disabled = true;
    button.textContent = 'Loading…';

    var query = '/api/posts?page=' + page + '&limit=9' + (category ? '&category=' + encodeURIComponent(category) : '');

    app.api(query).then(function (result) {
      result.posts.forEach(function (post) { grid.appendChild(card(post)); });
      var loaded = (page - 1) * 9 + result.posts.length;
      if (loaded < result.total) {
        button.dataset.next = page + 1;
        button.disabled = false;
        button.innerHTML = 'Load more <span class="arrow" aria-hidden="true">→</span>';
      } else {
        button.remove();
      }
    }).catch(function (error) {
      app.toast(error.message);
      button.disabled = false;
      button.textContent = 'Load more';
    });
  });
})();
