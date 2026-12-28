# D4NN® — Portfolio

Portofolio full-stack **D4NN** bertema hitam-putih: React 19 + TypeScript + Vite di frontend, Express 5 + SQLite (`node:sqlite`) di backend. Semua visual proyek, animasi, dan interaksi dibuat dengan CSS/SVG/Canvas — tanpa gambar stok, tanpa font eksternal, dan tanpa warna selain monokrom.

## Fitur

- **Animasi & interaksi** — preloader bertahap, custom cursor, particle canvas di hero, marquee, reveal on scroll, tilt + spotlight kartu proyek, count-up statistik, transisi modal, dan smooth scroll (Lenis). Semua dinonaktifkan/disederhanakan secara otomatis untuk `prefers-reduced-motion: reduce`.
- **Konten kredibilitas** — section Testimoni, paket layanan & harga (`#layanan`), proses kerja, FAQ accordion, statistik About, dan unduhan CV.
- **Studi kasus deep-link** — setiap proyek punya halaman `/work/:slug` yang dirender server (status 200) dengan meta unik, canonical, OG image dinamis, JSON-LD `CreativeWork` + `BreadcrumbList`, serta tombol like dan CTA.
- **SEO & share kit** — `robots.txt`, `sitemap.xml` (hanya proyek terbit), canonical, Open Graph/Twitter Card, JSON-LD `Person`/`WebSite`/`FAQPage`, OG image PNG 1200×630 (`/og/default.png`, `/og/:slug.png`), dan **404 asli** (HTTP 404) untuk proyek/halaman yang tidak ada.
- **Admin dashboard aman** — login kunci admin dengan sesi cookie `HttpOnly` + `SameSite=Strict` + `Secure` di HTTPS, token 256-bit yang hanya disimpan sebagai hash SHA-256 di SQLite. Fitur: Inbox pesan (tandai dibaca/belum, hapus), CRUD proyek termasuk **draft/terbit**, unggulan, reorder, dan pengaturan status ketersediaan publik.
- **Form kontak** — validasi klien + server, error per field, honeypot anti-bot, rate limit, dan pesan tersimpan di database.
- **API publik** — daftar & filter proyek, detail, like real-time, statistik kunjungan, ketersediaan.
- **Aman & siap produksi** — Helmet CSP dengan nonce untuk JSON-LD, kompresi, rate limit per endpoint, validasi input server-side, `trust proxy`, fail-fast konfigurasi produksi.
- **Aksesibel & responsif** — navigasi keyboard, skip link, fokus terlihat, ARIA pada modal/menu/tab/form, `inert` pada panel tertutup, layout mobile-first, dan dukungan penuh `prefers-reduced-motion`.
- **Siap deploy** — Dockerfile multi-stage non-root, Docker Compose, Caddy (HTTPS otomatis), workflow CI + rilis image GHCR, dan panduan VPS lengkap di [`docs/DEPLOY.md`](docs/DEPLOY.md).

## Stack

| Lapisan | Teknologi |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, Lenis, lucide-react, font di-host sendiri (Syne, Space Grotesk, Instrument Serif, JetBrains Mono) |
| Backend | Node.js ≥ 22.5, Express 5, `node:sqlite` (`DatabaseSync`), helmet, compression, `@resvg/resvg-js` untuk OG image |
| Database | SQLite — `server/data/portfolio.db` (auto-create, migrasi idempoten, seed 6 proyek) |
| Testing | Vitest + Supertest (API, auth, SEO, DB) dan Playwright + axe-core (E2E browser & aksesibilitas) |
| Deploy | Docker multi-stage, Docker Compose, Caddy, GitHub Actions, GHCR |

## Menjalankan Lokal

Butuh **Node.js 22.5+** (disarankan 22 LTS terbaru).

```bash
npm install

# Development: API (8787) + Vite dev server (5173, proxy /api)
npm run dev

# Build produksi lalu jalankan satu server (frontend + API + SEO di 8787)
npm run build
npm start
```

Buka `http://localhost:8787`; dashboard admin di `http://localhost:8787/admin`.

> Saat development, Vite (5173) hanya untuk aset & HMR. Redirect server-side `/work/:slug`, `/admin`, sitemap, dan OG image diuji lewat build produksi (`npm run build && npm start`).

### Menjalankan dengan Docker

```bash
cp .env.example .env    # ganti ADMIN_KEY
docker compose up -d --build
```

Panduan lengkap (termasuk VPS + Caddy + GHCR + backup/restore) ada di [`docs/DEPLOY.md`](docs/DEPLOY.md).

## Script

| Script | Fungsi |
| --- | --- |
| `npm run dev` | Jalankan API (`--watch`) dan Vite dev server sekaligus |
| `npm run dev:client` | Hanya Vite dev server (port 5173) |
| `npm run dev:server` | Hanya server Express dengan watch mode (port 8787) |
| `npm run typecheck` | TypeScript `tsc --noEmit` |
| `npm run build` | Type-check lalu build frontend ke `dist/` |
| `npm start` | Serve `dist/` + API + SEO routes dari Express |
| `npm test` | Unit/API test Vitest (DB sementara, tidak menyentuh DB asli) |
| `npm run test:watch` | Vitest watch mode |
| `npm run test:e2e` | Playwright E2E terhadap build produksi + DB sementara (jalankan `npm run build` dulu) |
| `npm run db:backup` | Backup konsisten SQLite (`VACUUM INTO`) ke folder backup + rotasi |
| `npm run db:reset` | Hapus database (`DB_PATH`/default) lalu buat ulang + seed |
| `npm run og` | Generate ulang `public/og/default.png` dari template di `server/og.js` |
| `npm run cv:placeholder` | Generate ulang placeholder `public/cv-d4nn.pdf` |

> `npm run db:reset` menghapus `server/data/portfolio.db*` (atau `DB_PATH`). Jalankan saat server berhenti. Backup dulu dengan `npm run db:backup` bila perlu.

### Testing

```bash
npm run typecheck
npm test            # Vitest: API publik/admin, auth cookie, SEO, OG, konfigurasi, migrasi & backup/restore DB
npm run build
npm run test:e2e    # Playwright: beranda, filter, modal, like, kontak, studi kasus, 404, admin, mobile, reduced motion, axe-core (WCAG 2.1 A/AA)
```

- Tes selalu memakai database sementara di folder temp/`test-results/`, bukan `server/data/portfolio.db`.
- `tests/e2e/a11y.spec.ts` menjalankan `axe-core` pada beranda, modal, studi kasus, 404, login/admin, dan menu mobile; pelanggaran kontras/ARIA/semantik menggagalkan CI.
- Playwright lokal memakai Google Chrome yang terpasang. Jika tidak ada, jalankan `npx playwright install chromium` lalu `PW_CHANNEL=chromium npm run test:e2e` (PowerShell: `$env:PW_CHANNEL="chromium"; npm run test:e2e`). Di CI otomatis memakai Chromium bawaan Playwright.

## Environment Variables

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `PORT` | `8787` | Port server Express |
| `ADMIN_KEY` | `d4nn-admin` (dev) | Kunci admin untuk login di `/admin`. **Wajib** diisi kunci acak ≥ 8 karakter saat `NODE_ENV=production`; server menolak start bila kosong/default/terlalu pendek |
| `SITE_URL` | `http://localhost:<PORT>` | URL publik tanpa trailing slash; dipakai canonical, sitemap, robots, OG image, JSON-LD |
| `DB_PATH` | `server/data/portfolio.db` | Lokasi file SQLite |
| `NODE_ENV` | `development` | `production` mengaktifkan HSTS + validasi konfigurasi ketat; `test` mematikan log API |
| `COOKIE_SECURE` | otomatis | `true`/`false` untuk memaksa flag `Secure` pada cookie admin. Kosong = mengikuti protokol request (otomatis `Secure` di HTTPS/balik proxy) |
| `BACKUP_DIR` | `<folder DB>/backups` | Tujuan file backup `npm run db:backup` |
| `BACKUP_KEEP` | `14` | Jumlah file backup terbaru yang disimpan |

Contoh (PowerShell):

```powershell
$env:ADMIN_KEY = "kunci-rahasia-panjang"; $env:SITE_URL = "https://d4nn.dev"; $env:PORT = "8080"; npm start
```

> **Penting:** ganti `ADMIN_KEY` default sebelum deploy ke publik. Jangan commit `.env` atau `.env.production`.

## API

Semua rute di bawah `/api` mengembalikan JSON dan diberi `Cache-Control: no-store`.

### Publik

| Method | Endpoint | Keterangan |
| --- | --- | --- |
| `GET` | `/api/health` | Status server untuk healthcheck |
| `GET` | `/api/site` | Ketersediaan publik `{ open, label, closedLabel }` |
| `GET` | `/api/projects?category=AI` | Proyek terbit + jumlah per kategori (`Semua`, `Web App`, `SaaS`, `AI`, `Open Source`). Kategori tidak dikenal = tanpa filter |
| `GET` | `/api/projects/:slug` | Detail proyek terbit (404 untuk draft/tidak ada) |
| `POST` | `/api/projects/:slug/like` | Tambah like, mengembalikan jumlah terbaru (rate limit 40/menit) |
| `GET` | `/api/stats` | Statistik publik: `visits`, `projects`, `messages`, `likes`, `launches` |
| `POST` | `/api/visits` | Tambah 1 kunjungan (dipanggil sekali per sesi browser, rate limit 60/menit) |
| `POST` | `/api/contact` | Kirim pesan; field: `name`, `email`, `projectType`, `budget`, `message`, `company` (opsional), honeypot `website` (rate limit 6/10 menit) |

Nilai `projectType` valid: `Website / Web App`, `SaaS Product`, `AI Integration`, `E-commerce`, `Creative & Motion`, `Lainnya`.

Nilai `budget` valid: `< Rp10jt`, `Rp10jt - Rp30jt`, `Rp30jt - Rp75jt`, `> Rp75jt`, `Belum tahu`.

### Admin

Autentikasi memakai cookie sesi `d4nn_admin` (`HttpOnly`, `SameSite=Strict`, `Path=/api/admin`, `Max-Age=604800`, `Secure` di HTTPS). Token acak 256-bit; database hanya menyimpan hash SHA-256. **Semua request yang mengubah state** (logout, pesan, proyek, pengaturan) wajib menyertakan header `X-Requested-With: d4nn-admin` sebagai pertahanan CSRF tambahan.

| Method | Endpoint | Keterangan |
| --- | --- | --- |
| `POST` | `/api/admin/login` | Body `{ "key": "..." }` → set cookie sesi (rate limit 12/10 menit) |
| `POST` | `/api/admin/logout` | Cabut sesi di server + hapus cookie |
| `GET` | `/api/admin/overview` | Statistik admin, daftar pesan, ranking like proyek, meta database |
| `PATCH` | `/api/admin/messages/:id` | Ubah status pesan (`{ "status": "read" \| "unread" }`) |
| `DELETE` | `/api/admin/messages/:id` | Hapus pesan |
| `GET` | `/api/admin/projects` | Semua proyek (termasuk draft), urut unggulan lalu `sort_order` |
| `POST` | `/api/admin/projects` | Buat proyek (validasi field; 422 dengan `fields`) |
| `POST` | `/api/admin/projects/reorder` | Body `{ "ids": [..semua id proyek..] }` → atur `sort_order` |
| `PUT` | `/api/admin/projects/:id` | Perbarui proyek |
| `DELETE` | `/api/admin/projects/:id` | Hapus proyek |
| `PUT` | `/api/admin/settings` | Body `{ "availability": { "open", "label", "closedLabel" } }` |

Proyek draft (`published: false`) tidak muncul di daftar publik, kategori, statistik, like, sitemap, OG image, atau halaman `/work/:slug` (404). Jika `NODE_ENV=production` dan login gagal, sesi yang sudah kedaluwarsa otomatis dihapus dan cookie dibersihkan.

### Rute Non-API

| Rute | Keterangan |
| --- | --- |
| `/` | SPA beranda + meta/JSON-LD disuntikkan server |
| `/work/:slug` | Halaman studi kasus (200) atau halaman 404 asli (404) |
| `/admin` | Shell admin `noindex, nofollow` |
| `/robots.txt`, `/sitemap.xml` | SEO assets dinamis mengikuti `SITE_URL` dan proyek terbit |
| `/og/default.png`, `/og/:slug.png` | OG image PNG 1200×630 (di-cache di memori) |
| path lain | HTTP 404 asli dengan halaman NotFound yang tetap interaktif |

## Dashboard Admin (`/admin`)

1. Buka `/admin`, masukkan `ADMIN_KEY`.
2. **Inbox** — baca pesan masuk, filter belum dibaca, tandai dibaca/belum, hapus.
3. **Proyek** — tambah/edit proyek dengan form lengkap (validasi per field), atur status draft/terbit, tandai unggulan (kartu lebar penuh), ubah urutan dengan tombol naik/turun, hapus dengan konfirmasi, dan pratinjau halaman studi kasus.
4. **Pengaturan** — toggle ketersediaan untuk proyek baru beserta label buka/tutup. Perubahan langsung tampil di hero, navbar, footer, kontak, dan studi kasus.

Sesi disimpan di cookie `HttpOnly` (tidak pernah dibaca JavaScript, tidak memakai `sessionStorage`/`localStorage`), sehingga bertahan saat reload dan otomatis berakhir saat logout atau kedaluwarsa (7 hari).

## Kustomisasi

| Yang ingin diubah | File |
| --- | --- |
| Identitas, navigasi, teks About/Now/Stats, layanan/paket, proses, testimoni, FAQ | `src/lib/site.ts` |
| Konten bersama server (identitas, FAQ, kategori, tipe proyek, budget, ketersediaan default) | `shared/site-content.json` |
| Data proyek awal (judul, kategori, metrik, fitur, stack, link, tipe visual) | `server/seed-data.js` |
| Data proyek yang sudah berjalan | Dashboard `/admin` atau database SQLite |
| Tipe visual proyek (`commerce`, `dashboard`, `ai`, `finance`, `devtool`, `studio`) | `src/components/ProjectVisual.tsx` |
| Tema, token warna, spacing, tipografi | `src/styles/global.css` |
| Gaya per bagian | `src/styles/{fonts,hero,work,visuals,visuals-more,sections,sections-extra,contact,overlays,admin,pages}.css` |
| Template OG image & teks default | `server/og.js` (setelah ubah, jalankan `npm run og`) |
| Template HTML & preload font | `index.html` |
| Font self-hosted + lisensi OFL | `public/fonts/`, `src/styles/fonts.css` |

> Untuk proyek yang sudah ada di database, mengubah `server/seed-data.js` tidak otomatis menimpa data. Edit lewat `/admin`, atau backup lalu jalankan `npm run db:reset` untuk kembali ke data seed.

### Placeholder yang perlu diganti sebelum go-live

- Email `hello@d4nn.dev` dan tautan `mailto:` — `src/lib/site.ts`, `shared/site-content.json`.
- Tautan sosial `https://github.com/d4nn`, `https://www.linkedin.com/in/d4nn`, `https://x.com/d4nn` — kedua file di atas.
- Link proyek seed (`https://example.com`, `https://github.com/...`) — `server/seed-data.js` atau dashboard admin.
- **Testimoni** (3 kutipan) — `TESTIMONIALS` di `src/lib/site.ts` (saat ini placeholder).
- **Paket layanan & harga** — `SERVICE_PACKAGES` di `src/lib/site.ts`.
- **CV** `public/cv-d4nn.pdf` — masih placeholder; ganti dengan PDF asli (atau generate ulang dengan `npm run cv:placeholder`).
- Teks OG default "FULL STACK DEVELOPER" / branding — `server/og.js` dan `scripts/generate-og.mjs`, lalu `npm run og`.
- Kunci admin default `d4nn-admin` — wajib diganti lewat `ADMIN_KEY` di produksi.
- Domain di `SITE_URL` — sesuaikan dengan domain final.

## Struktur Proyek

```
.
├─ index.html                 # template SPA + marker <!--seo:start-->…<!--seo:end-->
├─ public/
│  ├─ fonts/                  # font woff2 self-hosted + lisensi OFL
│  ├─ og/default.png          # OG image default (di-generate npm run og)
│  ├─ cv-d4nn.pdf             # placeholder CV
│  └─ favicon.svg
├─ shared/site-content.json   # konten bersama server (FAQ, identitas, kategori, dll.)
├─ scripts/
│  ├─ generate-og.mjs         # generate OG default
│  ├─ generate-cv-placeholder.mjs
│  └─ start-e2e-server.mjs    # server E2E dengan DB sementara
├─ src/
│  ├─ App.tsx                 # router + lazy pages + pemuatan ketersediaan
│  ├─ main.tsx                # entry + import CSS
│  ├─ pages/                  # HomePage, CaseStudyPage, NotFoundPage
│  ├─ components/             # Navbar, Hero(+Canvas), Work, ProjectModal, ProjectVisual,
│  │                          # Testimonials, About, Stack, Services, Process, Faq,
│  │                          # Contact, Footer, Admin, Preloader, PageChrome, Cursor, ...
│  ├─ hooks/                  # useRevealObserver, useInView, useLocalTime, useDocumentMeta, useSmoothScroll
│  ├─ lib/                    # api, router, meta, scroll, likes, site, format
│  ├─ styles/                 # CSS modular per bagian + fonts.css
│  └─ types.ts
├─ server/
│  ├─ index.js                # entry: load config, DB, listen + graceful shutdown
│  ├─ app.js                  # createApp(): API, auth, SEO, OG, static, 404, error handler
│  ├─ config.js               # loadConfig / validateConfig (fail-fast di production)
│  ├─ db.js                   # createDatabase(): skema, migrasi idempoten, query, seed
│  ├─ auth.js                 # sesi cookie, hash token, requireAdmin, CSRF header
│  ├─ validation.js           # validasi proyek, kontak, ketersediaan
│  ├─ seo.js                  # meta, JSON-LD, sitemap, robots, template injection
│  ├─ og.js                   # render PNG 1200×630 dengan resvg
│  ├─ content.js, seed-data.js
│  ├─ backup.js               # createBackup() + CLI npm run db:backup
│  ├─ reset.js                # CLI npm run db:reset
│  ├─ assets/fonts/           # font TTF untuk renderer OG
│  └─ data/                   # portfolio.db + backups/ (gitignored)
├─ tests/
│  ├─ api-public.test.js, api-admin.test.js, seo.test.js, config-auth.test.js
│  ├─ helpers.js
│  └─ e2e/                    # home.spec.ts, routes.spec.ts, admin.spec.ts, ...
├─ deploy/Caddyfile           # reverse proxy HTTPS otomatis
├─ docs/DEPLOY.md             # panduan deploy VPS, backup/restore, troubleshooting
├─ .github/workflows/         # ci.yml + release.yml (GHCR)
├─ Dockerfile, .dockerignore
├─ docker-compose.yml         # lokal / single container
├─ docker-compose.prod.yml    # produksi: app + Caddy + volume
├─ .env.example, .env.production.example
├─ vite.config.ts, vitest.config.js, playwright.config.ts, tsconfig.json
└─ package.json
```

## Catatan Produksi

- **Satu proses, satu volume.** Rate limit dan cache OG disimpan di memori — cocok untuk satu instance. Untuk multi-instance, pindahkan rate limit ke Redis dan OG cache ke CDN/disk bersama.
- **Reverse proxy.** Express memakai `trust proxy = 1`; pastikan hanya ada satu proxy tepercaya di depan app (Caddy pada compose produksi sudah sesuai). Ini membuat `req.secure`, cookie `Secure`, dan rate limit per-IP bekerja benar.
- **CSP.** `script-src 'self' 'nonce-…'` (nonce hanya untuk JSON-LD server), `style-src 'self' 'unsafe-inline'` (diperlukan untuk style dinamis React), `img-src 'self' data:`, `font-src 'self' data:`, `frame-ancestors 'none'`.
- **Backup.** `npm run db:backup` memakai `VACUUM INTO` sehingga aman saat server hidup, lalu merotasi file lama sesuai `BACKUP_KEEP`. Salin backup ke luar VPS.
- **Migrasi.** Database lama otomatis mendapat kolom/tabel baru saat start tanpa menghapus data. Tetap backup sebelum update.
- **Reduced motion.** Pengguna dengan `prefers-reduced-motion: reduce` tidak menjalankan preloader, Lenis, tilt kartu, maupun animasi reveal.

## Lisensi & Kredit

- Font: Syne, Space Grotesk, Instrument Serif, JetBrains Mono — SIL Open Font License (lihat file `OFL-*.txt` di `public/fonts/` dan `server/assets/fonts/`).
- Ikon: [lucide-react](https://lucide.dev) (ISC).
- Kode portofolio: milik D4NN.
