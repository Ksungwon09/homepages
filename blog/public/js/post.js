'use strict';

(function () {
  const slug = decodeURIComponent(window.location.pathname.replace(/^\/post\//, '').replace(/\/$/, ''));
  let currentPost = null;
  let viewerState = { liked: false, is_admin: false };
  let likePending = false;
  let searchTimer = null;
  let cmdIdx = -1;

  const els = {
    readingProgress: document.getElementById('readingProgress'),
    headerTitle: document.getElementById('headerTitle'),
    homeBackLink: document.getElementById('homeBackLink'),
    footerCopy: document.getElementById('footerCopy'),
    articleMeta: document.getElementById('articleMeta'),
    articleTitle: document.getElementById('articleTitle'),
    articleSubtitle: document.getElementById('articleSubtitle'),
    articleTags: document.getElementById('articleTags'),
    articleCover: document.getElementById('articleCover'),
    seriesBox: document.getElementById('seriesBox'),
    articleProse: document.getElementById('articleProse'),
    tocDrawer: document.getElementById('tocDrawer'),
    tocList: document.getElementById('tocList'),
    clapBtn: document.getElementById('clapBtn'),
    likeLabel: document.getElementById('likeLabel'),
    likeCount: document.getElementById('likeCount'),
    copyUrlBtn: document.getElementById('copyUrlBtn'),
    postNavGrid: document.getElementById('postNavGrid'),
    commentsSection: document.getElementById('commentsSection'),
    commentCount: document.getElementById('commentCount'),
    commentForm: document.getElementById('commentForm'),
    commentAuthor: document.getElementById('commentAuthor'),
    commentPassword: document.getElementById('commentPassword'),
    commentContent: document.getElementById('commentContent'),
    commentCharCount: document.getElementById('commentCharCount'),
    commentStatus: document.getElementById('commentStatus'),
    commentSubmitBtn: document.getElementById('commentSubmitBtn'),
    commentsList: document.getElementById('commentsList'),
    floatingTopBtn: document.getElementById('floatingTopBtn'),
    openSearchBtn: document.getElementById('openSearchBtn'),
    cmdBackdrop: document.getElementById('cmdBackdrop'),
    cmdInput: document.getElementById('cmdInput'),
    cmdCloseBtn: document.getElementById('cmdCloseBtn'),
    cmdResults: document.getElementById('cmdResults'),
  };

  function esc(s) {
    return window.BlogRenderer.escapeHtml(s);
  }

  function formatDate(d) {
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return '';
    return `${dt.getFullYear()}.${String(dt.getMonth() + 1).padStart(2, '0')}.${String(dt.getDate()).padStart(2, '0')}`;
  }

  function applyPrefs() {
    const theme = localStorage.getItem('igise_blog_theme') || 'default';
    const font = localStorage.getItem('igise_blog_font') || 'sans';
    const size = localStorage.getItem('igise_blog_size') || 'md';

    if (theme === 'default') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-font', font);
    document.documentElement.setAttribute('data-size', size);

    document.querySelectorAll('[data-set-theme]').forEach((b) => b.classList.toggle('is-active', b.dataset.setTheme === theme));
    document.querySelectorAll('[data-set-font]').forEach((b) => b.classList.toggle('is-active', b.dataset.setFont === font));
    document.querySelectorAll('[data-set-size]').forEach((b) => b.classList.toggle('is-active', b.dataset.setSize === size));
  }

  function updateLikeButtonUI(liked, count, animate = false) {
    viewerState.liked = Boolean(liked);
    els.clapBtn.classList.toggle('is-liked', viewerState.liked);
    els.clapBtn.setAttribute('aria-pressed', String(viewerState.liked));
    if (els.likeLabel) els.likeLabel.textContent = viewerState.liked ? '공감함' : '공감';
    if (count !== undefined && count !== null) {
      els.likeCount.textContent = String(count);
    }
    if (animate) {
      els.clapBtn.classList.remove('is-pop');
      void els.clapBtn.offsetWidth;
      els.clapBtn.classList.add('is-pop');
    }
  }

  function renderToc(toc) {
    if (!toc || toc.length === 0) {
      els.tocDrawer.style.display = 'none';
      return;
    }
    els.tocDrawer.style.display = '';
    if (window.innerWidth <= 980) {
      els.tocDrawer.removeAttribute('open');
    } else {
      els.tocDrawer.setAttribute('open', '');
    }

    els.tocList.innerHTML = toc
      .map(
        (item) =>
          `<li><a class="toc-link toc-link--l${item.level}" href="#${esc(item.id)}" data-toc-id="${esc(item.id)}">${esc(
            item.text
          )}</a></li>`
      )
      .join('');

    const links = Array.from(els.tocList.querySelectorAll('.toc-link'));
    const headings = toc.map((t) => document.getElementById(t.id)).filter(Boolean);

    function updateActive() {
      let currentId = headings[0]?.id || '';
      for (const h of headings) {
        if (h.getBoundingClientRect().top <= 120) currentId = h.id;
      }
      links.forEach((l) => l.classList.toggle('is-active', l.dataset.tocId === currentId));
    }
    window.addEventListener('scroll', updateActive, { passive: true });
    updateActive();
  }

  function renderCommentHtml(c) {
    return `
      <div class="comment-item" data-comment-id="${c.id}">
        <div class="comment-item__head">
          <div>
            <span class="comment-item__author">${esc(c.author_name)}</span>
            ${c.is_admin ? '<span class="comment-item__badge">작성자</span>' : ''}
          </div>
          <div>
            <span class="comment-item__date">${formatDate(c.created_at)}</span>
            <button type="button" class="comment-del-btn" data-open-del="${c.id}">삭제</button>
          </div>
        </div>
        <p class="comment-item__body">${esc(c.content)}</p>
        <div class="comment-del-panel hidden" data-del-panel="${c.id}">
          ${
            viewerState.is_admin
              ? '<span style="font-size:0.8rem;color:var(--ink-2);">관리자 권한으로 이 댓글을 삭제할까요?</span>'
              : '<input type="password" class="comment-input comment-del-pw" placeholder="작성 시 설정한 삭제 비밀번호" aria-label="댓글 삭제 비밀번호" />'
          }
          <div style="display:flex;gap:0.4rem;">
            <button type="button" class="btn-inline-danger" data-confirm-del="${c.id}">삭제 확인</button>
            <button type="button" class="btn-inline-ghost" data-cancel-del="${c.id}">취소</button>
          </div>
          <span class="comment-del-err" style="font-size:0.78rem;color:var(--danger);"></span>
        </div>
      </div>
    `;
  }

  function renderComments(comments) {
    els.commentCount.textContent = String(comments.length);
    if (comments.length === 0) {
      els.commentsList.innerHTML = '<div class="empty-state" style="padding: 1.5rem 0;">첫 댓글을 남겨 보세요.</div>';
      return;
    }
    els.commentsList.innerHTML = comments.map(renderCommentHtml).join('');
  }

  /* ⌘K Search inside article page */
  function updateCmdSelection() {
    const items = Array.from(els.cmdResults.querySelectorAll('.cmd-item'));
    items.forEach((el, idx) => {
      const selected = idx === cmdIdx;
      el.classList.toggle('is-selected', selected);
      el.setAttribute('aria-selected', String(selected));
      if (selected) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function openSearch() {
    els.cmdBackdrop.classList.add('is-open');
    cmdIdx = -1;
    els.cmdInput.focus();
    runQuickSearch(els.cmdInput.value);
  }

  function closeSearch() {
    els.cmdBackdrop.classList.remove('is-open');
    cmdIdx = -1;
  }

  async function runQuickSearch(q) {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    const res = await fetch(`/api/posts?${params.toString()}`);
    const data = await res.json();
    const posts = (data.posts || []).slice(0, 12);
    cmdIdx = posts.length > 0 ? 0 : -1;
    if (posts.length === 0) {
      els.cmdResults.innerHTML = '<div class="empty-state">검색 결과가 없습니다.</div>';
      return;
    }
    els.cmdResults.innerHTML = posts
      .map(
        (p, idx) => `
        <a class="cmd-item ${idx === 0 ? 'is-selected' : ''}" role="option" aria-selected="${idx === 0}" href="/post/${encodeURIComponent(p.slug)}">
          <div class="cmd-item__title">${esc(p.title)}</div>
          <div class="cmd-item__sub">${esc(p.category)} · ${formatDate(p.published_at)}</div>
        </a>
      `
      )
      .join('');
  }

  function bindEvents() {
    document.querySelectorAll('[data-set-theme]').forEach((b) => {
      b.addEventListener('click', () => {
        localStorage.setItem('igise_blog_theme', b.dataset.setTheme);
        applyPrefs();
        if (currentPost) {
          const { toc } = window.BlogRenderer.renderMarkdownInto(els.articleProse, currentPost.content_md);
          renderToc(toc);
        }
      });
    });

    document.querySelectorAll('[data-set-font]').forEach((b) => {
      b.addEventListener('click', () => {
        localStorage.setItem('igise_blog_font', b.dataset.setFont);
        applyPrefs();
      });
    });

    document.querySelectorAll('[data-set-size]').forEach((b) => {
      b.addEventListener('click', () => {
        localStorage.setItem('igise_blog_size', b.dataset.setSize);
        applyPrefs();
      });
    });

    // Reading progress bar + floating back-to-top visibility
    window.addEventListener(
      'scroll',
      () => {
        const doc = document.documentElement;
        const max = doc.scrollHeight - window.innerHeight;
        const pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
        els.readingProgress.style.width = `${pct.toFixed(1)}%`;
        els.floatingTopBtn?.classList.toggle('is-visible', window.scrollY > 500);
      },
      { passive: true }
    );

    els.floatingTopBtn?.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // 1-per-visitor Like Toggle with in-flight lock
    els.clapBtn.addEventListener('click', async () => {
      if (!currentPost || likePending) return;
      likePending = true;
      els.clapBtn.disabled = true;
      try {
        const res = await fetch(`/api/posts/${encodeURIComponent(currentPost.slug)}/like`, {
          method: 'POST',
          credentials: 'same-origin',
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          updateLikeButtonUI(data.liked, data.likes, true);
        }
      } catch {
      } finally {
        likePending = false;
        els.clapBtn.disabled = false;
      }
    });

    els.copyUrlBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        els.copyUrlBtn.textContent = '링크 복사됨 ✓';
        setTimeout(() => {
          els.copyUrlBtn.textContent = '글 링크 복사';
        }, 1800);
      } catch {
        window.prompt('링크 복사:', window.location.href);
      }
    });

    // Comment char counter
    els.commentContent.addEventListener('input', () => {
      els.commentCharCount.textContent = `${els.commentContent.value.length} / 1200`;
    });

    // Comment submit (optimistic append, no extra GET refetch)
    els.commentForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!currentPost) return;
      els.commentSubmitBtn.disabled = true;
      els.commentStatus.textContent = '등록 중…';
      try {
        const res = await fetch(`/api/posts/${encodeURIComponent(currentPost.slug)}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            author_name: els.commentAuthor.value.trim(),
            delete_password: els.commentPassword.value,
            content: els.commentContent.value.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          els.commentStatus.textContent = data.error || '등록에 실패했습니다.';
          return;
        }
        els.commentContent.value = '';
        els.commentPassword.value = '';
        els.commentCharCount.textContent = '0 / 1200';
        els.commentStatus.textContent = '댓글이 등록되었습니다.';

        // Remove empty-state placeholder if present and append new comment directly
        const empty = els.commentsList.querySelector('.empty-state');
        if (empty) empty.remove();
        els.commentsList.insertAdjacentHTML('beforeend', renderCommentHtml(data.comment));
        els.commentCount.textContent = String(els.commentsList.querySelectorAll('.comment-item').length);
      } catch {
        els.commentStatus.textContent = '네트워크 오류가 발생했습니다.';
      } finally {
        els.commentSubmitBtn.disabled = false;
      }
    });

    // Inline comment deletion panel (zero window.prompt!)
    els.commentsList.addEventListener('click', async (e) => {
      const openBtn = e.target.closest('[data-open-del]');
      if (openBtn) {
        const id = openBtn.dataset.openDel;
        const panel = els.commentsList.querySelector(`[data-del-panel="${id}"]`);
        if (panel) {
          panel.classList.toggle('hidden');
          const input = panel.querySelector('.comment-del-pw');
          if (!panel.classList.contains('hidden') && input) input.focus();
        }
        return;
      }

      const cancelBtn = e.target.closest('[data-cancel-del]');
      if (cancelBtn) {
        const panel = els.commentsList.querySelector(`[data-del-panel="${cancelBtn.dataset.cancelDel}"]`);
        if (panel) panel.classList.add('hidden');
        return;
      }

      const confirmBtn = e.target.closest('[data-confirm-del]');
      if (confirmBtn) {
        const id = confirmBtn.dataset.confirmDel;
        const panel = els.commentsList.querySelector(`[data-del-panel="${id}"]`);
        const pwInput = panel?.querySelector('.comment-del-pw');
        const errEl = panel?.querySelector('.comment-del-err');
        if (errEl) errEl.textContent = '';

        confirmBtn.disabled = true;
        try {
          const res = await fetch(`/api/comments/${id}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ delete_password: pwInput ? pwInput.value : '' }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            if (errEl) errEl.textContent = data.error || '삭제할 수 없습니다.';
            return;
          }
          confirmBtn.closest('.comment-item')?.remove();
          const remaining = els.commentsList.querySelectorAll('.comment-item').length;
          els.commentCount.textContent = String(remaining);
          if (remaining === 0) {
            els.commentsList.innerHTML = '<div class="empty-state" style="padding: 1.5rem 0;">첫 댓글을 남겨 보세요.</div>';
          }
        } finally {
          confirmBtn.disabled = false;
        }
      }
    });

    // ⌘K Search modal
    els.openSearchBtn?.addEventListener('click', openSearch);
    els.cmdCloseBtn?.addEventListener('click', closeSearch);
    els.cmdBackdrop?.addEventListener('click', (e) => {
      if (e.target === els.cmdBackdrop) closeSearch();
    });
    els.cmdInput?.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => runQuickSearch(els.cmdInput.value), 160);
    });
    els.cmdInput?.addEventListener('keydown', (e) => {
      const items = els.cmdResults.querySelectorAll('.cmd-item');
      if (items.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        cmdIdx = (cmdIdx + 1) % items.length;
        updateCmdSelection();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        cmdIdx = (cmdIdx - 1 + items.length) % items.length;
        updateCmdSelection();
      } else if (e.key === 'Enter' && cmdIdx >= 0 && items[cmdIdx]) {
        e.preventDefault();
        window.location.href = items[cmdIdx].href;
      }
    });
    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSearch();
      } else if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        openSearch();
      } else if (e.key === 'Escape') {
        closeSearch();
      }
    });
  }

  async function init() {
    applyPrefs();
    bindEvents();
    window.BlogRenderer.bindProseInteractions(els.articleProse);

    try {
      const res = await fetch(`/api/posts/${encodeURIComponent(slug)}`, { credentials: 'same-origin' });
      if (!res.ok) {
        els.articleTitle.textContent = '글을 찾을 수 없습니다 (404)';
        els.articleSubtitle.textContent = '요청하신 주소의 글이 삭제되었거나 비공개 상태입니다.';
        els.articleProse.innerHTML = '<p><a href="/">← 블로그 홈으로 돌아가기</a></p>';
        els.commentsSection.style.display = 'none';
        els.clapBtn.style.display = 'none';
        return;
      }
      const data = await res.json();
      const { post, settings, viewer, series, nav, comments } = data;
      currentPost = post;
      viewerState = {
        liked: Boolean(viewer?.liked),
        is_admin: Boolean(viewer?.is_admin),
      };

      document.title = `${post.title} — ${settings.blog_title || 'i_gise의 기록장'}`;
      els.headerTitle.textContent = settings.blog_title || 'i_gise의 기록장';
      if (settings.home_url) els.homeBackLink.href = settings.home_url;
      els.footerCopy.textContent = `© ${new Date().getFullYear()} ${settings.author_name || 'i_gise'} · blog.igise.kro.kr`;

      els.articleMeta.innerHTML = `
        <span class="post-row__cat">${esc(post.category)}</span>
        <span>· ${formatDate(post.published_at)}</span>
        <span>· ${post.reading_minutes || 1}분 읽기</span>
        <span>· 조회 ${post.views || 0}</span>
      `;
      els.articleTitle.textContent = post.title;
      els.articleSubtitle.textContent = post.subtitle || '';
      els.articleSubtitle.style.display = post.subtitle ? '' : 'none';

      els.articleTags.innerHTML = (post.tags || [])
        .map((t) => `<a class="tag-chip" href="/?tag=${encodeURIComponent(t)}">#${esc(t)}</a>`)
        .join('');

      if (post.cover_url) {
        els.articleCover.innerHTML = `<img src="${esc(post.cover_url)}" alt="" />`;
        els.articleCover.style.display = '';
      }

      if (post.series_name && series && series.length > 0) {
        els.seriesBox.style.display = '';
        els.seriesBox.innerHTML = `
          <div class="series-box__head">SERIES · ${esc(post.series_name)} (${series.length}편)</div>
          <ol>
            ${series
              .map(
                (s) =>
                  `<li class="${s.slug === post.slug ? 'is-current' : ''}"><a href="/post/${encodeURIComponent(
                    s.slug
                  )}">${esc(s.title)}</a></li>`
              )
              .join('')}
          </ol>
        `;
      }

      const { toc } = window.BlogRenderer.renderMarkdownInto(els.articleProse, post.content_md);
      renderToc(toc);

      updateLikeButtonUI(viewerState.liked, post.likes || 0, false);

      const navCards = [];
      if (nav?.newer) {
        navCards.push(
          `<a class="post-nav-card" href="/post/${encodeURIComponent(nav.newer.slug)}"><div class="post-nav-card__dir">← 다음 글</div><div class="post-nav-card__title">${esc(
            nav.newer.title
          )}</div></a>`
        );
      } else {
        navCards.push('<div></div>');
      }
      if (nav?.older) {
        navCards.push(
          `<a class="post-nav-card" href="/post/${encodeURIComponent(nav.older.slug)}" style="text-align: right;"><div class="post-nav-card__dir">이전 글 →</div><div class="post-nav-card__title">${esc(
            nav.older.title
          )}</div></a>`
        );
      }
      els.postNavGrid.innerHTML = navCards.join('');

      if (!settings.comments_enabled) {
        els.commentsSection.style.display = 'none';
      } else {
        renderComments(comments || []);
      }
    } catch (err) {
      console.error('[blog post]', err);
      els.articleTitle.textContent = '글을 불러오는 중 오류가 발생했습니다.';
    }
  }

  init();
})();
