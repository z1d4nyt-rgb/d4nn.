import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { execFileSync } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vitest';
import { createBackup } from '../server/backup.js';
import { createDatabase } from '../server/db.js';
import { ROOT_DIR } from './helpers.js';

const tempDirs = [];

function makeTempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'd4nn-db-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('createDatabase', () => {
  it('creates the full schema, seeds 6 projects and is idempotent on reopen', () => {
    const dir = makeTempDir();
    const dbPath = path.join(dir, 'fresh.db');

    const first = createDatabase({ dbPath, seed: true });
    expect(first.listProjects()).toHaveLength(6);
    expect(first.getPublicStats()).toMatchObject({ projects: 6, visits: 1284, launches: 42 });
    expect(first.getAvailability()).toEqual({
      open: true,
      label: 'Open for projects — 2027',
      closedLabel: 'Sedang tidak menerima proyek baru',
    });
    first.createMessage({
      name: 'Tes',
      email: 'tes@example.com',
      company: '',
      projectType: 'Lainnya',
      budget: 'Belum tahu',
      message: 'Pesan uji idempotensi database yang cukup panjang.',
    });
    first.close();

    const second = createDatabase({ dbPath, seed: true });
    // Reopening must not duplicate seed rows or wipe user data.
    expect(second.listProjects()).toHaveLength(6);
    expect(second.listMessages()).toHaveLength(1);
    expect(second.getAdminOverview().meta.database).toBe('fresh.db');
    second.close();
  });

  it('migrates a legacy database in place, keeping existing projects', () => {
    const dir = makeTempDir();
    const dbPath = path.join(dir, 'legacy.db');

    // Schema from the pre-upgrade version: no `published`, no `updated_at`,
    // no `admin_sessions` / `settings` tables.
    const legacy = new DatabaseSync(dbPath);
    legacy.exec(`
      CREATE TABLE projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        subtitle TEXT NOT NULL,
        category TEXT NOT NULL,
        year TEXT NOT NULL,
        role TEXT NOT NULL,
        client TEXT NOT NULL,
        timeline TEXT NOT NULL,
        summary TEXT NOT NULL,
        challenge TEXT NOT NULL,
        solution TEXT NOT NULL,
        outcome TEXT NOT NULL,
        stack TEXT NOT NULL,
        features TEXT NOT NULL,
        metrics TEXT NOT NULL,
        visual TEXT NOT NULL,
        live_url TEXT,
        repo_url TEXT,
        featured INTEGER NOT NULL DEFAULT 0,
        likes INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL, email TEXT NOT NULL, company TEXT,
        project_type TEXT NOT NULL, budget TEXT NOT NULL, message TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'unread',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE stats (key TEXT PRIMARY KEY, value INTEGER NOT NULL DEFAULT 0);
      INSERT INTO projects
        (slug, title, subtitle, category, year, role, client, timeline, summary, challenge, solution,
         outcome, stack, features, metrics, visual, live_url, repo_url, featured, likes, sort_order, created_at)
      VALUES
        ('legacy-app', 'Legacy App', 'Sub', 'Web App', '2024', 'Dev', 'Klien', '4 minggu',
         'Ringkasan legacy yang cukup panjang.', 'Tantangan legacy yang cukup panjang.',
         'Solusi legacy yang cukup panjang.', 'Hasil legacy yang cukup panjang.',
         '["React"]', '["Fitur A"]', '[{"value":"1","label":"Satu"}]', 'dashboard',
         'https://example.com', NULL, 1, 77, 1, '2024-05-06 07:08:09');
      INSERT INTO messages (name, email, project_type, budget, message)
      VALUES ('Pesan Lama', 'lama@example.com', 'Lainnya', 'Belum tahu', 'Pesan sebelum migrasi.');
      INSERT INTO stats (key, value) VALUES ('visits', 500), ('launches', 3);
    `);
    legacy.close();

    const store = createDatabase({ dbPath, seed: true });
    const projects = store.listAllProjects();
    expect(projects).toHaveLength(1);
    expect(projects[0]).toMatchObject({
      slug: 'legacy-app',
      title: 'Legacy App',
      likes: 77,
      published: true,
      featured: true,
      createdAt: '2024-05-06 07:08:09',
      updatedAt: '2024-05-06 07:08:09',
    });
    // Messages and stats survive; new settings table gets defaults.
    expect(store.listMessages()).toHaveLength(1);
    expect(store.getPublicStats()).toMatchObject({ projects: 1, visits: 500, likes: 77, launches: 3 });
    expect(store.getAvailability().open).toBe(true);
    // New tables exist.
    expect(
      store.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('admin_sessions', 'settings') ORDER BY name").all(),
    ).toEqual([{ name: 'admin_sessions' }, { name: 'settings' }]);
    store.close();

    // Second open must be a no-op for migrations.
    const reopened = createDatabase({ dbPath, seed: true });
    expect(reopened.listAllProjects()).toHaveLength(1);
    reopened.close();
  });
});

describe('createBackup', () => {
  it('creates a consistent backup, prunes old files and keeps the requested count', () => {
    const dir = makeTempDir();
    const dbPath = path.join(dir, 'live.db');
    const backupDir = path.join(dir, 'nested', 'backups');
    const store = createDatabase({ dbPath, seed: true });
    store.close();

    const results = [];
    for (let day = 1; day <= 3; day += 1) {
      results.push(
        createBackup({
          dbPath,
          backupDir,
          keep: 2,
          now: new Date(Date.UTC(2026, 0, day, 3, 0, 0)),
        }),
      );
    }

    const files = fs.readdirSync(backupDir).sort();
    expect(files).toHaveLength(2);
    expect(files.every((file) => /^portfolio-\d{8}T\d{6}Z\.db$/.test(file))).toBe(true);
    expect(results[2].file).toMatch(/portfolio-20260103T030000Z\.db$/);
    expect(results[2].bytes).toBeGreaterThan(0);
    expect(results[2].total).toBe(2);

    // The newest backup is a valid, standalone SQLite database.
    const restored = new DatabaseSync(path.join(backupDir, files.at(-1)));
    try {
      const count = restored.prepare('SELECT COUNT(*) AS count FROM projects').get().count;
      expect(count).toBe(6);
      expect(restored.prepare("SELECT value FROM stats WHERE key = 'visits'").get().value).toBe(1284);
      expect(restored.prepare('PRAGMA integrity_check').get().integrity_check).toBe('ok');
    } finally {
      restored.close();
    }
  });

  it('restores a backup file over a mutated database (documented restore flow)', () => {
    const dir = makeTempDir();
    const dbPath = path.join(dir, 'portfolio.db');
    const backupDir = path.join(dir, 'backups');

    const before = createDatabase({ dbPath, seed: true });
    before.createMessage({
      name: 'Sebelum Backup',
      email: 'sebelum@example.com',
      company: '',
      projectType: 'Lainnya',
      budget: 'Belum tahu',
      message: 'Pesan yang harus ada setelah restore database.',
    });
    before.updateAvailability({
      open: false,
      label: 'Open for projects — 2027',
      closedLabel: 'Sedang tidak menerima proyek baru',
    });
    before.close();

    const backup = createBackup({
      dbPath,
      backupDir,
      now: new Date(Date.UTC(2026, 5, 1, 12, 0, 0)),
    });
    expect(fs.existsSync(backup.file)).toBe(true);

    // Mutate the live database after the backup: delete a project, add a
    // message, and flip availability back.
    const mutated = createDatabase({ dbPath, seed: true });
    expect(mutated.deleteProject(1)).toBe(true);
    mutated.createMessage({
      name: 'Sesudah Backup',
      email: 'sesudah@example.com',
      company: '',
      projectType: 'Lainnya',
      budget: 'Belum tahu',
      message: 'Pesan yang dibuat setelah backup dan akan hilang.',
    });
    mutated.updateAvailability({
      open: true,
      label: 'Open for projects — 2027',
      closedLabel: 'Sedang tidak menerima proyek baru',
    });
    expect(mutated.listProjects()).toHaveLength(5);
    mutated.close();

    // Restore per DEPLOY.md: drop WAL/SHM sidecars, copy the backup over the
    // live file, then reopen through the normal factory (migrations are a no-op).
    for (const suffix of ['-wal', '-shm']) {
      fs.rmSync(`${dbPath}${suffix}`, { force: true });
    }
    fs.copyFileSync(backup.file, dbPath);

    const restored = createDatabase({ dbPath, seed: true });
    try {
      expect(restored.listProjects()).toHaveLength(6);
      expect(restored.getProject('mono-commerce')).toMatchObject({ id: 1, published: true });
      expect(restored.listMessages().map((message) => message.name)).toEqual(['Sebelum Backup']);
      expect(restored.getAvailability().open).toBe(false);
      expect(restored.db.prepare('PRAGMA integrity_check').get().integrity_check).toBe('ok');
    } finally {
      restored.close();
    }
  });

  it('fails clearly when the database file does not exist', () => {
    const dir = makeTempDir();
    expect(() => createBackup({ dbPath: path.join(dir, 'missing.db'), backupDir: dir })).toThrow(
      /Database tidak ditemukan/,
    );
  });

  it('CLI npm run db:backup honours DB_PATH, BACKUP_DIR and BACKUP_KEEP', () => {
    const dir = makeTempDir();
    const dbPath = path.join(dir, 'cli.db');
    const backupDir = path.join(dir, 'backups');
    const store = createDatabase({ dbPath, seed: true });
    store.close();

    const output = execFileSync(
      process.execPath,
      ['--disable-warning=ExperimentalWarning', 'server/backup.js'],
      {
        cwd: ROOT_DIR,
        env: { ...process.env, DB_PATH: dbPath, BACKUP_DIR: backupDir, BACKUP_KEEP: '1' },
        encoding: 'utf8',
      },
    );
    expect(output).toContain('[backup] tersimpan:');
    expect(fs.readdirSync(backupDir)).toHaveLength(1);
  });
});
