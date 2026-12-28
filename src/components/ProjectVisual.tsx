import type { CSSProperties, ReactNode } from 'react';

const URL_BY_VISUAL: Record<string, string> = {
  commerce: 'mono.store/collection/new-drop',
  dashboard: 'app.pulse.so/overview',
  ai: 'echo.ai/workspace',
  finance: 'ledger.app/overview',
  devtool: 'orbit-cli.dev',
  studio: 'noir.studio',
};

function BrowserBar({ type }: { type: string }) {
  return (
    <div className="visual__bar">
      <span className="visual__dots">
        <i />
        <i />
        <i />
      </span>
      <span className="visual__url">{URL_BY_VISUAL[type] ?? 'd4nn.dev'}</span>
      <span className="visual__live">
        <i />
        LIVE
      </span>
    </div>
  );
}

function CommerceVisual() {
  return (
    <div className="v-commerce">
      <div className="v-commerce__nav">
        <b className="v-commerce__brand">
          MONO<sup>®</sup>
        </b>
        <div className="v-commerce__links">
          <span>SHOP</span>
          <span>OBJECTS</span>
          <span>JOURNAL</span>
        </div>
        <span className="v-commerce__cart">
          CART <i>2</i>
        </span>
      </div>

      <div className="v-commerce__hero">
        <div className="v-commerce__copy">
          <span className="v-kicker">NEW DROP — 001</span>
          <span className="v-commerce__title">
            Objects
            <br />
            for <em>quiet</em>
            <br />
            living.
          </span>
          <span className="v-commerce__cta">
            EXPLORE COLLECTION <i>→</i>
          </span>
        </div>

        <div className="v-commerce__product">
          <span className="v-commerce__tag">BEST SELLER</span>
          <div className="v-commerce__orb">
            <span className="v-commerce__orb-shine" />
          </div>
          <div className="v-commerce__price">
            <b>IDR 1.240.000</b>
            <span>NO. 004 / 012</span>
          </div>
        </div>
      </div>

      <div className="v-commerce__ticker">
        <span>FREE SHIPPING</span>
        <i>✦</i>
        <span>LIMITED EDITION</span>
        <i>✦</i>
        <span>NEW SEASON</span>
        <i>✦</i>
        <span>MONO GOODS</span>
      </div>
    </div>
  );
}

const BAR_HEIGHTS = [26, 40, 22, 48, 36, 58, 42, 54, 30, 64, 48, 74, 56, 68, 44, 82, 62, 92];

function DashboardVisual() {
  return (
    <div className="v-dash">
      <aside className="v-dash__side">
        <span className="v-dash__logo">P.</span>
        <div className="v-dash__nav">
          <i className="is-on" />
          <i />
          <i />
          <i />
          <i />
        </div>
        <span className="v-dash__avatar">D</span>
      </aside>

      <div className="v-dash__main">
        <div className="v-dash__head">
          <div>
            <span className="v-kicker">OVERVIEW</span>
            <b>Realtime pulse</b>
          </div>
          <span className="v-dash__live">
            <i />
            LIVE · 8.4M EVENTS
          </span>
        </div>

        <div className="v-dash__kpis">
          <div>
            <span>ACTIVE USERS</span>
            <b>24,801</b>
            <em>↗ 18.2%</em>
          </div>
          <div>
            <span>CONVERSION</span>
            <b>6.42%</b>
            <em>↗ 2.1%</em>
          </div>
          <div>
            <span>REVENUE</span>
            <b>Rp 482M</b>
            <em>↗ 31%</em>
          </div>
        </div>

        <div className="v-dash__chart">
          <div className="v-dash__chart-head">
            <span>EVENTS / HOUR</span>
            <span>Last 24h</span>
          </div>
          <svg viewBox="0 0 420 126" preserveAspectRatio="none" className="v-dash__svg">
            <g stroke="rgba(255,255,255,.08)" strokeWidth="1">
              <line x1="0" y1="20" x2="420" y2="20" />
              <line x1="0" y1="52" x2="420" y2="52" />
              <line x1="0" y1="84" x2="420" y2="84" />
              <line x1="0" y1="116" x2="420" y2="116" />
            </g>
            <g fill="rgba(244,244,241,.17)">
              {BAR_HEIGHTS.map((height, index) => (
                <rect
                  key={index}
                  x={8 + index * 23}
                  y={114 - height}
                  width="10"
                  height={height}
                  rx="2"
                />
              ))}
            </g>
            <path
              d="M0 96 C 22 90 30 74 52 78 C 76 82 84 58 108 62 C 132 66 142 88 166 80 C 190 72 198 44 222 50 C 246 56 258 70 282 58 C 306 46 318 28 342 34 C 366 40 378 24 398 16 C 406 13 414 12 420 10 L 420 126 L 0 126 Z"
              fill="rgba(244,244,241,.09)"
            />
            <path
              d="M0 96 C 22 90 30 74 52 78 C 76 82 84 58 108 62 C 132 66 142 88 166 80 C 190 72 198 44 222 50 C 246 56 258 70 282 58 C 306 46 318 28 342 34 C 366 40 378 24 398 16 C 406 13 414 12 420 10"
              fill="none"
              stroke="#f4f4f1"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              pathLength={1}
              className="v-dash__line"
            />
            <circle cx="420" cy="10" r="4" className="v-dash__dot" />
          </svg>
          <div className="v-dash__axis">
            <span>00:00</span>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>NOW</span>
          </div>
          <div className="v-dash__scan" />
        </div>
      </div>
    </div>
  );
}

const WAVE_BARS = Array.from({ length: 20 }, (_, index) => {
  const height = 34 + Math.round(Math.sin(index * 1.25) * 20 + Math.cos(index * 0.55) * 12);
  return Math.max(14, Math.min(92, height));
});

function AiVisual() {
  return (
    <div className="v-ai">
      <aside className="v-ai__side">
        <div className="v-ai__brand">
          <i>✦</i> ECHO
        </div>
        <span className="v-ai__new">+ Thread baru</span>
        <div className="v-ai__threads">
          <span className="is-on">Kebijakan cuti tim ops</span>
          <span>Ringkasan kontrak vendor</span>
          <span>Notulen Q3 2026</span>
          <span>Checklist onboarding</span>
        </div>
        <span className="v-ai__count">12.480 dokumen terindeks</span>
      </aside>

      <div className="v-ai__chat">
        <div className="v-ai__top">
          <span>ECHO AI · Workspace</span>
          <span className="v-ai__model">RAG · v2.4</span>
        </div>

        <div className="v-ai__msgs">
          <div className="v-ai__msg v-ai__msg--user">Berapa sisa cuti tahunan tim ops?</div>
          <div className="v-ai__msg v-ai__msg--bot">
            <span className="v-ai__avatar">E</span>
            <div>
              <p>
                Tim ops memiliki <mark>12 hari cuti</mark> tersisa, berlaku sampai 31 Desember.
                Pengajuan minimal 3 hari sebelumnya.
              </p>
              <span className="v-ai__source">
                ▣ Handbook_2026.pdf · hal. 14 <i>94% yakin</i>
              </span>
            </div>
          </div>
        </div>

        <div className="v-ai__typing">
          <span className="v-ai__wave">
            {WAVE_BARS.map((height, index) => (
              <i
                key={index}
                style={{ '--h': `${height}%`, '--i': index } as CSSProperties}
              />
            ))}
          </span>
          <small>ECHO sedang menelusuri dokumen…</small>
        </div>

        <div className="v-ai__input">
          <span>Tanya apa saja tentang dokumen Anda…</span>
          <b>↑</b>
        </div>
      </div>
    </div>
  );
}

function FinanceVisual() {
  return (
    <div className="v-fin">
      <div className="v-fin__left">
        <span className="v-kicker">TOTAL SALDO</span>
        <b className="v-fin__balance">Rp 184.250.000</b>
        <span className="v-fin__delta">↗ 12.4% bulan ini</span>

        <div className="v-fin__card">
          <div className="v-fin__card-top">
            <b>LEDGER.</b>
            <span>•••• 4021</span>
          </div>
          <div className="v-fin__chip">
            <i />
            <i />
            <i />
          </div>
          <div className="v-fin__card-bottom">
            <span>D4NN MEMBER</span>
            <span>09 / 29</span>
          </div>
          <div className="v-fin__shine" />
        </div>
      </div>

      <div className="v-fin__right">
        <div className="v-fin__panel">
          <div className="v-fin__panel-head">
            <span className="v-kicker">ARUS KAS</span>
            <b>+ Rp 14,8jt</b>
          </div>
          <svg viewBox="0 0 260 76" preserveAspectRatio="none" className="v-fin__spark">
            <path
              d="M0 62 C 18 58 24 44 42 48 C 60 52 68 34 88 38 C 108 42 118 52 136 40 C 154 28 160 14 182 22 C 204 30 214 14 236 8 L 260 4"
              fill="none"
              stroke="#f4f4f1"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              pathLength={1}
              className="v-fin__line"
            />
            <circle cx="260" cy="4" r="3.5" fill="#050505" stroke="#f4f4f1" strokeWidth="1.5" />
          </svg>
        </div>

        <div className="v-fin__txs">
          <div className="v-fin__tx">
            <i className="v-fin__ico">◆</i>
            <span>
              <b>Gaji Bulanan</b>
              <small>Hari ini · Pemasukan</small>
            </span>
            <em className="is-plus">+24.000.000</em>
          </div>
          <div className="v-fin__tx">
            <i className="v-fin__ico">●</i>
            <span>
              <b>Investasi Reksa</b>
              <small>Kemarin · Investasi</small>
            </span>
            <em>-5.000.000</em>
          </div>
          <div className="v-fin__tx">
            <i className="v-fin__ico">▣</i>
            <span>
              <b>Kopi &amp; Makan Siang</b>
              <small>Kemarin · Gaya hidup</small>
            </span>
            <em>-86.000</em>
          </div>
        </div>
      </div>
    </div>
  );
}

function DevtoolVisual() {
  return (
    <div className="v-dev">
      <span className="v-dev__bg">ORBIT</span>

      <div className="v-dev__window">
        <div className="v-dev__bar">
          <span className="v-dev__dots">
            <i />
            <i />
            <i />
          </span>
          <span>orbit — deploy</span>
          <span>~/acme-api</span>
        </div>
        <div className="v-dev__body">
          <p>
            <i>$</i> npx orbit deploy --prod
          </p>
          <p className="is-dim">
            <b>◇</b> Mendeteksi stack… Node.js 22 · TypeScript
          </p>
          <p className="is-dim">
            <b>◇</b> Build image… <em>selesai</em> (14.2s)
          </p>
          <p className="is-dim">
            <b>◇</b> Push registry… <em>selesai</em>
          </p>
          <p className="is-ok">
            <b>●</b> Deployed → acme-api.orbit.run
          </p>
          <p className="is-ok">
            <b>✓</b> Zero downtime · 0 errors · 38s total
          </p>
          <p className="is-prompt">
            <i>$</i>
            <span className="v-dev__caret" />
          </p>
        </div>
        <div className="v-dev__progress">
          <span />
        </div>
      </div>

      <div className="v-dev__badge">
        <b>4.2K</b>
        <span>stars on GitHub</span>
      </div>
      <div className="v-dev__chip v-dev__chip--a">orbit.config.ts</div>
      <div className="v-dev__chip v-dev__chip--b">v2.4.0</div>
    </div>
  );
}

function StudioVisual() {
  return (
    <div className="v-studio">
      <div className="v-studio__poster">
        <div className="v-studio__top">
          <span>NOIR® STUDIO</span>
          <span>SELECTED WORK — 23/26</span>
        </div>

        <div className="v-studio__giant">
          <span>NO</span>
          <span className="v-studio__outline">IR</span>
        </div>

        <div className="v-studio__mid">
          <span>Brand / Digital / Motion</span>
          <span>Jakarta — Worldwide</span>
        </div>

        <div className="v-studio__foot">
          <span>SCROLL TO EXPLORE</span>
          <span>© 2026</span>
        </div>

        <div className="v-studio__disc">
          <span>
            SHOW
            <br />
            REEL
          </span>
          <i>↗</i>
        </div>
        <div className="v-studio__ring" />
      </div>

      <div className="v-studio__strip">
        <span>ART DIRECTION</span>
        <i>✦</i>
        <span>WEB EXPERIENCES</span>
        <i>✦</i>
        <span>MOTION</span>
        <i>✦</i>
        <span>IDENTITY</span>
      </div>
    </div>
  );
}

function renderVisual(type: string): ReactNode {
  switch (type) {
    case 'commerce':
      return <CommerceVisual />;
    case 'dashboard':
      return <DashboardVisual />;
    case 'ai':
      return <AiVisual />;
    case 'finance':
      return <FinanceVisual />;
    case 'devtool':
      return <DevtoolVisual />;
    case 'studio':
      return <StudioVisual />;
    default:
      return <CommerceVisual />;
  }
}

export function ProjectVisual({ type }: { type: string }) {
  return (
    <div className={`visual visual--${type}`} aria-hidden="true">
      <BrowserBar type={type} />
      <div className="visual__stage">{renderVisual(type)}</div>
    </div>
  );
}
