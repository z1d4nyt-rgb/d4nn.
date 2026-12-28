import { useEffect, useRef, useState, type CSSProperties } from 'react';

export type PreloaderPhase = 'loading' | 'exiting' | 'done';

interface PreloaderProps {
  phase: PreloaderPhase;
  onCountComplete: () => void;
  onExitComplete: () => void;
}

const LETTERS = ['D', '4', 'N', 'N'];

export function Preloader({ phase, onCountComplete, onExitComplete }: PreloaderProps) {
  const [count, setCount] = useState(0);
  const countCompleteRef = useRef(onCountComplete);
  const exitCompleteRef = useRef(onExitComplete);

  useEffect(() => {
    countCompleteRef.current = onCountComplete;
    exitCompleteRef.current = onExitComplete;
  }, [onCountComplete, onExitComplete]);

  // Counter animation.
  useEffect(() => {
    let raf = 0;
    let timeout = 0;
    const duration = 1650;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.round(eased * 100));
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        timeout = window.setTimeout(() => countCompleteRef.current(), 220);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timeout);
    };
  }, []);

  // Curtain exit.
  useEffect(() => {
    if (phase !== 'exiting') return;
    const timeout = window.setTimeout(() => exitCompleteRef.current(), 1050);
    return () => window.clearTimeout(timeout);
  }, [phase]);

  return (
    <div
      className={`preloader ${phase === 'exiting' ? 'is-exiting' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="Memuat portofolio D4NN"
    >
      <div className="preloader__inner">
        <div className="preloader__top">
          <span>D4NN® / PORTFOLIO</span>
          <span>VOL. 04 — 2026</span>
        </div>

        <div className="preloader__center">
          <div className="preloader__word" aria-hidden="true">
            {LETTERS.map((letter, index) => (
              <span
                key={`${letter}-${index}`}
                className="preloader__letter"
                style={{ '--i': index } as CSSProperties}
              >
                {letter}
              </span>
            ))}
          </div>
          <div className="preloader__sub">
            <span className="preloader__sub-line" />
            Full Stack Developer &amp; Creative Engineer
          </div>
        </div>

        <div className="preloader__bottom">
          <span className="preloader__status">
            {phase === 'exiting' ? 'Siap. Selamat datang.' : 'Memuat pengalaman'}
          </span>
          <span className="preloader__count">
            {String(count).padStart(3, '0')}
            <i>%</i>
          </span>
        </div>

        <div className="preloader__progress" aria-hidden="true">
          <span style={{ transform: `scaleX(${count / 100})` }} />
        </div>
      </div>
    </div>
  );
}
