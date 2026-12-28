import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_DB_PATH, createDatabase } from './db.js';

const dbPath = path.resolve(process.env.DB_PATH || DEFAULT_DB_PATH);
const dir = path.dirname(dbPath);
const base = path.basename(dbPath);
const targets = [base, `${base}-wal`, `${base}-shm`, `${base}-journal`];

console.log(`[reset] database: ${dbPath}`);
for (const file of targets) {
  const target = path.join(dir, file);
  if (fs.existsSync(target)) {
    fs.rmSync(target);
    console.log(`[reset] dihapus: ${file}`);
  }
}

const store = createDatabase({ dbPath, seed: true });
console.log('[reset] database dibuat ulang:', store.getPublicStats());
store.close();
