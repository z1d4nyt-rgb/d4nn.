/**
 * Start an isolated production-like server for Playwright E2E tests.
 * Always uses a fresh SQLite database under test-results/ and never touches
 * the real database in server/data/.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const dataDir = path.join(root, 'test-results', 'e2e-data');
const distIndex = path.join(root, 'dist', 'index.html');

if (!fs.existsSync(distIndex)) {
  console.error('[e2e] dist/index.html tidak ditemukan. Jalankan "npm run build" terlebih dahulu.');
  process.exit(1);
}

fs.rmSync(dataDir, { recursive: true, force: true });
fs.mkdirSync(dataDir, { recursive: true });

process.env.NODE_ENV = 'test';
process.env.PORT = process.env.E2E_PORT || '8799';
process.env.DB_PATH = path.join(dataDir, 'portfolio.db');
process.env.ADMIN_KEY = process.env.E2E_ADMIN_KEY || 'e2e-admin-key-2026';
process.env.SITE_URL = process.env.E2E_SITE_URL || `http://127.0.0.1:${process.env.PORT}`;

await import('../server/index.js');
