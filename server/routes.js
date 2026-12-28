'use strict';

const express = require('express');
const crypto = require('crypto');
const { CONTACT_TEMPLATES, getTemplate, sanitizeHref } = require('./templates');
const {
  SESSION_COOKIE,
  hashPassword,
  verifyPassword,
  parseCookies,
  verifyToken,
  setSessionCookie,
  clearSessionCookie,
  checkRateLimit,
  recordFailedLogin,
  clearFailedLogin,
} = require('./auth');

function cleanText(val, maxLen) {
  return String(val ?? '').trim().slice(0, maxLen);
}

function cleanUrl(val) {
  const raw = String(val ?? '').trim().slice(0, 300);
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function makeSlug(title) {
  const base = String(title || 'item')
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'work'}-${suffix}`;
}

function createRoutes(store) {
  const router = express.Router();

  async function isAuthenticated(req) {
    const authRow = await store.getAdminAuth();
    if (!authRow.password_hash) return false;
    const cookies = parseCookies(req);
    const token = cookies[SESSION_COOKIE];
    const parsed = verifyToken(token, authRow.session_secret);
    if (!parsed) return false;
    return parsed.v === authRow.token_version;
  }

  async function requireAdmin(req, res, next) {
    try {
      if (!(await isAuthenticated(req))) {
        return res.status(401).json({ error: '관리자 인증이 필요합니다.' });
      }
      return next();
    } catch (err) {
      return next(err);
    }
  }

  // Health check
  router.get('/health', async (req, res, next) => {
    try {
      await store.ping();
      res.json({ ok: true, db: store.mode });
    } catch (err) {
      next(err);
    }
  });

  // Public site payload (strictly visible items only)
  router.get('/site', async (req, res, next) => {
    try {
      const [profile, works, rawContacts] = await Promise.all([
        store.getProfile(),
        store.listWorks({ onlyVisible: true }),
        store.listContacts({ onlyVisible: true }),
      ]);

      const contacts = rawContacts.map((c) => {
        const tpl = getTemplate(c.template_key);
        const { href, copyValue } = sanitizeHref(tpl.key, c.value);
        return {
          id: c.id,
          template_key: tpl.key,
          template_name: tpl.name,
          label: c.label || tpl.defaultLabel,
          display_text: c.display_text || copyValue || c.value,
          href,
          copy_value: copyValue,
        };
      });

      res.setHeader('Cache-Control', 'no-cache');
      res.json({
        profile: {
          display_name: profile.display_name,
          handle: profile.handle,
          domain_label: profile.domain_label,
          role_label: profile.role_label,
          hero_eyebrow: profile.hero_eyebrow,
          hero_title: profile.hero_title,
          hero_subtitle: profile.hero_subtitle,
          about_heading: profile.about_heading,
          about_body: profile.about_body,
          about_focus: profile.about_focus,
          wave_intro_enabled: Boolean(profile.wave_intro_enabled),
          parallax_enabled: Boolean(profile.parallax_enabled),
          blog_preview_enabled: profile.blog_preview_enabled !== 0 && profile.blog_preview_enabled !== false,
          footer_note: profile.footer_note,
        },
        works: works.map((w) => ({
          id: w.id,
          slug: w.slug,
          title: w.title,
          category: w.category,
          summary: w.summary,
          description: w.description,
          tech_tags: w.tech_tags,
          live_url: cleanUrl(w.live_url),
          repo_url: cleanUrl(w.repo_url),
          year_label: w.year_label,
          is_featured: Boolean(w.is_featured),
        })),
        contacts,
      });
    } catch (err) {
      next(err);
    }
  });

  // Recent 3 blog posts proxy (30s in-memory cache, graceful fallback)
  const blogPostsCache = { ts: 0, posts: null };
  router.get('/blog-posts', async (req, res, next) => {
    try {
      const profile = await store.getProfile();
      const enabled = profile.blog_preview_enabled !== 0 && profile.blog_preview_enabled !== false;
      res.setHeader('Cache-Control', 'no-cache');
      if (!enabled) {
        return res.json({ enabled: false, posts: [] });
      }

      const now = Date.now();
      if (blogPostsCache.posts && now - blogPostsCache.ts < 30 * 1000) {
        return res.json({ enabled: true, posts: blogPostsCache.posts });
      }

      const apiUrl = process.env.BLOG_API_URL || 'https://blog.igise.kro.kr/api/posts';
      const publicBase = (process.env.BLOG_PUBLIC_URL || 'https://blog.igise.kro.kr').replace(/\/+$/, '');
      try {
        const upstream = await fetch(apiUrl, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(3000),
        });
        if (upstream.ok) {
          const data = await upstream.json();
          const list = Array.isArray(data.posts) ? data.posts : [];
          const posts = list.slice(0, 3).map((p) => ({
            slug: String(p.slug || ''),
            title: String(p.title || ''),
            category: String(p.category || '노트'),
            excerpt: String(p.excerpt || ''),
            reading_minutes: Number(p.reading_minutes) || 1,
            published_at: p.published_at || p.created_at || null,
            url: `${publicBase}/post/${encodeURIComponent(p.slug || '')}`,
          }));
          blogPostsCache.ts = now;
          blogPostsCache.posts = posts;
          return res.json({ enabled: true, posts });
        }
      } catch (fetchErr) {
        console.warn('[blog-posts proxy] upstream fetch skipped:', fetchErr.message);
      }

      return res.json({ enabled: true, posts: blogPostsCache.posts || [] });
    } catch (err) {
      next(err);
    }
  });

  // Admin auth status
  router.get('/admin/status', async (req, res, next) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const authRow = await store.getAdminAuth();
      const initialized = Boolean(authRow.password_hash);
      const authenticated = initialized ? await isAuthenticated(req) : false;
      res.json({ initialized, authenticated });
    } catch (err) {
      next(err);
    }
  });

  // First-time admin password setup (only available before a password is set)
  router.post('/admin/setup', async (req, res, next) => {
    try {
      const authRow = await store.getAdminAuth();
      if (authRow.password_hash) {
        return res.status(409).json({ error: '이미 관리자 비밀번호가 설정되어 있습니다.' });
      }
      const password = String(req.body?.password || '');
      if (password.length < 8 || password.length > 128) {
        return res.status(400).json({ error: '비밀번호는 8자 이상 128자 이하로 설정해 주세요.' });
      }
      const hashed = hashPassword(password);
      const updated = await store.setAdminPassword(hashed, false);
      setSessionCookie(req, res, updated.session_secret, updated.token_version);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Admin login
  router.post('/admin/login', async (req, res, next) => {
    try {
      const rate = checkRateLimit(req);
      if (!rate.allowed) {
        return res.status(429).json({
          error: `로그인 시도가 너무 많습니다. ${Math.ceil(rate.retrySec / 60)}분 뒤에 다시 시도해 주세요.`,
        });
      }

      const authRow = await store.getAdminAuth();
      if (!authRow.password_hash) {
        return res.status(409).json({ error: '먼저 초기 관리자 비밀번호를 설정해 주세요.' });
      }

      const password = String(req.body?.password || '');
      if (!verifyPassword(password, authRow.password_hash)) {
        recordFailedLogin(req);
        return res.status(401).json({ error: '비밀번호가 일치하지 않습니다.' });
      }

      clearFailedLogin(req);
      setSessionCookie(req, res, authRow.session_secret, authRow.token_version);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Admin logout
  router.post('/admin/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Protected admin state
  router.get('/admin/state', requireAdmin, async (req, res, next) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const [profile, works, contacts] = await Promise.all([
        store.getProfile(),
        store.listWorks({ onlyVisible: false }),
        store.listContacts({ onlyVisible: false }),
      ]);
      res.json({
        profile: {
          ...profile,
          wave_intro_enabled: Boolean(profile.wave_intro_enabled),
          parallax_enabled: Boolean(profile.parallax_enabled),
          blog_preview_enabled: profile.blog_preview_enabled !== 0 && profile.blog_preview_enabled !== false,
        },
        works: works.map((w) => ({
          ...w,
          is_visible: Boolean(w.is_visible),
          is_featured: Boolean(w.is_featured),
        })),
        contacts: contacts.map((c) => ({
          ...c,
          is_visible: Boolean(c.is_visible),
        })),
        templates: CONTACT_TEMPLATES,
      });
    } catch (err) {
      next(err);
    }
  });

  // Update profile & motion settings
  router.put('/admin/profile', requireAdmin, async (req, res, next) => {
    try {
      const b = req.body || {};
      const payload = {};
      if (b.display_name !== undefined) payload.display_name = cleanText(b.display_name, 80) || 'i_gise';
      if (b.handle !== undefined) payload.handle = cleanText(b.handle, 80);
      if (b.domain_label !== undefined) payload.domain_label = cleanText(b.domain_label, 120);
      if (b.role_label !== undefined) payload.role_label = cleanText(b.role_label, 120);
      if (b.hero_eyebrow !== undefined) payload.hero_eyebrow = cleanText(b.hero_eyebrow, 120);
      if (b.hero_title !== undefined) payload.hero_title = cleanText(b.hero_title, 240);
      if (b.hero_subtitle !== undefined) payload.hero_subtitle = cleanText(b.hero_subtitle, 600);
      if (b.about_heading !== undefined) payload.about_heading = cleanText(b.about_heading, 180);
      if (b.about_body !== undefined) payload.about_body = cleanText(b.about_body, 3000);
      if (b.about_focus !== undefined) payload.about_focus = cleanText(b.about_focus, 1200);
      if (b.footer_note !== undefined) payload.footer_note = cleanText(b.footer_note, 240);
      if (b.wave_intro_enabled !== undefined) payload.wave_intro_enabled = b.wave_intro_enabled ? 1 : 0;
      if (b.parallax_enabled !== undefined) payload.parallax_enabled = b.parallax_enabled ? 1 : 0;
      if (b.blog_preview_enabled !== undefined) payload.blog_preview_enabled = b.blog_preview_enabled ? 1 : 0;

      const updated = await store.updateProfile(payload);
      res.json({
        ok: true,
        profile: {
          ...updated,
          wave_intro_enabled: Boolean(updated.wave_intro_enabled),
          parallax_enabled: Boolean(updated.parallax_enabled),
          blog_preview_enabled: updated.blog_preview_enabled !== 0 && updated.blog_preview_enabled !== false,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // Create work / service
  router.post('/admin/works', requireAdmin, async (req, res, next) => {
    try {
      const b = req.body || {};
      const title = cleanText(b.title, 120);
      if (!title) return res.status(400).json({ error: '제목을 입력해 주세요.' });

      const existing = await store.listWorks({ onlyVisible: false });
      const maxOrder = existing.reduce((m, w) => Math.max(m, Number(w.sort_order) || 0), 0);

      const category = b.category === 'service' ? 'service' : 'project';
      const item = await store.createWork({
        slug: makeSlug(title),
        title,
        category,
        summary: cleanText(b.summary, 320),
        description: cleanText(b.description, 2000),
        tech_tags: cleanText(b.tech_tags, 240),
        live_url: cleanUrl(b.live_url),
        repo_url: cleanUrl(b.repo_url),
        year_label: cleanText(b.year_label, 16) || String(new Date().getFullYear()),
        is_visible: b.is_visible ? 1 : 0,
        is_featured: b.is_featured ? 1 : 0,
        sort_order: maxOrder + 10,
      });

      res.status(201).json({
        ok: true,
        work: {
          ...item,
          is_visible: Boolean(item.is_visible),
          is_featured: Boolean(item.is_featured),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // Reorder works (must be before /:id)
  router.patch('/admin/works/reorder', requireAdmin, async (req, res, next) => {
    try {
      const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Boolean) : [];
      if (ids.length === 0) return res.status(400).json({ error: '정렬할 항목 ID 목록이 필요합니다.' });
      await store.reorderWorks(ids);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Update work / service
  router.put('/admin/works/:id', requireAdmin, async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!id) return res.status(400).json({ error: '유효하지 않은 ID입니다.' });

      const b = req.body || {};
      const payload = {};
      if (b.title !== undefined) {
        const t = cleanText(b.title, 120);
        if (!t) return res.status(400).json({ error: '제목은 비울 수 없습니다.' });
        payload.title = t;
      }
      if (b.category !== undefined) payload.category = b.category === 'service' ? 'service' : 'project';
      if (b.summary !== undefined) payload.summary = cleanText(b.summary, 320);
      if (b.description !== undefined) payload.description = cleanText(b.description, 2000);
      if (b.tech_tags !== undefined) payload.tech_tags = cleanText(b.tech_tags, 240);
      if (b.live_url !== undefined) payload.live_url = cleanUrl(b.live_url);
      if (b.repo_url !== undefined) payload.repo_url = cleanUrl(b.repo_url);
      if (b.year_label !== undefined) payload.year_label = cleanText(b.year_label, 16);
      if (b.is_visible !== undefined) payload.is_visible = b.is_visible ? 1 : 0;
      if (b.is_featured !== undefined) payload.is_featured = b.is_featured ? 1 : 0;
      if (b.sort_order !== undefined) payload.sort_order = Number(b.sort_order) || 0;

      const updated = await store.updateWork(id, payload);
      if (!updated) return res.status(404).json({ error: '항목을 찾을 수 없습니다.' });

      res.json({
        ok: true,
        work: {
          ...updated,
          is_visible: Boolean(updated.is_visible),
          is_featured: Boolean(updated.is_featured),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // Delete work / service
  router.delete('/admin/works/:id', requireAdmin, async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!id) return res.status(400).json({ error: '유효하지 않은 ID입니다.' });
      const deleted = await store.deleteWork(id);
      if (!deleted) return res.status(404).json({ error: '항목을 찾을 수 없습니다.' });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Create contact link from template
  router.post('/admin/contacts', requireAdmin, async (req, res, next) => {
    try {
      const b = req.body || {};
      const tpl = getTemplate(b.template_key);
      const value = cleanText(b.value, 300);
      if (!value) return res.status(400).json({ error: '링크 주소 또는 연락처 값을 입력해 주세요.' });

      const existing = await store.listContacts({ onlyVisible: false });
      const maxOrder = existing.reduce((m, c) => Math.max(m, Number(c.sort_order) || 0), 0);

      const created = await store.createContact({
        template_key: tpl.key,
        label: cleanText(b.label, 80) || tpl.defaultLabel,
        value,
        display_text: cleanText(b.display_text, 120) || value.replace(/^https?:\/\//i, ''),
        is_visible: b.is_visible !== false ? 1 : 0,
        sort_order: maxOrder + 10,
      });

      res.status(201).json({
        ok: true,
        contact: { ...created, is_visible: Boolean(created.is_visible) },
      });
    } catch (err) {
      next(err);
    }
  });

  // Reorder contacts
  router.patch('/admin/contacts/reorder', requireAdmin, async (req, res, next) => {
    try {
      const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Boolean) : [];
      if (ids.length === 0) return res.status(400).json({ error: '정렬할 연락처 ID 목록이 필요합니다.' });
      await store.reorderContacts(ids);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Update contact link
  router.put('/admin/contacts/:id', requireAdmin, async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!id) return res.status(400).json({ error: '유효하지 않은 ID입니다.' });

      const b = req.body || {};
      const payload = {};
      if (b.template_key !== undefined) payload.template_key = getTemplate(b.template_key).key;
      if (b.label !== undefined) payload.label = cleanText(b.label, 80);
      if (b.value !== undefined) {
        const v = cleanText(b.value, 300);
        if (!v) return res.status(400).json({ error: '값은 비울 수 없습니다.' });
        payload.value = v;
      }
      if (b.display_text !== undefined) payload.display_text = cleanText(b.display_text, 120);
      if (b.is_visible !== undefined) payload.is_visible = b.is_visible ? 1 : 0;
      if (b.sort_order !== undefined) payload.sort_order = Number(b.sort_order) || 0;

      const updated = await store.updateContact(id, payload);
      if (!updated) return res.status(404).json({ error: '연락처를 찾을 수 없습니다.' });

      res.json({
        ok: true,
        contact: { ...updated, is_visible: Boolean(updated.is_visible) },
      });
    } catch (err) {
      next(err);
    }
  });

  // Delete contact link
  router.delete('/admin/contacts/:id', requireAdmin, async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!id) return res.status(400).json({ error: '유효하지 않은 ID입니다.' });
      const deleted = await store.deleteContact(id);
      if (!deleted) return res.status(404).json({ error: '연락처를 찾을 수 없습니다.' });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Change admin password
  router.post('/admin/password', requireAdmin, async (req, res, next) => {
    try {
      const currentPassword = String(req.body?.current_password || '');
      const newPassword = String(req.body?.new_password || '');
      if (newPassword.length < 8 || newPassword.length > 128) {
        return res.status(400).json({ error: '새 비밀번호는 8자 이상 128자 이하로 입력해 주세요.' });
      }
      const authRow = await store.getAdminAuth();
      if (!verifyPassword(currentPassword, authRow.password_hash)) {
        return res.status(401).json({ error: '현재 비밀번호가 올바르지 않습니다.' });
      }
      const updated = await store.setAdminPassword(hashPassword(newPassword), true);
      setSessionCookie(req, res, updated.session_secret, updated.token_version);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { createRoutes };
