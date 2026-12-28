'use strict';

const path = require('path');
const express = require('express');
const { createStore } = require('./db');
const { createRoutes } = require('./routes');

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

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
      maxAge: '5m',
      index: 'index.html',
    })
  );

  // Fallback 404 for unknown API paths
  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Fallback to homepage for unknown page routes
  app.get('*', (req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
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
