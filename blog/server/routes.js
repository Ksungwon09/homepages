'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const { estimateReadingMinutes } = require('./db');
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

const ALLOWED_IMAGE_MIMES = new Map([
  ['image/png', '.png'],
  ['image/jpeg', '.jpg'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
  ['image/avif', '.avif'],
]);

function cleanText(val, maxLen) {
  return String(val ?? '').trim().slice(0, maxLen);
}

function cleanUrlOrPath(val, maxLen = 320) {
  const raw = String(val ?? '').trim().slice(0, maxLen);
  if (!raw) return '';
  if (raw.startsWith('/uploads/') || raw.startsWith('/assets/')) return raw;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.toString();
  } catch {
    return '';
  }
  return '';
}

function slugify(input, fallbackTitle) {
  const base = String(input || fallbackTitle || 'post')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9가-힣\s-]+/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 96);
  return base || `post-${crypto.randomBytes(3).toString('hex')}`;
}

function makeExcerpt(excerpt, md) {
  const manual = cleanText(excerpt, 480);
  if (manual) return manual;
  const stripped = String(md || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/:::[a-z]+.*$/gm, ' ')
    .replace(/^:::$/gm, ' ')
    .replace(/^>\s*\[![A-Z]+\].*$/gm, ' ')
    .replace(/[#>*_`~[\]()!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return stripped.slice(0, 200);
}

function parseMysqlDate(val) {
  if (!val) return new Date();
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

// Gentle per-IP deduplication for views and likes
const recentViews = new Map();
const recentLikes = new Map();
const commentRateMap = new Map();

function checkSlidingLimit(map, key, windowMs, maxCount) {
  const now = Date.now();
  const entry = map.get(key);
  if (!entry || now - entry.start > windowMs) {
    map.set(key, { count: 1, start: now });
    return true;
  }
  if (entry.count >= maxCount) return false;
  entry.count += 1;
  if (map.size > 2000) {
    for (const [k, v] of map.entries()) {
      if (now - v.start > windowMs) map.delete(k);
    }
  }
  return true;
}

function createRoutes(store, uploadDir) {
  const router = express.Router();

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 8 * 1024 * 1024 }, // 8 MB max image
    fileFilter: (_req, file, cb) => {
      if (ALLOWED_IMAGE_MIMES.has(file.mimetype)) cb(null, true);
      else cb(new Error('PNG, JPG, WebP, GIF, AVIF 이미지만 업로드할 수 있습니다.'));
    },
  });

  async function isAuthenticated(req) {
    const authRow = await store.getAuth();
    if (!authRow.password_hash) return false;
    const cookies = parseCookies(req);
    const parsed = verifyToken(cookies[SESSION_COOKIE], authRow.session_secret);
    return Boolean(parsed && parsed.v === authRow.token_version);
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

  /* ========================================================================
     Public Blog Endpoints
     ======================================================================== */
  router.get('/health', async (_req, res, next) => {
    try {
      await store.ping();
      res.json({ ok: true, db: store.mode });
    } catch (err) {
      next(err);
    }
  });

  router.get('/blog/meta', async (_req, res, next) => {
    try {
      const [settings, posts] = await Promise.all([
        store.getSettings(),
        store.listPosts({ includeAll: false }),
      ]);

      const categoryCounts = new Map();
      const tagCounts = new Map();
      const seriesMap = new Map();

      for (const p of posts) {
        const cat = p.category || '노트';
        categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1);

        for (const rawTag of String(p.tags || '').split(',')) {
          const t = rawTag.trim();
          if (t) tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
        }

        if (p.series_name) {
          const s = seriesMap.get(p.series_name) || { name: p.series_name, count: 0, latest: p.published_at };
          s.count += 1;
          if (new Date(p.published_at) > new Date(s.latest)) s.latest = p.published_at;
          seriesMap.set(p.series_name, s);
        }
      }

      res.setHeader('Cache-Control', 'no-cache');
      res.json({
        settings: {
          blog_title: settings.blog_title,
          blog_subtitle: settings.blog_subtitle,
          author_name: settings.author_name,
          author_bio: settings.author_bio,
          home_url: settings.home_url,
          site_url: settings.site_url,
          comments_enabled: Boolean(settings.comments_enabled),
          show_rss_link: settings.show_rss_link !== undefined ? Boolean(settings.show_rss_link) : true,
        },
        stats: {
          total_posts: posts.length,
          total_series: seriesMap.size,
        },
        categories: Array.from(categoryCounts.entries())
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count),
        tags: Array.from(tagCounts.entries())
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 32),
        series: Array.from(seriesMap.values()).sort((a, b) => new Date(b.latest) - new Date(a.latest)),
      });
    } catch (err) {
      next(err);
    }
  });

  function resolveVoterHash(req, res, secret, { createIfMissing = false } = {}) {
    const cookies = parseCookies(req);
    let voterId = cookies.igise_voter;
    if (!voterId || !/^[a-f0-9]{32}$/i.test(voterId)) {
      if (!createIfMissing) return '';
      voterId = crypto.randomBytes(16).toString('hex');
      const isHttps =
        req.secure ||
        (typeof req.headers['x-forwarded-proto'] === 'string' &&
          req.headers['x-forwarded-proto'].split(',')[0].trim() === 'https');
      const cookieStr = [
        `igise_voter=${voterId}`,
        'Path=/',
        'HttpOnly',
        'SameSite=Lax',
        'Max-Age=31536000',
        ...(isHttps ? ['Secure'] : []),
      ].join('; ');
      res.append('Set-Cookie', cookieStr);
    }
    return crypto.createHash('sha256').update(`voter:${voterId}:${secret}`).digest('hex');
  }

  router.get('/posts', async (req, res, next) => {
    try {
      const q = cleanText(req.query.q, 100);
      const category = cleanText(req.query.category, 60);
      const tag = cleanText(req.query.tag, 60);
      const series = cleanText(req.query.series, 120);

      const posts = await store.listPosts({ includeAll: false, q, category, tag, series });
      res.setHeader('Cache-Control', 'no-cache');
      res.json({
        posts: posts.map((p) => ({
          id: p.id,
          slug: p.slug,
          title: p.title,
          subtitle: p.subtitle,
          excerpt: p.excerpt,
          cover_url: p.cover_url,
          category: p.category,
          tags: String(p.tags || '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          series_name: p.series_name,
          series_order: p.series_order,
          is_pinned: Boolean(p.is_pinned),
          reading_minutes: p.reading_minutes,
          views: p.views,
          likes: p.likes,
          published_at: p.published_at,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/posts/:slug', async (req, res, next) => {
    try {
      const slug = cleanText(req.params.slug, 140);
      const [adminOk, authRow] = await Promise.all([isAuthenticated(req), store.getAuth()]);
      const post = await store.getPostBySlug(slug, { allowDraft: adminOk });
      if (!post) return res.status(404).json({ error: '글을 찾을 수 없습니다.' });

      // Count unique view per IP+slug per 30 min
      const ip = req.ip || req.socket?.remoteAddress || 'unknown';
      if (post.status !== 'draft' && checkSlidingLimit(recentViews, `${ip}:${post.id}`, 30 * 60 * 1000, 1)) {
        await store.incrementViews(post.id);
        post.views = (post.views || 0) + 1;
      }

      const voterHash = resolveVoterHash(req, res, authRow.session_secret, { createIfMissing: false });

      const [settings, comments, seriesPosts, allPublished, liked] = await Promise.all([
        store.getSettings(),
        store.listComments(post.id, { includeHidden: false }),
        post.series_name
          ? store.listPosts({ includeAll: false, series: post.series_name })
          : Promise.resolve([]),
        store.listPosts({ includeAll: false }),
        voterHash ? store.hasLiked(post.id, voterHash) : Promise.resolve(false),
      ]);

      // Compute prev/next navigation
      const pubIdx = allPublished.findIndex((p) => p.id === post.id);
      const newerPost = pubIdx > 0 ? allPublished[pubIdx - 1] : null;
      const olderPost = pubIdx !== -1 && pubIdx < allPublished.length - 1 ? allPublished[pubIdx + 1] : null;

      res.setHeader('Cache-Control', 'no-cache');
      res.json({
        settings: {
          blog_title: settings.blog_title,
          author_name: settings.author_name,
          author_bio: settings.author_bio,
          home_url: settings.home_url,
          comments_enabled: Boolean(settings.comments_enabled),
          show_rss_link: settings.show_rss_link !== undefined ? Boolean(settings.show_rss_link) : true,
        },
        viewer: {
          liked: Boolean(liked),
          is_admin: Boolean(adminOk),
        },
        post: {
          ...post,
          is_pinned: Boolean(post.is_pinned),
          tags: String(post.tags || '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
        },
        series: seriesPosts.map((s) => ({
          id: s.id,
          slug: s.slug,
          title: s.title,
          series_order: s.series_order,
        })),
        nav: {
          newer: newerPost ? { slug: newerPost.slug, title: newerPost.title } : null,
          older: olderPost ? { slug: olderPost.slug, title: olderPost.title } : null,
        },
        comments: comments.map((c) => ({
          id: c.id,
          author_name: c.author_name,
          content: c.content,
          is_admin: Boolean(c.is_admin),
          created_at: c.created_at,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/posts/:slug/like', async (req, res, next) => {
    try {
      const post = await store.getPostBySlug(cleanText(req.params.slug, 140), { allowDraft: false });
      if (!post) return res.status(404).json({ error: '글을 찾을 수 없습니다.' });

      const ip = req.ip || req.socket?.remoteAddress || 'unknown';
      if (!checkSlidingLimit(recentLikes, `${ip}:${post.id}`, 60 * 1000, 12)) {
        return res.status(429).json({ error: '잠시 뒤에 다시 시도해 주세요.' });
      }
      const authRow = await store.getAuth();
      const voterHash = resolveVoterHash(req, res, authRow.session_secret, { createIfMissing: true });
      const result = await store.toggleLike(post.id, voterHash);
      if (!result) return res.status(404).json({ error: '글을 찾을 수 없습니다.' });
      res.json({ ok: true, liked: result.liked, likes: result.likes });
    } catch (err) {
      next(err);
    }
  });

  router.post('/posts/:slug/comments', async (req, res, next) => {
    try {
      const settings = await store.getSettings();
      if (!settings.comments_enabled) {
        return res.status(403).json({ error: '현재 댓글 작성이 비활성화되어 있습니다.' });
      }
      const post = await store.getPostBySlug(cleanText(req.params.slug, 140), { allowDraft: false });
      if (!post) return res.status(404).json({ error: '글을 찾을 수 없습니다.' });

      const ip = req.ip || req.socket?.remoteAddress || 'unknown';
      if (!checkSlidingLimit(commentRateMap, ip, 10 * 60 * 1000, 6)) {
        return res.status(429).json({ error: '댓글을 너무 자주 작성했습니다. 잠시 후 다시 시도해 주세요.' });
      }

      const adminOk = await isAuthenticated(req);
      const authorName = adminOk
        ? settings.author_name || 'i_gise'
        : cleanText(req.body?.author_name, 40) || '익명';
      const content = cleanText(req.body?.content, 1200);
      const deletePassword = String(req.body?.delete_password || '').trim();

      if (content.length < 2) {
        return res.status(400).json({ error: '댓글 내용을 2자 이상 입력해 주세요.' });
      }

      const deleteHash = deletePassword ? hashPassword(deletePassword) : '';
      const comment = await store.createComment({
        post_id: post.id,
        author_name: authorName,
        content,
        delete_hash: deleteHash,
        is_admin: adminOk ? 1 : 0,
      });

      res.status(201).json({
        ok: true,
        comment: {
          id: comment.id,
          author_name: comment.author_name,
          content: comment.content,
          is_admin: Boolean(comment.is_admin),
          created_at: comment.created_at,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/comments/:id', async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!id) return res.status(400).json({ error: '유효하지 않은 댓글 ID입니다.' });
      const comment = await store.getCommentById(id);
      if (!comment) return res.status(404).json({ error: '댓글을 찾을 수 없습니다.' });

      const adminOk = await isAuthenticated(req);
      if (!adminOk) {
        const pw = String(req.body?.delete_password || '');
        if (!comment.delete_hash || !verifyPassword(pw, comment.delete_hash)) {
          return res.status(403).json({ error: '삭제 비밀번호가 일치하지 않습니다.' });
        }
      }

      await store.deleteComment(id);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  /* ========================================================================
     Admin Auth & Studio APIs
     ======================================================================== */
  router.get('/admin/status', async (req, res, next) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const authRow = await store.getAuth();
      const initialized = Boolean(authRow.password_hash);
      const authenticated = initialized ? await isAuthenticated(req) : false;
      res.json({ initialized, authenticated });
    } catch (err) {
      next(err);
    }
  });

  router.post('/admin/setup', async (req, res, next) => {
    try {
      const authRow = await store.getAuth();
      if (authRow.password_hash) {
        return res.status(409).json({ error: '이미 관리자 비밀번호가 설정되어 있습니다.' });
      }
      const password = String(req.body?.password || '');
      if (password.length < 8 || password.length > 128) {
        return res.status(400).json({ error: '비밀번호는 8자 이상 128자 이하로 설정해 주세요.' });
      }
      const updated = await store.setPassword(hashPassword(password), false);
      setSessionCookie(req, res, updated.session_secret, updated.token_version);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.post('/admin/login', async (req, res, next) => {
    try {
      const rate = checkRateLimit(req);
      if (!rate.allowed) {
        return res.status(429).json({
          error: `로그인 시도가 너무 많습니다. ${Math.ceil(rate.retrySec / 60)}분 후 다시 시도해 주세요.`,
        });
      }
      const authRow = await store.getAuth();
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

  router.post('/admin/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  router.get('/admin/state', requireAdmin, async (_req, res, next) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const [settings, posts, comments] = await Promise.all([
        store.getSettings(),
        store.listPosts({ includeAll: true }),
        store.listAllComments(),
      ]);
      res.json({
        settings: {
          ...settings,
          comments_enabled: Boolean(settings.comments_enabled),
          show_rss_link: settings.show_rss_link !== undefined ? Boolean(settings.show_rss_link) : true,
        },
        posts: posts.map((p) => ({ ...p, is_pinned: Boolean(p.is_pinned) })),
        comments: comments.map((c) => ({
          ...c,
          is_admin: Boolean(c.is_admin),
          is_hidden: Boolean(c.is_hidden),
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/admin/posts/:id', requireAdmin, async (req, res, next) => {
    try {
      const post = await store.getPostById(Number(req.params.id));
      if (!post) return res.status(404).json({ error: '글을 찾을 수 없습니다.' });
      res.json({ post: { ...post, is_pinned: Boolean(post.is_pinned) } });
    } catch (err) {
      next(err);
    }
  });

  router.post('/admin/posts', requireAdmin, async (req, res, next) => {
    try {
      const b = req.body || {};
      const title = cleanText(b.title, 220);
      if (!title) return res.status(400).json({ error: '제목을 입력해 주세요.' });

      const contentMd = String(b.content_md ?? '');
      let slug = slugify(b.slug, title);
      // Ensure unique slug
      const existing = await store.getPostBySlug(slug, { allowDraft: true });
      if (existing) slug = `${slug}-${crypto.randomBytes(2).toString('hex')}`;

      const status = ['draft', 'published', 'unlisted'].includes(b.status) ? b.status : 'published';
      const created = await store.createPost({
        slug,
        title,
        subtitle: cleanText(b.subtitle, 320),
        excerpt: makeExcerpt(b.excerpt, contentMd),
        content_md: contentMd,
        cover_url: cleanUrlOrPath(b.cover_url),
        category: cleanText(b.category, 60) || '노트',
        tags: cleanText(b.tags, 320),
        series_name: cleanText(b.series_name, 120),
        series_order: Number(b.series_order) || 0,
        status,
        is_pinned: b.is_pinned ? 1 : 0,
        reading_minutes: estimateReadingMinutes(contentMd),
        published_at: parseMysqlDate(b.published_at),
      });

      res.status(201).json({ ok: true, post: { ...created, is_pinned: Boolean(created.is_pinned) } });
    } catch (err) {
      next(err);
    }
  });

  router.put('/admin/posts/:id', requireAdmin, async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!id) return res.status(400).json({ error: '유효하지 않은 글 ID입니다.' });
      const current = await store.getPostById(id);
      if (!current) return res.status(404).json({ error: '글을 찾을 수 없습니다.' });

      const b = req.body || {};
      const payload = {};
      if (b.title !== undefined) {
        const t = cleanText(b.title, 220);
        if (!t) return res.status(400).json({ error: '제목은 비울 수 없습니다.' });
        payload.title = t;
      }
      if (b.slug !== undefined) {
        const nextSlug = slugify(b.slug, payload.title || current.title);
        if (nextSlug !== current.slug) {
          const conflict = await store.getPostBySlug(nextSlug, { allowDraft: true });
          if (conflict && conflict.id !== id) {
            return res.status(409).json({ error: '이미 사용 중인 URL 슬러그입니다.' });
          }
          payload.slug = nextSlug;
        }
      }
      if (b.subtitle !== undefined) payload.subtitle = cleanText(b.subtitle, 320);
      if (b.content_md !== undefined) {
        payload.content_md = String(b.content_md);
        payload.reading_minutes = estimateReadingMinutes(payload.content_md);
      }
      if (b.excerpt !== undefined || b.content_md !== undefined) {
        payload.excerpt = makeExcerpt(
          b.excerpt !== undefined ? b.excerpt : current.excerpt,
          payload.content_md !== undefined ? payload.content_md : current.content_md
        );
      }
      if (b.cover_url !== undefined) payload.cover_url = cleanUrlOrPath(b.cover_url);
      if (b.category !== undefined) payload.category = cleanText(b.category, 60) || '노트';
      if (b.tags !== undefined) payload.tags = cleanText(b.tags, 320);
      if (b.series_name !== undefined) payload.series_name = cleanText(b.series_name, 120);
      if (b.series_order !== undefined) payload.series_order = Number(b.series_order) || 0;
      if (b.status !== undefined && ['draft', 'published', 'unlisted'].includes(b.status)) {
        payload.status = b.status;
      }
      if (b.is_pinned !== undefined) payload.is_pinned = b.is_pinned ? 1 : 0;
      if (b.published_at !== undefined) payload.published_at = parseMysqlDate(b.published_at);

      const updated = await store.updatePost(id, payload);
      res.json({ ok: true, post: { ...updated, is_pinned: Boolean(updated.is_pinned) } });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/admin/posts/:id', requireAdmin, async (req, res, next) => {
    try {
      const ok = await store.deletePost(Number(req.params.id));
      if (!ok) return res.status(404).json({ error: '글을 찾을 수 없습니다.' });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Image Upload Endpoint (stored persistently in /mnt/data/blog-uploads on Oracle)
  router.post('/admin/upload', requireAdmin, (req, res, next) => {
    upload.single('image')(req, res, (err) => {
      if (err) {
        return res.status(400).json({ error: err.message || '이미지 업로드에 실패했습니다.' });
      }
      if (!req.file) {
        return res.status(400).json({ error: '업로드할 이미지 파일이 없습니다.' });
      }
      const ext = ALLOWED_IMAGE_MIMES.get(req.file.mimetype);
      if (!ext) return res.status(400).json({ error: '지원하지 않는 이미지 형식입니다.' });

      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const filename = `${stamp}_${crypto.randomBytes(8).toString('hex')}${ext}`;
      const dest = path.join(uploadDir, filename);
      try {
        fs.mkdirSync(uploadDir, { recursive: true });
        fs.writeFileSync(dest, req.file.buffer);
        res.status(201).json({ ok: true, url: `/uploads/${filename}`, filename });
      } catch (writeErr) {
        next(writeErr);
      }
    });
  });

  router.put('/admin/comments/:id/hide', requireAdmin, async (req, res, next) => {
    try {
      const ok = await store.setCommentHidden(Number(req.params.id), Boolean(req.body?.is_hidden));
      if (!ok) return res.status(404).json({ error: '댓글을 찾을 수 없습니다.' });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.put('/admin/settings', requireAdmin, async (req, res, next) => {
    try {
      const b = req.body || {};
      const payload = {};
      if (b.blog_title !== undefined) payload.blog_title = cleanText(b.blog_title, 120) || 'i_gise의 기록장';
      if (b.blog_subtitle !== undefined) payload.blog_subtitle = cleanText(b.blog_subtitle, 300);
      if (b.author_name !== undefined) payload.author_name = cleanText(b.author_name, 80) || 'i_gise';
      if (b.author_bio !== undefined) payload.author_bio = cleanText(b.author_bio, 320);
      if (b.home_url !== undefined) payload.home_url = cleanUrlOrPath(b.home_url, 200) || 'https://igise.kro.kr';
      if (b.site_url !== undefined) payload.site_url = cleanUrlOrPath(b.site_url, 200) || 'https://blog.igise.kro.kr';
      if (b.comments_enabled !== undefined) payload.comments_enabled = b.comments_enabled ? 1 : 0;
      if (b.show_rss_link !== undefined) payload.show_rss_link = b.show_rss_link ? 1 : 0;

      const settings = await store.updateSettings(payload);
      res.json({
        ok: true,
        settings: {
          ...settings,
          comments_enabled: Boolean(settings.comments_enabled),
          show_rss_link: settings.show_rss_link !== undefined ? Boolean(settings.show_rss_link) : true,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/admin/password', requireAdmin, async (req, res, next) => {
    try {
      const currentPassword = String(req.body?.current_password || '');
      const newPassword = String(req.body?.new_password || '');
      if (newPassword.length < 8 || newPassword.length > 128) {
        return res.status(400).json({ error: '새 비밀번호는 8자 이상 128자 이하로 입력해 주세요.' });
      }
      const authRow = await store.getAuth();
      if (!verifyPassword(currentPassword, authRow.password_hash)) {
        return res.status(401).json({ error: '현재 비밀번호가 올바르지 않습니다.' });
      }
      const updated = await store.setPassword(hashPassword(newPassword), true);
      setSessionCookie(req, res, updated.session_secret, updated.token_version);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { createRoutes };
