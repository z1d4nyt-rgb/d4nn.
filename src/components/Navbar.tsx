import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { NAV_LINKS, SITE } from '../lib/site';
import { setScrollLocked } from '../lib/scroll';
import type { Availability } from '../types';

interface NavbarProps {
  availability: Availability;
  pageMode?: boolean;
}

export function Navbar({ availability, pageMode = false }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string>('');

  const burgerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(false);

  const linkHref = (id: string) => (pageMode ? `/#${id}` : `#${id}`);
  const logoHref = pageMode ? '/' : '#home';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 32);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (pageMode) return;
    const sections = NAV_LINKS.map((link) => document.getElementById(link.id)).filter(
      (section): section is HTMLElement => Boolean(section),
    );
    if (sections.length === 0 || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id);
        }
      },
      { rootMargin: '-38% 0px -56% 0px', threshold: 0 },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [pageMode]);

  useEffect(() => {
    if (!open) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        burgerRef.current?.focus({ preventScroll: true });
      }
      return;
    }
    wasOpenRef.current = true;
    setScrollLocked(true);

    const focusFrame = requestAnimationFrame(() => {
      menuRef.current?.querySelector<HTMLElement>('a[href]')?.focus({ preventScroll: true });
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !menuRef.current) return;
      const focusables = Array.from(
        menuRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
      ).filter((el) => el.offsetParent !== null);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const activeEl = document.activeElement;
      if (event.shiftKey) {
        if (activeEl === first || !menuRef.current.contains(activeEl)) {
          event.preventDefault();
          last.focus();
        }
      } else if (activeEl === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const desktopQuery = window.matchMedia('(min-width: 1181px)');
    const onBreakpoint = (event: MediaQueryListEvent) => {
      if (event.matches) setOpen(false);
    };

    window.addEventListener('keydown', onKeyDown);
    desktopQuery.addEventListener('change', onBreakpoint);

    return () => {
      cancelAnimationFrame(focusFrame);
      setScrollLocked(false);
      window.removeEventListener('keydown', onKeyDown);
      desktopQuery.removeEventListener('change', onBreakpoint);
    };
  }, [open]);

  const statusLabel = availability.open ? 'Available for work' : 'Not accepting projects';

  return (
    <>
      <header
        className={`nav ${scrolled ? 'is-scrolled' : ''} ${open ? 'is-open' : ''}`}
        data-open={open}
      >
        <div className="nav__inner">
          <a
            href={logoHref}
            className="nav__logo"
            aria-label="D4NN — kembali ke beranda"
            data-cursor="hover"
            onClick={() => setOpen(false)}
          >
            D4NN<span className="nav__logo-reg">®</span>
          </a>

          <nav className="nav__links" aria-label="Navigasi utama">
            {NAV_LINKS.map((link) => (
              <a
                key={link.id}
                href={linkHref(link.id)}
                className={`nav__link ${!pageMode && active === link.id ? 'is-active' : ''}`}
                aria-current={!pageMode && active === link.id ? 'true' : undefined}
                data-cursor="hover"
              >
                <span className="nav__link-index">{link.index}</span>
                {link.label}
              </a>
            ))}
          </nav>

          <div className="nav__right">
            <span className="nav__status">
              <i className="pulse-dot" />
              {statusLabel}
            </span>
            <a
              href={linkHref('contact')}
              className="nav__cta"
              data-cursor="hover"
              onClick={() => setOpen(false)}
            >
              <span>Let&apos;s talk</span>
              <ArrowUpRight size={15} strokeWidth={2} />
            </a>
            <button
              ref={burgerRef}
              type="button"
              className={`nav__burger ${open ? 'is-active' : ''}`}
              aria-label={open ? 'Tutup menu' : 'Buka menu'}
              aria-expanded={open}
              aria-controls="mobile-menu"
              data-cursor="hover"
              onClick={() => setOpen((value) => !value)}
            >
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>

      <div
        ref={menuRef}
        id="mobile-menu"
        className={`mobile-menu ${open ? 'is-open' : ''}`}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="mobile-menu__glow" aria-hidden="true" />
        <span className="mobile-menu__watermark" aria-hidden="true">
          D4NN
        </span>

        <nav className="mobile-menu__links" aria-label="Navigasi mobile">
          {NAV_LINKS.map((link, index) => (
            <a
              key={link.id}
              href={linkHref(link.id)}
              className="mobile-menu__link"
              style={{ '--i': index } as CSSProperties}
              onClick={() => setOpen(false)}
            >
              <span className="mobile-menu__index">{link.index}</span>
              <span className="mobile-menu__label">{link.label}</span>
              <ArrowUpRight size={24} strokeWidth={1.5} />
            </a>
          ))}
        </nav>

        <div className="mobile-menu__foot">
          <div>
            <span className="mobile-menu__caption">Email</span>
            <a href={`mailto:${SITE.email}`} className="mobile-menu__email">
              {SITE.email}
            </a>
          </div>
          <div className="mobile-menu__socials">
            {SITE.socials.slice(0, 3).map((social) => (
              <a
                key={social.label}
                href={social.href}
                target="_blank"
                rel="noreferrer noopener"
                onClick={() => setOpen(false)}
              >
                {social.label}
              </a>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
