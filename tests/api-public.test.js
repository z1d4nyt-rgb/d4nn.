import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { validateProject } from '../server/validation.js';
import { createTestContext, validProjectPayload } from './helpers.js';

let ctx;

beforeEach(() => {
  ctx = createTestContext();
});

afterEach(() => {
  ctx.cleanup();
});

function createDraft(overrides = {}) {
  const { data } = validateProject(
    validProjectPayload({ title: 'Proyek Rahasia', slug: 'proyek-rahasia', published: false, ...overrides }),
  );
  return ctx.store.createProject(data);
}

const contactPayload = {
  name: 'Rani Wijaya',
  email: 'Rani@Example.com',
  company: 'Studio Rani',
  projectType: 'Website / Web App',
  budget: 'Rp10jt - Rp30jt',
  message: 'Halo D4NN, saya ingin membuat ulang situs studio kami dengan animasi.',
};

describe('Public API — health, headers & meta endpoints', () => {
  it('GET /api/health reports the service as healthy with hardened headers', async () => {
    const res = await request(ctx.app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.service).toBe('d4nn-portfolio-api');
    expect(typeof res.body.uptime).toBe('number');
    expect(Number.isNaN(Date.parse(res.body.timestamp))).toBe(false);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  });

  it('unknown API endpoints return a JSON 404', async () => {
    const res = await request(ctx.app).get('/api/tidak-ada');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Endpoint API tidak ditemukan.' });
  });

  it('malformed JSON bodies are rejected with 400', async () => {
    const res = await request(ctx.app)
      .post('/api/contact')
      .set('Content-Type', 'application/json')
      .send('{"name": ');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Format JSON tidak valid.' });
  });
});

describe('GET /api/site', () => {
  it('returns the default availability settings', async () => {
    const res = await request(ctx.app).get('/api/site');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.availability).toEqual({
      open: true,
      label: 'Open for projects — 2027',
      closedLabel: 'Sedang tidak menerima proyek baru',
    });
  });
});

describe('GET /api/projects', () => {
  it('lists published projects in sort order with the seeded featured flag', async () => {
    const res = await request(ctx.app).get('/api/projects');

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(6);
    expect(res.body.projects.map((project) => project.slug)).toEqual([
      'mono-commerce',
      'pulse-analytics',
      'echo-ai',
      'ledger',
      'orbit-cli',
      'noir-studio',
    ]);
    expect(res.body.projects.filter((project) => project.featured).map((p) => p.slug)).toEqual([
      'mono-commerce',
    ]);
    expect(res.body.projects.every((project) => project.published === true)).toBe(true);
    expect(res.body.categories).toEqual([
      { name: 'Semua', count: 6 },
      { name: 'Web App', count: 3 },
      { name: 'SaaS', count: 1 },
      { name: 'AI', count: 1 },
      { name: 'Open Source', count: 1 },
    ]);

    const first = res.body.projects[0];
    expect(first).toMatchObject({ slug: 'mono-commerce', title: 'MONO Commerce', likes: 248 });
    expect(Array.isArray(first.stack)).toBe(true);
    expect(Array.isArray(first.features)).toBe(true);
    expect(Array.isArray(first.metrics)).toBe(true);
    expect(typeof first.challenge).toBe('string');
    expect(typeof first.updatedAt).toBe('string');
  });

  it('filters by category case-insensitively', async () => {
    const res = await request(ctx.app).get('/api/projects?category=web%20app');

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(3);
    expect(res.body.projects.map((project) => project.slug)).toEqual([
      'mono-commerce',
      'ledger',
      'noir-studio',
    ]);
    // Category counts always reflect the whole published collection.
    expect(res.body.categories.find((category) => category.name === 'Semua').count).toBe(6);
  });

  it('treats "Semua" and unknown categories as no filter', async () => {
    const all = await request(ctx.app).get('/api/projects?category=Semua');
    const unknown = await request(ctx.app).get('/api/projects?category=Tidak%20Ada');

    expect(all.body.total).toBe(6);
    expect(unknown.body.total).toBe(6);
  });

  it('hides draft projects from lists, categories, stats and detail lookups', async () => {
    createDraft();

    const list = await request(ctx.app).get('/api/projects');
    const detail = await request(ctx.app).get('/api/projects/proyek-rahasia');
    const like = await request(ctx.app).post('/api/projects/proyek-rahasia/like');
    const stats = await request(ctx.app).get('/api/stats');

    expect(list.body.total).toBe(6);
    expect(list.body.projects.some((project) => project.slug === 'proyek-rahasia')).toBe(false);
    expect(list.body.categories[0]).toEqual({ name: 'Semua', count: 6 });
    expect(detail.status).toBe(404);
    expect(detail.body).toEqual({ error: 'Proyek tidak ditemukan.' });
    expect(like.status).toBe(404);
    expect(stats.body.projects).toBe(6);
  });

  it('filters by a category that only exists on a draft without leaking the draft', async () => {
    createDraft({ category: 'AI', slug: 'ai-rahasia' });
    // The draft is AI, but only published AI projects should ever be listed.
    const res = await request(ctx.app).get('/api/projects?category=AI');
    expect(res.body.projects.map((project) => project.slug)).toEqual(['echo-ai']);
  });
});

describe('GET /api/projects/:slug', () => {
  it('returns the full case study for a published project', async () => {
    const res = await request(ctx.app).get('/api/projects/mono-commerce');

    expect(res.status).toBe(200);
    expect(res.body.project.slug).toBe('mono-commerce');
    expect(res.body.project.title).toBe('MONO Commerce');
    expect(res.body.project.features.length).toBeGreaterThan(0);
    expect(res.body.project.challenge.length).toBeGreaterThan(20);
  });

  it('returns a JSON 404 for an unknown slug', async () => {
    const res = await request(ctx.app).get('/api/projects/tidak-ada');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Proyek tidak ditemukan.');
  });
});

describe('Likes & stats', () => {
  it('POST /api/projects/:slug/like increments the project and total likes', async () => {
    const before = await request(ctx.app).get('/api/stats');
    const res = await request(ctx.app).post('/api/projects/mono-commerce/like');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, slug: 'mono-commerce', likes: 249 });

    const after = await request(ctx.app).get('/api/stats');
    expect(after.body.likes).toBe(before.body.likes + 1);
    expect(await ctx.store.getProject('mono-commerce')).toMatchObject({ likes: 249 });
  });

  it('keeps draft likes out of public stats even if a draft already has likes', async () => {
    const draft = createDraft();
    ctx.store.db.prepare('UPDATE projects SET likes = 40 WHERE id = ?').run(draft.id);

    const stats = await request(ctx.app).get('/api/stats');
    const seededTotal = 248 + 192 + 216 + 167 + 304 + 145;
    expect(stats.body).toEqual({
      visits: 1284,
      projects: 6,
      messages: 0,
      likes: seededTotal,
      launches: 42,
    });
  });

  it('POST /api/visits increments the visit counter', async () => {
    const res = await request(ctx.app).post('/api/visits');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, visits: 1285 });

    const stats = await request(ctx.app).get('/api/stats');
    expect(stats.body.visits).toBe(1285);
  });

  it('rate limits likes after the per-window maximum', async () => {
    const limited = createTestContext({ rateLimits: { likesMax: 2 } });
    try {
      expect((await request(limited.app).post('/api/projects/ledger/like')).status).toBe(200);
      expect((await request(limited.app).post('/api/projects/ledger/like')).status).toBe(200);
      const blocked = await request(limited.app).post('/api/projects/ledger/like');
      expect(blocked.status).toBe(429);
      expect(blocked.body.error).toContain('Terlalu banyak like.');
      expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    } finally {
      limited.cleanup();
    }
  });
});

describe('POST /api/contact', () => {
  it('stores a valid message and lists it in the database', async () => {
    const res = await request(ctx.app).post('/api/contact').send(contactPayload);

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(res.body.id).toBeTypeOf('number');
    expect(res.body.message).toContain('Terima kasih');

    const stored = ctx.store.listMessages();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      name: 'Rani Wijaya',
      email: 'rani@example.com',
      company: 'Studio Rani',
      projectType: 'Website / Web App',
      budget: 'Rp10jt - Rp30jt',
      status: 'unread',
    });
  });

  it('returns per-field validation errors with 422', async () => {
    const res = await request(ctx.app).post('/api/contact').send({
      name: 'A',
      email: 'bukan-email',
      projectType: 'Rocket Science',
      budget: 'Gratis',
      message: 'pendek',
    });

    expect(res.status).toBe(422);
    expect(res.body.error).toBeDefined();
    expect(Object.keys(res.body.fields).sort()).toEqual([
      'budget',
      'email',
      'message',
      'name',
      'projectType',
    ]);
    expect(ctx.store.listMessages()).toHaveLength(0);
  });

  it('silently accepts honeypot submissions without saving them', async () => {
    const res = await request(ctx.app)
      .post('/api/contact')
      .send({ ...contactPayload, website: 'https://spam.example' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ ok: true, id: null });
    expect(ctx.store.listMessages()).toHaveLength(0);
  });

  it('rejects payloads over the JSON body limit with 413', async () => {
    const res = await request(ctx.app)
      .post('/api/contact')
      .send({ ...contactPayload, message: 'x'.repeat(40_000) });

    expect(res.status).toBe(413);
    expect(res.body).toEqual({ error: 'Payload terlalu besar.' });
  });

  it('rate limits contact submissions', async () => {
    const limited = createTestContext({ rateLimits: { contactMax: 2 } });
    try {
      expect((await request(limited.app).post('/api/contact').send(contactPayload)).status).toBe(201);
      expect((await request(limited.app).post('/api/contact').send(contactPayload)).status).toBe(201);
      const blocked = await request(limited.app).post('/api/contact').send(contactPayload);
      expect(blocked.status).toBe(429);
      expect(blocked.body.error).toContain('Batas pengiriman pesan tercapai.');
      expect(blocked.headers['retry-after']).toBeDefined();
      expect(limited.store.listMessages()).toHaveLength(2);
    } finally {
      limited.cleanup();
    }
  });
});
