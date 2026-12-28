import type { CSSProperties } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { TESTIMONIALS } from '../lib/site';

/**
 * Client testimonials. Content currently comes from placeholder data in
 * src/lib/site.ts — replace TESTIMONIALS with real quotes before launch.
 */
export function Testimonials() {
  return (
    <section id="testimonials" className="section testimonials" aria-labelledby="testimonials-title">
      <div className="container">
        <header className="section-head" data-reveal>
          <div className="section-head__top">
            <span>02 / Testimoni</span>
            <span>(Kata mereka yang sudah jalan bersama)</span>
          </div>
          <div className="section-head__main">
            <h2 id="testimonials-title" className="section-title">
              Kerja sama yang <em>berbekas.</em>
            </h2>
            <p className="section-head__desc">
              Bukan sekadar aplikasi yang selesai, tapi cara kerja yang membuat tim klien merasa
              tenang — dari diskusi pertama sampai setelah rilis.
            </p>
          </div>
        </header>

        <div className="testimonials__grid">
          {TESTIMONIALS.map((item, index) => (
            <figure
              key={`${item.name}-${item.projectSlug}`}
              className="testimonial"
              data-reveal
              style={{ '--reveal-delay': `${index * 90}ms` } as CSSProperties}
            >
              <span className="testimonial__mark" aria-hidden="true">
                &ldquo;
              </span>
              <blockquote className="testimonial__quote">
                <p>{item.quote}</p>
              </blockquote>
              <figcaption className="testimonial__foot">
                <span className="testimonial__avatar" aria-hidden="true">
                  {item.name.trim().charAt(0).toUpperCase()}
                </span>
                <div className="testimonial__who">
                  <b>{item.name}</b>
                  <span>
                    {item.role} · {item.company}
                  </span>
                </div>
                <a
                  href={`/work/${item.projectSlug}`}
                  className="testimonial__project"
                  data-cursor="hover"
                  aria-label={`Baca studi kasus ${item.projectTitle}`}
                >
                  <span>{item.projectTitle}</span>
                  <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
                </a>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
