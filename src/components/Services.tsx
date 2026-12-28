import type { CSSProperties } from 'react';
import { ArrowUpRight, Check } from 'lucide-react';
import { SERVICE_PACKAGES } from '../lib/site';

/**
 * Service packages / pricing tiers. Content is placeholder data from
 * src/lib/site.ts — adjust names, prices, and deliverables before launch.
 */
export function Services() {
  return (
    <section id="layanan" className="section packages" aria-labelledby="packages-title">
      <div className="container">
        <header className="section-head" data-reveal>
          <div className="section-head__top">
            <span>05 / Layanan</span>
            <span>(Cara kita bisa bekerja sama)</span>
          </div>
          <div className="section-head__main">
            <h2 id="packages-title" className="section-title">
              Paket yang <em>jelas.</em>
            </h2>
            <p className="section-head__desc">
              Setiap paket punya cakupan dan estimasi yang transparan. Butuh kombinasi lain?
              Kita susun ruang lingkup yang pas untuk tujuan Anda.
            </p>
          </div>
        </header>

        <div className="packages__grid">
          {SERVICE_PACKAGES.map((pkg, index) => (
            <article
              key={pkg.name}
              className={`package ${pkg.highlight ? 'package--highlight' : ''}`}
              data-reveal
              style={{ '--reveal-delay': `${index * 90}ms` } as CSSProperties}
              aria-labelledby={`package-title-${pkg.number}`}
            >
              <header className="package__head">
                <span className="package__num">({pkg.number})</span>
                {pkg.highlight && <span className="package__badge">Paling sering dipilih</span>}
              </header>

              <h3 id={`package-title-${pkg.number}`} className="package__name">
                {pkg.name}
              </h3>
              <p className="package__tagline">{pkg.tagline}</p>

              <div className="package__price">
                <b>{pkg.price}</b>
                <span>
                  {pkg.priceNote} · Estimasi {pkg.timeline}
                </span>
              </div>

              <ul className="package__features">
                {pkg.features.map((feature) => (
                  <li key={feature}>
                    <Check size={14} strokeWidth={2} aria-hidden="true" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <a
                href="#contact"
                className={`package__cta ${pkg.highlight ? 'is-solid' : ''}`}
                data-cursor="hover"
              >
                <span>Diskusikan paket ini</span>
                <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </a>
            </article>
          ))}
        </div>

      </div>
    </section>
  );
}
