import {
  PROJECT_CATEGORIES,
  PROJECT_VISUALS,
  CONTACT_PROJECT_TYPES,
  CONTACT_BUDGETS,
} from './content.js';

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isEmail(value) {
  return typeof value === 'string' && value.length <= 160 && EMAIL_RE.test(value);
}

export function cleanString(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

export function isValidHttpUrl(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 500) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function cleanStringArray(value, { maxItems, maxLength }) {
  if (!Array.isArray(value)) return null;
  const items = [];
  for (const raw of value) {
    if (typeof raw !== 'string') return null;
    const text = raw.trim();
    if (!text || text.length > maxLength) return null;
    items.push(text);
  }
  if (items.length > maxItems) return null;
  return items;
}

function cleanMetrics(value) {
  if (!Array.isArray(value)) return null;
  const metrics = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') return null;
    const metricValue = typeof raw.value === 'string' ? raw.value.trim() : '';
    const label = typeof raw.label === 'string' ? raw.label.trim() : '';
    if (!metricValue || metricValue.length > 24) return null;
    if (!label || label.length > 70) return null;
    metrics.push({ value: metricValue, label });
  }
  if (metrics.length > 4) return null;
  return metrics;
}

/**
 * Validate a full project payload (create / update).
 * Returns { data, fields } — `data` is null when there are validation errors.
 */
export function validateProject(input) {
  const body = input && typeof input === 'object' ? input : {};
  const fields = {};
  const str = (key, max) => (typeof body[key] === 'string' ? body[key].trim() : '');

  const title = str('title', 80);
  const slug = str('slug', 80).toLowerCase();
  const subtitle = str('subtitle', 160);
  const category = str('category', 40);
  const year = str('year', 20);
  const role = str('role', 80);
  const client = str('client', 80);
  const timeline = str('timeline', 60);
  const summary = str('summary', 500);
  const challenge = str('challenge', 4000);
  const solution = str('solution', 4000);
  const outcome = str('outcome', 3000);
  const visual = str('visual', 40);
  const liveUrl = str('liveUrl', 500);
  const repoUrl = str('repoUrl', 500);

  if (title.length < 2) fields.title = 'Judul minimal 2 karakter.';
  else if (title.length > 80) fields.title = 'Judul maksimal 80 karakter.';

  if (slug.length < 2) fields.slug = 'Slug minimal 2 karakter.';
  else if (slug.length > 80) fields.slug = 'Slug maksimal 80 karakter.';
  else if (!SLUG_RE.test(slug)) fields.slug = 'Slug hanya boleh huruf kecil, angka, dan tanda hubung.';

  if (subtitle.length < 2) fields.subtitle = 'Subjudul minimal 2 karakter.';
  if (!PROJECT_CATEGORIES.includes(category)) fields.category = 'Pilih kategori proyek yang tersedia.';
  if (year.length < 4) fields.year = 'Isi tahun proyek (contoh: 2026).';
  if (role.length < 2) fields.role = 'Isi peran Anda di proyek ini.';
  if (client.length < 2) fields.client = 'Isi nama klien atau tim.';
  if (timeline.length < 2) fields.timeline = 'Isi durasi pengerjaan.';
  if (summary.length < 10) fields.summary = 'Ringkasan minimal 10 karakter.';
  if (challenge.length < 20) fields.challenge = 'Tantangan minimal 20 karakter.';
  if (solution.length < 20) fields.solution = 'Solusi minimal 20 karakter.';
  if (outcome.length < 20) fields.outcome = 'Hasil minimal 20 karakter.';
  if (!PROJECT_VISUALS.includes(visual)) fields.visual = 'Pilih tipe visual yang tersedia.';

  if (liveUrl && !isValidHttpUrl(liveUrl)) fields.liveUrl = 'URL harus diawali http:// atau https://.';
  if (repoUrl && !isValidHttpUrl(repoUrl)) fields.repoUrl = 'URL harus diawali http:// atau https://.';

  const stack = cleanStringArray(body.stack, { maxItems: 20, maxLength: 40 });
  if (!stack || stack.length < 1) fields.stack = 'Isi minimal 1 teknologi (maks. 20).';

  const features = cleanStringArray(body.features, { maxItems: 12, maxLength: 180 });
  if (!features || features.length < 1) fields.features = 'Isi minimal 1 fitur (maks. 12).';

  const metrics = cleanMetrics(body.metrics);
  if (!metrics || metrics.length < 1) fields.metrics = 'Isi minimal 1 metrik (maks. 4) dengan nilai dan label.';

  if (body.featured !== undefined && typeof body.featured !== 'boolean') {
    fields.featured = 'Featured harus bernilai boolean.';
  }
  if (body.published !== undefined && typeof body.published !== 'boolean') {
    fields.published = 'Published harus bernilai boolean.';
  }

  if (Object.keys(fields).length > 0) return { data: null, fields };

  return {
    data: {
      slug,
      title,
      subtitle,
      category,
      year,
      role,
      client,
      timeline,
      summary,
      challenge,
      solution,
      outcome,
      stack,
      features,
      metrics,
      visual,
      liveUrl: liveUrl || null,
      repoUrl: repoUrl || null,
      featured: Boolean(body.featured),
      published: body.published === undefined ? true : Boolean(body.published),
    },
    fields,
  };
}

export function validateContact(input) {
  const body = input && typeof input === 'object' ? input : {};
  const honeypot = cleanString(body.website, 200);
  if (honeypot) return { honeypot: true, fields: {}, data: null };

  const name = cleanString(body.name, 80);
  const email = cleanString(body.email, 160).toLowerCase();
  const company = cleanString(body.company, 100);
  const projectType = cleanString(body.projectType, 60);
  const budget = cleanString(body.budget, 60);
  const message = cleanString(body.message, 3000);
  const fields = {};

  if (name.length < 2) fields.name = 'Nama minimal 2 karakter.';
  if (!isEmail(email)) fields.email = 'Masukkan alamat email yang valid.';
  if (!CONTACT_PROJECT_TYPES.includes(projectType)) fields.projectType = 'Pilih jenis proyek.';
  if (!CONTACT_BUDGETS.includes(budget)) fields.budget = 'Pilih kisaran budget.';
  if (message.length < 10) fields.message = 'Ceritakan proyek Anda minimal 10 karakter.';
  if (message.length > 2500) fields.message = 'Pesan maksimal 2500 karakter.';

  if (Object.keys(fields).length > 0) return { honeypot: false, fields, data: null };
  return {
    honeypot: false,
    fields,
    data: { name, email, company, projectType, budget, message },
  };
}

export function validateAvailability(input) {
  const body = input && typeof input === 'object' ? input : {};
  const availability = body.availability && typeof body.availability === 'object' ? body.availability : null;
  if (!availability) {
    return {
      data: null,
      fields: { availability: 'Data ketersediaan wajib dikirim.' },
    };
  }
  const fields = {};
  const open = availability.open;
  const label = cleanString(availability.label, 120);
  const closedLabel = cleanString(availability.closedLabel, 120);

  if (typeof open !== 'boolean') fields.open = 'Status ketersediaan harus boolean.';
  if (label.length < 3) fields.label = 'Label ketersediaan minimal 3 karakter.';
  if (closedLabel.length < 3) fields.closedLabel = 'Label saat tutup minimal 3 karakter.';

  if (Object.keys(fields).length > 0) return { data: null, fields };
  return { data: { availability: { open, label, closedLabel } }, fields };
}

export { PROJECT_CATEGORIES, PROJECT_VISUALS, CONTACT_PROJECT_TYPES, CONTACT_BUDGETS };
