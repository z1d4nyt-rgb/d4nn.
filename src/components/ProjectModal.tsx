import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, ExternalLink, Heart, LoaderCircle, RefreshCw, X } from 'lucide-react';
import { api } from '../lib/api';
import { hasLikedProject, persistLikedProject } from '../lib/likes';
import { setScrollLocked } from '../lib/scroll';
import { ProjectVisual } from './ProjectVisual';
import type { Project } from '../types';

interface ProjectModalProps {
  slug: string;
  onClose: () => void;
  onLiked?: (slug: string, likes: number) => void;
}

export function ProjectModal({ slug, onClose, onLiked }: ProjectModalProps) {
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [closing, setClosing] = useState(false);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [liking, setLiking] = useState(false);
  const [likeError, setLikeError] = useState<string | null>(null);

  const overlayRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const onLikedRef = useRef(onLiked);

  useEffect(() => {
    onCloseRef.current = onClose;
    onLikedRef.current = onLiked;
  }, [onClose, onLiked]);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    window.setTimeout(() => onCloseRef.current(), 260);
  }, []);

  // Fetch project details from the API.
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setProject(null);

    api
      .getProject(slug, controller.signal)
      .then((response) => {
        setProject(response.project);
        setLikeCount(response.project.likes);
        setLiked(hasLikedProject(slug));
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Gagal memuat detail proyek.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [slug, reloadKey]);

  // Lock page scroll, trap focus, close on Escape, restore focus on close.
  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overlay = overlayRef.current;
    const panel = panelRef.current;

    setScrollLocked(true);
    const focusFrame = requestAnimationFrame(() => {
      panel?.focus({ preventScroll: true });
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        requestClose();
        return;
      }
      if (event.key !== 'Tab' || !overlay) return;

      const focusables = Array.from(
        overlay.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);

      if (focusables.length === 0) {
        event.preventDefault();
        panel?.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || active === panel || !overlay.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);

    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener('keydown', onKeyDown);
      setScrollLocked(false);
      previousFocus?.focus?.({ preventScroll: true });
    };
  }, [requestClose]);

  const handleBackdropClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) requestClose();
  };

  const handleLike = async () => {
    if (!project || liked || liking) return;
    setLiking(true);
    setLikeError(null);
    try {
      const response = await api.likeProject(project.slug);
      setLikeCount(response.likes);
      setLiked(true);
      persistLikedProject(project.slug);
      onLikedRef.current?.(project.slug, response.likes);
    } catch (err) {
      setLikeError(err instanceof Error ? err.message : 'Gagal mengirim like. Coba lagi.');
    } finally {
      setLiking(false);
    }
  };

  const modal = (
    <div
      ref={overlayRef}
      className={`modal ${closing ? 'is-closing' : ''}`}
      role="presentation"
      onMouseDown={handleBackdropClick}
      data-lenis-prevent
    >
      <button
        type="button"
        className="modal__close"
        onClick={requestClose}
        aria-label="Tutup detail proyek"
        data-cursor="hover"
      >
        <X size={22} strokeWidth={1.75} />
      </button>

      <div
        ref={panelRef}
        className="modal__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-modal-title"
        tabIndex={-1}
      >
        {loading && (
          <div className="modal__loading" aria-label="Memuat detail proyek" role="status">
            <div className="modal__skeleton-head">
              <span className="skeleton skeleton--line" style={{ width: '30%' }} />
              <span className="skeleton skeleton--hero" />
              <span className="skeleton skeleton--line" style={{ width: '68%' }} />
            </div>
            <span className="skeleton modal__skeleton-visual" />
            <div className="modal__skeleton-metrics">
              <span className="skeleton skeleton--metric" />
              <span className="skeleton skeleton--metric" />
              <span className="skeleton skeleton--metric" />
            </div>
            <div className="modal__skeleton-cols">
              <span className="skeleton skeleton--line" />
              <span className="skeleton skeleton--line" />
              <span className="skeleton skeleton--line" />
            </div>
          </div>
        )}

        {!loading && error && (
          <div className="modal__error" role="alert">
            <span className="modal__error-mark">!</span>
            <h2 id="project-modal-title">Gagal memuat proyek</h2>
            <p>{error}</p>
            <div className="modal__error-actions">
              <button
                type="button"
                className="btn btn--solid"
                onClick={() => setReloadKey((value) => value + 1)}
              >
                <RefreshCw size={15} />
                Coba lagi
              </button>
              <button type="button" className="btn btn--ghost" onClick={requestClose}>
                Tutup
              </button>
            </div>
          </div>
        )}

        {!loading && !error && project && (
          <>
            <header className="modal__header">
              <div className="modal__breadcrumb">
                <span>{project.category}</span>
                <i>✦</i>
                <span>{project.year}</span>
                <i>✦</i>
                <span>{project.timeline}</span>
              </div>
              <h2 id="project-modal-title" className="modal__title">
                {project.title}
              </h2>
              <p className="modal__sub">{project.subtitle}</p>

              <dl className="modal__credits">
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
            </header>

            <div className="modal__visual">
              <ProjectVisual type={project.visual} />
            </div>

            <div className="modal__body">
              <div className="modal__metrics">
                {project.metrics.map((metric) => (
                  <div key={metric.label} className="modal__metric">
                    <b>{metric.value}</b>
                    <span>{metric.label}</span>
                  </div>
                ))}
              </div>

              <section className="modal__story">
                <article className="modal__block">
                  <span className="modal__label">01 — Tantangan</span>
                  <h3>Titik masalah</h3>
                  <p>{project.challenge}</p>
                </article>
                <article className="modal__block">
                  <span className="modal__label">02 — Solusi</span>
                  <h3>Pendekatan saya</h3>
                  <p>{project.solution}</p>
                </article>
                <article className="modal__block">
                  <span className="modal__label">03 — Hasil</span>
                  <h3>Dampak nyata</h3>
                  <p>{project.outcome}</p>
                </article>
              </section>

              <section className="modal__features">
                <div className="modal__features-head">
                  <span className="modal__label">Fitur utama</span>
                  <h3>Yang dibangun</h3>
                  <p>{project.summary}</p>
                </div>
                <ul className="modal__feature-list">
                  {project.features.map((feature, index) => (
                    <li key={feature}>
                      <span>{String(index + 1).padStart(2, '0')}</span>
                      {feature}
                    </li>
                  ))}
                </ul>
              </section>

              <section className="modal__stack">
                <span className="modal__label">Tech stack</span>
                <div className="modal__chips">
                  {project.stack.map((tech) => (
                    <span key={tech}>{tech}</span>
                  ))}
                </div>
              </section>

              <footer className="modal__footer">
                <div className="modal__actions">
                  <a
                    href={`/work/${project.slug}`}
                    className="btn btn--solid modal__caselink"
                    data-cursor="hover"
                  >
                    Baca studi kasus lengkap
                    <ArrowUpRight size={16} strokeWidth={2} />
                  </a>
                  {project.liveUrl && (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="btn btn--ghost"
                      data-cursor="hover"
                    >
                      Live preview
                      <ExternalLink size={15} strokeWidth={1.75} />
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
                </div>

                <div className="modal__like-wrap">
                  <button
                    type="button"
                    className={`like-btn ${liked ? 'is-liked' : ''}`}
                    onClick={handleLike}
                    disabled={liked || liking}
                    aria-pressed={liked}
                    data-cursor="hover"
                  >
                    {liking ? (
                      <LoaderCircle size={17} className="spin" />
                    ) : (
                      <Heart size={17} fill={liked ? 'currentColor' : 'none'} strokeWidth={1.75} />
                    )}
                    <span>{liked ? 'Proyek disukai' : liking ? 'Mengirim…' : 'Suka proyek ini'}</span>
                    <b>{likeCount}</b>
                  </button>
                  {likeError && (
                    <span className="modal__like-error" role="alert">
                      {likeError}
                    </span>
                  )}
                </div>
              </footer>
            </div>
          </>
        )}
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
