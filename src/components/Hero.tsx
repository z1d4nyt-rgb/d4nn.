import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowUpRight, Download } from 'lucide-react';
import { HeroCanvas } from './HeroCanvas';
import { prefersReducedMotion } from '../lib/scroll';
import { CV_URL } from '../lib/site';
import type { Availability, PublicStats } from '../types';

interface HeroProps {
  ready: boolean;
  stats: PublicStats | null;
  availability: Availability;
}

function Terminal({
  ready,
  stats,
  availability,
}: {
  ready: boolean;
  stats: PublicStats | null;
  availability: Availability;
}) {
  const [lineCount, setLineCount] = useState(0);
  const availabilityLabel = availability.open ? availability.label : availability.closedLabel;

  const lines: ReactNode[] = [
    <>
      <span className="terminal__prompt">$</span> <span className="terminal__cmd">whoami</span>
    </>,
    <span className="terminal__out">D4NN — full stack developer &amp; creative engineer</span>,
    <>
      <span className="terminal__prompt">$</span> <span className="terminal__cmd">stack --current</span>
    </>,
    <span className="terminal__out">TypeScript · Node.js · React · PostgreSQL · Docker</span>,
    <>
      <span className="terminal__prompt">$</span> <span className="terminal__cmd">status</span>
    </>,
    <span className="terminal__out">
      <span className={`terminal__ok ${availability.open ? '' : 'is-off'}`}>●</span>{' '}
      {availabilityLabel}
    </span>,
  ];

  useEffect(() => {
    if (!ready) {
      setLineCount(0);
      return;
    }
    if (prefersReducedMotion()) {
      setLineCount(lines.length);
      return;
    }

    const delays = [850, 1180, 1520, 1880, 2220, 2540];
    const timers = delays.map((delay, index) =>
      window.setTimeout(() => setLineCount(index + 1), delay),
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  return (
    <div className="terminal">
      <div className="terminal__bar">
        <span className="terminal__dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="terminal__title">d4nn@portfolio — zsh</span>
        <span className="terminal__online">
          <i className="pulse-dot" />
          online
        </span>
      </div>

      <div className="terminal__body">
        {lines.map((line, index) => (
          <div
            key={index}
            className={`terminal__line ${index < lineCount ? 'is-on' : ''}`}
          >
            {line}
          </div>
        ))}
        <div
          className={`terminal__line terminal__line--prompt ${
            lineCount >= lines.length ? 'is-on' : ''
          }`}
        >
          <span className="terminal__prompt">$</span>
          <span className="terminal__caret" />
        </div>
      </div>

      <div className="terminal__stats">
        <div>
          <small>Projects</small>
          <b>{stats ? String(stats.projects).padStart(2, '0') : '06'}</b>
        </div>
        <div>
          <small>Visitors</small>
          <b>{stats ? stats.visits.toLocaleString('id-ID') : '—'}</b>
        </div>
        <div>
          <small>Likes</small>
          <b>{stats ? stats.likes.toLocaleString('id-ID') : '—'}</b>
        </div>
      </div>
    </div>
  );
}

export function Hero({ ready, stats, availability }: HeroProps) {
  const heroRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (prefersReducedMotion() || event.pointerType === 'touch') return;
    const hero = heroRef.current;
    const title = titleRef.current;
    const badge = badgeRef.current;
    if (!hero || !title || !badge) return;

    const rect = hero.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;

    title.style.setProperty('--px', nx.toFixed(3));
    title.style.setProperty('--py', ny.toFixed(3));
    badge.style.setProperty('--bx', (-nx).toFixed(3));
    badge.style.setProperty('--by', (-ny).toFixed(3));
  };

  const handlePointerLeave = () => {
    titleRef.current?.style.setProperty('--px', '0');
    titleRef.current?.style.setProperty('--py', '0');
    badgeRef.current?.style.setProperty('--bx', '0');
    badgeRef.current?.style.setProperty('--by', '0');
  };

  return (
    <section
      id="home"
      ref={heroRef}
      className={`hero ${ready ? 'hero--ready' : ''}`}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <HeroCanvas />
      <div className="hero__glow" aria-hidden="true" />
      <div className="hero__grid" aria-hidden="true" />

      <div className="container hero__inner">
        <div className="hero__top hero__fade" style={{ '--delay': '0.1s' } as CSSProperties}>
          <span>Portfolio — Vol. 04 / 2026</span>
          <span className="hero__top-mark" aria-hidden="true">
            ✦
          </span>
          <span>Based in Indonesia — GMT+7</span>
        </div>

        <div className="hero__head">
          <h1
            ref={titleRef}
            className="hero__title"
            aria-label="D4NN — Full Stack Developer dan Creative Engineer"
          >
            <span className="hero__line hero__line--name">
              <span className="hero__mask">
                <span className="hero__word hero__word--fill">D4NN</span>
              </span>
              <span className="hero__reg">®</span>
            </span>

            <span className="hero__line hero__line--stack">
              <span className="hero__mask">
                <span className="hero__word hero__word--outline">FULL STACK</span>
              </span>
            </span>

            <span className="hero__line hero__line--role">
              <span className="hero__role-main">
                <span className="hero__mask">
                  <span className="hero__serif">developer</span>
                </span>
                <span className="hero__amp">&amp;</span>
              </span>
              <span className="hero__mask">
                <span className="hero__thin">creative engineer</span>
              </span>
              <span className="hero__asterisk" aria-hidden="true">
                <svg viewBox="0 0 100 100" className="hero__asterisk-svg">
                  <path
                    d="M50 4v92M4 50h92M17.5 17.5l65 65M82.5 17.5l-65 65"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="11"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </span>
          </h1>

          <div ref={badgeRef} className="hero__badge" aria-hidden="true">
            <svg className="hero__badge-ring" viewBox="0 0 200 200">
              <defs>
                <path
                  id="hero-badge-circle"
                  d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0"
                />
              </defs>
              <text>
                <textPath href="#hero-badge-circle" startOffset="0">
                  FULL STACK • CREATIVE ENGINEER • PORTOFOLIO 2026 •
                </textPath>
              </text>
            </svg>
            <span className="hero__badge-core">
              <ArrowDown size={22} strokeWidth={1.75} />
            </span>
          </div>
        </div>

        <div className="hero__bottom">
          <div className="hero__intro hero__fade" style={{ '--delay': '0.78s' } as CSSProperties}>
            <p className="hero__lead">
              Saya <strong>D4NN</strong> — full stack developer &amp; creative engineer yang
              mengubah ide kompleks menjadi produk digital yang cepat, indah, dan siap skala.
              Dari sketsa pertama sampai deploy terakhir.
            </p>
            <div className="hero__cta-row">
              <a href="#work" className="btn btn--solid" data-cursor="hover">
                <span>Lihat karya</span>
                <ArrowDown size={16} strokeWidth={2} />
              </a>
              <a href="#contact" className="btn btn--ghost" data-cursor="hover">
                <span>Mulai proyek</span>
                <ArrowUpRight size={16} strokeWidth={2} />
              </a>
              <a
                href={CV_URL}
                download="CV-D4NN.pdf"
                className="btn btn--ghost"
                data-cursor="hover"
              >
                <span>Unduh CV</span>
                <Download size={15} strokeWidth={2} />
              </a>
            </div>
          </div>

          <div
            className="hero__terminal-wrap hero__fade"
            style={{ '--delay': '0.96s' } as CSSProperties}
          >
            <Terminal ready={ready} stats={stats} availability={availability} />
          </div>
        </div>
      </div>

      <div className="hero__side hero__fade" style={{ '--delay': '1.15s' } as CSSProperties} aria-hidden="true">
        <span>SCROLL TO EXPLORE</span>
        <i />
      </div>
    </section>
  );
}
