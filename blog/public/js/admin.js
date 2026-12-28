'use strict';

(function () {
  const DRAFT_STORAGE_KEY = 'igise_blog_unsaved_draft';

  const state = {
    settings: null,
    posts: [],
    comments: [],
    previewTimer: null,
    toastTimer: null,
  };

  const els = {
    authGate: document.getElementById('authGate'),
    authTitle: document.getElementById('authTitle'),
    authDesc: document.getElementById('authDesc'),
    setupForm: document.getElementById('setupForm'),
    setupPassword: document.getElementById('setupPassword'),
    setupPasswordConfirm: document.getElementById('setupPasswordConfirm'),
    setupError: document.getElementById('setupError'),
    loginForm: document.getElementById('loginForm'),
    loginPassword: document.getElementById('loginPassword'),
    loginError: document.getElementById('loginError'),
    studioApp: document.getElementById('studioApp'),
    studioBlogTitle: document.getElementById('studioBlogTitle'),
    logoutBtn: document.getElementById('logoutBtn'),
    newPostBtn: document.getElementById('newPostBtn'),
    adminPostsList: document.getElementById('adminPostsList'),
    editorHeading: document.getElementById('editorHeading'),
    savePostBtn: document.getElementById('savePostBtn'),
    editPostId: document.getElementById('editPostId'),
    editTitle: document.getElementById('editTitle'),
    editSubtitle: document.getElementById('editSubtitle'),
    editSlug: document.getElementById('editSlug'),
    editCategory: document.getElementById('editCategory'),
    editTags: document.getElementById('editTags'),
    editStatus: document.getElementById('editStatus'),
    editSeriesName: document.getElementById('editSeriesName'),
    editSeriesOrder: document.getElementById('editSeriesOrder'),
    editCoverUrl: document.getElementById('editCoverUrl'),
    editExcerpt: document.getElementById('editExcerpt'),
    editPinned: document.getElementById('editPinned'),
    uploadCoverBtn: document.getElementById('uploadCoverBtn'),
    coverFileInput: document.getElementById('coverFileInput'),
    uploadInlineImgBtn: document.getElementById('uploadInlineImgBtn'),
    inlineFileInput: document.getElementById('inlineFileInput'),
    editorToolbar: document.getElementById('editorToolbar'),
    splitWorkspace: document.getElementById('splitWorkspace'),
    editContent: document.getElementById('editContent'),
    livePreview: document.getElementById('livePreview'),
    editorStats: document.getElementById('editorStats'),
    settingsForm: document.getElementById('settingsForm'),
    setBlogTitle: document.getElementById('setBlogTitle'),
    setAuthorName: document.getElementById('setAuthorName'),
    setBlogSubtitle: document.getElementById('setBlogSubtitle'),
    setAuthorBio: document.getElementById('setAuthorBio'),
    setHomeUrl: document.getElementById('setHomeUrl'),
    setCommentsEnabled: document.getElementById('setCommentsEnabled'),
    adminCommentsList: document.getElementById('adminCommentsList'),
    passwordForm: document.getElementById('passwordForm'),
    curPw: document.getElementById('curPw'),
    newPw: document.getElementById('newPw'),
    newPwConfirm: document.getElementById('newPwConfirm'),
    toast: document.getElementById('toast'),
  };

  function esc(s) {
    return window.BlogRenderer.escapeHtml(s);
  }

  function showToast(msg, isError = false) {
    clearTimeout(state.toastTimer);
    els.toast.textContent = msg;
    els.toast.classList.toggle('is-error', isError);
    els.toast.classList.add('is-visible');
    state.toastTimer = setTimeout(() => els.toast.classList.remove('is-visible'), 2600);
  }

  async function api(url, options = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'same-origin',
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `요청 실패 (${res.status})`);
    return data;
  }

  function switchTab(name) {
    document.querySelectorAll('.studio-tab').forEach((t) => t.classList.toggle('is-active', t.dataset.tab === name));
    document.querySelectorAll('.studio-panel').forEach((p) => p.classList.toggle('is-active', p.id === `panel-${name}`));
  }

  /* ========================================================================
     Auth Flow
     ======================================================================== */
  async function checkAuth() {
    try {
      const { initialized, authenticated } = await api('/api/admin/status');
      if (authenticated) {
        await loadStudioState();
      } else if (!initialized) {
        els.studioApp.classList.add('hidden');
        els.authGate.classList.remove('hidden');
        els.loginForm.classList.add('hidden');
        els.setupForm.classList.remove('hidden');
        els.authTitle.textContent = '초기 블로그 관리자 비밀번호 설정';
        els.authDesc.textContent = '처음 한 번만 설정합니다. 비밀번호는 암호화 해시로 MySQL에 안전하게 저장됩니다.';
        els.setupPassword.focus();
      } else {
        els.studioApp.classList.add('hidden');
        els.authGate.classList.remove('hidden');
        els.setupForm.classList.add('hidden');
        els.loginForm.classList.remove('hidden');
        els.authTitle.textContent = '블로그 스튜디오 로그인';
        els.loginPassword.focus();
      }
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function loadStudioState() {
    const data = await api('/api/admin/state');
    state.settings = data.settings;
    state.posts = data.posts || [];
    state.comments = data.comments || [];

    els.authGate.classList.add('hidden');
    els.studioApp.classList.remove('hidden');

    renderPostsList();
    renderSettingsForm();
    renderCommentsList();
  }

  /* ========================================================================
     Posts List
     ======================================================================== */
  function renderPostsList() {
    if (state.posts.length === 0) {
      els.adminPostsList.innerHTML = '<p style="text-align:center;color:var(--ink-3);padding:1.5rem 0;">아직 작성된 글이 없습니다.</p>';
      return;
    }

    els.adminPostsList.innerHTML = state.posts
      .map((p) => {
        const statusLabel = p.status === 'published' ? '공개' : p.status === 'draft' ? '초안' : '링크 공유';
        const statusCls = p.status === 'published' ? '' : `status-pill--${p.status}`;
        return `
          <div class="admin-post-row" data-post-id="${p.id}">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.2rem;">
                <strong style="font-size:0.98rem;">${esc(p.title)}</strong>
                <span class="status-pill ${statusCls}">${statusLabel}</span>
                ${p.is_pinned ? '<span class="status-pill">PINNED</span>' : ''}
              </div>
              <div style="font-family:var(--font-mono);font-size:0.75rem;color:var(--ink-3);">
                /post/${esc(p.slug)} · ${esc(p.category)} · 조회 ${p.views || 0} · 공감 ${p.likes || 0}
              </div>
            </div>
            <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
              <a href="/post/${encodeURIComponent(p.slug)}" target="_blank" rel="noopener noreferrer" class="btn btn--ghost btn--sm">보기 ↗</a>
              <button type="button" class="btn btn--ghost btn--sm" data-edit-post>편집</button>
              <button type="button" class="btn btn--danger btn--sm" data-delete-post>삭제</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function startNewPost() {
    els.editorHeading.textContent = '새 글 작성';
    els.editPostId.value = '';
    els.editTitle.value = '';
    els.editSubtitle.value = '';
    els.editSlug.value = '';
    els.editCategory.value = '노트';
    els.editTags.value = '';
    els.editStatus.value = 'published';
    els.editSeriesName.value = '';
    els.editSeriesOrder.value = '0';
    els.editCoverUrl.value = '';
    els.editExcerpt.value = '';
    els.editPinned.checked = false;

    const savedDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
    els.editContent.value = savedDraft || '';
    updateLivePreview();
    switchTab('editor');
    els.editTitle.focus();
  }

  async function openPostEditor(id) {
    try {
      const { post } = await api(`/api/admin/posts/${id}`);
      els.editorHeading.textContent = '글 편집';
      els.editPostId.value = String(post.id);
      els.editTitle.value = post.title || '';
      els.editSubtitle.value = post.subtitle || '';
      els.editSlug.value = post.slug || '';
      els.editCategory.value = post.category || '노트';
      els.editTags.value = post.tags || '';
      els.editStatus.value = post.status || 'published';
      els.editSeriesName.value = post.series_name || '';
      els.editSeriesOrder.value = String(post.series_order || 0);
      els.editCoverUrl.value = post.cover_url || '';
      els.editExcerpt.value = post.excerpt || '';
      els.editPinned.checked = Boolean(post.is_pinned);
      els.editContent.value = post.content_md || '';
      updateLivePreview();
      switchTab('editor');
    } catch (err) {
      showToast(err.message, true);
    }
  }

  /* ========================================================================
     Live Preview, Formatting Snippets & Image Upload
     ======================================================================== */
  function updateLivePreview() {
    const md = els.editContent.value;
    window.BlogRenderer.renderMarkdownInto(els.livePreview, md || '*미리보기가 여기에 실시간으로 표시됩니다.*');
    const chars = md.length;
    const mins = Math.max(1, Math.ceil((md.match(/[가-힣]/g) || []).length / 420 + (md.match(/[a-zA-Z0-9]+/g) || []).length / 200));
    els.editorStats.textContent = `${chars.toLocaleString()}자 · 약 ${mins}분 읽기`;

    if (!els.editPostId.value) {
      localStorage.setItem(DRAFT_STORAGE_KEY, md);
    }
  }

  function insertAtCursor(snippet, wrapPrefix = '', wrapSuffix = '') {
    const ta = els.editContent;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = ta.value.slice(start, end);

    let replacement = snippet;
    if (wrapPrefix || wrapSuffix) {
      replacement = `${wrapPrefix}${selected || snippet}${wrapSuffix}`;
    }
    ta.setRangeText(replacement, start, end, 'end');
    ta.focus();
    updateLivePreview();
  }

  const SNIPPETS = {
    h2: () => insertAtCursor('\n## 섹션 제목\n'),
    h3: () => insertAtCursor('\n### 소제목\n'),
    bold: () => insertAtCursor('강조 텍스트', '**', '**'),
    italic: () => insertAtCursor('기울임', '*', '*'),
    mark: () => insertAtCursor('핵심 문장', '==', '=='),
    kbd: () => insertAtCursor('Ctrl', '[[', ']]'),
    code: () => insertAtCursor('\n```python title="example.py"\nprint("hello igise")\n```\n'),
    math: () => insertAtCursor('\n$$\n\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}\n$$\n'),
    theorem: () => insertAtCursor('\n:::theorem 정리 제목\n여기에 정리 내용을 작성하세요.\n:::\n'),
    proof: () => insertAtCursor('\n:::proof\n여기에 증명 과정을 작성하세요. $\\blacksquare$\n:::\n'),
    mermaid: () =>
      insertAtCursor('\n```mermaid\nflowchart LR\n    A["시작"] --> B["처리"] --> C["완료"]\n```\n'),
    callout: () => insertAtCursor('\n> [!TIP] 팁 제목\n> 여기에 강조할 안내 문구를 작성하세요.\n'),
    tabs: () =>
      insertAtCursor(
        '\n:::tabs\n@tab Python\n```python\nprint("Python")\n```\n@tab TypeScript\n```typescript\nconsole.log("TypeScript");\n```\n:::\n'
      ),
    details: () => insertAtCursor('\n:::details 펼쳐서 자세히 보기\n접혀 있던 상세 내용입니다.\n:::\n'),
    table: () => insertAtCursor('\n| 항목 | 설명 |\n| :--- | :--- |\n| A | 내용 1 |\n| B | 내용 2 |\n'),
    card: () => insertAtCursor('\n:::card https://igise.kro.kr | 사이트 제목 | 한 줄 설명\n'),
    youtube: () => insertAtCursor('\n:::youtube dQw4w9WgXcQ\n'),
    footnote: () => insertAtCursor('[^1]\n\n[^1]: 각주 설명을 여기에 적으세요.'),
  };

  async function uploadImageFile(file) {
    const fd = new FormData();
    fd.append('image', file);
    showToast('이미지 업로드 중…');
    const res = await fetch('/api/admin/upload', {
      method: 'POST',
      credentials: 'same-origin',
      body: fd,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || '업로드 실패');
    return data.url;
  }

  async function saveCurrentPost() {
    const id = els.editPostId.value;
    const payload = {
      title: els.editTitle.value.trim(),
      subtitle: els.editSubtitle.value.trim(),
      slug: els.editSlug.value.trim(),
      category: els.editCategory.value.trim() || '노트',
      tags: els.editTags.value.trim(),
      status: els.editStatus.value,
      series_name: els.editSeriesName.value.trim(),
      series_order: Number(els.editSeriesOrder.value) || 0,
      cover_url: els.editCoverUrl.value.trim(),
      excerpt: els.editExcerpt.value.trim(),
      is_pinned: els.editPinned.checked,
      content_md: els.editContent.value,
    };
    if (!payload.title) {
      showToast('제목을 입력해 주세요.', true);
      els.editTitle.focus();
      return;
    }

    try {
      if (id) {
        const { post } = await api(`/api/admin/posts/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
        els.editSlug.value = post.slug;
        showToast('글이 저장되었습니다.');
      } else {
        const { post } = await api('/api/admin/posts', { method: 'POST', body: JSON.stringify(payload) });
        els.editPostId.value = String(post.id);
        els.editSlug.value = post.slug;
        els.editorHeading.textContent = '글 편집';
        localStorage.removeItem(DRAFT_STORAGE_KEY);
        showToast('새 글이 발행되었습니다.');
      }
      await loadStudioState();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  /* ========================================================================
     Settings & Comments
     ======================================================================== */
  function renderSettingsForm() {
    const s = state.settings;
    if (!s) return;
    els.studioBlogTitle.textContent = s.blog_title || 'i_gise의 기록장';
    els.setBlogTitle.value = s.blog_title || '';
    els.setAuthorName.value = s.author_name || '';
    els.setBlogSubtitle.value = s.blog_subtitle || '';
    els.setAuthorBio.value = s.author_bio || '';
    els.setHomeUrl.value = s.home_url || '';
    els.setCommentsEnabled.checked = Boolean(s.comments_enabled);
  }

  function renderCommentsList() {
    if (state.comments.length === 0) {
      els.adminCommentsList.innerHTML = '<p style="color:var(--ink-3);font-size:0.88rem;">등록된 댓글이 없습니다.</p>';
      return;
    }
    els.adminCommentsList.innerHTML = state.comments
      .map(
        (c) => `
        <div class="admin-post-row" data-comment-id="${c.id}">
          <div style="min-width:0;flex:1;">
            <div style="font-size:0.86rem;margin-bottom:0.2rem;">
              <strong>${esc(c.author_name)}</strong>
              <span style="color:var(--ink-3);margin-left:0.4rem;">on ${esc(c.post_title)}</span>
              ${c.is_hidden ? '<span class="status-pill status-pill--draft" style="margin-left:0.4rem;">숨김</span>' : ''}
            </div>
            <div style="font-size:0.88rem;color:var(--ink-2);">${esc(c.content)}</div>
          </div>
          <div style="display:flex;gap:0.4rem;">
            <button type="button" class="btn btn--ghost btn--sm" data-toggle-hide-comment="${c.is_hidden ? '0' : '1'}">${
          c.is_hidden ? '표시' : '숨김'
        }</button>
            <button type="button" class="btn btn--danger btn--sm" data-delete-comment>삭제</button>
          </div>
        </div>
      `
      )
      .join('');
  }

  /* ========================================================================
     Events
     ======================================================================== */
  function bindEvents() {
    window.BlogRenderer.bindProseInteractions(els.livePreview);

    els.setupForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      els.setupError.textContent = '';
      if (els.setupPassword.value !== els.setupPasswordConfirm.value) {
        els.setupError.textContent = '비밀번호 확인이 일치하지 않습니다.';
        return;
      }
      try {
        await api('/api/admin/setup', { method: 'POST', body: JSON.stringify({ password: els.setupPassword.value }) });
        els.setupForm.reset();
        showToast('블로그 관리자 비밀번호가 설정되었습니다.');
        await loadStudioState();
      } catch (err) {
        els.setupError.textContent = err.message;
      }
    });

    els.loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      els.loginError.textContent = '';
      try {
        await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: els.loginPassword.value }) });
        els.loginForm.reset();
        await loadStudioState();
      } catch (err) {
        els.loginError.textContent = err.message;
      }
    });

    els.logoutBtn.addEventListener('click', async () => {
      await api('/api/admin/logout', { method: 'POST' });
      await checkAuth();
      showToast('로그아웃되었습니다.');
    });

    document.querySelectorAll('.studio-tab').forEach((t) => {
      t.addEventListener('click', () => switchTab(t.dataset.tab));
    });

    els.newPostBtn.addEventListener('click', startNewPost);
    els.savePostBtn.addEventListener('click', saveCurrentPost);

    document.querySelectorAll('[data-view-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        els.splitWorkspace.setAttribute('data-mode', b.dataset.viewMode);
      });
    });

    els.adminPostsList.addEventListener('click', async (e) => {
      const row = e.target.closest('[data-post-id]');
      if (!row) return;
      const id = Number(row.dataset.postId);
      if (e.target.closest('[data-edit-post]')) {
        await openPostEditor(id);
      } else if (e.target.closest('[data-delete-post]')) {
        if (!window.confirm('이 글을 정말 삭제할까요? 연결된 댓글도 함께 삭제됩니다.')) return;
        try {
          await api(`/api/admin/posts/${id}`, { method: 'DELETE' });
          showToast('글이 삭제되었습니다.');
          await loadStudioState();
        } catch (err) {
          showToast(err.message, true);
        }
      }
    });

    els.editorToolbar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-insert]');
      if (!btn) return;
      const fn = SNIPPETS[btn.dataset.insert];
      if (fn) fn();
    });

    els.editContent.addEventListener('input', () => {
      clearTimeout(state.previewTimer);
      state.previewTimer = setTimeout(updateLivePreview, 180);
    });

    // Ctrl+S / Cmd+S to save while editing
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        if (document.getElementById('panel-editor').classList.contains('is-active')) {
          e.preventDefault();
          saveCurrentPost();
        }
      }
    });

    // Image upload buttons (cover & inline)
    els.uploadCoverBtn.addEventListener('click', () => els.coverFileInput.click());
    els.coverFileInput.addEventListener('change', async () => {
      const file = els.coverFileInput.files?.[0];
      if (!file) return;
      try {
        const url = await uploadImageFile(file);
        els.editCoverUrl.value = url;
        showToast('커버 이미지가 업로드되었습니다.');
      } catch (err) {
        showToast(err.message, true);
      } finally {
        els.coverFileInput.value = '';
      }
    });

    els.uploadInlineImgBtn.addEventListener('click', () => els.inlineFileInput.click());
    els.inlineFileInput.addEventListener('change', async () => {
      const file = els.inlineFileInput.files?.[0];
      if (!file) return;
      try {
        const url = await uploadImageFile(file);
        insertAtCursor(`\n![이미지 설명](${url})\n`);
        showToast('이미지가 본문에 삽입되었습니다.');
      } catch (err) {
        showToast(err.message, true);
      } finally {
        els.inlineFileInput.value = '';
      }
    });

    // Drag & Drop + Clipboard Paste image upload directly in editor
    els.editContent.addEventListener('dragover', (e) => {
      e.preventDefault();
      els.editContent.classList.add('is-dragover');
    });
    els.editContent.addEventListener('dragleave', () => els.editContent.classList.remove('is-dragover'));
    els.editContent.addEventListener('drop', async (e) => {
      e.preventDefault();
      els.editContent.classList.remove('is-dragover');
      const file = Array.from(e.dataTransfer?.files || []).find((f) => f.type.startsWith('image/'));
      if (!file) return;
      try {
        const url = await uploadImageFile(file);
        insertAtCursor(`\n![${file.name.replace(/\.[^.]+$/, '')}](${url})\n`);
        showToast('이미지가 업로드되었습니다.');
      } catch (err) {
        showToast(err.message, true);
      }
    });

    els.editContent.addEventListener('paste', async (e) => {
      const items = Array.from(e.clipboardData?.items || []);
      const imgItem = items.find((i) => i.type.startsWith('image/'));
      if (!imgItem) return;
      e.preventDefault();
      const file = imgItem.getAsFile();
      if (!file) return;
      try {
        const url = await uploadImageFile(file);
        insertAtCursor(`\n![붙여넣은 이미지](${url})\n`);
        showToast('붙여넣은 이미지가 업로드되었습니다.');
      } catch (err) {
        showToast(err.message, true);
      }
    });

    // Settings & Comments moderation
    els.settingsForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const { settings } = await api('/api/admin/settings', {
          method: 'PUT',
          body: JSON.stringify({
            blog_title: els.setBlogTitle.value,
            author_name: els.setAuthorName.value,
            blog_subtitle: els.setBlogSubtitle.value,
            author_bio: els.setAuthorBio.value,
            home_url: els.setHomeUrl.value,
            comments_enabled: els.setCommentsEnabled.checked,
          }),
        });
        state.settings = settings;
        renderSettingsForm();
        showToast('블로그 설정이 저장되었습니다.');
      } catch (err) {
        showToast(err.message, true);
      }
    });

    els.adminCommentsList.addEventListener('click', async (e) => {
      const row = e.target.closest('[data-comment-id]');
      if (!row) return;
      const id = Number(row.dataset.commentId);
      const hideBtn = e.target.closest('[data-toggle-hide-comment]');
      if (hideBtn) {
        const isHidden = hideBtn.dataset.toggleHideComment === '1';
        await api(`/api/admin/comments/${id}/hide`, {
          method: 'PUT',
          body: JSON.stringify({ is_hidden: isHidden }),
        });
        await loadStudioState();
        showToast(isHidden ? '댓글을 숨겼습니다.' : '댓글을 다시 표시합니다.');
      } else if (e.target.closest('[data-delete-comment]')) {
        if (!window.confirm('이 댓글을 영구 삭제할까요?')) return;
        await api(`/api/comments/${id}`, { method: 'DELETE' });
        await loadStudioState();
        showToast('댓글이 삭제되었습니다.');
      }
    });

    els.passwordForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (els.newPw.value !== els.newPwConfirm.value) {
        showToast('새 비밀번호 확인이 일치하지 않습니다.', true);
        return;
      }
      try {
        await api('/api/admin/password', {
          method: 'POST',
          body: JSON.stringify({ current_password: els.curPw.value, new_password: els.newPw.value }),
        });
        els.passwordForm.reset();
        showToast('관리자 비밀번호가 변경되었습니다.');
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  bindEvents();
  checkAuth();
})();
