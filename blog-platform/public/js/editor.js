/* ============================================================
   editor.js — the write page
   Character counts, formatting tools, image uploads and checks.
   ============================================================ */
(() => {
  const form = document.getElementById('editor-form');
  if (!form) return;

  const title = document.getElementById('title');
  const body = document.getElementById('body');
  const titleCount = document.getElementById('title-count');
  const bodyCount = document.getElementById('body-count');
  const editorError = document.getElementById('editor-error');

  /* ---------- Character counts ---------- */
  function updateCounts() {
    titleCount.textContent = title.value.length;
    bodyCount.textContent = body.value.trim().length;
  }
  title.addEventListener('input', updateCounts);
  body.addEventListener('input', updateCounts);
  updateCounts();

  /* ---------- Formatting buttons ---------- */
  document.querySelectorAll('.toolbar [data-mark]').forEach((button) => {
    button.addEventListener('click', () => {
      const mark = button.dataset.mark;
      const start = body.selectionStart;
      const end = body.selectionEnd;
      const selected = body.value.slice(start, end);

      let text;
      if (button.dataset.wrap === 'line') {
        text = mark + selected;
      } else {
        text = mark + (selected || 'text') + mark;
      }

      body.setRangeText(text, start, end, 'end');
      body.focus();
      updateCounts();
    });
  });

  /* ---------- Upload one image and return its URL ---------- */
  async function uploadImage(file) {
    const data = new FormData();
    data.append('image', file);
    const response = await fetch('/api/uploads', { method: 'POST', body: data });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'The image did not upload.');
    return result.url;
  }

  /* ---------- Inline image button in the toolbar ---------- */
  const imageButton = document.getElementById('body-image');
  const imageInput = document.createElement('input');
  imageInput.type = 'file';
  imageInput.accept = 'image/jpeg,image/png,image/webp';
  imageInput.hidden = true;
  document.body.appendChild(imageInput);

  imageButton.addEventListener('click', () => imageInput.click());
  imageInput.addEventListener('change', async () => {
    const file = imageInput.files[0];
    if (!file) return;
    imageButton.disabled = true;
    imageButton.textContent = 'Uploading…';

    try {
      const url = await uploadImage(file);
      const alt = window.prompt('Describe the image for screen readers:', '') || '';
      const markdown = '\n\n![' + alt + '](' + url + ')\n\n';
      body.setRangeText(markdown, body.selectionStart, body.selectionEnd, 'end');
      updateCounts();
    } catch (err) {
      editorError.textContent = err.message;
    } finally {
      imageButton.disabled = false;
      imageButton.textContent = 'Image';
      imageInput.value = '';
    }
  });

  /* ---------- Cover photo: drag and drop, or click ---------- */
  const dropzone = document.getElementById('dropzone');
  const coverInput = document.getElementById('cover-file');
  const coverUrl = document.getElementById('cover-image-url');
  const coverPreview = document.getElementById('cover-preview');
  const coverAlt = document.getElementById('cover-alt');
  const coverError = document.getElementById('cover-error');

  async function handleCover(file) {
    if (!file) return;
    coverError.textContent = '';
    dropzone.classList.add('is-drag');

    try {
      const url = await uploadImage(file);
      coverUrl.value = url;
      coverPreview.src = url;
      coverPreview.classList.remove('hidden');
    } catch (err) {
      coverError.textContent = err.message;
    } finally {
      dropzone.classList.remove('is-drag');
    }
  }

  coverInput.addEventListener('change', () => handleCover(coverInput.files[0]));

  ['dragenter', 'dragover'].forEach((name) => {
    dropzone.addEventListener(name, (event) => {
      event.preventDefault();
      dropzone.classList.add('is-drag');
    });
  });
  ['dragleave', 'drop'].forEach((name) => {
    dropzone.addEventListener(name, (event) => {
      event.preventDefault();
      dropzone.classList.remove('is-drag');
    });
  });
  dropzone.addEventListener('drop', (event) => handleCover(event.dataTransfer.files[0]));

  /* ---------- Autosave an existing draft every 3 seconds ---------- */
  const autosaveStatus = document.getElementById('autosave-status');
  const editMatch = (form.getAttribute('action') || '').match(/^\/write\/(\d+)\/edit$/);

  if (autosaveStatus && editMatch) {
    const postId = editMatch[1];
    let dirty = false;
    let saveTimer = null;
    let saving = false;

    async function saveDraft() {
      if (saving || !dirty) return;
      saving = true;
      autosaveStatus.textContent = 'Saving…';

      try {
        const response = await fetch('/api/posts/' + postId, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.value,
            excerpt: form.elements.excerpt.value,
            body: body.value,
            category: form.elements.category.value,
          }),
        });
        if (!response.ok) throw new Error('save failed');
        dirty = false;
        autosaveStatus.textContent = 'Saved just now.';
      } catch (err) {
        autosaveStatus.textContent = 'Not saved yet.';
      } finally {
        saving = false;
      }
    }

    function markDirty() {
      dirty = true;
      autosaveStatus.textContent = 'Saving…';
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveDraft, 3000);
    }

    [title, body, form.elements.excerpt, form.elements.category].forEach((field) => {
      if (field) field.addEventListener('input', markDirty);
      if (field) field.addEventListener('change', markDirty);
    });

    window.addEventListener('beforeunload', () => {
      if (dirty) saveDraft();
    });
  }

  /* ---------- Checks before sending the form ---------- */
  form.addEventListener('submit', (event) => {
    editorError.textContent = '';
    const publishing = event.submitter && event.submitter.value === 'publish';
    const titleLength = title.value.trim().length;
    const bodyLength = body.value.trim().length;
    const problems = [];

    if (titleLength < 5) problems.push('Add a title of at least 5 characters.');
    if (titleLength > 120) problems.push('Titles can be 120 characters or fewer.');
    if (coverUrl.value && !coverAlt.value.trim()) {
      problems.push('Describe the cover photo in a few words. Screen readers read it aloud.');
    }
    if (publishing && bodyLength < 300) {
      problems.push('Write at least 300 characters before you publish. ' + bodyLength + ' so far.');
    }

    if (problems.length) {
      event.preventDefault();
      editorError.textContent = problems[0];
      if (titleLength < 5) title.focus();
      return;
    }

    const buttons = form.querySelectorAll('button[type="submit"]');
    buttons.forEach((button) => { button.disabled = true; });
    form.querySelector('button[value="' + (publishing ? 'publish' : 'draft') + '"]').textContent = 'Saving…';
  });
})();
