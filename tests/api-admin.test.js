import crypto from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { sha256Hex } from '../server/auth.js';
import {
  ADMIN_HEADERS,
  ADMIN_KEY,
  createTestContext,
  login,
  sessionCookiePair,
  validProjectPayload,
} from './helpers.js';

let ctx;

beforeEach(() => {
  ctx = createTestContext();
});

afterEach(() => {
  ctx.cleanup();
});

describe('Admin authentication', () => {
  it('rejects every admin endpoint without a session cookie', async () => {
    const agent = request(ctx.app);
    const checks = [
      agent.get('/api/admin/overview'),
      agent.get('/api/admin/projects'),
      agent.post('/api/admin/projects').set(ADMIN_HEADERS).send(validProjectPayload()),
      agent.put('/api/admin/projects/1').set(ADMIN_HEADERS).send(validProjectPayload()),
      agent.delete('/api/admin/projects/1').set(ADMIN_HEADERS),
      agent.post('/api/admin/projects/reorder').set(ADMIN_HEADERS).send({ ids: [1, 2, 3, 4, 5, 6] }),
      agent.put('/api/admin/settings').set(ADMIN_HEADERS).send({
        availability: { open: false, label: 'Tutup sementara', closedLabel: 'Tutup sementara' },
      }),
      agent.patch('/api/admin/messages/1').set(ADMIN_HEADERS).send({ status: 'read' }),
      agent.delete('/api/admin/messages/1').set(ADMIN_HEADERS),
    ];

    for (const res of await Promise.all(checks)) {
      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/Sesi admin/);
    }
  });

  it('rejects a forged session cookie', async () => {
    const res = await request(ctx.app)
      .get('/api/admin/overview')
      .set('Cookie', 'd4nn_admin=not-a-real-token');
    expect(res.status).toBe(401);
  });

  it('rejects an incorrect key and never sets a cookie', async () => {
    const res = await login(request(ctx.app), 'kunci-yang-salah');
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Kunci admin salah.' });
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(ctx.store.db.prepare('SELECT COUNT(*) AS count FROM admin_sessions').get().count).toBe(0);
  });

  it('rejects an empty key', async () => {
    const res = await request(ctx.app).post('/api/admin/login').send({});
    expect(res.status).toBe(401);
  });

  it('creates a hardened session cookie and stores only the token hash', async () => {
    const res = await login(request(ctx.app));

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(Number.isNaN(Date.parse(res.body.expiresAt))).toBe(false);
    expect(Date.parse(res.body.expiresAt) - Date.now()).toBeGreaterThan(6.9 * 24 * 60 * 60 * 1000);

    const setCookie = String(res.headers['set-cookie']);
    expect(setCookie).toContain('d4nn_admin=');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Strict');
    expect(setCookie).toContain('Path=/api/admin');
    expect(setCookie).toContain('Max-Age=604800');
    expect(setCookie).not.toContain('Secure');

    const token = sessionCookiePair(res).split('=')[1];
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const rows = ctx.store.db.prepare('SELECT * FROM admin_sessions').all();
    expect(rows).toHaveLength(1);
    expect(rows[0].token_hash).toBe(sha256Hex(token));
    expect(rows[0].token_hash).toBe(
      crypto.createHash('sha256').update(token).digest('hex'),
    );
    expect(rows[0].token_hash).not.toBe(token);
  });

  it('marks the cookie Secure when the request arrives over HTTPS via a proxy', async () => {
    const res = await request(ctx.app)
      .post('/api/admin/login')
      .set('X-Forwarded-Proto', 'https')
      .send({ key: ADMIN_KEY });

    expect(res.status).toBe(200);
    expect(String(res.headers['set-cookie'])).toContain('Secure');
  });

  it('returns the admin overview once authenticated', async () => {
    const agent = request.agent(ctx.app);
    expect((await login(agent)).status).toBe(200);

    const res = await agent.get('/api/admin/overview');
    expect(res.status).toBe(200);
    expect(res.body.stats).toEqual({
      visits: 1284,
      projects: 6,
      messages: 0,
      likes: 248 + 192 + 216 + 167 + 304 + 145,
      launches: 42,
      unread: 0,
      totalProjects: 6,
      publishedProjects: 6,
      draftProjects: 0,
    });
    expect(res.body.messages).toEqual([]);
    expect(res.body.projects).toHaveLength(6);
    expect(res.body.projects[0]).toMatchObject({
      slug: 'orbit-cli',
      likes: 304,
      published: true,
    });
    expect(res.body.meta.database).toBe('test.db');
  });

  it('logs out, revokes the session and clears the cookie', async () => {
    const agent = request.agent(ctx.app);
    const loginRes = await login(agent);
    const cookie = sessionCookiePair(loginRes);

    // Missing CSRF header → rejected, session stays valid.
    expect((await agent.post('/api/admin/logout')).status).toBe(403);

    const logout = await agent.post('/api/admin/logout').set(ADMIN_HEADERS);
    expect(logout.status).toBe(200);
    expect(logout.body).toEqual({ ok: true });
    const cleared = String(logout.headers['set-cookie']);
    expect(cleared).toContain('d4nn_admin=;');
    expect(cleared).toMatch(/Expires=Thu, 01 Jan 1970/);

    expect((await agent.get('/api/admin/overview')).status).toBe(401);
    expect(
      (await request(ctx.app).get('/api/admin/overview').set('Cookie', cookie)).status,
    ).toBe(401);
    expect(ctx.store.db.prepare('SELECT COUNT(*) AS count FROM admin_sessions').get().count).toBe(0);
  });

  it('rejects an expired session and clears the stale cookie', async () => {
    const agent = request.agent(ctx.app);
    await login(agent);
    ctx.store.db
      .prepare('UPDATE admin_sessions SET expires_at = ?')
      .run(new Date(Date.now() - 1000).toISOString());

    const res = await agent.get('/api/admin/overview');
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/Sesi admin sudah berakhir/);
    expect(String(res.headers['set-cookie'])).toContain('d4nn_admin=;');
  });

  it('rate limits repeated login attempts', async () => {
    const limited = createTestContext({ rateLimits: { loginMax: 2 } });
    try {
      expect((await login(request(limited.app), 'salah-1')).status).toBe(401);
      expect((await login(request(limited.app), 'salah-2')).status).toBe(401);
      const blocked = await login(request(limited.app), ADMIN_KEY);
      expect(blocked.status).toBe(429);
      expect(blocked.body.error).toContain('Terlalu banyak percobaan login.');
    } finally {
      limited.cleanup();
    }
  });
});

describe('CSRF header requirement on admin mutations', () => {
  it('rejects state-changing requests without X-Requested-With', async () => {
    const agent = ctx.agent();
    await login(agent);

    const checks = [
      agent.post('/api/admin/projects').send(validProjectPayload()),
      agent.put('/api/admin/projects/1').send(validProjectPayload()),
      agent.delete('/api/admin/projects/1'),
      agent.post('/api/admin/projects/reorder').send({ ids: [1, 2, 3, 4, 5, 6] }),
      agent.put('/api/admin/settings').send({
        availability: { open: false, label: 'Tutup sementara', closedLabel: 'Tutup sementara' },
      }),
      agent.patch('/api/admin/messages/1').send({ status: 'read' }),
      agent.delete('/api/admin/messages/1'),
      agent.post('/api/admin/projects').set('X-Requested-With', 'something-else').send(validProjectPayload()),
    ];

    for (const res of await Promise.all(checks)) {
      expect(res.status).toBe(403);
      expect(res.body).toEqual({ error: 'Permintaan admin tidak valid.' });
    }

    // Nothing was created or modified.
    expect(ctx.store.listAllProjects()).toHaveLength(6);
    expect((await agent.get('/api/admin/overview')).status).toBe(200);
  });
});

describe('Admin inbox (messages)', () => {
  async function seedMessage(agent) {
    const res = await request(ctx.app).post('/api/contact').send({
      name: 'Budi Santoso',
      email: 'budi@example.com',
      company: 'Budi Studio',
      projectType: 'SaaS Product',
      budget: 'Rp30jt - Rp75jt',
      message: 'Kami butuh dashboard langganan dengan integrasi pembayaran.',
    });
    expect(res.status).toBe(201);
    return res.body.id;
  }

  it('marks messages read/unread and deletes them', async () => {
    const agent = ctx.agent();
    await login(agent);
    const id = await seedMessage(agent);

    let overview = await agent.get('/api/admin/overview');
    expect(overview.body.stats.messages).toBe(1);
    expect(overview.body.stats.unread).toBe(1);
    expect(overview.body.messages[0]).toMatchObject({ id, status: 'unread', name: 'Budi Santoso' });

    const read = await agent
      .patch(`/api/admin/messages/${id}`)
      .set(ADMIN_HEADERS)
      .send({ status: 'read' });
    expect(read.status).toBe(200);
    expect(read.body.message.status).toBe('read');

    overview = await agent.get('/api/admin/overview');
    expect(overview.body.stats.unread).toBe(0);
    expect(overview.body.stats.messages).toBe(1);

    const unread = await agent
      .patch(`/api/admin/messages/${id}`)
      .set(ADMIN_HEADERS)
      .send({ status: 'unread' });
    expect(unread.status).toBe(200);
    expect(unread.body.message.status).toBe('unread');

    const invalid = await agent
      .patch(`/api/admin/messages/${id}`)
      .set(ADMIN_HEADERS)
      .send({ status: 'archived' });
    expect(invalid.status).toBe(422);

    const badId = await agent
      .patch('/api/admin/messages/abc')
      .set(ADMIN_HEADERS)
      .send({ status: 'read' });
    expect(badId.status).toBe(400);

    const missing = await agent
      .patch('/api/admin/messages/99999')
      .set(ADMIN_HEADERS)
      .send({ status: 'read' });
    expect(missing.status).toBe(404);

    const removed = await agent.delete(`/api/admin/messages/${id}`).set(ADMIN_HEADERS);
    expect(removed.status).toBe(200);
    expect((await agent.delete(`/api/admin/messages/${id}`).set(ADMIN_HEADERS)).status).toBe(404);
    expect(
      (await agent.delete('/api/admin/messages/abc').set(ADMIN_HEADERS)).status,
    ).toBe(400);

    overview = await agent.get('/api/admin/overview');
    expect(overview.body.messages).toEqual([]);
    expect(overview.body.stats.messages).toBe(0);
    expect(overview.body.stats.unread).toBe(0);
  });
});

describe('Admin projects CRUD', () => {
  it('lists all projects with featured first, then sort order', async () => {
    const agent = ctx.agent();
    await login(agent);

    const res = await agent.get('/api/admin/projects');
    expect(res.status).toBe(200);
    expect(res.body.projects.map((project) => project.slug)).toEqual([
      'mono-commerce',
      'pulse-analytics',
      'echo-ai',
      'ledger',
      'orbit-cli',
      'noir-studio',
    ]);
    expect(res.body.projects[0].featured).toBe(true);
    expect(res.body.projects[1].featured).toBe(false);
  });

  it('validates create payloads and reports field errors', async () => {
    const agent = ctx.agent();
    await login(agent);

    const res = await agent.post('/api/admin/projects').set(ADMIN_HEADERS).send({});
    expect(res.status).toBe(422);
    expect(res.body.error).toBe('Periksa kembali data proyek.');
    expect(res.body.fields).toMatchObject({
      title: expect.any(String),
      slug: expect.any(String),
      category: expect.any(String),
      visual: expect.any(String),
      stack: expect.any(String),
      features: expect.any(String),
      metrics: expect.any(String),
    });

    const badUrl = await agent
      .post('/api/admin/projects')
      .set(ADMIN_HEADERS)
      .send(validProjectPayload({ slug: 'bad-url', liveUrl: 'javascript:alert(1)', repoUrl: 'ftp://x' }));
    expect(badUrl.status).toBe(422);
    expect(badUrl.body.fields).toMatchObject({
      liveUrl: expect.any(String),
      repoUrl: expect.any(String),
    });

    const badMetrics = await agent
      .post('/api/admin/projects')
      .set(ADMIN_HEADERS)
      .send(
        validProjectPayload({
          slug: 'bad-metrics',
          metrics: Array.from({ length: 5 }, (_, i) => ({ value: `${i}`, label: `Label ${i}` })),
        }),
      );
    expect(badMetrics.status).toBe(422);
    expect(badMetrics.body.fields.metrics).toBeDefined();
  });

  it('creates a draft, keeps it private, then publishes it via update', async () => {
    const agent = ctx.agent();
    await login(agent);

    const create = await agent
      .post('/api/admin/projects')
      .set(ADMIN_HEADERS)
      .send(validProjectPayload({ published: false }));
    expect(create.status).toBe(201);
    expect(create.body.ok).toBe(true);
    const created = create.body.project;
    expect(created).toMatchObject({
      slug: 'proyek-uji-coba',
      title: 'Proyek Uji Coba',
      published: false,
      featured: false,
      sortOrder: 7,
      likes: 0,
      liveUrl: 'https://example.com/demo',
    });
    expect(typeof created.id).toBe('number');
    expect(typeof created.updatedAt).toBe('string');

    // Still hidden from every public surface.
    expect((await request(ctx.app).get('/api/projects')).body.total).toBe(6);
    expect((await request(ctx.app).get('/api/projects/proyek-uji-coba')).status).toBe(404);
    expect((await request(ctx.app).get('/api/projects?category=Web%20App')).body.projects).toHaveLength(3);

    const overview = await agent.get('/api/admin/overview');
    expect(overview.body.stats).toMatchObject({
      totalProjects: 7,
      publishedProjects: 6,
      draftProjects: 1,
      projects: 6,
    });

    // Duplicate slug on create is rejected.
    const duplicate = await agent
      .post('/api/admin/projects')
      .set(ADMIN_HEADERS)
      .send(validProjectPayload({ slug: 'mono-commerce', title: 'Duplikat' }));
    expect(duplicate.status).toBe(422);
    expect(duplicate.body.fields.slug).toMatch(/Slug sudah dipakai/);

    // Update: publish, feature, rename.
    const update = await agent
      .put(`/api/admin/projects/${created.id}`)
      .set(ADMIN_HEADERS)
      .send(
        validProjectPayload({
          title: 'Proyek Uji Coba Rilis',
          slug: 'proyek-uji-coba',
          published: true,
          featured: true,
          stack: ['React', 'Express'],
          metrics: [{ value: '+12%', label: 'Konversi' }],
        }),
      );
    expect(update.status).toBe(200);
    expect(update.body.project).toMatchObject({
      id: created.id,
      title: 'Proyek Uji Coba Rilis',
      published: true,
      featured: true,
      stack: ['React', 'Express'],
      metrics: [{ value: '+12%', label: 'Konversi' }],
    });

    const list = await request(ctx.app).get('/api/projects?category=Web%20App');
    expect(list.body.total).toBe(4);
    expect(list.body.categories[0]).toEqual({ name: 'Semua', count: 7 });
    expect(list.body.projects.map((project) => project.slug)).toContain('proyek-uji-coba');

    const detail = await request(ctx.app).get('/api/projects/proyek-uji-coba');
    expect(detail.status).toBe(200);
    expect(detail.body.project.title).toBe('Proyek Uji Coba Rilis');

    const adminList = await agent.get('/api/admin/projects');
    expect(adminList.body.projects.slice(0, 2).map((project) => project.slug)).toEqual([
      'mono-commerce',
      'proyek-uji-coba',
    ]);
  });

  it('rejects slug collisions and invalid ids on update', async () => {
    const agent = ctx.agent();
    await login(agent);

    const collision = await agent
      .put('/api/admin/projects/2')
      .set(ADMIN_HEADERS)
      .send(validProjectPayload({ slug: 'ledger', title: 'Pulse Analytics' }));
    expect(collision.status).toBe(422);
    expect(collision.body.fields.slug).toMatch(/Slug sudah dipakai/);

    expect(
      (await agent.put('/api/admin/projects/abc').set(ADMIN_HEADERS).send(validProjectPayload())).status,
    ).toBe(400);
    expect(
      (await agent.put('/api/admin/projects/99999').set(ADMIN_HEADERS).send(validProjectPayload())).status,
    ).toBe(404);
  });

  it('reorders projects and reflects the order on the public site', async () => {
    const agent = ctx.agent();
    await login(agent);

    const invalidPayloads = [
      {},
      { ids: [] },
      { ids: 'semua' },
      { ids: [1, 2, 3] },
      { ids: [1, 2, 3, 4, 5, 5] },
      { ids: [1, 2, 3, 4, 5, 6.5] },
      { ids: [1, 2, 3, 4, 5, 999] },
    ];
    for (const payload of invalidPayloads) {
      const res = await agent.post('/api/admin/projects/reorder').set(ADMIN_HEADERS).send(payload);
      expect(res.status).toBe(422);
    }

    const res = await agent
      .post('/api/admin/projects/reorder')
      .set(ADMIN_HEADERS)
      .send({ ids: [3, 1, 2, 4, 5, 6] });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);

    // Admin order keeps the featured project first, then sort_order ascending.
    expect(res.body.projects.map((project) => project.slug)).toEqual([
      'mono-commerce',
      'echo-ai',
      'pulse-analytics',
      'ledger',
      'orbit-cli',
      'noir-studio',
    ]);

    const publicList = await request(ctx.app).get('/api/projects');
    expect(publicList.body.projects.map((project) => project.slug)).toEqual([
      'echo-ai',
      'mono-commerce',
      'pulse-analytics',
      'ledger',
      'orbit-cli',
      'noir-studio',
    ]);
    expect(publicList.body.projects.map((project) => project.sortOrder)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('requires the reorder payload to include draft projects too', async () => {
    const agent = ctx.agent();
    await login(agent);
    const draft = await agent
      .post('/api/admin/projects')
      .set(ADMIN_HEADERS)
      .send(validProjectPayload({ published: false }));
    expect(draft.status).toBe(201);

    // Omitting the draft fails...
    const missingDraft = await agent
      .post('/api/admin/projects/reorder')
      .set(ADMIN_HEADERS)
      .send({ ids: [1, 2, 3, 4, 5, 6] });
    expect(missingDraft.status).toBe(422);

    // ...and including it succeeds.
    const allIds = [draft.body.project.id, 6, 5, 4, 3, 2, 1];
    const ok = await agent
      .post('/api/admin/projects/reorder')
      .set(ADMIN_HEADERS)
      .send({ ids: allIds });
    expect(ok.status).toBe(200);
    const publicList = await request(ctx.app).get('/api/projects');
    expect(publicList.body.projects.map((project) => project.slug)).toEqual([
      'noir-studio',
      'orbit-cli',
      'ledger',
      'echo-ai',
      'pulse-analytics',
      'mono-commerce',
    ]);
  });

  it('deletes a project and returns 404 for missing ids', async () => {
    const agent = ctx.agent();
    await login(agent);
    const created = await agent
      .post('/api/admin/projects')
      .set(ADMIN_HEADERS)
      .send(validProjectPayload({ published: false }));
    const id = created.body.project.id;

    const removed = await agent.delete(`/api/admin/projects/${id}`).set(ADMIN_HEADERS);
    expect(removed.status).toBe(200);
    expect(removed.body).toEqual({ ok: true });
    expect((await agent.delete(`/api/admin/projects/${id}`).set(ADMIN_HEADERS)).status).toBe(404);
    expect((await agent.delete('/api/admin/projects/abc').set(ADMIN_HEADERS)).status).toBe(400);

    const overview = await agent.get('/api/admin/overview');
    expect(overview.body.stats).toMatchObject({ totalProjects: 6, draftProjects: 0 });
  });
});

describe('Admin settings (availability)', () => {
  it('updates the public availability shown by /api/site', async () => {
    const agent = ctx.agent();
    await login(agent);

    const res = await agent.put('/api/admin/settings').set(ADMIN_HEADERS).send({
      availability: {
        open: false,
        label: 'Open untuk proyek Q2',
        closedLabel: 'Jadwal penuh sampai Juni',
      },
    });
    expect(res.status).toBe(200);
    expect(res.body.availability).toEqual({
      open: false,
      label: 'Open untuk proyek Q2',
      closedLabel: 'Jadwal penuh sampai Juni',
    });

    const site = await request(ctx.app).get('/api/site');
    expect(site.body.availability).toEqual({
      open: false,
      label: 'Open untuk proyek Q2',
      closedLabel: 'Jadwal penuh sampai Juni',
    });

    // Persisted in SQLite.
    const row = ctx.store.db.prepare("SELECT value FROM settings WHERE key = 'availability'").get();
    expect(JSON.parse(row.value)).toEqual({
      open: false,
      label: 'Open untuk proyek Q2',
      closedLabel: 'Jadwal penuh sampai Juni',
    });
  });

  it('validates the settings payload', async () => {
    const agent = ctx.agent();
    await login(agent);

    const missing = await agent.put('/api/admin/settings').set(ADMIN_HEADERS).send({});
    expect(missing.status).toBe(422);
    expect(missing.body.fields.availability).toBeDefined();

    const invalid = await agent
      .put('/api/admin/settings')
      .set(ADMIN_HEADERS)
      .send({ availability: { open: 'yes', label: 'ab', closedLabel: '' } });
    expect(invalid.status).toBe(422);
    expect(invalid.body.fields).toMatchObject({
      open: expect.any(String),
      label: expect.any(String),
      closedLabel: expect.any(String),
    });

    const site = await request(ctx.app).get('/api/site');
    expect(site.body.availability.open).toBe(true);
  });
});
