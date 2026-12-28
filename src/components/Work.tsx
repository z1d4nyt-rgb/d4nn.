import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowUpRight, Heart, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import { prefersReducedMotion } from '../lib/scroll';
import { ProjectVisual } from './ProjectVisual';
import { ProjectModal } from './ProjectModal';
import type { CategoryInfo, Project } from '../types';

interface WorkProps {
  onStatsRefresh: () => void;
}

interface ProjectCardProps {
  project: Project;
  index: number;
  variant: 'featured' | 'wide' | 'default';
  onOpen: (slug: string) => void;
}

function ProjectCard({ project, index, variant, onOpen }: ProjectCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const titleId = `project-title-${project.slug}`;
  const caseHref = `/work/${project.slug}`;

  const handleMove = (event: ReactPointerEvent<HTMLElement>) => {
    const el = cardRef.current;
    if (!el || event.pointerType === 'touch') return;
    const rect = el.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    el.style.setProperty('--mx', `${((x / rect.width) * 100).toFixed(2)}%`);
    el.style.setProperty('--my', `${((y / rect.height) * 100).toFixed(2)}%`);

    if (!prefersReducedMotion()) {
      const rx = (-(y / rect.height - 0.5) * 3.2).toFixed(2);
      const ry = ((x / rect.width - 0.5) * 3.2).toFixed(2);
      el.style.setProperty('--rx', `${rx}deg`);
      el.style.setProperty('--ry', `${ry}deg`);
    }
  };

  const handleLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };

  return (
    <div
      className={`project-card-wrap project-card-wrap--${variant}`}
      data-reveal="scale"
      style={{ '--reveal-delay': `${Math.min(index, 4) * 70}ms` } as CSSProperties}
    >
      <article
        ref={cardRef}
        className={`project-card project-card--${variant}`}
        aria-labelledby={titleId}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
      >
        <div className="project-card__inner">
          <div className="project-card__visual">
            <ProjectVisual type={project.visual} />
            <span className="project-card__category">{project.category}</span>
            <span className="project-card__index">/{String(index + 1).padStart(2, '0')}</span>
          </div>

          <div className="project-card__body">
            <div className="project-card__meta">
              <span>{project.year}</span>
              <span className="project-card__meta-dot" aria-hidden="true">
                ✦
              </span>
              <span>{project.client}</span>
            </div>

            <h3 id={titleId} className="project-card__title">
              <a href={caseHref} className="project-card__title-link" data-cursor="hover">
                {project.title}
              </a>
            </h3>
            <p className="project-card__sub">{project.subtitle}</p>
            {variant !== 'default' && (
              <p className="project-card__summary">{project.summary}</p>
            )}

            {variant !== 'default' && (
              <div className="project-card__metrics">
                {project.metrics.map((metric) => (
                  <div key={metric.label}>
                    <b>{metric.value}</b>
                    <span>{metric.label}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="project-card__foot">
              <div className="project-card__stack">
                {project.stack.slice(0, 4).map((tech) => (
                  <span key={tech}>{tech}</span>
                ))}
                {project.stack.length > 4 && <span>+{project.stack.length - 4}</span>}
              </div>
              <span className="project-card__likes">
                <Heart size={13} strokeWidth={1.75} aria-hidden="true" />
                <span className="sr-only">Jumlah suka:</span>
                {project.likes}
              </span>
            </div>

            <a href={caseHref} className="project-card__more" data-cursor="hover">
              Baca studi kasus
              <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </a>
          </div>
        </div>

        <button
          type="button"
          className="project-card__hit"
          onClick={() => onOpen(project.slug)}
          aria-label={`Pratinjau cepat studi kasus ${project.title}`}
          data-cursor="view"
          data-cursor-label="LIHAT"
        />
      </article>
    </div>
  );
}

function WorkSkeleton() {
  return (
    <div className="work__skeleton" aria-hidden="true">
      <div className="work__skeleton-featured">
        <span className="skeleton skeleton--visual" />
        <div className="work__skeleton-copy">
          <span className="skeleton skeleton--line" style={{ width: '38%' }} />
          <span className="skeleton skeleton--title" />
          <span className="skeleton skeleton--line" style={{ width: '82%' }} />
          <span className="skeleton skeleton--line" style={{ width: '64%' }} />
        </div>
      </div>
      <div className="work__skeleton-row">
        <span className="skeleton skeleton--card" />
        <span className="skeleton skeleton--card" />
      </div>
    </div>
  );
}

export function Work({ onStatsRefresh }: WorkProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [categories, setCategories] = useState<CategoryInfo[]>([{ name: 'Semua', count: 0 }]);
  const [category, setCategory] = useState('Semua');
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    if (hasLoadedRef.current) setRefreshing(true);
    setError(null);

    api
      .getProjects(category, controller.signal)
      .then((response) => {
        setProjects(response.projects);
        setCategories(response.categories);
        hasLoadedRef.current = true;
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Gagal memuat proyek.');
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        setRefreshing(false);
        setInitialLoading(false);
      });

    return () => controller.abort();
  }, [category, reloadKey]);

  const handleLiked = (slug: string, likes: number) => {
    setProjects((current) =>
      current.map((project) => (project.slug === slug ? { ...project, likes } : project)),
    );
    onStatsRefresh();
  };

  const total = categories.find((item) => item.name === 'Semua')?.count ?? projects.length;

  // Cards flagged `featured` in the database span the full grid row.
  // Among the remaining cards, an odd trailing card stretches full width so
  // the 12-column grid always ends flush.
  const nonFeatured = projects.filter((project) => !project.featured);
  const wideSlug =
    nonFeatured.length % 2 === 1 ? nonFeatured[nonFeatured.length - 1]?.slug : null;

  return (
    <section id="work" className="section work">
      <div className="container">
        <header className="section-head" data-reveal>
          <div className="section-head__top">
            <span>01 / Selected Work</span>
            <span>({String(total).padStart(2, '0')} proyek pilihan)</span>
          </div>
          <div className="section-head__main">
            <h2 className="section-title">
              Karya yang <em>berbicara.</em>
            </h2>
            <p className="section-head__desc">
              Bukan sekadar tampilan. Setiap proyek adalah gabungan strategi, arsitektur, dan
              detail interaksi yang diukur dampaknya.
            </p>
          </div>
        </header>

        <div className="work__toolbar" data-reveal="fade">
          <div className="work__filters" role="group" aria-label="Filter kategori proyek">
            {categories.map((item) => (
              <button
                key={item.name}
                type="button"
                className={`work__filter ${category === item.name ? 'is-active' : ''}`}
                aria-pressed={category === item.name}
                data-cursor="hover"
                onClick={() => setCategory(item.name)}
              >
                <span>{item.name}</span>
                <sup>{String(item.count).padStart(2, '0')}</sup>
              </button>
            ))}
          </div>
          <span className="work__count" aria-live="polite">
            Menampilkan {String(projects.length).padStart(2, '0')} dari{' '}
            {String(total).padStart(2, '0')}
          </span>
        </div>

        {error && projects.length === 0 && (
          <div className="work__error" role="alert">
            <p>{error}</p>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                setInitialLoading(true);
                setReloadKey((value) => value + 1);
              }}
            >
              <RefreshCw size={15} />
              Coba lagi
            </button>
          </div>
        )}

        {initialLoading && !error && <WorkSkeleton />}

        {!initialLoading && projects.length === 0 && !error && (
          <div className="work__error" role="status">
            <p>Belum ada proyek yang dipublikasikan di kategori ini.</p>
          </div>
        )}

        {!initialLoading && projects.length > 0 && (
          <>
            {error && (
              <p className="work__inline-error" role="alert">
                {error}
              </p>
            )}
            <div
              className={`work__grid ${refreshing ? 'is-refreshing' : ''}`}
              aria-busy={refreshing}
            >
              {projects.map((project, index) => {
                const variant: ProjectCardProps['variant'] = project.featured
                  ? 'featured'
                  : project.slug === wideSlug
                    ? 'wide'
                    : 'default';
                return (
                  <ProjectCard
                    key={project.slug}
                    project={project}
                    index={index}
                    variant={variant}
                    onOpen={setSelected}
                  />
                );
              })}
            </div>
          </>
        )}
      </div>

      {selected && (
        <ProjectModal
          key={selected}
          slug={selected}
          onClose={() => setSelected(null)}
          onLiked={handleLiked}
        />
      )}
    </section>
  );
}
