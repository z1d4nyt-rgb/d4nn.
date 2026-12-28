import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Download,
  ExternalLink,
  Heart,
  LoaderCircle,
  RefreshCw,
} from 'lucide-react';
import { PageChrome } from '../components/PageChrome';
import { ProjectVisual } from '../components/ProjectVisual';
import { ApiError, api } from '../lib/api';
import { hasLikedProject, persistLikedProject } from '../lib/likes';
import { projectMeta, notFoundMeta } from '../lib/meta';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { CV_URL, SITE } from '../lib/site';
import type { Availability, Project } from '../types';

interface CaseStudyPageProps {
  slug: string;
  availability: Availability;
}

const STORY_STEPS = [
  { key: 'challenge', label: '01 — Tantangan', title: 'Titik masalah' },
  { key: 'solution', label: '02 — Solusi', title: 'Pendekatan saya' },
  { key: 'outcome', label: '03 — Hasil', title: 'Dampak nyata' },
] as const;

export default function CaseStudyPage({ slug, availability }: CaseStudyPageProps) {
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [liking, setLiking] = useState(false);
  const [likeError, setLikeError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setNotFound(false);
    setLikeError(null);

    api
      .getProject(slug, controller.signal)
      .then((response) => {
        setProject(response.project);
        setLikeCount(response.project.likes);
        setLiked(hasLikedProject(slug));
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setProject(null);
        setNotFound(err instanceof ApiError && err.status === 404);
        setError(err instanceof Error ? err.message : 'Gagal memuat studi kasus.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [slug, reloadKey]);

  useDocumentMeta(
    project
      ? projectMeta(project)
      : !loading
        ? notFoundMeta(notFound ? 'Proyek tidak ditemukan' : 'Gagal memuat proyek')
        : null,
  );

  const handleLike = async () => {
    if (!project || liked || liking) return;
    setLiking(true);
    setLikeError(null);
    try {
      const response = await api.likeProject(project.slug);
      setLikeCount(response.likes);
      setLiked(true);
      persistLikedProject(project.slug);
    } catch (err) {
      setLikeError(err instanceof Error ? err.message : 'Gagal mengirim like. Coba lagi.');
    } finally {
      setLiking(false);
    }
  };

  return (
    <PageChrome availability={availability}>
      {loading && (
        <div className="case case--loading" role="status" aria-live="polite">
          <div className="container">
            <span className="sr-only">Memuat studi kasus…</span>
            <span className="skeleton case__skeleton-crumb" />
            <span className="skeleton case__skeleton-title" />
            <span className="skeleton case__skeleton-sub" />
            <span className="skeleton case__skeleton-visual" />
          </div>
        </div>
      )}

      {!loading && !project && (
        <section className="case-missing" aria-labelledby="case-missing-title">
          <div className="container case-missing__inner">
            <span className="case-missing__code" aria-hidden="true">
              {notFound ? '404' : '!'}
            </span>
            <span className="case__eyebrow">{notFound ? 'Proyek tidak ditemukan' : 'Koneksi gagal'}</span>
            <h1 id="case-missing-title">
              {notFound ? (
                <>
                  Studi kasus ini <em>tidak tersedia.</em>
                </>
              ) : (
                <>
                  Gagal memuat <em>studi kasus.</em>
                </>
              )}
            </h1>
            <p>
              {notFound
                ? 'Proyek yang Anda cari mungkin sudah dipindahkan, masih berupa draft, atau tautannya keliru.'
                : error || 'Terjadi kendala saat menghubungi server. Coba beberapa saat lagi.'}
            </p>
            <div className="case-missing__actions">
              {!notFound && (
                <button
                  type="button"
                  className="btn btn--solid"
                  onClick={() => setReloadKey((value) => value + 1)}
                  data-cursor="hover"
                >
                  <RefreshCw size={15} strokeWidth={2} />
                  Coba lagi
                </button>
              )}
              <a href="/#work" className="btn btn--ghost" data-cursor="hover">
                <ArrowLeft size={15} strokeWidth={2} />
                Lihat semua karya
              </a>
            </div>
          </div>
        </section>
      )}

      {!loading && project && (
        <article className="case">
          <header className="case__hero">
            <div className="container">
              <nav className="case__crumbs" aria-label="Breadcrumb">
                <a href="/">Beranda</a>
                <span aria-hidden="true">/</span>
                <a href="/#work">Karya</a>
                <span aria-hidden="true">/</span>
                <span aria-current="page">{project.title}</span>
              </nav>

              <div className="case__hero-grid">
                <div className="case__intro">
                  <div className="case__eyebrow case__eyebrow--row">
                    <span>{project.category}</span>
                    <i aria-hidden="true">✦</i>
                    <span>{project.year}</span>
                    <i aria-hidden="true">✦</i>
                    <span>{project.timeline}</span>
                  </div>
                  <h1 className="case__title">{project.title}</h1>
                  <p className="case__sub">{project.subtitle}</p>
                  <p className="case__summary">{project.summary}</p>

                  <div className="case__actions">
                    {project.liveUrl && (
                      <a
                        href={project.liveUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="btn btn--solid"
                        data-cursor="hover"
                      >
                        Kunjungi live site
                        <ArrowUpRight size={16} strokeWidth={2} />
                      </a>
                    )}
                    {project.repoUrl && (
                      <a
                        href={project.repoUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="btn btn--ghost"
                        data-cursor="hover"
                      >
                        <ExternalLink size={15} strokeWidth={1.75} />
                        Source code
                      </a>
                    )}
                    <div className="case__like-wrap">
                      <button
                        type="button"
                        className={`like-btn ${liked ? 'is-liked' : ''}`}
                        onClick={handleLike}
                        disabled={liked || liking}
                        aria-pressed={liked}
                        data-cursor="hover"
                      >
                        {liking ? (
                          <LoaderCircle size={17} className="spin" aria-hidden="true" />
                        ) : (
                          <Heart
                            size={17}
                            fill={liked ? 'currentColor' : 'none'}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          {liked ? 'Proyek disukai' : liking ? 'Mengirim…' : 'Suka proyek ini'}
                        </span>
                        <b>{likeCount}</b>
                      </button>
                      {likeError && (
                        <span className="modal__like-error" role="alert">
                          {likeError}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <figure className="case__visual">
                  <ProjectVisual type={project.visual} />
                  <figcaption className="sr-only">
                    Pratinjau antarmuka {project.title} — {project.subtitle}
                  </figcaption>
                </figure>
              </div>

              <dl className="case__credits">
                <div>
                  <dt>Role</dt>
                  <dd>{project.role}</dd>
                </div>
                <div>
                  <dt>Client</dt>
                  <dd>{project.client}</dd>
                </div>
                <div>
                  <dt>Tahun</dt>
                  <dd>{project.year}</dd>
                </div>
                <div>
                  <dt>Durasi</dt>
                  <dd>{project.timeline}</dd>
                </div>
              </dl>
            </div>
          </header>

          <section className="case__metrics-section" aria-label="Hasil terukur">
            <div className="container">
              <div className="case__metrics">
                {project.metrics.map((metric) => (
                  <div key={metric.label} className="case__metric">
                    <b>{metric.value}</b>
                    <span>{metric.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <div className="container case__body">
            <section className="case__story" aria-label="Cerita proyek">
              {STORY_STEPS.map((step) => (
                <article key={step.key} className="case__block">
                  <span className="case__label">{step.label}</span>
                  <h2>{step.title}</h2>
                  <p>{project[step.key]}</p>
                </article>
              ))}
            </section>

            <aside className="case__aside">
              <section className="case__panel">
                <span className="case__label">Fitur utama</span>
                <h2>Yang dibangun</h2>
                <ul className="case__features">
                  {project.features.map((feature, index) => (
                    <li key={feature}>
                      <span>{String(index + 1).padStart(2, '0')}</span>
                      {feature}
                    </li>
                  ))}
                </ul>
              </section>

              <section className="case__panel">
                <span className="case__label">Tech stack</span>
                <div className="case__stack">
                  {project.stack.map((tech) => (
                    <span key={tech}>{tech}</span>
                  ))}
                </div>
              </section>

              <section className="case__panel case__panel--contact">
                <span className="case__label">Punya proyek serupa?</span>
                <p>
                  Ceritakan masalah yang ingin diselesaikan. Saya bantu petakan solusi dan
                  estimasinya — tanpa biaya, tanpa komitmen.
                </p>
                <a href="/#contact" className="case__panel-link" data-cursor="hover">
                  <span>Mulai diskusi</span>
                  <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
                </a>
              </section>
            </aside>
          </div>

          <section className="case__cta" aria-labelledby="case-cta-title">
            <div className="container case__cta-inner">
              <div>
                <span className="case__eyebrow">Proyek berikutnya bisa milik Anda</span>
                <h2 id="case-cta-title" className="case__cta-title">
                  Siap membangun <em>sesuatu yang serius?</em>
                </h2>
              </div>
              <div className="case__cta-actions">
                <a href="/#contact" className="btn btn--solid" data-cursor="hover">
                  Mulai percakapan
                  <ArrowUpRight size={16} strokeWidth={2} />
                </a>
                <a href={`mailto:${SITE.email}`} className="btn btn--ghost" data-cursor="hover">
                  {SITE.email}
                </a>
                <a
                  href={CV_URL}
                  download="CV-D4NN.pdf"
                  className="case__cta-cv"
                  data-cursor="hover"
                >
                  <Download size={14} strokeWidth={1.75} aria-hidden="true" />
                  Unduh CV (PDF)
                </a>
              </div>
            </div>
          </section>
        </article>
      )}
    </PageChrome>
  );
}
