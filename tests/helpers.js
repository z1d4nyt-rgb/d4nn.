import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { createApp } from '../server/app.js';
import { loadConfig } from '../server/config.js';
import { createDatabase } from '../server/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');

export const ADMIN_KEY = 'test-admin-key-123456';
export const ADMIN_HEADERS = { 'X-Requested-With': 'd4nn-admin' };

/**
 * Spin up an isolated app instance with a temporary SQLite database and a
 * minimal `dist/` directory (the Vite template + default OG image).
 */
export function createTestContext({ env = {}, seed = true, rateLimits = {} } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'd4nn-test-'));
  const dbPath = path.join(dir, 'test.db');
  const distDir = path.join(dir, 'dist');

  fs.mkdirSync(path.join(distDir, 'og'), { recursive: true });
  fs.copyFileSync(path.join(ROOT_DIR, 'index.html'), path.join(distDir, 'index.html'));
  const publicOg = path.join(ROOT_DIR, 'public', 'og', 'default.png');
  if (fs.existsSync(publicOg)) {
    fs.copyFileSync(publicOg, path.join(distDir, 'og', 'default.png'));
  }

  const config = loadConfig({
    NODE_ENV: 'test',
    ADMIN_KEY,
    DB_PATH: dbPath,
    SITE_URL: 'https://portfolio.test',
    ...env,
  });
  config.rateLimits = rateLimits;

  const store = createDatabase({ dbPath, seed });
  const app = createApp({ store, config, distDir });

  return {
    app,
    store,
    config,
    dir,
    dbPath,
    distDir,
    agent: () => request.agent(app),
    cleanup() {
      try {
        store.close();
      } catch {
        /* already closed */
      }
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

export async function login(agent, key = ADMIN_KEY) {
  return agent.post('/api/admin/login').send({ key });
}

export function readJson(response) {
  return response.body;
}

/** Extract the first session cookie pair (`name=value`) from a Set-Cookie header. */
export function sessionCookiePair(response) {
  const header = response.headers['set-cookie'];
  const list = Array.isArray(header) ? header : header ? [header] : [];
  const session = list.find((cookie) => cookie.startsWith('d4nn_admin='));
  return session ? session.split(';')[0] : null;
}

export function validProjectPayload(overrides = {}) {
  return {
    title: 'Proyek Uji Coba',
    slug: 'proyek-uji-coba',
    subtitle: 'Studi kasus untuk pengujian otomatis',
    category: 'Web App',
    year: '2026',
    role: 'Lead Developer',
    client: 'Tim Internal',
    timeline: '6 minggu',
    summary: 'Ringkasan proyek uji coba yang cukup panjang untuk lolos validasi.',
    challenge:
      'Tantangan utama adalah menyusun arsitektur yang tetap sederhana namun mudah diuji.',
    solution:
      'Solusi yang diambil adalah memisahkan lapisan aplikasi, basis data, dan antarmuka secara jelas.',
    outcome:
      'Hasil akhirnya adalah rilis yang stabil dengan cakupan pengujian yang baik dan performa konsisten.',
    stack: ['TypeScript', 'React', 'Node.js', 'SQLite'],
    features: ['Autentikasi admin', 'CRUD proyek', 'Halaman studi kasus'],
    metrics: [
      { value: '99%', label: 'Uptime' },
      { value: '<1s', label: 'Waktu muat' },
    ],
    visual: 'dashboard',
    liveUrl: 'https://example.com/demo',
    repoUrl: 'https://github.com/example/demo',
    featured: false,
    published: true,
    ...overrides,
  };
}
