import { ArrowUp, ArrowUpRight, Download } from 'lucide-react';
import { CV_URL, NAV_LINKS, SITE } from '../lib/site';
import { scrollToTop } from '../lib/scroll';
import type { Availability } from '../types';

const WORDMARK = ['D', '4', 'N', 'N'];

interface FooterProps {
  availability: Availability;
  pageMode?: boolean;
}

export function Footer({ availability, pageMode = false }: FooterProps) {
  const year = new Date().getFullYear();
  const availabilityLabel = availability.open ? availability.label : availability.closedLabel;

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__top">
          <div className="footer__pitch" data-reveal>
            <span className="footer__label">(Punya proyek menarik?)</span>
            <a
              href={`mailto:${SITE.email}`}
              className="footer__mail"
              data-cursor="hover"
            >
              <span>{SITE.email}</span>
              <ArrowUpRight size={28} strokeWidth={1.5} />
            </a>
            <p>
              Terbuka untuk proyek freelance, kolaborasi jangka panjang, dan peran full-time
              sebagai senior full stack engineer.
            </p>
          </div>

          <div className="footer__cols" data-reveal="fade">
            <div className="footer__col">
              <span className="footer__label">Menu</span>
              {NAV_LINKS.map((link) => (
                <a
                  key={link.id}
                  href={pageMode ? `/#${link.id}` : `#${link.id}`}
                  data-cursor="hover"
                >
                  {link.label}
                </a>
              ))}
              <a href="/#work" data-cursor="hover">
                Semua karya
              </a>
            </div>
            <div className="footer__col">
              <span className="footer__label">Sosial</span>
              {SITE.socials.map((social) => {
                const external = social.href.startsWith('http');
                return (
                  <a
                    key={social.label}
                    href={social.href}
                    data-cursor="hover"
                    {...(external ? { target: '_blank', rel: 'noreferrer noopener' } : {})}
                  >
                    {social.label}
                  </a>
                );
              })}
              <a href={CV_URL} download="CV-D4NN.pdf" data-cursor="hover">
                Unduh CV (PDF)
              </a>
            </div>
            <div className="footer__col footer__col--info">
              <span className="footer__label">Info</span>
              <span>Indonesia — Remote Worldwide</span>
              <span>GMT+7 · WIB</span>
              <span className={availability.open ? 'footer__availability' : 'footer__availability is-closed'}>
                <i className={`pulse-dot ${availability.open ? '' : 'pulse-dot--dark'}`} aria-hidden="true" />
                {availabilityLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="footer__wordmark" data-reveal="fade" aria-hidden="true">
          <div className="footer__word">
            {WORDMARK.map((letter, index) => (
              <span key={`${letter}-${index}`} className="footer__letter">
                {letter}
              </span>
            ))}
            <span className="footer__reg">®</span>
          </div>
        </div>

        <div className="footer__bottom">
          <span>© {year} D4NN. All rights reserved.</span>
          <span className="footer__built">
            Dibangun dengan TypeScript, Express &amp; terlalu banyak kopi.
          </span>
          <div className="footer__bottom-actions">
            <a href={CV_URL} download="CV-D4NN.pdf" className="footer__admin" data-cursor="hover">
              <Download size={13} strokeWidth={1.75} aria-hidden="true" />
              CV
            </a>
            <a href="/admin" className="footer__admin" data-cursor="hover">
              Admin
            </a>
            <button
              type="button"
              className="footer__top-btn"
              onClick={() => scrollToTop()}
              data-cursor="hover"
            >
              Kembali ke atas
              <ArrowUp size={14} strokeWidth={2} />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
