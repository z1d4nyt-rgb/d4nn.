import { useEffect, useState, type CSSProperties } from 'react';
import { useInView } from '../hooks/useInView';
import { prefersReducedMotion } from '../lib/scroll';
import { ABOUT_STATS, CURRENTLY } from '../lib/site';

interface StatProps {
  value: number;
  suffix: string;
  label: string;
  decimals: number;
}

function Stat({ value, suffix, label, decimals }: StatProps) {
  const { ref, inView } = useInView<HTMLDivElement>({ threshold: 0.4 });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView) return;
    if (prefersReducedMotion()) {
      setDisplay(value);
      return;
    }

    let raf = 0;
    const duration = 1500;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 4);
      setDisplay(value * eased);
      if (progress < 1) raf = requestAnimationFrame(tick);
      else setDisplay(value);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, value]);

  return (
    <div ref={ref} className="stat">
      <div className="stat__value">
        {display.toFixed(decimals)}
        <span>{suffix}</span>
      </div>
      <div className="stat__label">{label}</div>
    </div>
  );
}

const HEATMAP = Array.from({ length: 26 * 7 }, (_, index) => {
  const row = index % 7;
  const week = Math.floor(index / 7);
  if (week >= 24) return 0;
  if (row >= 5) return Math.sin(index * 0.33) > 0.5 ? 1 : 0;
  const wave = Math.sin(week * 0.55 + row * 0.85) * 0.5 + 0.5;
  const burst = Math.sin(week * 0.21 + 1.3) * 0.5 + 0.5;
  const raw = wave * 0.62 + burst * 0.38;
  return Math.max(0, Math.min(4, Math.round(raw * 5 - 0.6)));
});

export function About() {
  return (
    <section id="about" className="section about">
      <div className="container">
        <header className="section-head" data-reveal>
          <div className="section-head__top">
            <span>03 / About</span>
            <span>(Siapa di balik layar)</span>
          </div>
          <div className="section-head__main">
            <h2 className="section-title">
              Otak di balik <em>D4NN.</em>
            </h2>
            <p className="section-head__desc">
              Developer yang jatuh cinta pada tipografi, arsitektur bersih, dan animasi yang
              punya alasan.
            </p>
          </div>
        </header>

        <div className="about__grid">
          <div className="about__copy" data-reveal>
            <p className="about__lead">
              Saya membangun produk digital di persimpangan <em>engineering</em> dan{' '}
              <em>desain</em> — dari arsitektur backend sampai detail animasi terakhir.
            </p>
            <p>
              Selama lima tahun terakhir saya membantu startup, studio, dan brand tumbuh lewat
              web app, SaaS, hingga produk berbasis AI. Saya suka masalah yang berantakan:
              kebutuhan yang belum jelas, sistem yang melambat, atau antarmuka yang membuat
              pengguna menyerah.
            </p>
            <p>
              Prinsip saya sederhana — <strong>cepat tanpa rapuh, indah tanpa berlebihan</strong>.
              Setiap keputusan teknis harus punya alasan, dan setiap animasi harus membantu
              pengguna memahami sesuatu.
            </p>

            <div className="about__signature">
              <span className="about__signature-name">D4NN</span>
              <span className="about__signature-role">
                Full Stack Developer &amp; Creative Engineer
              </span>
            </div>

            <div className="about__stats">
              {ABOUT_STATS.map((stat) => (
                <Stat key={stat.label} {...stat} />
              ))}
            </div>
          </div>

          <div className="about__visuals">
            <div className="eclipse-card" data-reveal="scale">
              <div className="eclipse-card__meta">
                <span>FIG. 01</span>
                <span>FULL STACK / FULL SEND</span>
              </div>

              <div className="eclipse" aria-hidden="true">
                <div className="eclipse__halo" />
                <div className="eclipse__ring eclipse__ring--1" />
                <div className="eclipse__ring eclipse__ring--2" />
                <div className="eclipse__ring eclipse__ring--3" />
                <div className="eclipse__axis eclipse__axis--x" />
                <div className="eclipse__axis eclipse__axis--y" />
                <div className="eclipse__core" />
                <span className="eclipse__orbit-dot" />
                <span className="eclipse__tag eclipse__tag--a">FRONTEND</span>
                <span className="eclipse__tag eclipse__tag--b">BACKEND</span>
                <span className="eclipse__tag eclipse__tag--c">MOTION</span>
                <span className="eclipse__tag eclipse__tag--d">DEVOPS</span>
              </div>

              <div className="eclipse-card__foot">
                <span>D4NN — CREATIVE ENGINEER</span>
                <span>EST. 2021</span>
              </div>
            </div>

            <div className="about__bento">
              <div className="bento-card bento-card--activity" data-reveal="fade">
                <div className="bento-card__head">
                  <div>
                    <span className="bento-card__label">Code activity</span>
                    <h3>Konsisten, bukan sekadar ramai.</h3>
                  </div>
                  <span className="bento-card__meta">26 minggu terakhir</span>
                </div>

                <div className="heatmap" aria-hidden="true">
                  {HEATMAP.map((level, index) => (
                    <span
                      key={index}
                      className="heatmap__cell"
                      data-level={level}
                      style={{ '--col': Math.floor(index / 7) } as CSSProperties}
                    />
                  ))}
                </div>

                <div className="heatmap__legend">
                  <span>Less</span>
                  <div>
                    {[0, 1, 2, 3, 4].map((level) => (
                      <i key={level} className="heatmap__cell" data-level={level} />
                    ))}
                  </div>
                  <span>More</span>
                </div>
              </div>

              <div className="bento-card bento-card--now" data-reveal="fade">
                <span className="bento-card__label">Now</span>
                <ul className="now-list">
                  {CURRENTLY.map((item) => (
                    <li key={item.label}>
                      <span>{item.label}</span>
                      <p>{item.value}</p>
                    </li>
                  ))}
                </ul>
                <div className="now-card__status">
                  <i className="pulse-dot" />
                  Berbasis di Indonesia — bekerja global
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
