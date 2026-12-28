'use strict';

(function () {
  const slug = decodeURIComponent(window.location.pathname.replace(/^\/post\//, '').replace(/\/$/, ''));
  let currentPost = null;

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
    tocBox: document.getElementById('tocBox'),
    tocList: document.getElementById('tocList'),
    clapBtn: document.getElementById('clapBtn'),
    likeCount: document.getElementById('likeCount'),
    copyUrlBtn: document.getElementById('copyUrlBtn'),
    postNavGrid: document.getElementById('postNavGrid'),
    commentsSection: document.getElementById('commentsSection'),
    commentCount: document.getElementById('commentCount'),
    commentForm: document.getElementById('commentForm'),
    commentAuthor: document.getElementById('commentAuthor'),
    commentPassword: document.getElementById('commentPassword'),
    commentContent: document.getElementById('commentContent'),
    commentStatus: document.getElementById('commentStatus'),
    commentsList: document.getElementById('commentsList'),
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

  function renderToc(toc) {
    if (!toc || toc.length === 0) {
      els.tocBox.style.display = 'none';
      return;
    }
    els.tocBox.style.display = '';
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

  function renderComments(comments) {
    els.commentCount.textContent = String(comments.length);
    if (comments.length === 0) {
      els.commentsList.innerHTML = '<div class="empty-state" style="padding: 1.5rem 0;">첫 댓글을 남겨 보세요.</div>';
      return;
    }
    els.commentsList.innerHTML = comments
      .map(
        (c) => `
        <div class="comment-item" data-comment-id="${c.id}">
          <div class="comment-item__head">
            <div>
              <span class="comment-item__author">${esc(c.author_name)}</span>
              ${c.is_admin ? '<span class="comment-item__badge">작성자</span>' : ''}
            </div>
            <div>
              <span class="comment-item__date">${formatDate(c.created_at)}</span>
              <button type="button" class="comment-del-btn" data-del-comment="${c.id}">삭제</button>
            </div>
          </div>
          <p class="comment-item__body">${esc(c.content)}</p>
        </div>
      `
      )
      .join('');
  }

  function bindEvents() {
    document.querySelectorAll('[data-set-theme]').forEach((b) => {
      b.addEventListener('click', () => {
        localStorage.setItem('igise_blog_theme', b.dataset.setTheme);
        applyPrefs();
        // Re-render mermaid diagram palette cleanly on theme switch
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

    // Reading progress bar
    window.addEventListener(
      'scroll',
      () => {
        const doc = document.documentElement;
        const max = doc.scrollHeight - window.innerHeight;
        const pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
        els.readingProgress.style.width = `${pct.toFixed(1)}%`;
      },
      { passive: true }
    );

    els.clapBtn.addEventListener('click', async () => {
      if (!currentPost) return;
      try {
        const res = await fetch(`/api/posts/${encodeURIComponent(currentPost.slug)}/like`, { method: 'POST' });
        const data = await res.json();
        if (res.ok) {
          els.likeCount.textContent = String(data.likes);
        }
      } catch {}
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

    els.commentForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!currentPost) return;
      els.commentStatus.textContent = '등록 중…';
      try {
        const res = await fetch(`/api/posts/${encodeURIComponent(currentPost.slug)}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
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
        els.commentStatus.textContent = '댓글이 등록되었습니다.';
        // Reload comments list
        const postRes = await fetch(`/api/posts/${encodeURIComponent(currentPost.slug)}`);
        const refreshed = await postRes.json();
        renderComments(refreshed.comments || []);
      } catch {
        els.commentStatus.textContent = '네트워크 오류가 발생했습니다.';
      }
    });

    els.commentsList.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-del-comment]');
      if (!btn) return;
      const id = btn.dataset.delComment;
      const pw = window.prompt('댓글 작성 시 입력한 삭제 비밀번호를 입력하세요 (관리자는 비워두고 확인):');
      if (pw === null) return;
      const res = await fetch(`/api/comments/${id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delete_password: pw }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        window.alert(data.error || '삭제할 수 없습니다.');
        return;
      }
      btn.closest('.comment-item')?.remove();
      els.commentCount.textContent = String(els.commentsList.querySelectorAll('.comment-item').length);
    });
  }

  async function init() {
    applyPrefs();
    bindEvents();
    window.BlogRenderer.bindProseInteractions(els.articleProse);

    try {
      const res = await fetch(`/api/posts/${encodeURIComponent(slug)}`);
      if (!res.ok) {
        els.articleTitle.textContent = '글을 찾을 수 없습니다';
        els.articleProse.innerHTML = '<p><a href="/">블로그 홈으로 돌아가기</a></p>';
        els.commentsSection.style.display = 'none';
        return;
      }
      const data = await res.json();
      const { post, settings, series, nav, comments } = data;
      currentPost = post;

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

      els.likeCount.textContent = String(post.likes || 0);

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
