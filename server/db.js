import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROJECTS } from './seed-data.js';
import { DEFAULT_AVAILABILITY } from './content.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_DB_PATH = path.join(__dirname, 'data', 'portfolio.db');

const nowIso = () => new Date().toISOString();

function parseJson(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function hasColumn(db, table, column) {
  return db
    .prepare(`PRAGMA table_info(${table})`)
    .all()
    .some((row) => row.name === column);
}

function ensureColumn(db, table, column, ddl) {
  if (!hasColumn(db, table, column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
  }
}

function ensureSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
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
      published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      company TEXT,
      project_type TEXT NOT NULL,
      budget TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'unread',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS stats (
      key TEXT PRIMARY KEY,
      value INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS admin_sessions (
      token_hash TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires ON admin_sessions (expires_at);

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Lightweight, idempotent migrations for databases created by older versions.
  ensureColumn(db, 'projects', 'published', 'published INTEGER NOT NULL DEFAULT 1');
  ensureColumn(db, 'projects', 'updated_at', 'updated_at TEXT');
  db.exec("UPDATE projects SET updated_at = created_at WHERE updated_at IS NULL OR updated_at = ''");
}

function seedDatabase(db) {
  const count = Number(db.prepare('SELECT COUNT(*) AS count FROM projects').get().count);

  if (count === 0) {
    const insertProject = db.prepare(`
      INSERT OR IGNORE INTO projects
        (slug, title, subtitle, category, year, role, client, timeline, summary, challenge, solution,
         outcome, stack, features, metrics, visual, live_url, repo_url, featured, likes, sort_order,
         published, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    db.exec('BEGIN');
    try {
      const timestamp = nowIso();
      for (const project of PROJECTS) {
        insertProject.run(
          project.slug,
          project.title,
          project.subtitle,
          project.category,
          project.year,
          project.role,
          project.client,
          project.timeline,
          project.summary,
          project.challenge,
          project.solution,
          project.outcome,
          JSON.stringify(project.stack),
          JSON.stringify(project.features),
          JSON.stringify(project.metrics),
          project.visual,
          project.liveUrl || null,
          project.repoUrl || null,
          project.featured ? 1 : 0,
          project.likes || 0,
          project.sortOrder || 0,
          project.published === false ? 0 : 1,
          timestamp,
        );
      }
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  db.prepare('INSERT OR IGNORE INTO stats (key, value) VALUES (?, ?)').run('visits', 1284);
  db.prepare('INSERT OR IGNORE INTO stats (key, value) VALUES (?, ?)').run('launches', 42);
  db.prepare('INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)').run(
    'availability',
    JSON.stringify(DEFAULT_AVAILABILITY),
    nowIso(),
  );
}

function mapProject(row) {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    category: row.category,
    year: row.year,
    role: row.role,
    client: row.client,
    timeline: row.timeline,
    summary: row.summary,
    challenge: row.challenge,
    solution: row.solution,
    outcome: row.outcome,
    stack: parseJson(row.stack, []),
    features: parseJson(row.features, []),
    metrics: parseJson(row.metrics, []),
    visual: row.visual,
    liveUrl: row.live_url,
    repoUrl: row.repo_url,
    featured: Boolean(row.featured),
    published: row.published === undefined ? true : Boolean(row.published),
    likes: Number(row.likes),
    sortOrder: Number(row.sort_order),
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
  };
}

function mapMessage(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    company: row.company || '',
    projectType: row.project_type,
    budget: row.budget,
    message: row.message,
    status: row.status,
    createdAt: row.created_at,
  };
}

export function createDatabase({
  dbPath = process.env.DB_PATH || DEFAULT_DB_PATH,
  seed = true,
} = {}) {
  const resolvedPath = path.resolve(dbPath);
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });

  const db = new DatabaseSync(resolvedPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  ensureSchema(db);
  if (seed) seedDatabase(db);

  const stmts = {
    projectsAll: db.prepare('SELECT * FROM projects ORDER BY sort_order ASC, id ASC'),
    projectsAllFeatured: db.prepare(
      'SELECT * FROM projects ORDER BY featured DESC, sort_order ASC, id ASC',
    ),
    projectsPublished: db.prepare(
      'SELECT * FROM projects WHERE published = 1 ORDER BY sort_order ASC, id ASC',
    ),
    projectsPublishedByCategory: db.prepare(
      'SELECT * FROM projects WHERE published = 1 AND category = ? COLLATE NOCASE ORDER BY sort_order ASC, id ASC',
    ),
    projectBySlug: db.prepare('SELECT * FROM projects WHERE slug = ?'),
    projectById: db.prepare('SELECT * FROM projects WHERE id = ?'),
    projectSlugOwner: db.prepare('SELECT id FROM projects WHERE slug = ?'),
    likeProject: db.prepare('UPDATE projects SET likes = likes + 1 WHERE slug = ? AND published = 1'),
    projectLikesAll: db.prepare(
      'SELECT slug, title, likes, published FROM projects ORDER BY likes DESC, sort_order ASC',
    ),
    totalLikesPublished: db.prepare(
      'SELECT COALESCE(SUM(likes), 0) AS total FROM projects WHERE published = 1',
    ),
    countProjectsAll: db.prepare('SELECT COUNT(*) AS count FROM projects'),
    countProjectsPublished: db.prepare('SELECT COUNT(*) AS count FROM projects WHERE published = 1'),
    maxSortOrder: db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS max FROM projects'),
    insertProject: db.prepare(`
      INSERT INTO projects
        (slug, title, subtitle, category, year, role, client, timeline, summary, challenge, solution,
         outcome, stack, features, metrics, visual, live_url, repo_url, featured, published, sort_order,
         created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `),
    updateProject: db.prepare(`
      UPDATE projects SET
        slug = ?, title = ?, subtitle = ?, category = ?, year = ?, role = ?, client = ?,
        timeline = ?, summary = ?, challenge = ?, solution = ?, outcome = ?, stack = ?, features = ?,
        metrics = ?, visual = ?, live_url = ?, repo_url = ?, featured = ?, published = ?,
        updated_at = ?
      WHERE id = ?
    `),
    updateProjectSortOrder: db.prepare('UPDATE projects SET sort_order = ? WHERE id = ?'),
    deleteProject: db.prepare('DELETE FROM projects WHERE id = ?'),
    getStat: db.prepare('SELECT value FROM stats WHERE key = ?'),
    incrementStat: db.prepare('UPDATE stats SET value = value + ? WHERE key = ?'),
    insertMessage: db.prepare(`
      INSERT INTO messages (name, email, company, project_type, budget, message)
      VALUES (?, ?, ?, ?, ?, ?)
    `),
    messagesAll: db.prepare('SELECT * FROM messages ORDER BY id DESC'),
    messageById: db.prepare('SELECT * FROM messages WHERE id = ?'),
    updateMessageStatus: db.prepare('UPDATE messages SET status = ? WHERE id = ?'),
    deleteMessage: db.prepare('DELETE FROM messages WHERE id = ?'),
    messageCount: db.prepare('SELECT COUNT(*) AS count FROM messages'),
    unreadCount: db.prepare("SELECT COUNT(*) AS count FROM messages WHERE status = 'unread'"),
    getSetting: db.prepare('SELECT value FROM settings WHERE key = ?'),
    upsertSetting: db.prepare(`
      INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `),
    cleanupSessions: db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?'),
    insertSession: db.prepare(
      'INSERT INTO admin_sessions (token_hash, created_at, expires_at) VALUES (?, ?, ?)',
    ),
    getSession: db.prepare(
      'SELECT token_hash, created_at, expires_at FROM admin_sessions WHERE token_hash = ? AND expires_at > ?',
    ),
    deleteSession: db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?'),
    deleteAllSessions: db.prepare('DELETE FROM admin_sessions'),
  };

  function getStat(key) {
    const row = stmts.getStat.get(key);
    return row ? Number(row.value) : 0;
  }

  function incrementStat(key, amount = 1) {
    stmts.incrementStat.run(amount, key);
    return getStat(key);
  }

  function listProjects(category, { includeDrafts = false } = {}) {
    if (includeDrafts) {
      const rows = category
        ? stmts.projectsAll.all().filter((row) => row.category.toLowerCase() === category.toLowerCase())
        : stmts.projectsAll.all();
      return rows.map(mapProject);
    }
    const rows = category
      ? stmts.projectsPublishedByCategory.all(category)
      : stmts.projectsPublished.all();
    return rows.map(mapProject);
  }

  function listAllProjects() {
    return stmts.projectsAllFeatured.all().map(mapProject);
  }

  function listCategories() {
    const counts = new Map();
    const rows = stmts.projectsPublished.all();
    for (const row of rows) {
      counts.set(row.category, (counts.get(row.category) || 0) + 1);
    }
    const registered = ['Web App', 'SaaS', 'AI', 'Open Source'];
    const ordered = [...registered.filter((name) => counts.has(name))];
    for (const name of counts.keys()) {
      if (!ordered.includes(name)) ordered.push(name);
    }
    return [
      { name: 'Semua', count: rows.length },
      ...ordered.map((name) => ({ name, count: counts.get(name) })),
    ];
  }

  function getProject(slug, { includeDrafts = false } = {}) {
    const row = stmts.projectBySlug.get(slug);
    if (!row) return null;
    if (!includeDrafts && !row.published) return null;
    return mapProject(row);
  }

  function getProjectById(id) {
    return mapProject(stmts.projectById.get(id));
  }

  function slugOwner(slug) {
    const row = stmts.projectSlugOwner.get(slug);
    return row ? row.id : null;
  }

  function likeProject(slug) {
    const row = stmts.projectBySlug.get(slug);
    if (!row || !row.published) return null;
    stmts.likeProject.run(slug);
    return Number(stmts.projectBySlug.get(slug).likes);
  }

  function createProject(data) {
    const sortOrder = Number(stmts.maxSortOrder.get().max) + 1;
    const timestamp = nowIso();
    const result = stmts.insertProject.run(
      data.slug,
      data.title,
      data.subtitle,
      data.category,
      data.year,
      data.role,
      data.client,
      data.timeline,
      data.summary,
      data.challenge,
      data.solution,
      data.outcome,
      JSON.stringify(data.stack),
      JSON.stringify(data.features),
      JSON.stringify(data.metrics),
      data.visual,
      data.liveUrl,
      data.repoUrl,
      data.featured ? 1 : 0,
      data.published ? 1 : 0,
      sortOrder,
      timestamp,
      timestamp,
    );
    return getProjectById(Number(result.lastInsertRowid));
  }

  function updateProject(id, data) {
    const existing = stmts.projectById.get(id);
    if (!existing) return null;
    stmts.updateProject.run(
      data.slug,
      data.title,
      data.subtitle,
      data.category,
      data.year,
      data.role,
      data.client,
      data.timeline,
      data.summary,
      data.challenge,
      data.solution,
      data.outcome,
      JSON.stringify(data.stack),
      JSON.stringify(data.features),
      JSON.stringify(data.metrics),
      data.visual,
      data.liveUrl,
      data.repoUrl,
      data.featured ? 1 : 0,
      data.published ? 1 : 0,
      nowIso(),
      id,
    );
    return getProjectById(id);
  }

  function deleteProject(id) {
    const result = stmts.deleteProject.run(id);
    return Number(result.changes) > 0;
  }

  function reorderProjects(ids) {
    db.exec('BEGIN');
    try {
      ids.forEach((id, index) => {
        stmts.updateProjectSortOrder.run(index + 1, id);
      });
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    return listAllProjects();
  }

  function getPublicStats() {
    return {
      visits: getStat('visits'),
      projects: Number(stmts.countProjectsPublished.get().count),
      messages: Number(stmts.messageCount.get().count),
      likes: Number(stmts.totalLikesPublished.get().total),
      launches: getStat('launches'),
    };
  }

  function createMessage({ name, email, company, projectType, budget, message }) {
    const result = stmts.insertMessage.run(name, email, company || '', projectType, budget, message);
    return mapMessage(stmts.messageById.get(Number(result.lastInsertRowid)));
  }

  function listMessages() {
    return stmts.messagesAll.all().map(mapMessage);
  }

  function updateMessageStatus(id, status) {
    const existing = stmts.messageById.get(id);
    if (!existing) return null;
    stmts.updateMessageStatus.run(status, id);
    return mapMessage(stmts.messageById.get(id));
  }

  function deleteMessage(id) {
    const result = stmts.deleteMessage.run(id);
    return Number(result.changes) > 0;
  }

  function getAvailability() {
    const row = stmts.getSetting.get('availability');
    const stored = row ? parseJson(row.value, null) : null;
    if (!stored || typeof stored !== 'object') return { ...DEFAULT_AVAILABILITY };
    return {
      open: typeof stored.open === 'boolean' ? stored.open : DEFAULT_AVAILABILITY.open,
      label: typeof stored.label === 'string' && stored.label ? stored.label : DEFAULT_AVAILABILITY.label,
      closedLabel:
        typeof stored.closedLabel === 'string' && stored.closedLabel
          ? stored.closedLabel
          : DEFAULT_AVAILABILITY.closedLabel,
    };
  }

  function updateAvailability(availability) {
    stmts.upsertSetting.run('availability', JSON.stringify(availability), nowIso());
    return getAvailability();
  }

  function cleanupExpiredSessions() {
    stmts.cleanupSessions.run(nowIso());
  }

  function createSession(tokenHash, expiresAt) {
    cleanupExpiredSessions();
    stmts.insertSession.run(tokenHash, nowIso(), expiresAt);
  }

  function getSession(tokenHash) {
    return stmts.getSession.get(tokenHash, nowIso()) || null;
  }

  function deleteSession(tokenHash) {
    const result = stmts.deleteSession.run(tokenHash);
    return Number(result.changes) > 0;
  }

  function deleteAllSessions() {
    stmts.deleteAllSessions.run();
  }

  function getAdminOverview() {
    const totalProjects = Number(stmts.countProjectsAll.get().count);
    const publishedProjects = Number(stmts.countProjectsPublished.get().count);
    return {
      stats: {
        ...getPublicStats(),
        unread: Number(stmts.unreadCount.get().count),
        totalProjects,
        publishedProjects,
        draftProjects: totalProjects - publishedProjects,
      },
      messages: listMessages(),
      projects: stmts.projectLikesAll.all().map((row) => ({
        slug: row.slug,
        title: row.title,
        likes: Number(row.likes),
        published: Boolean(row.published),
      })),
      meta: {
        database: path.basename(resolvedPath),
        timestamp: nowIso(),
      },
    };
  }

  return {
    db,
    dbPath: resolvedPath,
    close: () => db.close(),
    getStat,
    incrementStat,
    listProjects,
    listAllProjects,
    listCategories,
    getProject,
    getProjectById,
    slugOwner,
    likeProject,
    createProject,
    updateProject,
    deleteProject,
    reorderProjects,
    getPublicStats,
    createMessage,
    listMessages,
    updateMessageStatus,
    deleteMessage,
    getAvailability,
    updateAvailability,
    cleanupExpiredSessions,
    createSession,
    getSession,
    deleteSession,
    deleteAllSessions,
    getAdminOverview,
  };
}
