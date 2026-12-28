'use strict';

(function () {
  const state = {
    profile: null,
    works: [],
    contacts: [],
    templates: [],
    workFilter: 'all',
    selectedTemplateKey: 'github',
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
    adminApp: document.getElementById('adminApp'),
    adminBrandName: document.getElementById('adminBrandName'),
    logoutBtn: document.getElementById('logoutBtn'),
    worksFilterStrip: document.getElementById('worksFilterStrip'),
    adminWorksList: document.getElementById('adminWorksList'),
    addWorkBtn: document.getElementById('addWorkBtn'),
    workModal: document.getElementById('workModal'),
    workModalTitle: document.getElementById('workModalTitle'),
    closeWorkModalBtn: document.getElementById('closeWorkModalBtn'),
    cancelWorkModalBtn: document.getElementById('cancelWorkModalBtn'),
    workForm: document.getElementById('workForm'),
    workId: document.getElementById('workId'),
    workTitle: document.getElementById('workTitle'),
    workCategory: document.getElementById('workCategory'),
    workYear: document.getElementById('workYear'),
    workTags: document.getElementById('workTags'),
    workSummary: document.getElementById('workSummary'),
    workDescription: document.getElementById('workDescription'),
    workLiveUrl: document.getElementById('workLiveUrl'),
    workRepoUrl: document.getElementById('workRepoUrl'),
    workVisible: document.getElementById('workVisible'),
    templateGrid: document.getElementById('templateGrid'),
    contactForm: document.getElementById('contactForm'),
    contactEditId: document.getElementById('contactEditId'),
    contactTemplateKey: document.getElementById('contactTemplateKey'),
    contactLabel: document.getElementById('contactLabel'),
    contactDisplay: document.getElementById('contactDisplay'),
    contactValue: document.getElementById('contactValue'),
    contactHelper: document.getElementById('contactHelper'),
    contactVisible: document.getElementById('contactVisible'),
    contactSubmitBtn: document.getElementById('contactSubmitBtn'),
    contactCancelEditBtn: document.getElementById('contactCancelEditBtn'),
    adminContactsList: document.getElementById('adminContactsList'),
    profileForm: document.getElementById('profileForm'),
    profDisplayName: document.getElementById('profDisplayName'),
    profHandle: document.getElementById('profHandle'),
    profDomain: document.getElementById('profDomain'),
    profRole: document.getElementById('profRole'),
    profEyebrow: document.getElementById('profEyebrow'),
    profHeroTitle: document.getElementById('profHeroTitle'),
    profHeroSubtitle: document.getElementById('profHeroSubtitle'),
    profAboutHeading: document.getElementById('profAboutHeading'),
    profAboutBody: document.getElementById('profAboutBody'),
    profAboutFocus: document.getElementById('profAboutFocus'),
    profFooterNote: document.getElementById('profFooterNote'),
    profWaveIntro: document.getElementById('profWaveIntro'),
    profParallax: document.getElementById('profParallax'),
    profBlogPreview: document.getElementById('profBlogPreview'),
    passwordForm: document.getElementById('passwordForm'),
    curPassword: document.getElementById('curPassword'),
    newPassword: document.getElementById('newPassword'),
    newPasswordConfirm: document.getElementById('newPasswordConfirm'),
    toast: document.getElementById('toast'),
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg, isError = false) {
    clearTimeout(state.toastTimer);
    els.toast.textContent = msg;
    els.toast.classList.toggle('is-error', isError);
    els.toast.classList.add('is-visible');
    state.toastTimer = setTimeout(() => {
      els.toast.classList.remove('is-visible');
    }, 2600);
  }

  async function api(url, options = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'same-origin',
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `요청 실패 (${res.status})`);
    }
    return data;
  }

  /* ========================================================================
     Auth Gate
     ======================================================================== */
  async function checkAuthStatus() {
    try {
      const { initialized, authenticated } = await api('/api/admin/status');
      if (authenticated) {
        await enterAdmin();
      } else if (!initialized) {
        showSetupScreen();
      } else {
        showLoginScreen();
      }
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function showSetupScreen() {
    els.adminApp.classList.add('hidden');
    els.authGate.classList.remove('hidden');
    els.loginForm.classList.add('hidden');
    els.setupForm.classList.remove('hidden');
    els.authTitle.textContent = '초기 관리자 비밀번호 설정';
    els.authDesc.textContent = '처음 한 번만 설정합니다. 비밀번호는 암호화 해시로 MySQL에 안전하게 저장됩니다.';
    els.setupPassword.focus();
  }

  function showLoginScreen() {
    els.adminApp.classList.add('hidden');
    els.authGate.classList.remove('hidden');
    els.setupForm.classList.add('hidden');
    els.loginForm.classList.remove('hidden');
    els.authTitle.textContent = '관리자 로그인';
    els.authDesc.textContent = 'igise.kro.kr 콘텐츠와 공개 항목을 관리합니다.';
    els.loginPassword.focus();
  }

  async function enterAdmin() {
    const data = await api('/api/admin/state');
    state.profile = data.profile;
    state.works = data.works || [];
    state.contacts = data.contacts || [];
    state.templates = data.templates || [];

    els.authGate.classList.add('hidden');
    els.adminApp.classList.remove('hidden');

    renderProfileForm();
    renderWorksList();
    renderTemplateGrid();
    renderContactsList();
  }

  /* ========================================================================
     Tab 1: Works & Services
     ======================================================================== */
  function getFilteredWorks() {
    switch (state.workFilter) {
      case 'project':
        return state.works.filter((w) => w.category === 'project');
      case 'service':
        return state.works.filter((w) => w.category === 'service');
      case 'visible':
        return state.works.filter((w) => w.is_visible);
      case 'hidden':
        return state.works.filter((w) => !w.is_visible);
      default:
        return state.works;
    }
  }

  function renderWorksList() {
    const list = getFilteredWorks();
    if (list.length === 0) {
      els.adminWorksList.innerHTML =
        '<p style="padding: 1.5rem 0; text-align: center; color: var(--ink-3); font-size: 0.9rem;">해당 조건의 항목이 없습니다.</p>';
      return;
    }

    const canReorder = state.workFilter === 'all';
    els.adminWorksList.innerHTML = list
      .map((w, idx) => {
        const isService = w.category === 'service';
        const urls = [w.live_url, w.repo_url].filter(Boolean).join(' · ');
        return `
          <div class="item-row ${w.is_visible ? '' : 'is-hidden-item'}" data-work-id="${w.id}">
            <div class="item-row__order">
              <button type="button" class="icon-btn" data-move-work="-1" title="위로" ${!canReorder || idx === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="icon-btn" data-move-work="1" title="아래로" ${!canReorder || idx === list.length - 1 ? 'disabled' : ''}>↓</button>
            </div>
            <div class="item-row__info">
              <div class="item-row__top">
                <span class="item-row__title">${escapeHtml(w.title)}</span>
                <span class="badge-kind ${isService ? 'badge-kind--service' : ''}">${isService ? '웹 서비스' : '오픈소스'}</span>
                <span class="badge-state">${w.is_visible ? '공개 중' : '비공개'}</span>
              </div>
              <div class="item-row__meta">${escapeHtml(w.summary || '')}</div>
              ${urls ? `<div class="item-row__urls">${escapeHtml(urls)}</div>` : ''}
            </div>
            <div class="item-row__controls">
              <label class="toggle-wrap" title="홈페이지 공개 여부 전환">
                <input type="checkbox" class="toggle-input" data-toggle-work-vis ${w.is_visible ? 'checked' : ''} />
                <span>${w.is_visible ? '공개' : '숨김'}</span>
              </label>
              <button type="button" class="btn btn--ghost btn--sm" data-edit-work>편집</button>
              <button type="button" class="btn btn--danger btn--sm" data-delete-work>삭제</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function openWorkModal(work = null) {
    els.workForm.reset();
    if (work) {
      els.workModalTitle.textContent = '항목 편집';
      els.workId.value = String(work.id);
      els.workTitle.value = work.title || '';
      els.workCategory.value = work.category === 'service' ? 'service' : 'project';
      els.workYear.value = work.year_label || '2026';
      els.workTags.value = work.tech_tags || '';
      els.workSummary.value = work.summary || '';
      els.workDescription.value = work.description || '';
      els.workLiveUrl.value = work.live_url || '';
      els.workRepoUrl.value = work.repo_url || '';
      els.workVisible.checked = Boolean(work.is_visible);
    } else {
      els.workModalTitle.textContent = '새 프로젝트 / 서비스 추가';
      els.workId.value = '';
      els.workCategory.value = 'project';
      els.workYear.value = String(new Date().getFullYear());
      els.workVisible.checked = true;
    }
    els.workModal.classList.add('is-open');
    els.workTitle.focus();
  }

  function closeWorkModal() {
    els.workModal.classList.remove('is-open');
  }

  /* ========================================================================
     Tab 2: Contact Templates & Links
     ======================================================================== */
  function selectTemplate(key, { preserveInputs = false } = {}) {
    const tpl = state.templates.find((t) => t.key === key) || state.templates[0];
    if (!tpl) return;
    state.selectedTemplateKey = tpl.key;
    els.contactTemplateKey.value = tpl.key;

    els.templateGrid.querySelectorAll('.template-card').forEach((card) => {
      card.classList.toggle('is-selected', card.dataset.tplKey === tpl.key);
    });

    els.contactValue.placeholder = tpl.placeholder;
    els.contactDisplay.placeholder = tpl.displayPlaceholder;
    els.contactHelper.textContent = tpl.helper;
    if (!preserveInputs) {
      els.contactLabel.value = tpl.defaultLabel;
    }
  }

  function renderTemplateGrid() {
    els.templateGrid.innerHTML = state.templates
      .map(
        (tpl) => `
          <button type="button" class="template-card ${tpl.key === state.selectedTemplateKey ? 'is-selected' : ''}" data-tpl-key="${escapeHtml(tpl.key)}">
            <span class="template-card__name">${escapeHtml(tpl.name)}</span>
            <span class="template-card__hint">${escapeHtml(tpl.displayPlaceholder)}</span>
          </button>
        `
      )
      .join('');
    selectTemplate(state.selectedTemplateKey, { preserveInputs: Boolean(els.contactEditId.value) });
  }

  function resetContactForm() {
    els.contactEditId.value = '';
    els.contactValue.value = '';
    els.contactDisplay.value = '';
    els.contactVisible.checked = true;
    els.contactSubmitBtn.textContent = '링크 추가';
    els.contactCancelEditBtn.classList.add('hidden');
    selectTemplate(state.selectedTemplateKey);
  }

  function renderContactsList() {
    if (state.contacts.length === 0) {
      els.adminContactsList.innerHTML =
        '<p style="padding: 1.5rem 0; text-align: center; color: var(--ink-3); font-size: 0.9rem;">등록된 연락처가 없습니다. 위 템플릿을 선택해 추가해 보세요.</p>';
      return;
    }

    els.adminContactsList.innerHTML = state.contacts
      .map((c, idx) => {
        const tpl = state.templates.find((t) => t.key === c.template_key);
        return `
          <div class="item-row ${c.is_visible ? '' : 'is-hidden-item'}" data-contact-id="${c.id}">
            <div class="item-row__order">
              <button type="button" class="icon-btn" data-move-contact="-1" title="위로" ${idx === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="icon-btn" data-move-contact="1" title="아래로" ${idx === state.contacts.length - 1 ? 'disabled' : ''}>↓</button>
            </div>
            <div class="item-row__info">
              <div class="item-row__top">
                <span class="item-row__title">${escapeHtml(c.label)}</span>
                <span class="badge-kind">${escapeHtml(tpl ? tpl.name : c.template_key)}</span>
                <span class="badge-state">${c.is_visible ? '공개 중' : '비공개'}</span>
              </div>
              <div class="item-row__meta">${escapeHtml(c.display_text || c.value)}</div>
              <div class="item-row__urls">${escapeHtml(c.value)}</div>
            </div>
            <div class="item-row__controls">
              <label class="toggle-wrap">
                <input type="checkbox" class="toggle-input" data-toggle-contact-vis ${c.is_visible ? 'checked' : ''} />
                <span>${c.is_visible ? '공개' : '숨김'}</span>
              </label>
              <button type="button" class="btn btn--ghost btn--sm" data-edit-contact>편집</button>
              <button type="button" class="btn btn--danger btn--sm" data-delete-contact>삭제</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  /* ========================================================================
     Tab 3: Profile & Motion Settings
     ======================================================================== */
  function renderProfileForm() {
    const p = state.profile;
    if (!p) return;
    els.adminBrandName.textContent = p.display_name || 'i_gise';
    els.profDisplayName.value = p.display_name || '';
    els.profHandle.value = p.handle || '';
    els.profDomain.value = p.domain_label || '';
    els.profRole.value = p.role_label || '';
    els.profEyebrow.value = p.hero_eyebrow || '';
    els.profHeroTitle.value = p.hero_title || '';
    els.profHeroSubtitle.value = p.hero_subtitle || '';
    els.profAboutHeading.value = p.about_heading || '';
    els.profAboutBody.value = p.about_body || '';
    els.profAboutFocus.value = p.about_focus || '';
    els.profFooterNote.value = p.footer_note || '';
    els.profWaveIntro.checked = Boolean(p.wave_intro_enabled);
    els.profParallax.checked = Boolean(p.parallax_enabled);
    if (els.profBlogPreview) els.profBlogPreview.checked = p.blog_preview_enabled !== false;
  }

  /* ========================================================================
     Event Binding
     ======================================================================== */
  function bindEvents() {
    // First-time setup
    els.setupForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      els.setupError.textContent = '';
      const pw = els.setupPassword.value;
      const confirm = els.setupPasswordConfirm.value;
      if (pw !== confirm) {
        els.setupError.textContent = '비밀번호 확인이 일치하지 않습니다.';
        return;
      }
      try {
        await api('/api/admin/setup', { method: 'POST', body: JSON.stringify({ password: pw }) });
        els.setupForm.reset();
        showToast('관리자 비밀번호가 설정되었습니다.');
        await enterAdmin();
      } catch (err) {
        els.setupError.textContent = err.message;
      }
    });

    // Login
    els.loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      els.loginError.textContent = '';
      try {
        await api('/api/admin/login', {
          method: 'POST',
          body: JSON.stringify({ password: els.loginPassword.value }),
        });
        els.loginForm.reset();
        await enterAdmin();
      } catch (err) {
        els.loginError.textContent = err.message;
      }
    });

    // Logout
    els.logoutBtn.addEventListener('click', async () => {
      await api('/api/admin/logout', { method: 'POST' });
      showLoginScreen();
      showToast('로그아웃되었습니다.');
    });

    // Admin Tabs
    document.querySelectorAll('.admin-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.tab;
        document.querySelectorAll('.admin-tab').forEach((t) => {
          const active = t === tab;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', String(active));
        });
        document.querySelectorAll('.admin-panel').forEach((p) => {
          p.classList.toggle('is-active', p.id === `panel-${target}`);
        });
      });
    });

    // Works filter strip
    els.worksFilterStrip.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-work-filter]');
      if (!chip) return;
      state.workFilter = chip.dataset.workFilter;
      els.worksFilterStrip.querySelectorAll('[data-work-filter]').forEach((c) => {
        c.classList.toggle('is-active', c === chip);
      });
      renderWorksList();
    });

    // Works modal & actions
    els.addWorkBtn.addEventListener('click', () => openWorkModal(null));
    els.closeWorkModalBtn.addEventListener('click', closeWorkModal);
    els.cancelWorkModalBtn.addEventListener('click', closeWorkModal);
    els.workModal.addEventListener('click', (e) => {
      if (e.target === els.workModal) closeWorkModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && els.workModal.classList.contains('is-open')) {
        closeWorkModal();
      }
    });

    els.workForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = els.workId.value;
      const payload = {
        title: els.workTitle.value.trim(),
        category: els.workCategory.value,
        year_label: els.workYear.value.trim(),
        tech_tags: els.workTags.value.trim(),
        summary: els.workSummary.value.trim(),
        description: els.workDescription.value.trim(),
        live_url: els.workLiveUrl.value.trim(),
        repo_url: els.workRepoUrl.value.trim(),
        is_visible: els.workVisible.checked,
      };
      try {
        if (id) {
          const { work } = await api(`/api/admin/works/${id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          });
          state.works = state.works.map((w) => (w.id === work.id ? work : w));
          showToast('항목이 수정되었습니다.');
        } else {
          const { work } = await api('/api/admin/works', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          state.works.push(work);
          showToast('새 항목이 추가되었습니다.');
        }
        closeWorkModal();
        renderWorksList();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    els.adminWorksList.addEventListener('change', async (e) => {
      if (!e.target.matches('[data-toggle-work-vis]')) return;
      const row = e.target.closest('[data-work-id]');
      const id = Number(row.dataset.workId);
      const isVisible = e.target.checked;
      try {
        const { work } = await api(`/api/admin/works/${id}`, {
          method: 'PUT',
          body: JSON.stringify({ is_visible: isVisible }),
        });
        state.works = state.works.map((w) => (w.id === work.id ? work : w));
        renderWorksList();
        showToast(isVisible ? `"${work.title}" 공개로 전환됨` : `"${work.title}" 비공개로 전환됨`);
      } catch (err) {
        e.target.checked = !isVisible;
        showToast(err.message, true);
      }
    });

    els.adminWorksList.addEventListener('click', async (e) => {
      const row = e.target.closest('[data-work-id]');
      if (!row) return;
      const id = Number(row.dataset.workId);

      if (e.target.closest('[data-edit-work]')) {
        const work = state.works.find((w) => w.id === id);
        if (work) openWorkModal(work);
        return;
      }

      if (e.target.closest('[data-delete-work]')) {
        const work = state.works.find((w) => w.id === id);
        if (!work || !window.confirm(`"${work.title}" 항목을 삭제할까요?`)) return;
        try {
          await api(`/api/admin/works/${id}`, { method: 'DELETE' });
          state.works = state.works.filter((w) => w.id !== id);
          renderWorksList();
          showToast('항목이 삭제되었습니다.');
        } catch (err) {
          showToast(err.message, true);
        }
        return;
      }

      const moveBtn = e.target.closest('[data-move-work]');
      if (moveBtn) {
        const delta = Number(moveBtn.dataset.moveWork);
        const idx = state.works.findIndex((w) => w.id === id);
        const nextIdx = idx + delta;
        if (idx === -1 || nextIdx < 0 || nextIdx >= state.works.length) return;
        const copy = [...state.works];
        const [moved] = copy.splice(idx, 1);
        copy.splice(nextIdx, 0, moved);
        state.works = copy;
        renderWorksList();
        try {
          await api('/api/admin/works/reorder', {
            method: 'PATCH',
            body: JSON.stringify({ ids: state.works.map((w) => w.id) }),
          });
          showToast('순서가 저장되었습니다.');
        } catch (err) {
          showToast(err.message, true);
        }
      }
    });

    // Contact templates picker & CRUD
    els.templateGrid.addEventListener('click', (e) => {
      const card = e.target.closest('[data-tpl-key]');
      if (!card) return;
      selectTemplate(card.dataset.tplKey, { preserveInputs: false });
      els.contactValue.focus();
    });

    els.contactCancelEditBtn.addEventListener('click', resetContactForm);

    els.contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = els.contactEditId.value;
      const payload = {
        template_key: els.contactTemplateKey.value,
        label: els.contactLabel.value.trim(),
        value: els.contactValue.value.trim(),
        display_text: els.contactDisplay.value.trim(),
        is_visible: els.contactVisible.checked,
      };
      try {
        if (id) {
          const { contact } = await api(`/api/admin/contacts/${id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          });
          state.contacts = state.contacts.map((c) => (c.id === contact.id ? contact : c));
          showToast('연락처가 수정되었습니다.');
        } else {
          const { contact } = await api('/api/admin/contacts', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          state.contacts.push(contact);
          showToast('연락처가 추가되었습니다.');
        }
        resetContactForm();
        renderContactsList();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    els.adminContactsList.addEventListener('change', async (e) => {
      if (!e.target.matches('[data-toggle-contact-vis]')) return;
      const row = e.target.closest('[data-contact-id]');
      const id = Number(row.dataset.contactId);
      const isVisible = e.target.checked;
      try {
        const { contact } = await api(`/api/admin/contacts/${id}`, {
          method: 'PUT',
          body: JSON.stringify({ is_visible: isVisible }),
        });
        state.contacts = state.contacts.map((c) => (c.id === contact.id ? contact : c));
        renderContactsList();
        showToast(isVisible ? `"${contact.label}" 공개로 전환됨` : `"${contact.label}" 숨김 처리됨`);
      } catch (err) {
        e.target.checked = !isVisible;
        showToast(err.message, true);
      }
    });

    els.adminContactsList.addEventListener('click', async (e) => {
      const row = e.target.closest('[data-contact-id]');
      if (!row) return;
      const id = Number(row.dataset.contactId);

      if (e.target.closest('[data-edit-contact]')) {
        const item = state.contacts.find((c) => c.id === id);
        if (!item) return;
        els.contactEditId.value = String(item.id);
        selectTemplate(item.template_key, { preserveInputs: true });
        els.contactLabel.value = item.label || '';
        els.contactDisplay.value = item.display_text || '';
        els.contactValue.value = item.value || '';
        els.contactVisible.checked = Boolean(item.is_visible);
        els.contactSubmitBtn.textContent = '변경 저장';
        els.contactCancelEditBtn.classList.remove('hidden');
        els.contactForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      if (e.target.closest('[data-delete-contact]')) {
        const item = state.contacts.find((c) => c.id === id);
        if (!item || !window.confirm(`"${item.label}" 연락처를 삭제할까요?`)) return;
        try {
          await api(`/api/admin/contacts/${id}`, { method: 'DELETE' });
          state.contacts = state.contacts.filter((c) => c.id !== id);
          renderContactsList();
          showToast('연락처가 삭제되었습니다.');
        } catch (err) {
          showToast(err.message, true);
        }
        return;
      }

      const moveBtn = e.target.closest('[data-move-contact]');
      if (moveBtn) {
        const delta = Number(moveBtn.dataset.moveContact);
        const idx = state.contacts.findIndex((c) => c.id === id);
        const nextIdx = idx + delta;
        if (idx === -1 || nextIdx < 0 || nextIdx >= state.contacts.length) return;
        const copy = [...state.contacts];
        const [moved] = copy.splice(idx, 1);
        copy.splice(nextIdx, 0, moved);
        state.contacts = copy;
        renderContactsList();
        try {
          await api('/api/admin/contacts/reorder', {
            method: 'PATCH',
            body: JSON.stringify({ ids: state.contacts.map((c) => c.id) }),
          });
          showToast('순서가 저장되었습니다.');
        } catch (err) {
          showToast(err.message, true);
        }
      }
    });

    // Profile & Motion Settings Save
    els.profileForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const { profile } = await api('/api/admin/profile', {
          method: 'PUT',
          body: JSON.stringify({
            display_name: els.profDisplayName.value,
            handle: els.profHandle.value,
            domain_label: els.profDomain.value,
            role_label: els.profRole.value,
            hero_eyebrow: els.profEyebrow.value,
            hero_title: els.profHeroTitle.value,
            hero_subtitle: els.profHeroSubtitle.value,
            about_heading: els.profAboutHeading.value,
            about_body: els.profAboutBody.value,
            about_focus: els.profAboutFocus.value,
            footer_note: els.profFooterNote.value,
            wave_intro_enabled: els.profWaveIntro.checked,
            parallax_enabled: els.profParallax.checked,
            blog_preview_enabled: els.profBlogPreview ? els.profBlogPreview.checked : true,
          }),
        });
        state.profile = profile;
        renderProfileForm();
        showToast('프로필 및 연출 설정이 저장되었습니다.');
      } catch (err) {
        showToast(err.message, true);
      }
    });

    // Password change
    els.passwordForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (els.newPassword.value !== els.newPasswordConfirm.value) {
        showToast('새 비밀번호 확인이 일치하지 않습니다.', true);
        return;
      }
      try {
        await api('/api/admin/password', {
          method: 'POST',
          body: JSON.stringify({
            current_password: els.curPassword.value,
            new_password: els.newPassword.value,
          }),
        });
        els.passwordForm.reset();
        showToast('관리자 비밀번호가 변경되었습니다.');
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  bindEvents();
  checkAuthStatus();
})();
