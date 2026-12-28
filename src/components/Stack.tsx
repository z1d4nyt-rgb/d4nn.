import type { CSSProperties } from 'react';
import { ArrowUpRight, Cloud, Monitor, Server, Sparkles } from 'lucide-react';
import { Marquee } from './Marquee';
import { SERVICES, TECH_ROW_ONE, TECH_ROW_TWO, type ServiceIcon } from '../lib/site';

function ServiceGlyph({ icon }: { icon: ServiceIcon }) {
  const props = { size: 24, strokeWidth: 1.5 } as const;
  switch (icon) {
    case 'monitor':
      return <Monitor {...props} />;
    case 'server':
      return <Server {...props} />;
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'cloud':
      return <Cloud {...props} />;
  }
}

export function Stack() {
  return (
    <section id="stack" className="section stack">
      <div className="container">
        <header className="section-head" data-reveal>
          <div className="section-head__top">
            <span>04 / Capabilities</span>
            <span>(Dari pixel sampai production)</span>
          </div>
          <div className="section-head__main">
            <h2 className="section-title">
              Dari pixel sampai <em>production.</em>
            </h2>
            <p className="section-head__desc">
              Satu orang, satu visi, satu tanggung jawab penuh. Dari riset dan desain antarmuka
              hingga server, database, dan pipeline deploy.
            </p>
          </div>
        </header>

        <div className="services">
          {SERVICES.map((service, index) => (
            <article
              key={service.number}
              className="service"
              data-reveal
              style={{ '--reveal-delay': `${index * 70}ms` } as CSSProperties}
            >
              <div className="service__top">
                <span className="service__num">({service.number})</span>
                <span className="service__icon">
                  <ServiceGlyph icon={service.icon} />
                </span>
              </div>

              <h3 className="service__title">{service.title}</h3>
              <p className="service__desc">{service.description}</p>

              <ul className="service__tags" aria-label={`Teknologi untuk ${service.title}`}>
                {service.tags.map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>

              <span className="service__arrow" aria-hidden="true">
                <ArrowUpRight size={22} strokeWidth={1.5} />
              </span>
            </article>
          ))}
        </div>
      </div>

      <div className="stack__marquees" data-reveal="fade">
        <Marquee
          items={TECH_ROW_ONE}
          variant="outline"
          speed={38}
          repeat={2}
          pauseOnHover
        />
        <Marquee
          items={TECH_ROW_TWO}
          variant="dark"
          speed={42}
          repeat={2}
          reverse
          pauseOnHover
        />
      </div>
    </section>
  );
}
