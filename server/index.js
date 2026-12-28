'use strict';

const fs = require('fs');
const path = require('path');
const express = require('express');
const { createStore } = require('./db');
const { createRoutes } = require('./routes');

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const INDEX_TEMPLATE = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');

function escapeAttr(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderHomepageHtml(profile) {
  const name = profile?.display_name || 'i_gise';
  const domain = profile?.domain_label || 'igise.kro.kr';
  const title = `${name} — ${domain}`;
  const desc =
    profile?.hero_subtitle ||
    'i_gise의 개인 홈페이지 — AI, 형식 수학, 그리고 직접 만들고 운영하는 웹 도구 기록장 (igise.kro.kr)';
  const url = `https://${domain.replace(/^https?:\/\//i, '').replace(/\/+$/, '')}/`;
  const image = `${url}assets/hero-sky.webp`;

  return INDEX_TEMPLATE.replaceAll('__OG_TITLE__', escapeAttr(title))
    .replaceAll('__OG_DESC__', escapeAttr(desc))
    .replaceAll('__OG_URL__', escapeAttr(url))
    .replaceAll('__OG_IMAGE__', escapeAttr(image));
}

async function start() {
  const store = createStore();
  await store.init();

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Security headers
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '256kb' }));

  // API routes
  app.use('/api', createRoutes(store));

  // Hidden Admin page (never cached)
  app.get(['/admin', '/admin/'], (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(path.join(PUBLIC_DIR, 'admin.html'));
  });

  // Homepage SSR OG meta injection
  app.get(['/', '/index.html'], async (req, res, next) => {
    try {
      const profile = await store.getProfile();
      res.setHeader('Cache-Control', 'no-cache');
      res.type('html').send(renderHomepageHtml(profile));
    } catch (err) {
      next(err);
    }
  });

  // Static assets
  app.use(
    '/assets',
    express.static(path.join(PUBLIC_DIR, 'assets'), {
      maxAge: '7d',
      immutable: false,
    })
  );

  app.use(
    express.static(PUBLIC_DIR, {
      extensions: ['html'],
      maxAge: 0,
      index: false,
    })
  );

  // Fallback 404 for unknown API paths
  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Fallback to homepage for unknown page routes
  app.get('*', async (req, res, next) => {
    try {
      const profile = await store.getProfile();
      res.setHeader('Cache-Control', 'no-cache');
      res.type('html').send(renderHomepageHtml(profile));
    } catch (err) {
      next(err);
    }
  });

  // Global error handler
  app.use((err, req, res, _next) => {
    console.error('[server error]', err);
    if (res.headersSent) return;
    res.status(500).json({ error: '서버 처리 중 오류가 발생했습니다.' });
  });

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[igise-homepage] listening on http://0.0.0.0:${PORT} (db=${store.mode})`);
  });

  async function shutdown(signal) {
    console.log(`[igise-homepage] received ${signal}, shutting down...`);
    server.close(async () => {
      try {
        await store.close();
      } catch (e) {
        console.error('[db close error]', e);
      }
      process.exit(0);
    });
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('[fatal startup error]', err);
  process.exit(1);
});
