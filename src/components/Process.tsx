import type { CSSProperties } from 'react';
import { PROCESS_STEPS } from '../lib/site';

export function Process() {
  return (
    <section id="process" className="section process">
      <div className="container">
        <header className="section-head" data-reveal>
          <div className="section-head__top">
            <span>06 / Process</span>
            <span>(Jelas dari awal, rapi sampai akhir)</span>
          </div>
          <div className="section-head__main">
            <h2 className="section-title">
              Proses yang <em>tanpa drama.</em>
            </h2>
            <p className="section-head__desc">
              Tidak ada black box. Anda tahu apa yang sedang dikerjakan, apa yang berikutnya,
              dan bagaimana hasilnya diukur.
            </p>
          </div>
        </header>

        <ol className="process__list">
          {PROCESS_STEPS.map((step, index) => (
            <li
              key={step.number}
              className="process-step"
              data-reveal
              style={{ '--reveal-delay': `${index * 70}ms` } as CSSProperties}
            >
              <span className="process-step__num">{step.number}</span>
              <div className="process-step__title-wrap">
                <h3>{step.title}</h3>
                <span>{step.meta}</span>
              </div>
              <p className="process-step__desc">{step.description}</p>
              <span className="process-step__mark" aria-hidden="true">
                ✳
              </span>
            </li>
          ))}
        </ol>

        <div className="process__note" data-reveal="fade">
          <span>
            <i className="pulse-dot" />
            Cara kerja
          </span>
          <p>
            Rata-rata proyek 6–14 minggu · Komunikasi async-friendly · Update dan preview
            mingguan · Kode dan dokumentasi sepenuhnya milik Anda.
          </p>
        </div>
      </div>
    </section>
  );
}
