'use strict';

(function () {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const state = {
    profile: null,
    works: [],
    contacts: [],
    activeFilter: 'all',
    parallaxEnabled: true,
    waveTimer: null,
    waveCleanupTimer: null,
  };

  const els = {
    body: document.body,
    header: document.getElementById('siteHeader'),
    waveIntro: document.getElementById('waveIntro'),
    waveIntroName: document.getElementById('waveIntroName'),
    waveIntroDomain: document.getElementById('waveIntroDomain'),
    replayWaveBtn: document.getElementById('replayWaveBtn'),
    navBrandName: document.getElementById('navBrandName'),
    navDomain: document.getElementById('navDomain'),
    heroEyebrow: document.getElementById('heroEyebrow'),
    heroTitle: document.getElementById('heroTitle'),
    heroSubtitle: document.getElementById('heroSubtitle'),
    heroSecondaryLink: document.getElementById('heroSecondaryLink'),
    heroSecondaryLabel: document.getElementById('heroSecondaryLabel'),
    metaRole: document.getElementById('metaRole'),
    metaCount: document.getElementById('metaCount'),
    aboutHeading: document.getElementById('aboutHeading'),
    aboutBody: document.getElementById('aboutBody'),
    aboutFocus: document.getElementById('aboutFocus'),
    worksTabs: document.getElementById('worksTabs'),
    tabService: document.getElementById('tabService'),
    countAll: document.getElementById('countAll'),
    countProject: document.getElementById('countProject'),
    countService: document.getElementById('countService'),
    worksList: document.getElementById('worksList'),
    writingSection: document.getElementById('writing'),
    recentPostsList: document.getElementById('recentPostsList'),
    contactSection: document.getElementById('contact'),
    contactSectionIndex: document.getElementById('contactSectionIndex'),
    contactList: document.getElementById('contactList'),
    footerNote: document.getElementById('footerNote'),
    footerCopyright: document.getElementById('footerCopyright'),
    backToTopBtn: document.getElementById('backToTopBtn'),
    horizonWaveSvg: document.getElementById('horizonWaveSvg'),
    navLinks: Array.from(document.querySelectorAll('.site-nav .nav-link[href^="#"]')),
  };

  const ICONS = {
    github:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49 0-.24-.01-1.04-.01-1.88-2.78.62-3.37-1.21-3.37-1.21-.45-1.18-1.11-1.49-1.11-1.49-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.89 1.56 2.34 1.11 2.91.85.09-.66.35-1.11.63-1.37-2.22-.26-4.56-1.14-4.56-5.08 0-1.12.39-2.04 1.03-2.76-.1-.26-.45-1.31.1-2.73 0 0 .84-.27 2.75 1.05a9.35 9.35 0 0 1 5 0c1.91-1.32 2.75-1.05 2.75-1.05.55 1.42.2 2.47.1 2.73.64.72 1.03 1.64 1.03 2.76 0 3.95-2.34 4.82-4.57 5.07.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.59.69.49A10.22 10.22 0 0 0 22 12.23C22 6.58 17.52 2 12 2Z"/></svg>',
    email:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M4 7l8 6 8-6"/></svg>',
    discord:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.27 5.33A18.2 18.2 0 0 0 14.8 4a12.3 12.3 0 0 0-.58 1.19 16.8 16.8 0 0 0-4.44 0A12.3 12.3 0 0 0 9.2 4a18.2 18.2 0 0 0-4.47 1.33C1.9 9.53 1.13 13.63 1.52 17.67a18.4 18.4 0 0 0 5.5 2.76 13.5 13.5 0 0 0 1.18-1.91c-.65-.24-1.27-.54-1.85-.89.16-.11.31-.23.45-.35 3.57 1.67 7.45 1.67 10.98 0 .15.12.3.24.45.35-.58.35-1.2.65-1.85.89.34.67.74 1.31 1.18 1.91a18.3 18.3 0 0 0 5.5-2.76c.45-4.68-.77-8.74-3.79-12.34ZM8.68 15.18c-1.08 0-1.96-.99-1.96-2.2 0-1.22.86-2.21 1.96-2.21 1.1 0 1.98 1 1.96 2.21 0 1.21-.86 2.2-1.96 2.2Zm6.64 0c-1.08 0-1.96-.99-1.96-2.2 0-1.22.86-2.21 1.96-2.21 1.1 0 1.98 1 1.96 2.21 0 1.21-.86 2.2-1.96 2.2Z"/></svg>',
    x:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.24 3H21l-6.02 6.88L22 21h-5.54l-4.34-5.68L7.15 21H4.39l6.44-7.36L4 3h5.68l3.92 5.19L18.24 3Zm-.97 16.34h1.53L8.82 4.58H7.18l10.09 14.76Z"/></svg>',
    instagram:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none"/></svg>',
    blog:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 0-3 3v-18Z"/><path d="M8.5 9h7M8.5 13h5"/></svg>',
    youtube:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="2.5" y="5.5" width="19" height="13" rx="3.5"/><path d="M10 9.5l5 2.5-5 2.5v-5Z" fill="currentColor" stroke="none"/></svg>',
    linkedin:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M8 10v6M8 7.5v.1M12 16v-3.5a2 2 0 1 1 4 0V16M12 10v6"/></svg>',
    telegram:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20.5 4.5L3.5 11.2l5.7 2.1 2.2 5.7 3.1-3.4 4.2 3.1 1.8-14.2Z" stroke-linejoin="round"/></svg>',
    custom:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M3.8 12h16.4M12 3.5c2.6 2.5 3.8 5.4 3.8 8.5s-1.2 6-3.8 8.5c-2.6-2.5-3.8-5.4-3.8-8.5s1.2-6 3.8-8.5Z"/></svg>',
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ========================================================================
     Wave Entry Curtain Controller (파도 느낌 오프닝 연출 — 여유롭고 안정적인 재생/다시보기)
     ======================================================================== */
  const waveTimers = [];
  let waveRunId = 0;

  function clearWaveTimers() {
    while (waveTimers.length > 0) {
      clearTimeout(waveTimers.pop());
    }
  }

  function scheduleWave(runId, fn, ms) {
    const id = setTimeout(() => {
      if (runId !== waveRunId) return;
      fn();
    }, ms);
    waveTimers.push(id);
  }

  function revealHeroNow() {
    els.body.classList.remove('js-wave-instant', 'js-wave-pending');
    els.body.classList.add('js-wave-ready');
  }

  function skipWaveIntro() {
    waveRunId += 1;
    clearWaveTimers();
    if (els.waveIntro) {
      els.waveIntro.classList.remove('is-instant', 'is-washing-in');
      els.waveIntro.classList.add('is-receding', 'is-hidden');
    }
    revealHeroNow();
  }

  function startWaveEbb(runId, holdMs) {
    scheduleWave(runId, () => {
      els.waveIntro.classList.remove('is-washing-in');
      els.waveIntro.classList.add('is-receding');
      // Surface hero gently as the cerulean wave crest glides past the upper hero
      scheduleWave(runId, revealHeroNow, 560);
      scheduleWave(runId, () => {
        els.waveIntro.classList.add('is-hidden');
      }, 2680);
    }, holdMs);
  }

  function playWaveIntro({ replay = false } = {}) {
    if (prefersReducedMotion || !els.waveIntro) {
      skipWaveIntro();
      return;
    }

    waveRunId += 1;
    const runId = waveRunId;
    clearWaveTimers();

    if (replay) {
      // Phase 1: Position wave curtain cleanly off-screen at bottom with zero transition
      els.waveIntro.classList.add('is-instant', 'is-receding');
      els.waveIntro.classList.remove('is-hidden', 'is-washing-in');
      void els.waveIntro.offsetWidth;

      // Phase 2: Surge wave smoothly UPWARD to cover the screen
      requestAnimationFrame(() => {
        if (runId !== waveRunId) return;
        els.waveIntro.classList.remove('is-instant', 'is-receding');
        els.waveIntro.classList.add('is-washing-in');

        // Phase 3: Once covered, silently reset hero behind the curtain & scroll to top
        scheduleWave(runId, () => {
          window.scrollTo({ top: 0, behavior: 'auto' });
          els.body.classList.add('js-wave-instant', 'js-wave-pending');
          els.body.classList.remove('js-wave-ready');
          void els.body.offsetWidth;
          els.body.classList.remove('js-wave-instant');

          // Phase 4: Hold serenely, then ebb smoothly back out
          startWaveEbb(runId, 520);
        }, 980);
      });
      return;
    }

    // Initial arrival: serene brief breath, then unhurried recede
    els.waveIntro.classList.remove('is-hidden', 'is-receding', 'is-washing-in', 'is-instant');
    startWaveEbb(runId, 680);
  }

  /* ========================================================================
     Rendering Hydrated Content
     ======================================================================== */
  function renderHeroTitle(titleText) {
    const lines = String(titleText || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const safeLines = lines.length > 0 ? lines : ['맑은 바람이 머무는 자리에서', '오래 쓰이는 도구를 만듭니다'];
    els.heroTitle.innerHTML = safeLines
      .map(
        (line, idx) =>
          `<span class="hero__title-line"><span class="hero__title-inner" style="transition-delay: ${(0.2 + idx * 0.1).toFixed(2)}s;">${escapeHtml(line)}</span></span>`
      )
      .join('');
  }

  function renderProfile(profile, works, contacts) {
    document.title = `${profile.display_name || 'i_gise'} — ${profile.domain_label || 'igise.kro.kr'}`;
    els.navBrandName.textContent = profile.display_name || 'i_gise';
    els.navDomain.textContent = profile.domain_label || 'igise.kro.kr';
    els.waveIntroName.textContent = profile.display_name || 'i_gise';
    els.waveIntroDomain.textContent = profile.domain_label || 'igise.kro.kr';

    els.heroEyebrow.textContent = profile.hero_eyebrow || 'SKYWARD ARCHIVE · IGISE.KRO.KR';
    renderHeroTitle(profile.hero_title);
    els.heroSubtitle.textContent = profile.hero_subtitle || '';
    els.metaRole.textContent = profile.role_label || 'Developer · Builder';

    const projCount = works.filter((w) => w.category === 'project').length;
    const svcCount = works.filter((w) => w.category === 'service').length;
    const projLabel = `${projCount} ${projCount === 1 ? 'Project' : 'Projects'}`;
    const svcLabel = `${svcCount} ${svcCount === 1 ? 'Service' : 'Services'}`;
    if (svcCount > 0) {
      els.metaCount.textContent = `${projLabel} · ${svcLabel}`;
    } else {
      els.metaCount.textContent = projLabel;
    }

    // Hero secondary CTA picks first visible link (e.g. GitHub) if available
    const primaryLink = contacts.find((c) => c.href);
    if (primaryLink) {
      els.heroSecondaryLink.href = primaryLink.href;
      els.heroSecondaryLabel.textContent = `${primaryLink.label} ${primaryLink.display_text}`;
      els.heroSecondaryLink.style.display = 'inline-flex';
    } else if (profile.handle) {
      els.heroSecondaryLink.href = `https://github.com/${encodeURIComponent(profile.handle)}`;
      els.heroSecondaryLabel.textContent = `GitHub @${profile.handle}`;
      els.heroSecondaryLink.style.display = 'inline-flex';
    } else {
      els.heroSecondaryLink.style.display = 'none';
    }

    // About section
    els.aboutHeading.textContent = profile.about_heading || '';
    const paragraphs = String(profile.about_body || '')
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    els.aboutBody.innerHTML = paragraphs
      .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br />')}</p>`)
      .join('');

    const focusLines = String(profile.about_focus || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    els.aboutFocus.innerHTML = focusLines
      .map((line) => {
        const sepIdx = line.indexOf('—') !== -1 ? line.indexOf('—') : line.indexOf(':');
        if (sepIdx !== -1) {
          const key = line.slice(0, sepIdx).trim();
          const val = line.slice(sepIdx + 1).trim();
          return `<div class="focus-ledger__row"><span class="focus-ledger__key">${escapeHtml(key)}</span><span class="focus-ledger__val">${escapeHtml(val)}</span></div>`;
        }
        return `<div class="focus-ledger__row"><span class="focus-ledger__key">NOTE</span><span class="focus-ledger__val">${escapeHtml(line)}</span></div>`;
      })
      .join('');

    els.footerNote.textContent = profile.footer_note || '';
    const year = new Date().getFullYear();
    els.footerCopyright.textContent = `© ${year} ${profile.display_name || 'i_gise'} · ${profile.domain_label || 'igise.kro.kr'}`;
  }

  function renderWorks() {
    const allWorks = state.works;
    const projects = allWorks.filter((w) => w.category === 'project');
    const services = allWorks.filter((w) => w.category === 'service');

    els.countAll.textContent = String(allWorks.length);
    els.countProject.textContent = String(projects.length);
    els.countService.textContent = String(services.length);

    // Hide the "웹 서비스" filter tab when no services are published yet
    els.tabService.style.display = services.length > 0 ? '' : 'none';
    if (state.activeFilter === 'service' && services.length === 0) {
      state.activeFilter = 'all';
    }

    const visible =
      state.activeFilter === 'all'
        ? allWorks
        : allWorks.filter((w) => w.category === state.activeFilter);

    if (visible.length === 0) {
      els.worksList.innerHTML = '<div class="works-empty">표시할 작업 항목이 아직 없습니다.</div>';
      return;
    }

    els.worksList.innerHTML = visible
      .map((w, i) => {
        const num = String(i + 1).padStart(2, '0');
        const kindLabel = w.category === 'service' ? 'Web Service' : 'Open Source';
        const kindClass = w.category === 'service' ? 'work-row__kind--service' : '';
        const tags = String(w.tech_tags || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .join(' · ');

        const links = [];
        if (w.live_url) {
          links.push(
            `<a class="work-link work-link--live" href="${escapeHtml(w.live_url)}" target="_blank" rel="noopener noreferrer">Live <span aria-hidden="true">↗</span></a>`
          );
        }
        if (w.repo_url) {
          links.push(
            `<a class="work-link" href="${escapeHtml(w.repo_url)}" target="_blank" rel="noopener noreferrer">GitHub <span aria-hidden="true">↗</span></a>`
          );
        }
        const hasDetail = Boolean(w.description && w.description.trim() && w.description.trim() !== w.summary.trim());
        if (hasDetail) {
          links.push(
            `<button type="button" class="work-expand-btn" data-toggle-detail aria-expanded="false">메모 +</button>`
          );
        }

        return `
          <article class="work-row" data-work-id="${w.id}">
            <div class="work-row__main">
              <div class="work-row__idx">
                <span class="work-row__num">${num}</span>
                <span class="work-row__year">${escapeHtml(w.year_label || '2026')}</span>
              </div>
              <div class="work-row__body">
                <div class="work-row__top">
                  <h3 class="work-row__title">${escapeHtml(w.title)}</h3>
                  <span class="work-row__kind ${kindClass}">${kindLabel}</span>
                </div>
                <p class="work-row__summary">${escapeHtml(w.summary || '')}</p>
                ${tags ? `<div class="work-row__tags">${escapeHtml(tags)}</div>` : ''}
              </div>
              <div class="work-row__actions">${links.join('')}</div>
            </div>
            ${
              hasDetail
                ? `<div class="work-row__detail"><div class="work-row__detail-inner"><p class="work-row__detail-text">${escapeHtml(w.description)}</p></div></div>`
                : ''
            }
          </article>
        `;
      })
      .join('');
  }

  function renderContacts(contacts) {
    if (!contacts || contacts.length === 0) {
      els.contactList.innerHTML = '<div class="works-empty">등록된 연락처 링크가 없습니다.</div>';
      return;
    }

    els.contactList.innerHTML = contacts
      .map((c) => {
        const icon = ICONS[c.template_key] || ICONS.custom;
        if (c.href) {
          const isExternal = /^https?:\/\//i.test(c.href);
          return `
            <a class="contact-row" href="${escapeHtml(c.href)}" ${
            isExternal ? 'target="_blank" rel="noopener noreferrer"' : ''
          }>
              <span class="contact-row__icon">${icon}</span>
              <span class="contact-row__label">${escapeHtml(c.label)}</span>
              <span class="contact-row__value">${escapeHtml(c.display_text || c.href)}</span>
              <span class="contact-row__action">${isExternal ? '열기 ↗' : '메일 보내기 ↗'}</span>
            </a>
          `;
        }
        return `
          <button type="button" class="contact-row" data-copy-value="${escapeHtml(c.copy_value || c.display_text)}">
            <span class="contact-row__icon">${icon}</span>
            <span class="contact-row__label">${escapeHtml(c.label)}</span>
            <span class="contact-row__value">${escapeHtml(c.display_text || c.copy_value)}</span>
            <span class="contact-row__action">복사 ⧉</span>
          </button>
        `;
      })
      .join('');
  }

  /* ========================================================================
     Interactions: Tabs, Accordion, Copy, Header Scroll, Subtle Parallax
     ======================================================================== */
  function bindEvents() {
    els.waveIntro?.addEventListener('click', skipWaveIntro);

    els.replayWaveBtn?.addEventListener('click', () => {
      playWaveIntro({ replay: true });
    });

    els.backToTopBtn?.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    });

    els.worksTabs?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-filter]');
      if (!btn) return;
      state.activeFilter = btn.dataset.filter;
      els.worksTabs.querySelectorAll('[data-filter]').forEach((tab) => {
        const active = tab === btn;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
      });
      renderWorks();
    });

    els.worksList?.addEventListener('click', (e) => {
      const toggle = e.target.closest('[data-toggle-detail]');
      if (!toggle) return;
      const row = toggle.closest('.work-row');
      if (!row) return;
      const open = row.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.textContent = open ? '닫기 −' : '메모 +';
    });

    els.contactList?.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-copy-value]');
      if (!btn) return;
      const val = btn.dataset.copyValue;
      try {
        await navigator.clipboard.writeText(val);
        const actionEl = btn.querySelector('.contact-row__action');
        btn.classList.add('is-copied');
        if (actionEl) actionEl.textContent = '복사됨 ✓';
        setTimeout(() => {
          btn.classList.remove('is-copied');
          if (actionEl) actionEl.textContent = '복사 ⧉';
        }, 1800);
      } catch {
        // Fallback if clipboard API unavailable
        window.prompt('복사할 값:', val);
      }
    });

    // Header border + subtle horizontal wave drift + Scroll-Spy active nav
    const spySections = ['about', 'works', 'contact']
      .map((id) => ({ id, el: document.getElementById(id) }))
      .filter((s) => s.el);

    function updateScrollSpy() {
      const y = window.scrollY;
      const offset = y + 150;
      let activeId = '';
      for (const s of spySections) {
        if (s.el.offsetTop <= offset) activeId = s.id;
      }
      if (window.innerHeight + y >= document.documentElement.scrollHeight - 24 && spySections.length) {
        activeId = spySections[spySections.length - 1].id;
      }
      els.navLinks.forEach((link) => {
        const match = activeId && link.getAttribute('href') === `#${activeId}`;
        link.classList.toggle('is-active', Boolean(match));
      });
    }

    let scrollTicking = false;
    window.addEventListener(
      'scroll',
      () => {
        if (scrollTicking) return;
        scrollTicking = true;
        requestAnimationFrame(() => {
          const y = window.scrollY;
          els.header?.classList.toggle('is-scrolled', y > 16);
          if (!prefersReducedMotion && state.parallaxEnabled && els.horizonWaveSvg) {
            const drift = Math.sin(y * 0.004) * 18;
            els.horizonWaveSvg.style.transform = `translate3d(${drift.toFixed(1)}px, 0, 0)`;
          }
          updateScrollSpy();
          scrollTicking = false;
        });
      },
      { passive: true }
    );
    updateScrollSpy();

    // Subtle pointer parallax on hero artwork layers & companion bunny
    if (!prefersReducedMotion && window.matchMedia('(pointer: fine)').matches) {
      let targetX = 0;
      let targetY = 0;
      let curX = 0;
      let curY = 0;
      let rafId = null;
      const parallaxNodes = Array.from(document.querySelectorAll('[data-parallax]'));

      function animateParallax() {
        curX += (targetX - curX) * 0.08;
        curY += (targetY - curY) * 0.08;
        for (const node of parallaxNodes) {
          const depth = Number(node.dataset.parallax) || 12;
          const x = (curX * depth).toFixed(2);
          const y = (curY * depth * 0.7).toFixed(2);
          node.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        }
        if (Math.abs(targetX - curX) > 0.001 || Math.abs(targetY - curY) > 0.001) {
          rafId = requestAnimationFrame(animateParallax);
        } else {
          rafId = null;
        }
      }

      window.addEventListener(
        'pointermove',
        (e) => {
          if (!state.parallaxEnabled) return;
          targetX = e.clientX / window.innerWidth - 0.5;
          targetY = e.clientY / window.innerHeight - 0.5;
          if (!rafId) rafId = requestAnimationFrame(animateParallax);
        },
        { passive: true }
      );
    }

    // IntersectionObserver for calm scroll reveals
    const revealEls = document.querySelectorAll('.reveal');
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add('is-inview'));
    } else {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-inview');
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
      );
      revealEls.forEach((el) => io.observe(el));
    }
  }

  function formatShortDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}.${m}.${day}`;
  }

  async function loadRecentBlogPosts() {
    if (!els.writingSection || !els.recentPostsList) return;
    try {
      const res = await fetch('/api/blog-posts', { headers: { Accept: 'application/json' } });
      if (!res.ok) return;
      const data = await res.json();
      const posts = Array.isArray(data.posts) ? data.posts : [];
      if (!data.enabled || posts.length === 0) {
        els.writingSection.style.display = 'none';
        if (els.contactSectionIndex) els.contactSectionIndex.textContent = '03 / CONTACT';
        els.contactSection?.classList.add('section--tint');
        return;
      }

      els.recentPostsList.innerHTML = posts
        .map((p) => {
          const dt = formatShortDate(p.published_at);
          return `
            <a class="writing-row" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">
              <div style="min-width:0;">
                <div class="writing-row__meta">
                  <span class="writing-row__cat">${escapeHtml(p.category || '노트')}</span>
                  ${dt ? `<span>· ${escapeHtml(dt)}</span>` : ''}
                  <span>· ${Number(p.reading_minutes) || 1}분 읽기</span>
                </div>
                <h3 class="writing-row__title">${escapeHtml(p.title)}</h3>
                ${p.excerpt ? `<p class="writing-row__excerpt">${escapeHtml(p.excerpt)}</p>` : ''}
              </div>
              <span class="writing-row__arrow" aria-hidden="true">읽기 ↗</span>
            </a>
          `;
        })
        .join('');

      els.writingSection.style.display = '';
      els.writingSection.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-inview'));
      if (els.contactSectionIndex) els.contactSectionIndex.textContent = '04 / CONTACT';
      els.contactSection?.classList.remove('section--tint');
    } catch (err) {
      console.warn('[igise] recent blog posts skipped:', err.message);
    }
  }

  /* ========================================================================
     Boot & Hydrate from /api/site
     ======================================================================== */
  async function init() {
    bindEvents();

    let waveEnabled = true;
    let blogPreviewEnabled = true;
    try {
      const res = await fetch('/api/site', { headers: { Accept: 'application/json' } });
      if (res.ok) {
        const data = await res.json();
        state.profile = data.profile;
        state.works = data.works || [];
        state.contacts = data.contacts || [];
        state.parallaxEnabled = Boolean(data.profile?.parallax_enabled);
        waveEnabled = Boolean(data.profile?.wave_intro_enabled);
        blogPreviewEnabled = data.profile?.blog_preview_enabled !== false;

        renderProfile(data.profile, state.works, state.contacts);
        renderWorks();
        renderContacts(state.contacts);

        if (!waveEnabled && els.replayWaveBtn) {
          els.replayWaveBtn.title = '관리 패널에서 자동 오프닝이 꺼져 있습니다 (수동 재생 가능)';
        }
      }
    } catch (err) {
      console.error('[igise] failed to load /api/site:', err);
    }

    if (blogPreviewEnabled) {
      loadRecentBlogPosts();
    }

    if (waveEnabled && !prefersReducedMotion) {
      playWaveIntro();
    } else {
      skipWaveIntro();
    }
  }

  init();
})();
