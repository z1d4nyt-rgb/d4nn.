import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  Check,
  Eye,
  FolderKanban,
  Heart,
  Inbox,
  LoaderCircle,
  Lock,
  LogOut,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { ApiError, api } from '../lib/api';
import { prefersReducedMotion } from '../lib/scroll';
import {
  DEFAULT_AVAILABILITY,
  PROJECT_CATEGORIES,
  PROJECT_VISUALS,
  SITE,
} from '../lib/site';
import type {
  AdminMessage,
  AdminOverview,
  Availability,
  Project,
  ProjectMetric,
  ProjectPayload,
} from '../types';

type Tab = 'inbox' | 'projects' | 'settings';

const TABS: ReadonlyArray<{ id: Tab; label: string; icon: typeof Inbox }> = [
  { id: 'inbox', label: 'Inbox', icon: Inbox },
  { id: 'projects', label: 'Proyek', icon: FolderKanban },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

const SESSION_EXPIRED_MESSAGE = 'Sesi berakhir. Silakan masuk kembali.';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(value: string): string {
  const normalized = value.includes('T') ? value : `${value.replace(' ', 'T')}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function formatNumber(value: number): string {
  return value.toLocaleString('id-ID');
}

function sortByOrder(projects: Project[]): Project[] {
  return [...projects].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function sanitizeSlugInput(value: string): string {
  return value
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 80);
}

function parseMetricsText(value: string): { metrics: ProjectMetric[]; malformed: boolean } {
  const metrics: ProjectMetric[] = [];
  for (const line of value.split('\n').map((item) => item.trim()).filter(Boolean)) {
    const separator = line.indexOf('|');
    if (separator === -1) return { metrics: [], malformed: true };
    const metricValue = line.slice(0, separator).trim();
    const label = line.slice(separator + 1).trim();
    if (!metricValue || !label) return { metrics: [], malformed: true };
    metrics.push({ value: metricValue, label });
  }
  return { metrics, malformed: false };
}

// ---------------------------------------------------------------------------
// Project editor
// ---------------------------------------------------------------------------

interface ProjectFormState {
  title: string;
  slug: string;
  subtitle: string;
  category: string;
  year: string;
  role: string;
  client: string;
  timeline: string;
  summary: string;
  challenge: string;
  solution: string;
  outcome: string;
  stack: string;
  features: string;
  metrics: string;
  visual: string;
  liveUrl: string;
  repoUrl: string;
  featured: boolean;
  published: boolean;
}

function toFormState(project: Project | null): ProjectFormState {
  if (project) {
    return {
      title: project.title,
      slug: project.slug,
      subtitle: project.subtitle,
      category: project.category,
      year: project.year,
      role: project.role,
      client: project.client,
      timeline: project.timeline,
      summary: project.summary,
      challenge: project.challenge,
      solution: project.solution,
      outcome: project.outcome,
      stack: project.stack.join(', '),
      features: project.features.join('\n'),
      metrics: project.metrics.map((metric) => `${metric.value} | ${metric.label}`).join('\n'),
      visual: project.visual,
      liveUrl: project.liveUrl || '',
      repoUrl: project.repoUrl || '',
      featured: project.featured,
      published: project.published,
    };
  }
  return {
    title: '',
    slug: '',
    subtitle: '',
    category: PROJECT_CATEGORIES[0],
    year: String(new Date().getFullYear()),
    role: '',
    client: '',
    timeline: '',
    summary: '',
    challenge: '',
    solution: '',
    outcome: '',
    stack: '',
    features: '',
    metrics: '',
    visual: PROJECT_VISUALS[0].value,
    liveUrl: '',
    repoUrl: '',
    featured: false,
    published: true,
  };
}

interface FieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  full?: boolean;
  children: ReactNode;
}

function Field({ id, label, error, hint, full = false, children }: FieldProps) {
  return (
    <div className={`admin-field ${full ? 'admin-field--full' : ''} ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? (
        <span id={`${id}-error`} className="admin-field__error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span id={`${id}-hint`} className="admin-field__hint">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

function fieldA11y(id: string, error?: string, hint?: string) {
  return {
    'aria-invalid': error ? (true as const) : undefined,
    'aria-describedby': error ? `${id}-error` : hint ? `${id}-hint` : undefined,
  };
}

interface ProjectEditorProps {
  project: Project | null;
  onCancel: () => void;
  onSaved: (project: Project, mode: 'new' | 'edit') => void;
  onUnauthorized: () => void;
}

function ProjectEditor({ project, onCancel, onSaved, onUnauthorized }: ProjectEditorProps) {
  const [form, setForm] = useState<ProjectFormState>(() => toFormState(project));
  const [slugTouched, setSlugTouched] = useState(Boolean(project));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const panelRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  // Bring the editor into view and focus the first field.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      panelRef.current?.scrollIntoView({
        block: 'start',
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
      titleRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const clearError = (key: string) => {
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const updateField = <K extends keyof ProjectFormState>(key: K, value: ProjectFormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    clearError(String(key));
  };

  const handleTitleChange = (value: string) => {
    setForm((current) => ({
      ...current,
      title: value,
      slug: slugTouched ? current.slug : slugify(value),
    }));
    clearError('title');
    if (!slugTouched) clearError('slug');
  };

  const handleSlugChange = (value: string) => {
    setSlugTouched(true);
    updateField('slug', sanitizeSlugInput(value));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const parsed = parseMetricsText(form.metrics);
    if (parsed.malformed) {
      setErrors((current) => ({
        ...current,
        metrics: 'Tulis satu metrik per baris dengan format "nilai | label".',
      }));
      setFormError('Periksa kembali isian metrik.');
      return;
    }

    const payload: ProjectPayload = {
      title: form.title.trim(),
      slug: sanitizeSlugInput(form.slug.trim()),
      subtitle: form.subtitle.trim(),
      category: form.category,
      year: form.year.trim(),
      role: form.role.trim(),
      client: form.client.trim(),
      timeline: form.timeline.trim(),
      summary: form.summary.trim(),
      challenge: form.challenge.trim(),
      solution: form.solution.trim(),
      outcome: form.outcome.trim(),
      stack: form.stack
        .split(/[,\n]/)
        .map((item) => item.trim())
        .filter(Boolean),
      features: form.features
        .split('\n')
        .map((item) => item.trim())
        .filter(Boolean),
      metrics: parsed.metrics,
      visual: form.visual,
      liveUrl: form.liveUrl.trim(),
      repoUrl: form.repoUrl.trim(),
      featured: form.featured,
      published: form.published,
    };

    setSaving(true);
    setFormError(null);
    setErrors({});
    try {
      const response = project
        ? await api.adminUpdateProject(project.id, payload)
        : await api.adminCreateProject(payload);
      onSaved(response.project, project ? 'edit' : 'new');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        onUnauthorized();
        return;
      }
      if (error instanceof ApiError && error.fields) {
        setErrors(error.fields);
        setFormError(error.message);
      } else {
        setFormError(error instanceof Error ? error.message : 'Gagal menyimpan proyek.');
      }
      panelRef.current?.scrollIntoView({
        block: 'start',
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      ref={panelRef}
      className="admin-editor"
      onSubmit={handleSubmit}
      noValidate
      aria-label={project ? `Edit proyek ${project.title}` : 'Tambah proyek baru'}
    >
      <header className="admin-editor__head">
        <div>
          <span className="admin__eyebrow">{project ? 'Edit proyek' : 'Proyek baru'}</span>
          <h3>{project ? project.title : 'Tambah proyek ke portofolio'}</h3>
        </div>
        <button
          type="button"
          className="admin-iconbtn"
          onClick={onCancel}
          aria-label="Tutup editor proyek"
        >
          <X size={16} />
        </button>
      </header>

      {formError && (
        <div className="admin__alert" role="alert">
          <span>!</span>
          {formError}
        </div>
      )}

      <div className="admin-editor__section">
        <span className="admin-editor__legend">01 — Informasi dasar</span>
        <div className="admin-editor__grid">
          <Field id="proj-title" label="Judul proyek *" error={errors.title}>
            <input
              ref={titleRef}
              id="proj-title"
              type="text"
              value={form.title}
              onChange={(event) => handleTitleChange(event.target.value)}
              maxLength={80}
              placeholder="Contoh: MONO Commerce"
              autoComplete="off"
              {...fieldA11y('proj-title', errors.title)}
            />
          </Field>

          <Field
            id="proj-slug"
            label="Slug URL *"
            error={errors.slug}
            hint={errors.slug ? undefined : `/work/${form.slug || 'slug-proyek'}`}
          >
            <input
              id="proj-slug"
              type="text"
              value={form.slug}
              onChange={(event) => handleSlugChange(event.target.value)}
              maxLength={80}
              placeholder="mono-commerce"
              autoComplete="off"
              spellCheck={false}
              {...fieldA11y('proj-slug', errors.slug, `/work/${form.slug || 'slug-proyek'}`)}
            />
          </Field>

          <Field id="proj-subtitle" label="Subjudul *" error={errors.subtitle} full>
            <input
              id="proj-subtitle"
              type="text"
              value={form.subtitle}
              onChange={(event) => updateField('subtitle', event.target.value)}
              maxLength={160}
              placeholder="Satu kalimat yang menjelaskan inti proyek"
              {...fieldA11y('proj-subtitle', errors.subtitle)}
            />
          </Field>

          <Field id="proj-category" label="Kategori *" error={errors.category}>
            <select
              id="proj-category"
              value={form.category}
              onChange={(event) => updateField('category', event.target.value)}
              {...fieldA11y('proj-category', errors.category)}
            >
              {PROJECT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </Field>

          <Field id="proj-visual" label="Tipe visual *" error={errors.visual}>
            <select
              id="proj-visual"
              value={form.visual}
              onChange={(event) => updateField('visual', event.target.value)}
              {...fieldA11y('proj-visual', errors.visual)}
            >
              {PROJECT_VISUALS.map((visual) => (
                <option key={visual.value} value={visual.value}>
                  {visual.label}
                </option>
              ))}
            </select>
          </Field>

          <Field id="proj-year" label="Tahun *" error={errors.year}>
            <input
              id="proj-year"
              type="text"
              value={form.year}
              onChange={(event) => updateField('year', event.target.value)}
              maxLength={20}
              placeholder="2026"
              {...fieldA11y('proj-year', errors.year)}
            />
          </Field>

          <Field id="proj-timeline" label="Durasi / timeline *" error={errors.timeline}>
            <input
              id="proj-timeline"
              type="text"
              value={form.timeline}
              onChange={(event) => updateField('timeline', event.target.value)}
              maxLength={60}
              placeholder="8 minggu"
              {...fieldA11y('proj-timeline', errors.timeline)}
            />
          </Field>

          <Field id="proj-role" label="Peran Anda *" error={errors.role}>
            <input
              id="proj-role"
              type="text"
              value={form.role}
              onChange={(event) => updateField('role', event.target.value)}
              maxLength={80}
              placeholder="Lead Full Stack Developer"
              {...fieldA11y('proj-role', errors.role)}
            />
          </Field>

          <Field id="proj-client" label="Klien / tim *" error={errors.client}>
            <input
              id="proj-client"
              type="text"
              value={form.client}
              onChange={(event) => updateField('client', event.target.value)}
              maxLength={80}
              placeholder="Nama brand atau perusahaan"
              {...fieldA11y('proj-client', errors.client)}
            />
          </Field>
        </div>
      </div>

      <div className="admin-editor__section">
        <span className="admin-editor__legend">02 — Studi kasus</span>
        <div className="admin-editor__grid">
          <Field id="proj-summary" label="Ringkasan *" error={errors.summary} full>
            <textarea
              id="proj-summary"
              rows={2}
              value={form.summary}
              onChange={(event) => updateField('summary', event.target.value)}
              maxLength={500}
              placeholder="Ringkasan singkat proyek untuk kartu, meta description, dan halaman studi kasus."
              {...fieldA11y('proj-summary', errors.summary)}
            />
          </Field>

          <Field id="proj-challenge" label="Tantangan *" error={errors.challenge} full>
            <textarea
              id="proj-challenge"
              rows={4}
              value={form.challenge}
              onChange={(event) => updateField('challenge', event.target.value)}
              maxLength={4000}
              placeholder="Masalah atau kondisi yang dihadapi klien sebelum proyek."
              {...fieldA11y('proj-challenge', errors.challenge)}
            />
          </Field>

          <Field id="proj-solution" label="Solusi *" error={errors.solution} full>
            <textarea
              id="proj-solution"
              rows={4}
              value={form.solution}
              onChange={(event) => updateField('solution', event.target.value)}
              maxLength={4000}
              placeholder="Pendekatan, arsitektur, dan keputusan penting yang Anda ambil."
              {...fieldA11y('proj-solution', errors.solution)}
            />
          </Field>

          <Field id="proj-outcome" label="Hasil *" error={errors.outcome} full>
            <textarea
              id="proj-outcome"
              rows={4}
              value={form.outcome}
              onChange={(event) => updateField('outcome', event.target.value)}
              maxLength={3000}
              placeholder="Dampak nyata setelah rilis — angka, perubahan proses, atau respons pengguna."
              {...fieldA11y('proj-outcome', errors.outcome)}
            />
          </Field>
        </div>
      </div>

      <div className="admin-editor__section">
        <span className="admin-editor__legend">03 — Detail teknis</span>
        <div className="admin-editor__grid">
          <Field
            id="proj-stack"
            label="Tech stack *"
            error={errors.stack}
            hint={errors.stack ? undefined : 'Pisahkan dengan koma. Contoh: React, Node.js, PostgreSQL'}
            full
          >
            <input
              id="proj-stack"
              type="text"
              value={form.stack}
              onChange={(event) => updateField('stack', event.target.value)}
              placeholder="React, TypeScript, Node.js, SQLite"
              {...fieldA11y('proj-stack', errors.stack, 'Pisahkan dengan koma.')}
            />
          </Field>

          <Field
            id="proj-features"
            label="Fitur utama *"
            error={errors.features}
            hint={errors.features ? undefined : 'Satu fitur per baris (maks. 12 fitur).'}
            full
          >
            <textarea
              id="proj-features"
              rows={4}
              value={form.features}
              onChange={(event) => updateField('features', event.target.value)}
              placeholder={'Checkout satu halaman\nDashboard admin terintegrasi\nAnalitik penjualan realtime'}
              {...fieldA11y('proj-features', errors.features, 'Satu fitur per baris.')}
            />
          </Field>

          <Field
            id="proj-metrics"
            label="Metrik hasil *"
            error={errors.metrics}
            hint={errors.metrics ? undefined : 'Satu metrik per baris: nilai | label. Contoh: +38% | Conversion rate'}
            full
          >
            <textarea
              id="proj-metrics"
              rows={3}
              value={form.metrics}
              onChange={(event) => updateField('metrics', event.target.value)}
              placeholder={'+38% | Conversion rate\n0.9s | LCP'}
              {...fieldA11y('proj-metrics', errors.metrics, 'Satu metrik per baris: nilai | label.')}
            />
          </Field>
        </div>
      </div>

      <div className="admin-editor__section">
        <span className="admin-editor__legend">04 — Tautan & status</span>
        <div className="admin-editor__grid">
          <Field id="proj-live" label="URL live site" error={errors.liveUrl}>
            <input
              id="proj-live"
              type="url"
              value={form.liveUrl}
              onChange={(event) => updateField('liveUrl', event.target.value)}
              maxLength={500}
              placeholder="https://contoh.com"
              inputMode="url"
              {...fieldA11y('proj-live', errors.liveUrl)}
            />
          </Field>

          <Field id="proj-repo" label="URL source code" error={errors.repoUrl}>
            <input
              id="proj-repo"
              type="url"
              value={form.repoUrl}
              onChange={(event) => updateField('repoUrl', event.target.value)}
              maxLength={500}
              placeholder="https://github.com/..."
              inputMode="url"
              {...fieldA11y('proj-repo', errors.repoUrl)}
            />
          </Field>

          <label className="admin-check">
            <input
              type="checkbox"
              checked={form.published}
              onChange={(event) => updateField('published', event.target.checked)}
            />
            <span className="admin-check__box" aria-hidden="true">
              <Check size={12} strokeWidth={3} />
            </span>
            <span className="admin-check__copy">
              <b>Publikasikan proyek</b>
              <small>Jika dimatikan, proyek disimpan sebagai draft dan tidak tampil di situs publik.</small>
            </span>
          </label>

          <label className="admin-check">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(event) => updateField('featured', event.target.checked)}
            />
            <span className="admin-check__box" aria-hidden="true">
              <Check size={12} strokeWidth={3} />
            </span>
            <span className="admin-check__copy">
              <b>Tampilkan sebagai kartu unggulan</b>
              <small>Kartu proyek memakai layout featured (lebar penuh) di bagian Work.</small>
            </span>
          </label>
        </div>
      </div>

      <footer className="admin-editor__foot">
        <span className="admin-editor__hint">* wajib diisi</span>
        <div className="admin-editor__actions">
          <button
            type="button"
            className="admin-btn admin-btn--ghost"
            onClick={onCancel}
            disabled={saving}
          >
            Batal
          </button>
          <button type="submit" className="admin-btn admin-btn--primary" disabled={saving}>
            {saving ? (
              <>
                <LoaderCircle size={15} className="spin" />
                Menyimpan…
              </>
            ) : (
              <>
                <Save size={15} />
                {project ? 'Simpan perubahan' : 'Buat proyek'}
              </>
            )}
          </button>
        </div>
      </footer>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Availability settings form
// ---------------------------------------------------------------------------

interface AvailabilityFormProps {
  initial: Availability;
  onSaved: (availability: Availability) => void;
  onUnauthorized: () => void;
}

function AvailabilityForm({ initial, onSaved, onUnauthorized }: AvailabilityFormProps) {
  const [open, setOpen] = useState(initial.open);
  const [label, setLabel] = useState(initial.label);
  const [closedLabel, setClosedLabel] = useState(initial.closedLabel);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setOpen(initial.open);
    setLabel(initial.label);
    setClosedLabel(initial.closedLabel);
  }, [initial.open, initial.label, initial.closedLabel]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const nextErrors: Record<string, string> = {};
    if (label.trim().length < 3) nextErrors.label = 'Label ketersediaan minimal 3 karakter.';
    if (closedLabel.trim().length < 3) nextErrors.closedLabel = 'Label saat tutup minimal 3 karakter.';
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError('Periksa kembali pengaturan ketersediaan.');
      return;
    }

    setSaving(true);
    setFormError(null);
    setErrors({});
    try {
      const response = await api.adminUpdateSettings({
        open,
        label: label.trim(),
        closedLabel: closedLabel.trim(),
      });
      onSaved(response.availability);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        onUnauthorized();
        return;
      }
      if (error instanceof ApiError && error.fields) {
        setErrors(error.fields);
      }
      setFormError(error instanceof Error ? error.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  const previewText = open ? label.trim() || initial.label : closedLabel.trim() || initial.closedLabel;

  return (
    <form className="admin-settings" onSubmit={handleSubmit} noValidate>
      <div className="admin-settings__grid">
        <label className="admin-switch">
          <span className="admin-switch__copy">
            <b>Terbuka untuk proyek baru</b>
            <small>
              Aktifkan saat Anda menerima proyek. Nonaktifkan untuk menampilkan label tutup di
              seluruh situs.
            </small>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={open}
            onChange={(event) => setOpen(event.target.checked)}
          />
          <span className="admin-switch__track" aria-hidden="true">
            <span className="admin-switch__thumb" />
          </span>
        </label>

        <div className="admin-settings__fields">
          <Field
            id="availability-label"
            label="Label saat terbuka"
            error={errors.label || errors.open}
            hint={errors.label ? undefined : 'Tampil di hero, navbar, footer, kontak, dan studi kasus.'}
          >
            <input
              id="availability-label"
              type="text"
              value={label}
              onChange={(event) => {
                setLabel(event.target.value);
                setErrors((current) => ({ ...current, label: '', open: '' }));
              }}
              maxLength={120}
              placeholder={DEFAULT_AVAILABILITY.label}
              {...fieldA11y('availability-label', errors.label || errors.open, 'Tampil di beberapa bagian situs.')}
            />
          </Field>

          <Field
            id="availability-closed"
            label="Label saat tidak menerima proyek"
            error={errors.closedLabel}
            hint={errors.closedLabel ? undefined : 'Ditampilkan ketika toggle di atas dimatikan.'}
          >
            <input
              id="availability-closed"
              type="text"
              value={closedLabel}
              onChange={(event) => {
                setClosedLabel(event.target.value);
                setErrors((current) => ({ ...current, closedLabel: '' }));
              }}
              maxLength={120}
              placeholder={DEFAULT_AVAILABILITY.closedLabel}
              {...fieldA11y('availability-closed', errors.closedLabel, 'Ditampilkan ketika status tutup.')}
            />
          </Field>
        </div>

        <div className="admin-settings__preview" aria-live="polite">
          <span className="admin__eyebrow">Pratinjau status publik</span>
          <div className={`settings-preview ${open ? '' : 'is-closed'}`}>
            <i className={`pulse-dot ${open ? '' : 'pulse-dot--off'}`} aria-hidden="true" />
            <b>{open ? 'Open for projects' : 'Not accepting projects'}</b>
            <span>{previewText}</span>
          </div>
          <p>
            Perubahan berlaku untuk pengunjung berikutnya. Halaman yang sudah terbuka akan
            memakai status baru setelah dimuat ulang atau berpindah halaman.
          </p>
        </div>
      </div>

      {formError && (
        <div className="admin__alert" role="alert">
          <span>!</span>
          {formError}
        </div>
      )}

      <div className="admin-settings__actions">
        <button
          type="button"
          className="admin-btn admin-btn--ghost"
          onClick={() => {
            setOpen(initial.open);
            setLabel(initial.label);
            setClosedLabel(initial.closedLabel);
            setErrors({});
            setFormError(null);
          }}
          disabled={saving || (open === initial.open && label === initial.label && closedLabel === initial.closedLabel)}
        >
          Reset
        </button>
        <button type="submit" className="admin-btn admin-btn--primary" disabled={saving}>
          {saving ? (
            <>
              <LoaderCircle size={15} className="spin" />
              Menyimpan…
            </>
          ) : (
            <>
              <Save size={15} />
              Simpan pengaturan
            </>
          )}
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Admin dashboard
// ---------------------------------------------------------------------------

export function Admin() {
  const [checking, setChecking] = useState(true);
  const [authed, setAuthed] = useState(false);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [siteAvailability, setSiteAvailability] = useState<Availability>(DEFAULT_AVAILABILITY);

  const [keyInput, setKeyInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);

  const [tab, setTab] = useState<Tab>('inbox');
  const [dataError, setDataError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [busyMessageId, setBusyMessageId] = useState<number | null>(null);

  const [projects, setProjects] = useState<Project[]>([]);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const projectsLoadedRef = useRef(false);
  const projectsInFlightRef = useRef(false);

  const [editing, setEditing] = useState<{ mode: 'new' } | { mode: 'edit'; project: Project } | null>(
    null,
  );
  const [busyProjectId, setBusyProjectId] = useState<number | null>(null);

  // Initial session check: cookie is sent automatically, no key is ever read from storage.
  useEffect(() => {
    document.title = 'Admin — D4NN®';
    let cancelled = false;

    Promise.allSettled([api.getSite(), api.adminOverview()]).then(([siteResult, overviewResult]) => {
      if (cancelled) return;
      if (siteResult.status === 'fulfilled') {
        setSiteAvailability(siteResult.value.availability);
      }
      if (overviewResult.status === 'fulfilled') {
        setOverview(overviewResult.value);
        setAuthed(true);
      } else {
        const reason = overviewResult.reason;
        if (!(reason instanceof ApiError && reason.status === 401)) {
          setLoginError(
            reason instanceof Error ? reason.message : 'Tidak dapat memeriksa sesi admin.',
          );
        }
      }
      setChecking(false);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-dismiss success notices.
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const expireSession = (message = SESSION_EXPIRED_MESSAGE) => {
    setAuthed(false);
    setOverview(null);
    setProjects([]);
    setProjectsLoaded(false);
    projectsLoadedRef.current = false;
    projectsInFlightRef.current = false;
    setEditing(null);
    setFilter('all');
    setDataError(null);
    setNotice(null);
    setRefreshing(false);
    setLoginError(message);
  };

  const handleFailure = (error: unknown, fallback: string) => {
    if (error instanceof ApiError && error.status === 401) {
      expireSession();
      return;
    }
    setDataError(error instanceof Error ? error.message : fallback);
  };

  const notify = (message: string) => {
    setNotice(message);
    setDataError(null);
  };

  const fetchProjects = async ({ silent = false }: { silent?: boolean } = {}) => {
    if (projectsInFlightRef.current) return;
    projectsInFlightRef.current = true;
    if (!silent) setProjectsLoading(true);
    try {
      const response = await api.adminProjects();
      setProjects(sortByOrder(response.projects));
    } catch (error) {
      handleFailure(error, 'Gagal memuat daftar proyek.');
    } finally {
      projectsInFlightRef.current = false;
      projectsLoadedRef.current = true;
      setProjectsLoaded(true);
      setProjectsLoading(false);
    }
  };

  const refreshOverview = async () => {
    try {
      const data = await api.adminOverview();
      setOverview(data);
    } catch (error) {
      handleFailure(error, 'Gagal memuat ringkasan.');
    }
  };

  // Lazy-load the project list the first time the Projects tab is opened.
  useEffect(() => {
    if (!authed || tab !== 'projects' || projectsLoadedRef.current) return;
    void fetchProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authed, tab]);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const key = keyInput.trim();
    if (!key) {
      setLoginError('Masukkan kunci admin terlebih dahulu.');
      return;
    }

    setLoginBusy(true);
    setLoginError(null);
    try {
      await api.adminLogin(key);
      const [data, site] = await Promise.all([api.adminOverview(), api.getSite()]);
      setOverview(data);
      setSiteAvailability(site.availability);
      setAuthed(true);
      setTab('inbox');
      setFilter('all');
      setKeyInput('');
      setDataError(null);
    } catch (error) {
      setLoginError(
        error instanceof ApiError && error.status === 401
          ? 'Kunci admin salah. Periksa kembali lalu coba lagi.'
          : error instanceof Error
            ? error.message
            : 'Gagal masuk. Coba lagi.',
      );
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.adminLogout();
    } catch {
      /* cookie may already be gone — clear the UI state regardless */
    }
    expireSession('');
    setTab('inbox');
  };

  const refreshAll = async () => {
    if (refreshing) return;
    setRefreshing(true);
    setDataError(null);
    try {
      const [data, projectData] = await Promise.all([
        api.adminOverview(),
        projectsLoadedRef.current ? api.adminProjects() : Promise.resolve(null),
      ]);
      setOverview(data);
      if (projectData) setProjects(sortByOrder(projectData.projects));
    } catch (error) {
      handleFailure(error, 'Gagal memuat data terbaru.');
    } finally {
      setRefreshing(false);
    }
  };

  // --- Inbox actions -------------------------------------------------------

  const toggleMessageStatus = async (message: AdminMessage) => {
    if (busyMessageId !== null) return;
    const nextStatus = message.status === 'unread' ? 'read' : 'unread';
    setBusyMessageId(message.id);
    setDataError(null);
    try {
      const response = await api.updateMessage(message.id, nextStatus);
      setOverview((current) => {
        if (!current) return current;
        const messages = current.messages.map((item) =>
          item.id === message.id ? response.message : item,
        );
        const unread = messages.filter((item) => item.status === 'unread').length;
        return {
          ...current,
          messages,
          stats: { ...current.stats, unread },
        };
      });
    } catch (error) {
      handleFailure(error, 'Gagal memperbarui status pesan.');
    } finally {
      setBusyMessageId(null);
    }
  };

  const removeMessage = async (message: AdminMessage) => {
    if (busyMessageId !== null) return;
    const confirmed = window.confirm(
      `Hapus pesan dari ${message.name}? Tindakan ini tidak bisa dibatalkan.`,
    );
    if (!confirmed) return;

    setBusyMessageId(message.id);
    setDataError(null);
    try {
      await api.deleteMessage(message.id);
      setOverview((current) => {
        if (!current) return current;
        const messages = current.messages.filter((item) => item.id !== message.id);
        const unread = messages.filter((item) => item.status === 'unread').length;
        return {
          ...current,
          messages,
          stats: { ...current.stats, messages: messages.length, unread },
        };
      });
      notify('Pesan dihapus.');
    } catch (error) {
      handleFailure(error, 'Gagal menghapus pesan.');
    } finally {
      setBusyMessageId(null);
    }
  };

  // --- Project actions -----------------------------------------------------

  const handleProjectSaved = (saved: Project, mode: 'new' | 'edit') => {
    setEditing(null);
    notify(
      mode === 'new'
        ? `Proyek "${saved.title}" berhasil dibuat.`
        : `Perubahan pada "${saved.title}" tersimpan.`,
    );
    void fetchProjects({ silent: true });
    void refreshOverview();
  };

  const removeProject = async (project: Project) => {
    if (busyProjectId !== null) return;
    const confirmed = window.confirm(
      `Hapus proyek "${project.title}"? Proyek beserta like-nya akan hilang permanen.`,
    );
    if (!confirmed) return;

    setBusyProjectId(project.id);
    setDataError(null);
    try {
      await api.adminDeleteProject(project.id);
      setProjects((current) => current.filter((item) => item.id !== project.id));
      if (editing && editing.mode === 'edit' && editing.project.id === project.id) {
        setEditing(null);
      }
      notify(`Proyek "${project.title}" dihapus.`);
      void fetchProjects({ silent: true });
      void refreshOverview();
    } catch (error) {
      handleFailure(error, 'Gagal menghapus proyek.');
    } finally {
      setBusyProjectId(null);
    }
  };

  const moveProject = async (index: number, direction: -1 | 1) => {
    if (busyProjectId !== null) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= projects.length) return;

    const previous = projects;
    const next = [...projects];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    setProjects(next);
    setBusyProjectId(moved.id);
    setDataError(null);

    try {
      const response = await api.adminReorderProjects(next.map((project) => project.id));
      setProjects(sortByOrder(response.projects));
    } catch (error) {
      setProjects(previous);
      handleFailure(error, 'Gagal menyimpan urutan proyek.');
    } finally {
      setBusyProjectId(null);
    }
  };

  // --- Settings actions ----------------------------------------------------

  const handleAvailabilitySaved = (availability: Availability) => {
    setSiteAvailability(availability);
    notify('Pengaturan ketersediaan disimpan.');
  };

  // --- Tab keyboard navigation --------------------------------------------

  const handleTabKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const handled = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!handled.includes(event.key)) return;
    event.preventDefault();
    const buttons = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
    );
    const currentIndex = buttons.findIndex((button) => button.getAttribute('aria-selected') === 'true');
    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % buttons.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + buttons.length) % buttons.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = buttons.length - 1;
    const nextTab = TABS[nextIndex];
    if (!nextTab) return;
    setTab(nextTab.id);
    buttons[nextIndex]?.focus();
  };

  // -------------------------------------------------------------------------
  // Render states
  // -------------------------------------------------------------------------

  if (checking) {
    return (
      <div className="admin admin--center">
        <div className="admin-loader" role="status" aria-live="polite">
          <span className="admin-spinner" aria-hidden="true" />
          <p>Memeriksa sesi…</p>
        </div>
      </div>
    );
  }

  if (!authed || !overview) {
    return (
      <div className="admin admin--login">
        <a href="/" className="admin__back">
          <ArrowLeft size={15} strokeWidth={1.75} />
          Kembali ke situs
        </a>

        <main className="admin-login">
          <div className="admin-login__brand">
            D4NN<span>®</span>
            <i>/ ADMIN</i>
          </div>
          <span className="admin-login__eyebrow">Control room</span>
          <h1>
            Masuk ke <em>dashboard.</em>
          </h1>
          <p className="admin-login__lead">
            Kelola proyek, baca pesan masuk, dan atur status ketersediaan portofolio dari satu
            tempat.
          </p>

          <form className="admin-login__form" onSubmit={handleLogin}>
            <label htmlFor="admin-key">Kunci admin</label>
            <div className="admin-login__input-wrap">
              <Lock size={16} strokeWidth={1.75} aria-hidden="true" />
              <input
                id="admin-key"
                name="admin-key"
                type="password"
                placeholder="Masukkan kunci admin"
                value={keyInput}
                onChange={(event) => {
                  setKeyInput(event.target.value);
                  if (loginError) setLoginError(null);
                }}
                autoComplete="current-password"
                autoFocus
              />
            </div>
            {loginError && (
              <p className="admin-login__error" role="alert">
                {loginError}
              </p>
            )}
            <button type="submit" className="admin-btn admin-btn--primary" disabled={loginBusy}>
              {loginBusy ? (
                <>
                  <LoaderCircle size={16} className="spin" />
                  Memeriksa…
                </>
              ) : (
                <>
                  Masuk
                  <ArrowUpRight size={16} strokeWidth={2} />
                </>
              )}
            </button>
          </form>

          <p className="admin-login__hint">
            Akses terbatas. Kunci admin diatur lewat environment variable <code>ADMIN_KEY</code> di
            server. Sesi masuk disimpan di cookie <code>HttpOnly</code> dan tidak pernah dibaca
            oleh JavaScript.
          </p>
        </main>

        <p className="admin-login__foot">© {new Date().getFullYear()} D4NN — Admin panel</p>
      </div>
    );
  }

  const unreadCount = overview.stats.unread;
  const visibleMessages = overview.messages.filter(
    (message) => filter === 'all' || message.status === 'unread',
  );
  const maxLikes = Math.max(1, ...overview.projects.map((project) => project.likes));
  const publishedCount = projects.filter((project) => project.published).length;
  const draftCount = projects.length - publishedCount;

  return (
    <div className="admin">
      <header className="admin__bar">
        <a href="/" className="admin__brand">
          D4NN<span>®</span>
          <i>/ ADMIN</i>
        </a>
        <div className="admin__bar-actions">
          <span className="admin__live">
            <i className="pulse-dot" aria-hidden="true" />
            Live database
          </span>
          <button
            type="button"
            className="admin-btn admin-btn--ghost"
            onClick={refreshAll}
            disabled={refreshing}
          >
            <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
            Refresh
          </button>
          <button type="button" className="admin-btn admin-btn--ghost" onClick={handleLogout}>
            <LogOut size={15} />
            Keluar
          </button>
        </div>
      </header>

      <main className="admin__main">
        <div className="admin__heading">
          <div>
            <span className="admin__eyebrow">Control room</span>
            <h1>
              Selamat datang, <em>D4NN.</em>
            </h1>
          </div>
          <p>
            Semua data dibaca langsung dari database SQLite melalui API Express. Perubahan di
            sini langsung tampil di situs publik.
          </p>
        </div>

        {dataError && (
          <div className="admin__alert" role="alert">
            <span>!</span>
            {dataError}
          </div>
        )}

        {notice && (
          <div className="admin__notice" role="status">
            <Check size={15} strokeWidth={2.5} aria-hidden="true" />
            {notice}
          </div>
        )}

        <section className="admin__stats" aria-label="Statistik portofolio">
          <article className="admin-stat">
            <span className="admin-stat__icon">
              <Eye size={18} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="admin-stat__label">Total kunjungan</span>
            <b>{formatNumber(overview.stats.visits)}</b>
            <small>Bertambah setiap pengunjung baru</small>
          </article>
          <article className="admin-stat">
            <span className="admin-stat__icon">
              <Mail size={18} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="admin-stat__label">Total pesan</span>
            <b>{formatNumber(overview.stats.messages)}</b>
            <small>Tersimpan di tabel messages</small>
          </article>
          <article className={`admin-stat ${unreadCount > 0 ? 'admin-stat--highlight' : ''}`}>
            <span className="admin-stat__icon">
              <Inbox size={18} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="admin-stat__label">Belum dibaca</span>
            <b>{formatNumber(unreadCount)}</b>
            <small>{unreadCount > 0 ? 'Menunggu balasan Anda' : 'Semua pesan sudah dibaca'}</small>
          </article>
          <article className="admin-stat">
            <span className="admin-stat__icon">
              <Heart size={18} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="admin-stat__label">Proyek terbit</span>
            <b>
              {formatNumber(overview.stats.publishedProjects)}
              <span className="admin-stat__divider">/</span>
              {formatNumber(overview.stats.totalProjects)}
            </b>
            <small>
              {overview.stats.draftProjects > 0
                ? `${overview.stats.draftProjects} draft tersembunyi · ${formatNumber(overview.stats.likes)} total like`
                : `Semua proyek terbit · ${formatNumber(overview.stats.likes)} total like`}
            </small>
          </article>
        </section>

        <div className="admin-nav-wrap">
          <div
            className="admin-nav"
            role="tablist"
            aria-label="Bagian admin"
            onKeyDown={handleTabKeyDown}
          >
            {TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              const badge =
                item.id === 'inbox'
                  ? unreadCount
                  : item.id === 'projects'
                    ? overview.stats.totalProjects
                    : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`admin-tab-${item.id}`}
                  aria-selected={active}
                  aria-controls={`admin-panel-${item.id}`}
                  tabIndex={active ? 0 : -1}
                  className={`admin-nav__tab ${active ? 'is-active' : ''}`}
                  onClick={() => setTab(item.id)}
                >
                  <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>{item.label}</span>
                  {badge > 0 && <sup>{badge}</sup>}
                </button>
              );
            })}
          </div>
        </div>

        {tab === 'inbox' && (
          <div
            className="admin__grid"
            role="tabpanel"
            id="admin-panel-inbox"
            aria-labelledby="admin-tab-inbox"
          >
            <section className="admin-panel admin-panel--messages">
              <div className="admin-panel__head">
                <div>
                  <span className="admin__eyebrow">Inbox</span>
                  <h2>
                    Pesan masuk <sup>{overview.messages.length}</sup>
                  </h2>
                </div>
                <div className="admin-tabs" role="group" aria-label="Filter pesan">
                  <button
                    type="button"
                    className={filter === 'all' ? 'is-active' : ''}
                    aria-pressed={filter === 'all'}
                    onClick={() => setFilter('all')}
                  >
                    Semua ({overview.messages.length})
                  </button>
                  <button
                    type="button"
                    className={filter === 'unread' ? 'is-active' : ''}
                    aria-pressed={filter === 'unread'}
                    onClick={() => setFilter('unread')}
                  >
                    Belum dibaca ({unreadCount})
                  </button>
                </div>
              </div>

              {visibleMessages.length === 0 ? (
                <div className="admin-empty">
                  <Inbox size={30} strokeWidth={1.25} aria-hidden="true" />
                  <h3>
                    {filter === 'unread' ? 'Tidak ada pesan belum dibaca.' : 'Belum ada pesan masuk.'}
                  </h3>
                  <p>
                    Pesan dari formulir kontak di halaman utama akan muncul di sini secara
                    otomatis.
                  </p>
                </div>
              ) : (
                <ul className="admin-messages">
                  {visibleMessages.map((message) => {
                    const busy = busyMessageId === message.id;
                    return (
                      <li
                        key={message.id}
                        className={`admin-message ${message.status === 'unread' ? 'is-unread' : ''}`}
                      >
                        <div className="admin-message__head">
                          <span className="admin-message__avatar" aria-hidden="true">
                            {message.name.trim().charAt(0).toUpperCase() || '?'}
                          </span>
                          <div className="admin-message__who">
                            <b>{message.name}</b>
                            <a href={`mailto:${message.email}`}>{message.email}</a>
                          </div>
                          <span
                            className={`admin-message__status ${
                              message.status === 'unread' ? '' : 'is-read'
                            }`}
                          >
                            {message.status === 'unread' ? 'Baru' : 'Dibaca'}
                          </span>
                          <time dateTime={message.createdAt}>{formatDate(message.createdAt)}</time>
                        </div>

                        <div className="admin-message__tags">
                          <span>{message.projectType}</span>
                          <span>{message.budget}</span>
                          {message.company && <span>{message.company}</span>}
                        </div>

                        <p className="admin-message__text">{message.message}</p>

                        <div className="admin-message__actions">
                          <button
                            type="button"
                            className="admin-btn admin-btn--small"
                            onClick={() => toggleMessageStatus(message)}
                            disabled={busy}
                          >
                            {busy ? (
                              <LoaderCircle size={14} className="spin" />
                            ) : message.status === 'unread' ? (
                              <Check size={14} />
                            ) : (
                              <Eye size={14} />
                            )}
                            {message.status === 'unread' ? 'Tandai dibaca' : 'Tandai belum dibaca'}
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn--small admin-btn--danger"
                            onClick={() => removeMessage(message)}
                            disabled={busy}
                          >
                            <Trash2 size={14} />
                            Hapus
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <aside className="admin-panel admin-panel--side">
              <div className="admin-panel__head">
                <div>
                  <span className="admin__eyebrow">Projects</span>
                  <h2>Like per proyek</h2>
                </div>
              </div>

              <ol className="admin-likes">
                {overview.projects.map((project, index) => (
                  <li key={project.slug}>
                    <span>{String(index + 1).padStart(2, '0')}</span>
                    <div>
                      <b>
                        {project.title}
                        {!project.published && <em className="admin-likes__draft">draft</em>}
                      </b>
                      <i>
                        <em
                          style={{
                            width: `${Math.max(8, Math.round((project.likes / maxLikes) * 100))}%`,
                          }}
                        />
                      </i>
                    </div>
                    <strong>{formatNumber(project.likes)}</strong>
                  </li>
                ))}
              </ol>

              <div className="admin-panel__meta">
                <div>
                  <span>Database</span>
                  <code>{overview.meta.database}</code>
                </div>
                <div>
                  <span>Diperbarui</span>
                  <b>{formatDate(overview.meta.timestamp)}</b>
                </div>
              </div>
            </aside>
          </div>
        )}

        {tab === 'projects' && (
          <section
            className="admin-panel admin-panel--projects"
            role="tabpanel"
            id="admin-panel-projects"
            aria-labelledby="admin-tab-projects"
          >
            <div className="admin-panel__head">
              <div>
                <span className="admin__eyebrow">Projects</span>
                <h2>
                  Kelola proyek <sup>{projects.length}</sup>
                </h2>
                <p className="admin-panel__sub">
                  {publishedCount} terbit · {draftCount} draft · urutan di sini sama dengan urutan
                  tampil di situs publik.
                </p>
              </div>
              <div className="admin-panel__actions">
                <button
                  type="button"
                  className="admin-btn admin-btn--ghost admin-btn--small"
                  onClick={() => {
                    setDataError(null);
                    void fetchProjects();
                  }}
                  disabled={projectsLoading || busyProjectId !== null}
                >
                  <RefreshCw size={14} className={projectsLoading ? 'spin' : ''} />
                  Muat ulang
                </button>
                <button
                  type="button"
                  className="admin-btn admin-btn--primary admin-btn--small"
                  onClick={() => {
                    setDataError(null);
                    setEditing({ mode: 'new' });
                  }}
                  disabled={busyProjectId !== null}
                >
                  <Plus size={14} />
                  Proyek baru
                </button>
              </div>
            </div>

            {editing && (
              <ProjectEditor
                key={editing.mode === 'edit' ? `edit-${editing.project.id}` : 'new'}
                project={editing.mode === 'edit' ? editing.project : null}
                onCancel={() => setEditing(null)}
                onSaved={handleProjectSaved}
                onUnauthorized={() => expireSession()}
              />
            )}

            {!projectsLoaded && projectsLoading && (
              <div className="admin-empty" role="status" aria-live="polite">
                <LoaderCircle size={26} className="spin" aria-hidden="true" />
                <h3>Memuat daftar proyek…</h3>
              </div>
            )}

            {projectsLoaded && projects.length === 0 && (
              <div className="admin-empty">
                <FolderKanban size={30} strokeWidth={1.25} aria-hidden="true" />
                <h3>Belum ada proyek.</h3>
                <p>
                  Mulai dengan menambahkan proyek pertama, atau tekan Muat ulang jika baru saja
                  menghapus semuanya.
                </p>
                <button
                  type="button"
                  className="admin-btn admin-btn--primary admin-btn--small"
                  onClick={() => setEditing({ mode: 'new' })}
                >
                  <Plus size={14} />
                  Tambah proyek pertama
                </button>
              </div>
            )}

            {projects.length > 0 && (
              <ul className="admin-projects">
                {projects.map((project, index) => {
                  const busy = busyProjectId === project.id;
                  return (
                    <li
                      key={project.id}
                      className={`admin-project ${project.published ? '' : 'is-draft'}`}
                    >
                      <div className="admin-project__order">
                        <span className="admin-project__index">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <div className="admin-project__move">
                          <button
                            type="button"
                            className="admin-iconbtn admin-iconbtn--small"
                            aria-label={`Naikkan urutan ${project.title}`}
                            title="Naikkan"
                            disabled={index === 0 || busyProjectId !== null}
                            onClick={() => moveProject(index, -1)}
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            className="admin-iconbtn admin-iconbtn--small"
                            aria-label={`Turunkan urutan ${project.title}`}
                            title="Turunkan"
                            disabled={index === projects.length - 1 || busyProjectId !== null}
                            onClick={() => moveProject(index, 1)}
                          >
                            <ArrowDown size={13} />
                          </button>
                        </div>
                      </div>

                      <div className="admin-project__info">
                        <div className="admin-project__title-row">
                          <b>{project.title}</b>
                          <span
                            className={`admin-pill ${project.published ? 'is-published' : 'is-draft'}`}
                          >
                            {project.published ? 'Terbit' : 'Draft'}
                          </span>
                          {project.featured && <span className="admin-pill is-featured">Featured</span>}
                        </div>
                        <span className="admin-project__slug">/work/{project.slug}</span>
                        <div className="admin-project__meta">
                          <span>{project.category}</span>
                          <span>{project.year}</span>
                          <span className="admin-project__likes">
                            <Heart size={12} strokeWidth={1.75} aria-hidden="true" />
                            {formatNumber(project.likes)}
                          </span>
                        </div>
                      </div>

                      <div className="admin-project__actions">
                        {project.published && (
                          <a
                            href={`/work/${project.slug}`}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="admin-iconbtn"
                            aria-label={`Buka halaman studi kasus ${project.title} di tab baru`}
                            title="Lihat halaman"
                          >
                            <ArrowUpRight size={15} />
                          </a>
                        )}
                        <button
                          type="button"
                          className="admin-btn admin-btn--small admin-btn--ghost"
                          onClick={() => {
                            setDataError(null);
                            setEditing({ mode: 'edit', project });
                          }}
                          disabled={busy || busyProjectId !== null}
                        >
                          <Pencil size={13} />
                          Edit
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn--small admin-btn--danger"
                          onClick={() => removeProject(project)}
                          disabled={busy || busyProjectId !== null}
                        >
                          {busy ? (
                            <LoaderCircle size={13} className="spin" />
                          ) : (
                            <Trash2 size={13} />
                          )}
                          Hapus
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {tab === 'settings' && (
          <section
            className="admin-panel admin-panel--settings"
            role="tabpanel"
            id="admin-panel-settings"
            aria-labelledby="admin-tab-settings"
          >
            <div className="admin-panel__head">
              <div>
                <span className="admin__eyebrow">Settings</span>
                <h2>Ketersediaan publik</h2>
                <p className="admin-panel__sub">
                  Status ini tampil di hero, navbar, footer, halaman kontak, dan halaman studi
                  kasus. Tersimpan di database bersama konten lain.
                </p>
              </div>
            </div>
            <AvailabilityForm
              initial={siteAvailability}
              onSaved={handleAvailabilitySaved}
              onUnauthorized={() => expireSession()}
            />
          </section>
        )}

        <p className="admin__foot">
          {SITE.name}® Admin — sesi aman berbasis cookie · data tersimpan lokal di server
        </p>
      </main>
    </div>
  );
}
