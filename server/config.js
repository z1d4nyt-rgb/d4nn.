import { normalizeSiteUrl } from './seo.js';

export function loadConfig(env = process.env) {
  const nodeEnv = env.NODE_ENV || 'development';
  const port = Number(env.PORT) || 8787;
  const isProduction = nodeEnv === 'production';
  const rawAdminKey = typeof env.ADMIN_KEY === 'string' ? env.ADMIN_KEY : '';
  const adminKey = rawAdminKey || (isProduction ? '' : 'd4nn-admin');
  const siteUrl = normalizeSiteUrl(env.SITE_URL || `http://localhost:${port}`);

  return {
    nodeEnv,
    isProduction,
    port,
    adminKey,
    siteUrl,
    dbPath: env.DB_PATH || undefined,
    rateLimits: {},
  };
}

export function validateConfig(config) {
  const issues = [];
  if (config.isProduction) {
    if (!config.adminKey) {
      issues.push('ADMIN_KEY wajib diisi saat NODE_ENV=production.');
    } else if (config.adminKey === 'd4nn-admin') {
      issues.push('ADMIN_KEY masih memakai nilai default "d4nn-admin". Ganti dengan kunci acak yang kuat.');
    } else if (config.adminKey.length < 8) {
      issues.push('ADMIN_KEY minimal 8 karakter.');
    }
  }
  if (!/^https?:\/\//i.test(config.siteUrl)) {
    issues.push('SITE_URL harus berupa URL http:// atau https:// yang valid.');
  }
  return issues;
}
