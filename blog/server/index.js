'use strict';

const fs = require('fs');
const path = require('path');
const express = require('express');
const { createStore } = require('./db');
const { createRoutes } = require('./routes');

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads');

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeAttr(str) {
  return escapeXml(str);
}

async function start() {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const store = createStore();
  await store.init();

  const postHtmlTemplate = fs.readFileSync(path.join(PUBLIC_DIR, 'post.html'), 'utf8');

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  // API
  app.use('/api', createRoutes(store, UPLOAD_DIR));

  // RSS 2.0 Feed
  app.get('/rss.xml', async (_req, res, next) => {
    try {
      const [settings, posts] = await Promise.all([
        store.getSettings(),
        store.listPosts({ includeAll: false }),
      ]);
      const base = (settings.site_url || 'https://blog.igise.kro.kr').replace(/\/$/, '');
      const itemsXml = posts
        .slice(0, 30)
        .map(
          (p) => `    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${escapeXml(`${base}/post/${encodeURIComponent(p.slug)}`)}</link>
      <guid isPermaLink="true">${escapeXml(`${base}/post/${encodeURIComponent(p.slug)}`)}</guid>
      <description>${escapeXml(p.excerpt || p.subtitle || p.title)}</description>
      <category>${escapeXml(p.category || '노트')}</category>
      <pubDate>${new Date(p.published_at).toUTCString()}</pubDate>
    </item>`
        )
        .join('\n');

      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(settings.blog_title)}</title>
    <link>${escapeXml(base)}</link>
    <description>${escapeXml(settings.blog_subtitle)}</description>
    <language>ko</language>
    <atom:link href="${escapeXml(`${base}/rss.xml`)}" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>`;
      res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.send(xml);
    } catch (err) {
      next(err);
    }
  });

  // Sitemap XML
  app.get('/sitemap.xml', async (_req, res, next) => {
    try {
      const [settings, posts] = await Promise.all([
        store.getSettings(),
        store.listPosts({ includeAll: false }),
      ]);
      const base = (settings.site_url || 'https://blog.igise.kro.kr').replace(/\/$/, '');
      const urls = [
        `  <url><loc>${escapeXml(`${base}/`)}</loc><changefreq>daily</changefreq></url>`,
        ...posts.map(
          (p) =>
            `  <url><loc>${escapeXml(`${base}/post/${encodeURIComponent(p.slug)}`)}</loc><lastmod>${new Date(
              p.updated_at || p.published_at
            ).toISOString()}</lastmod></url>`
        ),
      ].join('\n');
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
    } catch (err) {
      next(err);
    }
  });

  // Uploaded images
  app.use(
    '/uploads',
    express.static(UPLOAD_DIR, {
      maxAge: '30d',
      index: false,
      dotfiles: 'deny',
    })
  );

  // Admin Studio (hidden, no-store)
  app.get(['/admin', '/admin/'], (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(path.join(PUBLIC_DIR, 'admin.html'));
  });

  // Dynamic OpenGraph meta injection for individual post URLs
  app.get('/post/:slug', async (req, res, next) => {
    try {
      const slug = String(req.params.slug || '').trim();
      const [settings, post] = await Promise.all([
        store.getSettings(),
        store.getPostBySlug(slug, { allowDraft: false }),
      ]);
      const base = (settings.site_url || 'https://blog.igise.kro.kr').replace(/\/$/, '');
      const title = post ? `${post.title} — ${settings.blog_title}` : settings.blog_title;
      const desc = post ? post.excerpt || post.subtitle || settings.blog_subtitle : settings.blog_subtitle;
      const ogUrl = `${base}/post/${encodeURIComponent(slug)}`;
      const ogImage = post?.cover_url
        ? post.cover_url.startsWith('/')
          ? `${base}${post.cover_url}`
          : post.cover_url
        : `${base}/assets/bunny-kite.webp`;

      const html = postHtmlTemplate
        .replace(/__OG_TITLE__/g, escapeAttr(title))
        .replace(/__OG_DESC__/g, escapeAttr(desc))
        .replace(/__OG_URL__/g, escapeAttr(ogUrl))
        .replace(/__OG_IMAGE__/g, escapeAttr(ogImage));

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      if (!post) res.status(404);
      res.send(html);
    } catch (err) {
      next(err);
    }
  });

  // Static public assets (ETag revalidation for CSS/JS, long cache for /assets)
  app.use('/assets', express.static(path.join(PUBLIC_DIR, 'assets'), { maxAge: '7d' }));
  app.use(express.static(PUBLIC_DIR, { extensions: ['html'], maxAge: 0, index: 'index.html' }));

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
  app.get('*', (_req, res) => res.sendFile(path.join(PUBLIC_DIR, 'index.html')));

  app.use((err, _req, res, _next) => {
    console.error('[blog error]', err);
    if (res.headersSent) return;
    res.status(500).json({ error: '서버 처리 중 오류가 발생했습니다.' });
  });

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[igise-blog] listening on http://0.0.0.0:${PORT} (db=${store.mode})`);
  });

  function shutdown(sig) {
    console.log(`[igise-blog] received ${sig}, shutting down...`);
    server.close(async () => {
      try {
        await store.close();
      } catch (e) {
        console.error('[blog db close error]', e);
      }
      process.exit(0);
    });
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('[blog fatal startup error]', err);
  process.exit(1);
});
