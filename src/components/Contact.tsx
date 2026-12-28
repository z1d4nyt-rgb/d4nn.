import {
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  Download,
  LoaderCircle,
  RefreshCw,
} from 'lucide-react';
import { ApiError, api } from '../lib/api';
import { useLocalTime } from '../hooks/useLocalTime';
import { BUDGETS, CV_URL, PROJECT_TYPES, SITE } from '../lib/site';
import type { Availability } from '../types';

type FieldName = 'name' | 'email' | 'projectType' | 'budget' | 'message';
type FormField = FieldName | 'website';
type FormErrors = Partial<Record<FieldName | 'form', string>>;

interface FormValues {
  name: string;
  email: string;
  projectType: string;
  budget: string;
  message: string;
  website: string;
}

const EMPTY_VALUES: FormValues = {
  name: '',
  email: '',
  projectType: '',
  budget: '',
  message: '',
  website: '',
};

const FIELD_ORDER: FieldName[] = ['name', 'email', 'projectType', 'budget', 'message'];

function validate(values: FormValues): FormErrors {
  const errors: FormErrors = {};
  if (values.name.trim().length < 2) errors.name = 'Nama minimal 2 karakter.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email.trim())) {
    errors.email = 'Masukkan alamat email yang valid.';
  }
  if (!values.projectType) errors.projectType = 'Pilih jenis proyek.';
  if (!values.budget) errors.budget = 'Pilih kisaran budget.';
  if (values.message.trim().length < 10) {
    errors.message = 'Ceritakan proyek Anda minimal 10 karakter.';
  }
  return errors;
}

interface ContactProps {
  availability: Availability;
}

export function Contact({ availability }: ContactProps) {
  const [values, setValues] = useState<FormValues>(EMPTY_VALUES);
  const [errors, setErrors] = useState<FormErrors>({});
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success'>('idle');
  const [sentName, setSentName] = useState('');
  const [sentEmail, setSentEmail] = useState('');
  const localTime = useLocalTime('Asia/Jakarta');

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const projectTypeRef = useRef<HTMLSelectElement>(null);
  const budgetRef = useRef<HTMLSelectElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);

  const focusField = (field: FieldName) => {
    if (field === 'name') nameRef.current?.focus();
    else if (field === 'email') emailRef.current?.focus();
    else if (field === 'projectType') projectTypeRef.current?.focus();
    else if (field === 'budget') budgetRef.current?.focus();
    else messageRef.current?.focus();
  };

  const handleChange =
    (field: FormField) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const value = event.target.value;
      setValues((current) => ({ ...current, [field]: value }));
      if (field !== 'website') {
        setErrors((current) => {
          if (!current[field] && !current.form) return current;
          const next = { ...current };
          delete next[field];
          delete next.form;
          return next;
        });
      }
    };

  const focusFirstError = (nextErrors: FormErrors) => {
    const first = FIELD_ORDER.find((field) => nextErrors[field]);
    if (first) {
      window.requestAnimationFrame(() => focusField(first));
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === 'submitting') return;

    const nextErrors = validate(values);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      focusFirstError(nextErrors);
      return;
    }

    setStatus('submitting');
    setErrors({});

    try {
      await api.sendContact({
        name: values.name.trim(),
        email: values.email.trim(),
        projectType: values.projectType,
        budget: values.budget,
        message: values.message.trim(),
        website: values.website,
      });
      setSentName(values.name.trim().split(/\s+/)[0] || 'there');
      setSentEmail(values.email.trim());
      setStatus('success');
    } catch (error) {
      if (error instanceof ApiError) {
        const fieldErrors = error.fields ?? {};
        const merged: FormErrors = { ...fieldErrors, form: error.message };
        setErrors(merged);
        focusFirstError(merged);
      } else {
        setErrors({
          form: error instanceof Error ? error.message : 'Terjadi kesalahan. Silakan coba lagi.',
        });
      }
      setStatus('idle');
    }
  };

  const resetForm = () => {
    setValues(EMPTY_VALUES);
    setErrors({});
    setStatus('idle');
  };

  return (
    <section id="contact" className="contact">
      <div className="container">
        <div className="contact__top" data-reveal="fade">
          <span>08 / Contact</span>
          <span>(Punya proyek menarik?)</span>
        </div>

        <div className="contact__grid">
          <div className="contact__left" data-reveal>
            <h2 className="contact__title">
              Ada ide besar?
              <br />
              <em>Mari wujudkan.</em>
            </h2>

            <p className="contact__lead">
              Punya proyek, kolaborasi, atau sekadar ingin menyapa? Ceritakan sedikit tentang
              idenya — saya biasanya membalas dalam 1×24 jam.
            </p>

            <a
              href={`mailto:${SITE.email}`}
              className="contact__email"
              data-cursor="hover"
            >
              <span>{SITE.email}</span>
              <ArrowUpRight size={26} strokeWidth={1.5} />
            </a>

            <a
              href={CV_URL}
              download="CV-D4NN.pdf"
              className="contact__cv"
              data-cursor="hover"
            >
              <Download size={15} strokeWidth={1.75} aria-hidden="true" />
              Unduh CV (PDF)
            </a>

            <div className="contact__info">
              <div>
                <span>Lokasi</span>
                <b>Indonesia — Remote Worldwide</b>
              </div>
              <div>
                <span>Waktu lokal</span>
                <b>
                  {localTime} WIB <i>(GMT+7)</i>
                </b>
              </div>
              <div>
                <span>Ketersediaan</span>
                <b className={availability.open ? '' : 'is-closed'}>
                  <i
                    className={`pulse-dot pulse-dot--dark ${availability.open ? '' : 'pulse-dot--off'}`}
                  />
                  {availability.open ? availability.label : availability.closedLabel}
                </b>
              </div>
            </div>

            <div className="contact__socials">
              {SITE.socials.map((social) => {
                const external = social.href.startsWith('http');
                return (
                  <a
                    key={social.label}
                    href={social.href}
                    className="contact__social"
                    data-cursor="hover"
                    {...(external ? { target: '_blank', rel: 'noreferrer noopener' } : {})}
                  >
                    {social.label}
                    <ArrowUpRight size={13} strokeWidth={1.75} />
                  </a>
                );
              })}
            </div>
          </div>

          <div className="contact__right" data-reveal="scale">
            {status === 'success' ? (
              <div className="contact-success" role="status" aria-live="polite">
                <div className="contact-success__icon" aria-hidden="true">
                  <svg viewBox="0 0 64 64">
                    <circle cx="32" cy="32" r="29" />
                    <path d="M19 33.5l9 9 18-20" />
                  </svg>
                </div>
                <span className="contact-success__label">Pesan terkirim</span>
                <h3>
                  Terima kasih, <em>{sentName}.</em>
                </h3>
                <p>
                  Pesan Anda sudah masuk ke inbox saya. Saya akan membalas ke{' '}
                  <strong>{sentEmail}</strong>, biasanya dalam 1×24 jam.
                </p>
                <button
                  type="button"
                  className="btn btn--dark"
                  onClick={resetForm}
                  data-cursor="hover"
                >
                  <RefreshCw size={15} strokeWidth={2} />
                  Kirim pesan lain
                </button>
              </div>
            ) : (
              <form className="contact-form" onSubmit={handleSubmit} noValidate>
                <div className="contact-form__head">
                  <span className="contact-form__eyebrow">Project inquiry</span>
                  <span className="contact-form__step">01 — 05</span>
                </div>

                <div className="contact-form__row">
                  <div className={`field ${errors.name ? 'has-error' : ''}`}>
                    <label htmlFor="contact-name">
                      Nama lengkap <i>*</i>
                    </label>
                    <input
                      ref={nameRef}
                      id="contact-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      placeholder="Nama Anda"
                      value={values.name}
                      onChange={handleChange('name')}
                      maxLength={80}
                      aria-invalid={Boolean(errors.name)}
                      aria-describedby={errors.name ? 'contact-name-error' : undefined}
                    />
                    {errors.name && (
                      <span id="contact-name-error" className="field__error">
                        {errors.name}
                      </span>
                    )}
                  </div>

                  <div className={`field ${errors.email ? 'has-error' : ''}`}>
                    <label htmlFor="contact-email">
                      Email <i>*</i>
                    </label>
                    <input
                      ref={emailRef}
                      id="contact-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder="nama@perusahaan.com"
                      value={values.email}
                      onChange={handleChange('email')}
                      maxLength={160}
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={errors.email ? 'contact-email-error' : undefined}
                    />
                    {errors.email && (
                      <span id="contact-email-error" className="field__error">
                        {errors.email}
                      </span>
                    )}
                  </div>
                </div>

                <div className="contact-form__row">
                  <div className={`field ${errors.projectType ? 'has-error' : ''}`}>
                    <label htmlFor="contact-type">
                      Jenis proyek <i>*</i>
                    </label>
                    <div className="field__select-wrap">
                      <select
                        ref={projectTypeRef}
                        id="contact-type"
                        name="projectType"
                        value={values.projectType}
                        onChange={handleChange('projectType')}
                        className={values.projectType ? '' : 'is-placeholder'}
                        aria-invalid={Boolean(errors.projectType)}
                        aria-describedby={errors.projectType ? 'contact-type-error' : undefined}
                      >
                        <option value="" disabled>
                          Pilih jenis proyek…
                        </option>
                        {PROJECT_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                      <ChevronDown size={17} strokeWidth={1.75} aria-hidden="true" />
                    </div>
                    {errors.projectType && (
                      <span id="contact-type-error" className="field__error">
                        {errors.projectType}
                      </span>
                    )}
                  </div>

                  <div className={`field ${errors.budget ? 'has-error' : ''}`}>
                    <label htmlFor="contact-budget">
                      Kisaran budget <i>*</i>
                    </label>
                    <div className="field__select-wrap">
                      <select
                        ref={budgetRef}
                        id="contact-budget"
                        name="budget"
                        value={values.budget}
                        onChange={handleChange('budget')}
                        className={values.budget ? '' : 'is-placeholder'}
                        aria-invalid={Boolean(errors.budget)}
                        aria-describedby={errors.budget ? 'contact-budget-error' : undefined}
                      >
                        <option value="" disabled>
                          Pilih kisaran budget…
                        </option>
                        {BUDGETS.map((budget) => (
                          <option key={budget} value={budget}>
                            {budget}
                          </option>
                        ))}
                      </select>
                      <ChevronDown size={17} strokeWidth={1.75} aria-hidden="true" />
                    </div>
                    {errors.budget && (
                      <span id="contact-budget-error" className="field__error">
                        {errors.budget}
                      </span>
                    )}
                  </div>
                </div>

                <div className={`field ${errors.message ? 'has-error' : ''}`}>
                  <label htmlFor="contact-message">
                    Ceritakan proyek Anda <i>*</i>
                  </label>
                  <textarea
                    ref={messageRef}
                    id="contact-message"
                    name="message"
                    rows={4}
                    placeholder="Tujuan, target waktu, fitur utama, atau referensi yang Anda suka…"
                    value={values.message}
                    onChange={handleChange('message')}
                    maxLength={2500}
                    aria-invalid={Boolean(errors.message)}
                    aria-describedby={errors.message ? 'contact-message-error' : undefined}
                  />
                  <div className="field__meta">
                    {errors.message ? (
                      <span id="contact-message-error" className="field__error">
                        {errors.message}
                      </span>
                    ) : (
                      <span className="field__hint">Minimal 10 karakter</span>
                    )}
                    <span className="field__counter">{values.message.length} / 2500</span>
                  </div>
                </div>

                <div className="hp-field" aria-hidden="true">
                  <label htmlFor="contact-website">Website</label>
                  <input
                    id="contact-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={values.website}
                    onChange={handleChange('website')}
                  />
                </div>

                {errors.form && (
                  <div className="contact-form__alert" role="alert">
                    <span aria-hidden="true">!</span>
                    {errors.form}
                  </div>
                )}

                <div className="contact-form__foot">
                  <button
                    type="submit"
                    className="contact-form__submit"
                    disabled={status === 'submitting'}
                    data-cursor="hover"
                  >
                    <span>{status === 'submitting' ? 'Mengirim…' : 'Kirim pesan'}</span>
                    {status === 'submitting' ? (
                      <LoaderCircle size={18} className="spin" />
                    ) : (
                      <ArrowUpRight size={18} strokeWidth={2} />
                    )}
                  </button>
                  <span className="contact-form__note">
                    Balasan biasanya dalam 1×24 jam. Tidak ada spam.
                  </span>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
