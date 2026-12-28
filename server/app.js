import express from 'express';
import compression from 'compression';
import helmet from 'helmet';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  keyMatches,
  startSession,
  clearSessionCookie,
  readSessionHash,
  requireAdmin,
  requireAdminHeader,
} from './auth.js';
import {
  validateProject,
  validateContact,
  validateAvailability,
} from './validation.js';
import {
  buildHomeMeta,
  buildProjectMeta,
  buildAdminMeta,
  buildNotFoundMeta,
  renderHead,
  renderHtmlTemplate,
  buildSitemap,
  buildRobots,
} from './seo.js';
import { renderDefaultOgPng, renderProjectOgCached } from './og.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DIST_DIR = path.resolve(__dirname, '..', 'dist');

function createRateLimiter({ windowMs, max, message }) {
  const buckets = new Map();
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }, Math.max(1000, windowMs));
  timer.unref?.();

  return (req, res, next) => {
    const key = `${req.ip}:${req.method}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    const remaining = Math.max(0, max - bucket.count);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    if (bucket.count > max) {
      const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfter));
      return res.status(429).json({
        error: `${message} Coba lagi dalam ${retryAfter} detik.`,
      });
    }
    next();
  };
}

function parsePositiveInt(value) {
  if (!/^\d+$/.test(String(value))) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/**
 * Build the Express application. Dependencies are injected so the API can be
 * tested against an isolated temporary SQLite database.
 */
export function createApp({
  store,
  config,
  distDir = DEFAULT_DIST_DIR,
}) {
  const app = express();
  const adminKey = config.adminKey;
  const siteUrl = config.siteUrl;
  const rateLimits = {
    windowMs: 60_000,
    likesMax: 40,
    visitsMax: 60,
    contactMax: 6,
    loginMax: 12,
    ...config.rateLimits,
  };
  const adminOnly = requireAdmin(store);
  const adminMutation = [adminOnly, requireAdminHeader];

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Per-request nonce (used by CSP for the inline JSON-LD blocks).
  app.use((_req, res, next) => {
    res.locals.cspNonce = crypto.randomBytes(16).toString('base64');
    next();
  });

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", (_req, res) => `'nonce-${res.locals.cspNonce}'`],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
          upgradeInsecureRequests: null,
        },
      },
      crossOriginEmbedderPolicy: false,
      hsts: config.isProduction ? { maxAge: 15552000, includeSubDomains: true } : false,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '32kb' }));

  // Lightweight request log for the API only.
  app.use('/api', (req, res, next) => {
    const startedAt = Date.now();
    res.on('finish', () => {
      if (config.nodeEnv !== 'test') {
        console.log(`[api] ${req.method} ${req.originalUrl} → ${res.statusCode} (${Date.now() - startedAt}ms)`);
      }
    });
    next();
  });
  // API responses must never be cached by shared caches.
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  const contactLimiter = createRateLimiter({
    windowMs: 10 * 60_000,
    max: rateLimits.contactMax,
    message: 'Batas pengiriman pesan tercapai.',
  });
  const loginLimiter = createRateLimiter({
    windowMs: 10 * 60_000,
    max: rateLimits.loginMax,
    message: 'Terlalu banyak percobaan login.',
  });
  const likeLimiter = createRateLimiter({
    windowMs: 60_000,
    max: rateLimits.likesMax,
    message: 'Terlalu banyak like.',
  });
  const visitLimiter = createRateLimiter({
    windowMs: 60_000,
    max: rateLimits.visitsMax,
    message: 'Terlalu banyak permintaan.',
  });

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'd4nn-portfolio-api',
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/site', (_req, res) => {
    res.json({ ok: true, availability: store.getAvailability() });
  });

  app.get('/api/projects', (req, res) => {
    const rawCategory = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const categories = store.listCategories();
    const validCategory = categories.some(
      (category) => category.name.toLowerCase() === rawCategory.toLowerCase(),
    );
    const category =
      rawCategory && rawCategory.toLowerCase() !== 'semua' && validCategory
        ? rawCategory
        : undefined;
    const projects = store.listProjects(category);
    res.json({ projects, categories, total: projects.length });
  });

  app.get('/api/projects/:slug', (req, res) => {
    const project = store.getProject(req.params.slug);
    if (!project) return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    res.json({ project });
  });

  app.post('/api/projects/:slug/like', likeLimiter, (req, res) => {
    const likes = store.likeProject(req.params.slug);
    if (likes === null) {
      return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    }
    res.json({ ok: true, slug: req.params.slug, likes });
  });

  app.get('/api/stats', (_req, res) => {
    res.json(store.getPublicStats());
  });

  app.post('/api/visits', visitLimiter, (_req, res) => {
    const visits = store.incrementStat('visits', 1);
    res.json({ ok: true, visits });
  });

  app.post('/api/contact', contactLimiter, (req, res) => {
    const result = validateContact(req.body);
    if (result.honeypot) {
      return res.status(201).json({ ok: true, id: null });
    }
    if (Object.keys(result.fields).length > 0) {
      return res.status(422).json({ error: 'Periksa kembali data yang dikirim.', fields: result.fields });
    }
    const saved = store.createMessage(result.data);
    res.status(201).json({
      ok: true,
      id: saved.id,
      message: 'Pesan tersimpan. Terima kasih sudah menghubungi D4NN!',
    });
  });

  // -------------------------------------------------------------------------
  // Admin API
  // -------------------------------------------------------------------------
  app.post('/api/admin/login', loginLimiter, (req, res) => {
    const candidate = req.body && typeof req.body.key === 'string' ? req.body.key : '';
    if (!keyMatches(candidate, adminKey)) {
      return res.status(401).json({ error: 'Kunci admin salah.' });
    }
    const expiresAt = startSession(req, res, store);
    res.json({ ok: true, expiresAt });
  });

  app.post('/api/admin/logout', requireAdminHeader, (req, res) => {
    const hash = readSessionHash(req);
    if (hash) store.deleteSession(hash);
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/admin/overview', adminOnly, (_req, res) => {
    res.json(store.getAdminOverview());
  });

  app.patch('/api/admin/messages/:id', ...adminMutation, (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID pesan tidak valid.' });
    const status = req.body && req.body.status;
    if (status !== 'read' && status !== 'unread') {
      return res.status(422).json({ error: 'Status harus "read" atau "unread".' });
    }
    const updated = store.updateMessageStatus(id, status);
    if (!updated) return res.status(404).json({ error: 'Pesan tidak ditemukan.' });
    res.json({ ok: true, message: updated });
  });

  app.delete('/api/admin/messages/:id', ...adminMutation, (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID pesan tidak valid.' });
    const removed = store.deleteMessage(id);
    if (!removed) return res.status(404).json({ error: 'Pesan tidak ditemukan.' });
    res.json({ ok: true });
  });

  app.get('/api/admin/projects', adminOnly, (_req, res) => {
    res.json({ projects: store.listAllProjects() });
  });

  app.post('/api/admin/projects', ...adminMutation, (req, res) => {
    const { data, fields } = validateProject(req.body);
    if (!data) return res.status(422).json({ error: 'Periksa kembali data proyek.', fields });
    if (store.slugOwner(data.slug) !== null) {
      return res.status(422).json({
        error: 'Periksa kembali data proyek.',
        fields: { slug: 'Slug sudah dipakai proyek lain.' },
      });
    }
    const project = store.createProject(data);
    res.status(201).json({ ok: true, project });
  });

  app.post('/api/admin/projects/reorder', ...adminMutation, (req, res) => {
    const ids = req.body && req.body.ids;
    if (!Array.isArray(ids) || ids.length === 0 || !ids.every((id) => Number.isInteger(id) && id > 0)) {
      return res.status(422).json({ error: 'Daftar urutan proyek tidak valid.' });
    }
    const unique = new Set(ids);
    const existing = store.listAllProjects().map((project) => project.id);
    if (
      unique.size !== ids.length ||
      existing.length !== ids.length ||
      existing.some((id) => !unique.has(id))
    ) {
      return res.status(422).json({
        error: 'Daftar urutan harus memuat semua proyek tepat satu kali.',
      });
    }
    const projects = store.reorderProjects(ids);
    res.json({ ok: true, projects });
  });

  app.put('/api/admin/projects/:id', ...adminMutation, (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID proyek tidak valid.' });
    const existing = store.getProjectById(id);
    if (!existing) return res.status(404).json({ error: 'Proyek tidak ditemukan.' });

    const { data, fields } = validateProject(req.body);
    if (!data) return res.status(422).json({ error: 'Periksa kembali data proyek.', fields });
    const owner = store.slugOwner(data.slug);
    if (owner !== null && owner !== id) {
      return res.status(422).json({
        error: 'Periksa kembali data proyek.',
        fields: { slug: 'Slug sudah dipakai proyek lain.' },
      });
    }
    const project = store.updateProject(id, data);
    res.json({ ok: true, project });
  });

  app.delete('/api/admin/projects/:id', ...adminMutation, (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID proyek tidak valid.' });
    const removed = store.deleteProject(id);
    if (!removed) return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    res.json({ ok: true });
  });

  app.put('/api/admin/settings', ...adminMutation, (req, res) => {
    const { data, fields } = validateAvailability(req.body);
    if (!data) return res.status(422).json({ error: 'Periksa kembali pengaturan.', fields });
    const availability = store.updateAvailability(data.availability);
    res.json({ ok: true, availability });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  // -------------------------------------------------------------------------
  // SEO asset routes
  // -------------------------------------------------------------------------
  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').set('Cache-Control', 'public, max-age=3600').send(buildRobots(siteUrl));
  });

  app.get('/sitemap.xml', (_req, res) => {
    const projects = store.listProjects();
    res
      .type('application/xml')
      .set('Cache-Control', 'public, max-age=300')
      .send(buildSitemap(siteUrl, projects));
  });

  let defaultOgCache = null;
  app.get('/og/:name', (req, res, next) => {
    const name = req.params.name;
    if (name === 'default.png') {
      const staticFile = path.join(distDir, 'og', 'default.png');
      if (fs.existsSync(staticFile)) {
        return res.sendFile(staticFile, { maxAge: '1d' });
      }
      defaultOgCache ??= renderDefaultOgPng({ siteUrl });
      res.type('image/png').set('Cache-Control', 'public, max-age=86400').send(defaultOgCache);
      return;
    }
    if (!name.endsWith('.png')) return next();
    const slug = name.slice(0, -4);
    const project = store.getProject(slug);
    if (!project) {
      return res.status(404).type('text/plain').send('OG image tidak ditemukan.');
    }
    const png = renderProjectOgCached(project, { siteUrl });
    res.type('image/png').set('Cache-Control', 'public, max-age=3600').send(png);
  });

  // -------------------------------------------------------------------------
  // Static frontend (production build) + HTML meta injection
  // -------------------------------------------------------------------------
  const templatePath = path.join(distDir, 'index.html');
  let cachedTemplate = null;
  const getTemplate = () => {
    if (cachedTemplate !== null) return cachedTemplate;
    if (!fs.existsSync(templatePath)) return null;
    cachedTemplate = fs.readFileSync(templatePath, 'utf8');
    return cachedTemplate;
  };

  function sendHtml(_req, res, { status = 200, meta }) {
    const template = getTemplate();
    if (!template) {
      return res.status(404).type('text/plain').send('Frontend build belum tersedia. Jalankan "npm run build".');
    }
    const head = renderHead(meta, { siteUrl, nonce: res.locals.cspNonce });
    const html = renderHtmlTemplate(template, head);
    res.status(status).type('html').set('Cache-Control', 'no-cache').send(html);
  }

  if (fs.existsSync(templatePath)) {
    app.get('/index.html', (_req, res) => res.redirect(301, '/'));

    app.get('/', (_req, res) => {
      sendHtml(_req, res, { meta: buildHomeMeta(siteUrl) });
    });

    app.get('/admin', (_req, res) => {
      sendHtml(_req, res, { meta: buildAdminMeta() });
    });

    app.get('/work/:slug', (req, res) => {
      const project = store.getProject(req.params.slug);
      if (!project) {
        return sendHtml(req, res, {
          status: 404,
          meta: buildNotFoundMeta(siteUrl, 'Proyek tidak ditemukan'),
        });
      }
      sendHtml(req, res, { meta: buildProjectMeta(siteUrl, project) });
    });

    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        immutable: true,
        maxAge: '1y',
        fallthrough: true,
      }),
    );
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1h',
        setHeaders(res, filePath) {
          if (filePath.includes(`${path.sep}fonts${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=2592000');
          }
        },
      }),
    );

    // Any other GET path is a real 404 (rendered by the SPA's NotFound page).
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
      if (req.path.startsWith('/assets') || path.extname(req.path)) return next();
      sendHtml(req, res, {
        status: 404,
        meta: buildNotFoundMeta(siteUrl, 'Halaman tidak ditemukan'),
      });
    });
  }

  app.use((_req, res) => {
    res.status(404).type('text/plain').send('Tidak ditemukan.');
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Format JSON tidak valid.' });
    }
    if (err && err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Payload terlalu besar.' });
    }
    console.error('[server error]', err);
    res.status(500).json({ error: 'Terjadi kesalahan pada server.' });
  });

  return app;
}
