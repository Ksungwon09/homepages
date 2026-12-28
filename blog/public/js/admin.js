'use strict';

(function () {
  const DRAFT_STORAGE_KEY = 'igise_blog_unsaved_draft';

  const state = {
    settings: null,
    posts: [],
    comments: [],
    editorMode: 'visual', // 'visual' (간편 작성) | 'markdown' (마크다운 원본)
    statusFilter: 'all',
    searchQuery: '',
    dirty: false,
    previewTimer: null,
    toastTimer: null,
  };

  let visualEditor = null;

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
    postStatusFilters: document.getElementById('postStatusFilters'),
    adminPostSearch: document.getElementById('adminPostSearch'),
    adminPostsList: document.getElementById('adminPostsList'),
    editorHeading: document.getElementById('editorHeading'),
    dirtyBadge: document.getElementById('dirtyBadge'),
    savePostBtn: document.getElementById('savePostBtn'),
    fullPreviewBtn: document.getElementById('fullPreviewBtn'),
    livePostLink: document.getElementById('livePostLink'),
    metaDrawer: document.getElementById('metaDrawer'),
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
    visualModeWrap: document.getElementById('visualModeWrap'),
    markdownModeWrap: document.getElementById('markdownModeWrap'),
    visualToolbar: document.getElementById('visualToolbar'),
    visualSizeSelect: document.getElementById('visualSizeSelect'),
    visualBlocksRoot: document.getElementById('visualBlocksRoot'),
    addBlockChips: document.getElementById('addBlockChips'),
    editorToolbar: document.getElementById('editorToolbar'),
    splitWorkspace: document.getElementById('splitWorkspace'),
    editContent: document.getElementById('editContent'),
    livePreview: document.getElementById('livePreview'),
    editorStats: document.getElementById('editorStats'),
    previewModal: document.getElementById('previewModal'),
    previewModalTitle: document.getElementById('previewModalTitle'),
    previewModalProse: document.getElementById('previewModalProse'),
    closePreviewModalBtn: document.getElementById('closePreviewModalBtn'),
    linkModal: document.getElementById('linkModal'),
    linkModalForm: document.getElementById('linkModalForm'),
    linkModalUrl: document.getElementById('linkModalUrl'),
    linkModalLabel: document.getElementById('linkModalLabel'),
    closeLinkModalBtn: document.getElementById('closeLinkModalBtn'),
    cancelLinkModalBtn: document.getElementById('cancelLinkModalBtn'),
    settingsForm: document.getElementById('settingsForm'),
    setBlogTitle: document.getElementById('setBlogTitle'),
    setAuthorName: document.getElementById('setAuthorName'),
    setBlogSubtitle: document.getElementById('setBlogSubtitle'),
    setAuthorBio: document.getElementById('setAuthorBio'),
    setHomeUrl: document.getElementById('setHomeUrl'),
    setCommentsEnabled: document.getElementById('setCommentsEnabled'),
    setShowRss: document.getElementById('setShowRss'),
    adminCommentsList: document.getElementById('adminCommentsList'),
    passwordForm: document.getElementById('passwordForm'),
    curPw: document.getElementById('curPw'),
    newPw: document.getElementById('newPw'),
    newPwConfirm: document.getElementById('newPwConfirm'),
    toast: document.getElementById('toast'),
  };

  function setDirty(flag) {
    state.dirty = Boolean(flag);
    if (els.dirtyBadge) {
      els.dirtyBadge.classList.toggle('hidden', !state.dirty);
    }
  }

  function updateLivePostLink(slug) {
    if (!els.livePostLink) return;
    if (slug) {
      els.livePostLink.href = `/post/${encodeURIComponent(slug)}`;
      els.livePostLink.classList.remove('hidden');
    } else {
      els.livePostLink.classList.add('hidden');
    }
  }

  function openLinkModal(selectedText = '') {
    if (!els.linkModal) return;
    els.linkModalForm.reset();
    els.linkModalLabel.value = selectedText || '';
    els.linkModal.classList.add('is-open');
    els.linkModalUrl.focus();
  }

  function closeLinkModal() {
    els.linkModal?.classList.remove('is-open');
  }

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

  function switchTab(name) {
    document.querySelectorAll('.studio-tab').forEach((t) => {
      const active = t.dataset.tab === name;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.studio-panel').forEach((p) => p.classList.toggle('is-active', p.id === `panel-${name}`));
    if (name === 'editor') syncMetaDrawerForViewport();
  }

  function updateStats(md) {
    const text = String(md || '');
    const chars = text.length;
    const mins = Math.max(
      1,
      Math.ceil((text.match(/[가-힣]/g) || []).length / 420 + (text.match(/[a-zA-Z0-9]+/g) || []).length / 200)
    );
    els.editorStats.textContent = `${chars.toLocaleString()}자 · 약 ${mins}분 읽기`;
    if (!els.editPostId.value) {
      localStorage.setItem(DRAFT_STORAGE_KEY, text);
    }
  }

  function getCurrentMarkdown() {
    if (state.editorMode === 'visual' && visualEditor) {
      return visualEditor.toMarkdown();
    }
    return els.editContent.value;
  }

  function setEditorMode(mode) {
    if (mode === state.editorMode) return;
    if (mode === 'markdown') {
      // Sync visual blocks -> markdown source
      if (visualEditor) {
        els.editContent.value = visualEditor.toMarkdown();
      }
      state.editorMode = 'markdown';
      els.visualModeWrap.classList.add('hidden');
      els.markdownModeWrap.classList.remove('hidden');
      // Default to single edit pane on narrow screens so mobile stays spacious
      if (window.innerWidth <= 768) {
        els.splitWorkspace.setAttribute('data-mode', 'edit');
      }
      updateLivePreview();
    } else {
      // Sync markdown source -> visual blocks
      state.editorMode = 'visual';
      els.markdownModeWrap.classList.add('hidden');
      els.visualModeWrap.classList.remove('hidden');
      if (visualEditor) {
        visualEditor.loadFromMarkdown(els.editContent.value);
      }
    }

    document.querySelectorAll('[data-editor-mode]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.editorMode === state.editorMode);
    });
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
     Posts List (with status filter & instant search)
     ======================================================================== */
  function renderPostsList() {
    let list = state.posts;
    if (state.statusFilter !== 'all') {
      list = list.filter((p) => p.status === state.statusFilter);
    }
    if (state.searchQuery) {
      const q = state.searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          (p.title || '').toLowerCase().includes(q) ||
          (p.tags || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
      );
    }

    if (list.length === 0) {
      els.adminPostsList.innerHTML =
        '<p style="text-align:center;color:var(--ink-3);padding:1.5rem 0;">표시할 글이 없습니다.</p>';
      return;
    }

    els.adminPostsList.innerHTML = list
      .map((p) => {
        const statusLabel = p.status === 'published' ? '공개' : p.status === 'draft' ? '초안' : '링크 공유';
        const statusCls = p.status === 'published' ? '' : `status-pill--${p.status}`;
        return `
          <div class="admin-post-row" data-post-id="${p.id}">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;margin-bottom:0.2rem;">
                <strong style="font-size:0.97rem;word-break:keep-all;">${esc(p.title)}</strong>
                <span class="status-pill ${statusCls}">${statusLabel}</span>
                ${p.is_pinned ? '<span class="status-pill">PINNED</span>' : ''}
              </div>
              <div style="font-family:var(--font-mono);font-size:0.74rem;color:var(--ink-3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                /post/${esc(p.slug)} · ${esc(p.category)} · 조회 ${p.views || 0} · 공감 ${p.likes || 0}
              </div>
            </div>
            <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
              <a href="/post/${encodeURIComponent(p.slug)}" target="_blank" rel="noopener noreferrer" class="btn btn--ghost btn--sm">보기 ↗</a>
              <button type="button" class="btn btn--ghost btn--sm" data-edit-post>편집</button>
              <button type="button" class="btn btn--danger btn--sm" data-delete-post>삭제</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function syncMetaDrawerForViewport() {
    if (window.innerWidth <= 768) {
      els.metaDrawer.removeAttribute('open');
    } else {
      els.metaDrawer.setAttribute('open', '');
    }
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

    const savedDraft = localStorage.getItem(DRAFT_STORAGE_KEY) || '';
    els.editContent.value = savedDraft;
    visualEditor.loadFromMarkdown(savedDraft);
    updateLivePreview();
    updateStats(savedDraft);
    updateLivePostLink('');
    setDirty(false);
    syncMetaDrawerForViewport();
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

      const md = post.content_md || '';
      els.editContent.value = md;
      visualEditor.loadFromMarkdown(md);
      updateLivePreview();
      updateStats(md);
      updateLivePostLink(post.slug);
      setDirty(false);
      syncMetaDrawerForViewport();
      switchTab('editor');
    } catch (err) {
      showToast(err.message, true);
    }
  }

  /* ========================================================================
     Markdown Mode Live Preview & Snippets
     ======================================================================== */
  function updateLivePreview() {
    const md = els.editContent.value;
    window.BlogRenderer.renderMarkdownInto(els.livePreview, md || '*미리보기가 여기에 실시간으로 표시됩니다.*');
    updateStats(md);
  }

  function insertAtCursor(snippet, wrapPrefix = '', wrapSuffix = '') {
    const ta = els.editContent;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = ta.value.slice(start, end);
    const replacement = wrapPrefix || wrapSuffix ? `${wrapPrefix}${selected || snippet}${wrapSuffix}` : snippet;
    ta.setRangeText(replacement, start, end, 'end');
    ta.focus();
    setDirty(true);
    updateLivePreview();
  }

  const SNIPPETS = {
    h2: () => insertAtCursor('\n## 섹션 제목\n'),
    h3: () => insertAtCursor('\n### 소제목\n'),
    bold: () => insertAtCursor('강조 텍스트', '**', '**'),
    italic: () => insertAtCursor('기울임', '*', '*'),
    sizeLg: () => insertAtCursor('큰 글씨', '<span class="fs-lg">', '</span>'),
    mark: () => insertAtCursor('핵심 문장', '==', '=='),
    kbd: () => insertAtCursor('Ctrl', '[[', ']]'),
    code: () => insertAtCursor('\n```python title="example.py"\nprint("hello igise")\n```\n'),
    html: () =>
      insertAtCursor(
        '\n:::html title="인터랙티브 위젯"\n<div style="display:flex;gap:10px;align-items:center;">\n  <strong id="v">0</strong>\n  <button onclick="document.getElementById(\'v\').textContent=Number(document.getElementById(\'v\').textContent)+1" style="background:#2591e6;color:#fff;border:0;border-radius:6px;padding:6px 12px;cursor:pointer;">+1</button>\n</div>\n:::\n'
      ),
    math: () => insertAtCursor('\n$$\n\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}\n$$\n'),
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

  async function saveCurrentPost() {
    const id = els.editPostId.value;
    const contentMd = getCurrentMarkdown();
    els.editContent.value = contentMd;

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
      content_md: contentMd,
    };
    if (!payload.title) {
      showToast('제목을 입력해 주세요.', true);
      els.editTitle.focus();
      return;
    }

    try {
      let savedSlug = '';
      if (id) {
        const { post } = await api(`/api/admin/posts/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
        els.editSlug.value = post.slug;
        savedSlug = post.slug;
        showToast('글이 저장되었습니다.');
      } else {
        const { post } = await api('/api/admin/posts', { method: 'POST', body: JSON.stringify(payload) });
        els.editPostId.value = String(post.id);
        els.editSlug.value = post.slug;
        savedSlug = post.slug;
        els.editorHeading.textContent = '글 편집';
        localStorage.removeItem(DRAFT_STORAGE_KEY);
        showToast('새 글이 발행되었습니다.');
      }
      updateLivePostLink(savedSlug);
      setDirty(false);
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
    if (els.setShowRss) els.setShowRss.checked = s.show_rss_link !== false;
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
            <div style="font-size:0.88rem;color:var(--ink-2);word-break:break-word;">${esc(c.content)}</div>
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
     Bind Events
     ======================================================================== */
  function bindEvents() {
    window.BlogRenderer.bindProseInteractions(els.livePreview);
    window.BlogRenderer.bindProseInteractions(els.previewModalProse);

    visualEditor = window.BlogVisualEditor.createVisualEditor({
      rootEl: els.visualBlocksRoot,
      onChange: (md) => {
        els.editContent.value = md;
        setDirty(true);
        updateStats(md);
      },
      onUploadImage: uploadImageFile,
      onShowToast: showToast,
      onRequestLink: openLinkModal,
    });
    visualEditor.loadFromMarkdown('');

    // Auth forms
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

    // Studio tabs
    document.querySelectorAll('.studio-tab').forEach((t) => {
      t.addEventListener('click', () => switchTab(t.dataset.tab));
    });

    // Posts filter & search
    els.postStatusFilters.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-status-filter]');
      if (!chip) return;
      state.statusFilter = chip.dataset.statusFilter;
      els.postStatusFilters.querySelectorAll('.filter-chip').forEach((c) => c.classList.toggle('is-active', c === chip));
      renderPostsList();
    });

    els.adminPostSearch.addEventListener('input', () => {
      state.searchQuery = els.adminPostSearch.value.trim();
      renderPostsList();
    });

    els.newPostBtn.addEventListener('click', startNewPost);
    els.savePostBtn.addEventListener('click', saveCurrentPost);

    // Editor Mode Switcher (간편 작성 / 마크다운)
    document.querySelectorAll('[data-editor-mode]').forEach((b) => {
      b.addEventListener('click', () => setEditorMode(b.dataset.editorMode));
    });

    // Full Preview Modal
    els.fullPreviewBtn.addEventListener('click', () => {
      const md = getCurrentMarkdown();
      els.previewModalTitle.textContent = els.editTitle.value.trim() || '글 미리보기';
      window.BlogRenderer.renderMarkdownInto(els.previewModalProse, md || '*작성된 본문이 아직 없습니다.*');
      els.previewModal.classList.add('is-open');
    });

    els.closePreviewModalBtn.addEventListener('click', () => els.previewModal.classList.remove('is-open'));
    els.previewModal.addEventListener('click', (e) => {
      if (e.target === els.previewModal) els.previewModal.classList.remove('is-open');
    });

    // Custom Link Modal (replaces browser prompt in visual mode)
    els.closeLinkModalBtn?.addEventListener('click', closeLinkModal);
    els.cancelLinkModalBtn?.addEventListener('click', closeLinkModal);
    els.linkModal?.addEventListener('click', (e) => {
      if (e.target === els.linkModal) closeLinkModal();
    });
    els.linkModalForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const ok = visualEditor?.insertLink(els.linkModalUrl.value, els.linkModalLabel.value);
      if (ok) closeLinkModal();
    });

    // Mark dirty when editing post title or metadata
    [
      els.editTitle,
      els.editSubtitle,
      els.editSlug,
      els.editCategory,
      els.editTags,
      els.editStatus,
      els.editSeriesName,
      els.editSeriesOrder,
      els.editCoverUrl,
      els.editExcerpt,
      els.editPinned,
    ].forEach((field) => {
      field?.addEventListener('input', () => setDirty(true));
      field?.addEventListener('change', () => setDirty(true));
    });

    // Visual mode rich formatting toolbar (use mousedown preventDefault so text selection stays intact!)
    els.visualToolbar.addEventListener('mousedown', (e) => {
      if (e.target.closest('button')) e.preventDefault();
    });

    els.visualToolbar.addEventListener('click', (e) => {
      const cmdBtn = e.target.closest('[data-vcmd]');
      if (cmdBtn) {
        visualEditor.applyInlineCommand(cmdBtn.dataset.vcmd);
        return;
      }
      const colorBtn = e.target.closest('[data-vcolor]');
      if (colorBtn) {
        visualEditor.applyInlineCommand('color', colorBtn.dataset.vcolor);
        return;
      }
      const alignBtn = e.target.closest('[data-valign]');
      if (alignBtn) {
        visualEditor.applyInlineCommand('align', alignBtn.dataset.valign);
      }
    });

    els.visualSizeSelect.addEventListener('change', () => {
      visualEditor.applyInlineCommand('size', els.visualSizeSelect.value);
      els.visualSizeSelect.value = 'md';
    });

    els.addBlockChips.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-add-block]');
      if (!btn) return;
      visualEditor.addBlock(btn.dataset.addBlock);
    });

    // Markdown split/edit/preview toggle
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
      setDirty(true);
      clearTimeout(state.previewTimer);
      state.previewTimer = setTimeout(updateLivePreview, 180);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        els.previewModal.classList.remove('is-open');
        closeLinkModal();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        if (document.getElementById('panel-editor').classList.contains('is-active')) {
          e.preventDefault();
          saveCurrentPost();
        }
      }
    });

    window.addEventListener('beforeunload', (e) => {
      if (state.dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    });

    // Cover & inline image uploads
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
            show_rss_link: els.setShowRss ? els.setShowRss.checked : true,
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
  syncMetaDrawerForViewport();
  checkAuth();
})();
