'use strict';

(function () {
  const state = {
    category: '',
    tag: '',
    series: '',
    q: '',
    categories: [],
    tags: [],
    seriesList: [],
    searchTimer: null,
    cmdIdx: -1,
  };

  const els = {
    headerTitle: document.getElementById('headerTitle'),
    mastheadTitle: document.getElementById('mastheadTitle'),
    mastheadSubtitle: document.getElementById('mastheadSubtitle'),
    homeBackLink: document.getElementById('homeBackLink'),
    footerHomeLink: document.getElementById('footerHomeLink'),
    footerCopy: document.getElementById('footerCopy'),
    authorName: document.getElementById('authorName'),
    authorBio: document.getElementById('authorBio'),
    categoryTabs: document.getElementById('categoryTabs'),
    activeFilterBanner: document.getElementById('activeFilterBanner'),
    activeFilterText: document.getElementById('activeFilterText'),
    clearFilterBtn: document.getElementById('clearFilterBtn'),
    postList: document.getElementById('postList'),
    seriesBlock: document.getElementById('seriesBlock'),
    seriesList: document.getElementById('seriesList'),
    tagBlock: document.getElementById('tagBlock'),
    tagCloud: document.getElementById('tagCloud'),
    openSearchBtn: document.getElementById('openSearchBtn'),
    cmdBackdrop: document.getElementById('cmdBackdrop'),
    cmdInput: document.getElementById('cmdInput'),
    cmdCloseBtn: document.getElementById('cmdCloseBtn'),
    cmdResults: document.getElementById('cmdResults'),
  };

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(d) {
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return '';
    return `${dt.getFullYear()}.${String(dt.getMonth() + 1).padStart(2, '0')}.${String(dt.getDate()).padStart(2, '0')}`;
  }

  function applyTheme(theme) {
    if (theme === 'default') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('igise_blog_theme', theme);
    document.querySelectorAll('[data-set-theme]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.setTheme === theme);
    });
  }

  function syncUrlFromState() {
    const params = new URLSearchParams();
    if (state.category) params.set('category', state.category);
    if (state.tag) params.set('tag', state.tag);
    if (state.series) params.set('series', state.series);
    if (state.q) params.set('q', state.q);
    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, '', nextUrl);
  }

  function renderCategories() {
    const items = [
      `<button type="button" class="cat-btn ${!state.category ? 'is-active' : ''}" data-cat="">전체</button>`,
      ...state.categories.map(
        (c) =>
          `<button type="button" class="cat-btn ${state.category === c.name ? 'is-active' : ''}" data-cat="${esc(
            c.name
          )}">${esc(c.name)} (${c.count})</button>`
      ),
    ];
    els.categoryTabs.innerHTML = items.join('');
  }

  function renderSidebar() {
    if (state.seriesList.length > 0) {
      els.seriesBlock.style.display = '';
      els.seriesList.innerHTML = state.seriesList
        .map(
          (s) =>
            `<button type="button" class="series-item ${state.series === s.name ? 'is-active' : ''}" data-series="${esc(
              s.name
            )}"><span>${esc(s.name)}</span><span>${s.count}편</span></button>`
        )
        .join('');
    }
    if (state.tags.length > 0) {
      els.tagBlock.style.display = '';
      els.tagCloud.innerHTML = state.tags
        .map(
          (t) =>
            `<button type="button" class="tag-chip ${state.tag.toLowerCase() === t.name.toLowerCase() ? 'is-active' : ''}" data-tag="${esc(
              t.name
            )}">#${esc(t.name)}</button>`
        )
        .join('');
    }
  }

  function updateFilterBanner() {
    const parts = [];
    if (state.series) parts.push(`시리즈: ${state.series}`);
    if (state.tag) parts.push(`태그: #${state.tag}`);
    if (state.q) parts.push(`검색: "${state.q}"`);
    if (parts.length > 0) {
      els.activeFilterText.textContent = parts.join(' · ');
      els.activeFilterBanner.style.display = 'flex';
    } else {
      els.activeFilterBanner.style.display = 'none';
    }
  }

  async function loadPosts() {
    syncUrlFromState();
    updateFilterBanner();
    const params = new URLSearchParams();
    if (state.category) params.set('category', state.category);
    if (state.tag) params.set('tag', state.tag);
    if (state.series) params.set('series', state.series);
    if (state.q) params.set('q', state.q);

    const res = await fetch(`/api/posts?${params.toString()}`);
    const data = await res.json();
    const posts = data.posts || [];

    if (posts.length === 0) {
      els.postList.innerHTML = '<div class="empty-state">조건에 맞는 글이 아직 없습니다.</div>';
      return;
    }

    els.postList.innerHTML = posts
      .map((p) => {
        const url = `/post/${encodeURIComponent(p.slug)}`;
        const tagsHtml = (p.tags || [])
          .slice(0, 5)
          .map(
            (t) =>
              `<button type="button" class="tag-chip ${state.tag.toLowerCase() === t.toLowerCase() ? 'is-active' : ''}" data-tag="${esc(
                t
              )}">#${esc(t)}</button>`
          )
          .join('');
        return `
          <article class="post-row">
            <div>
              <div class="post-row__meta">
                ${p.is_pinned ? '<span class="post-row__pin">PINNED</span>' : ''}
                <span class="post-row__cat">${esc(p.category)}</span>
                ${p.series_name ? `<span class="post-row__series">· ${esc(p.series_name)}</span>` : ''}
                <span>· ${formatDate(p.published_at)}</span>
                <span>· ${p.reading_minutes || 1}분 읽기</span>
              </div>
              <a href="${url}">
                <h2 class="post-row__title">${esc(p.title)}</h2>
                <p class="post-row__excerpt">${esc(p.excerpt || p.subtitle || '')}</p>
              </a>
              ${tagsHtml ? `<div class="post-row__tags">${tagsHtml}</div>` : ''}
            </div>
            ${
              p.cover_url
                ? `<a href="${url}" class="post-row__thumb"><img src="${esc(p.cover_url)}" alt="" loading="lazy" /></a>`
                : ''
            }
          </article>
        `;
      })
      .join('');
  }

  function updateCmdSelection() {
    const items = Array.from(els.cmdResults.querySelectorAll('.cmd-item'));
    items.forEach((el, idx) => {
      const selected = idx === state.cmdIdx;
      el.classList.toggle('is-selected', selected);
      el.setAttribute('aria-selected', String(selected));
      if (selected) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function openSearch() {
    els.cmdBackdrop.classList.add('is-open');
    els.cmdInput.value = state.q;
    state.cmdIdx = -1;
    els.cmdInput.focus();
    runQuickSearch(els.cmdInput.value);
  }

  function closeSearch() {
    els.cmdBackdrop.classList.remove('is-open');
    state.cmdIdx = -1;
  }

  async function runQuickSearch(q) {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    const res = await fetch(`/api/posts?${params.toString()}`);
    const data = await res.json();
    const posts = (data.posts || []).slice(0, 12);
    state.cmdIdx = posts.length > 0 ? 0 : -1;

    if (posts.length === 0) {
      els.cmdResults.innerHTML = '<div class="empty-state">검색 결과가 없습니다.</div>';
      return;
    }

    els.cmdResults.innerHTML = posts
      .map(
        (p, idx) => `
        <a class="cmd-item ${idx === 0 ? 'is-selected' : ''}" role="option" aria-selected="${idx === 0}" href="/post/${encodeURIComponent(p.slug)}">
          <div class="cmd-item__title">${esc(p.title)}</div>
          <div class="cmd-item__sub">${esc(p.category)} · ${formatDate(p.published_at)} · ${esc(
          (p.tags || []).map((t) => `#${t}`).join(' ')
        )}</div>
        </a>
      `
      )
      .join('');
  }

  function bindEvents() {
    document.querySelectorAll('[data-set-theme]').forEach((b) => {
      b.addEventListener('click', () => applyTheme(b.dataset.setTheme));
    });

    els.categoryTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      state.category = btn.dataset.cat;
      renderCategories();
      loadPosts();
    });

    els.seriesList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-series]');
      if (!btn) return;
      state.series = state.series === btn.dataset.series ? '' : btn.dataset.series;
      renderSidebar();
      loadPosts();
    });

    document.addEventListener('click', (e) => {
      const tagBtn = e.target.closest('[data-tag]');
      if (!tagBtn) return;
      state.tag = state.tag.toLowerCase() === tagBtn.dataset.tag.toLowerCase() ? '' : tagBtn.dataset.tag;
      renderSidebar();
      loadPosts();
    });

    els.clearFilterBtn.addEventListener('click', () => {
      state.category = '';
      state.tag = '';
      state.series = '';
      state.q = '';
      renderCategories();
      renderSidebar();
      loadPosts();
    });

    els.openSearchBtn.addEventListener('click', openSearch);
    els.cmdCloseBtn.addEventListener('click', closeSearch);
    els.cmdBackdrop.addEventListener('click', (e) => {
      if (e.target === els.cmdBackdrop) closeSearch();
    });

    els.cmdInput.addEventListener('input', () => {
      clearTimeout(state.searchTimer);
      state.searchTimer = setTimeout(() => runQuickSearch(els.cmdInput.value), 160);
    });

    els.cmdInput.addEventListener('keydown', (e) => {
      const items = els.cmdResults.querySelectorAll('.cmd-item');
      if (items.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        state.cmdIdx = (state.cmdIdx + 1) % items.length;
        updateCmdSelection();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        state.cmdIdx = (state.cmdIdx - 1 + items.length) % items.length;
        updateCmdSelection();
      } else if (e.key === 'Enter' && state.cmdIdx >= 0 && items[state.cmdIdx]) {
        e.preventDefault();
        window.location.href = items[state.cmdIdx].href;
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
    applyTheme(localStorage.getItem('igise_blog_theme') || 'default');
    bindEvents();

    const urlParams = new URLSearchParams(window.location.search);
    state.category = urlParams.get('category') || '';
    state.tag = urlParams.get('tag') || '';
    state.series = urlParams.get('series') || '';
    state.q = urlParams.get('q') || '';

    try {
      const res = await fetch('/api/blog/meta');
      const meta = await res.json();
      const s = meta.settings || {};
      document.title = `${s.blog_title || 'i_gise의 기록장'} — blog.igise.kro.kr`;
      els.headerTitle.textContent = s.blog_title || 'i_gise의 기록장';
      els.mastheadTitle.textContent = s.blog_title || 'i_gise의 기록장';
      els.mastheadSubtitle.textContent = s.blog_subtitle || '';
      els.authorName.textContent = s.author_name || 'i_gise';
      els.authorBio.textContent = s.author_bio || '';
      if (s.home_url) {
        els.homeBackLink.href = s.home_url;
        els.footerHomeLink.href = s.home_url;
      }
      if (s.show_rss_link === false) {
        document.querySelectorAll('.js-rss-link').forEach((el) => {
          el.style.display = 'none';
        });
      }
      els.footerCopy.textContent = `© ${new Date().getFullYear()} ${s.author_name || 'i_gise'} · blog.igise.kro.kr`;

      state.categories = meta.categories || [];
      state.tags = meta.tags || [];
      state.seriesList = meta.series || [];
      renderCategories();
      renderSidebar();
    } catch (err) {
      console.error('[blog home]', err);
    }

    await loadPosts();
  }

  init();
})();
