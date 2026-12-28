import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { DEFAULT_DB_PATH } from './db.js';

function escapeSqlPath(filePath) {
  return filePath.replace(/'/g, "''");
}

/**
 * Create a consistent SQLite backup using VACUUM INTO (safe while the app runs)
 * and prune older backups beyond `keep`.
 */
export function createBackup({
  dbPath = process.env.DB_PATH || DEFAULT_DB_PATH,
  backupDir = process.env.BACKUP_DIR || path.join(path.dirname(path.resolve(dbPath)), 'backups'),
  keep = Number(process.env.BACKUP_KEEP) || 14,
  now = new Date(),
} = {}) {
  const resolvedDb = path.resolve(dbPath);
  if (!fs.existsSync(resolvedDb)) {
    throw new Error(`Database tidak ditemukan: ${resolvedDb}`);
  }

  const resolvedBackupDir = path.resolve(backupDir);
  fs.mkdirSync(resolvedBackupDir, { recursive: true });

  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  let target = path.join(resolvedBackupDir, `portfolio-${stamp}.db`);
  let counter = 1;
  while (fs.existsSync(target)) {
    target = path.join(resolvedBackupDir, `portfolio-${stamp}-${counter}.db`);
    counter += 1;
  }

  const db = new DatabaseSync(resolvedDb);
  try {
    db.exec('PRAGMA wal_checkpoint(PASSIVE);');
    db.exec(`VACUUM INTO '${escapeSqlPath(target)}'`);
  } finally {
    db.close();
  }

  const files = fs
    .readdirSync(resolvedBackupDir)
    .filter((name) => /^portfolio-.*\.db$/.test(name))
    .map((name) => ({
      name,
      fullPath: path.join(resolvedBackupDir, name),
      mtime: fs.statSync(path.join(resolvedBackupDir, name)).mtimeMs,
    }))
    .sort((a, b) => b.mtime - a.mtime);

  const removed = [];
  for (const file of files.slice(Math.max(1, Math.floor(keep)))) {
    fs.rmSync(file.fullPath, { force: true });
    removed.push(file.name);
  }

  return {
    file: target,
    bytes: fs.statSync(target).size,
    removed,
    total: Math.min(files.length, Math.max(1, Math.floor(keep))),
  };
}

const isMain =
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isMain) {
  try {
    const result = createBackup();
    console.log(`[backup] tersimpan: ${result.file} (${(result.bytes / 1024).toFixed(1)} KB)`);
    if (result.removed.length > 0) {
      console.log(`[backup] rotasi menghapus ${result.removed.length} backup lama.`);
    }
  } catch (error) {
    console.error('[backup] gagal:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
