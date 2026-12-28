# Panduan Deploy — D4NN® Portfolio

Panduan ini mencakup menjalankan stack dengan Docker di lokal, deploy produksi ke VPS memakai **Docker Compose + Caddy (HTTPS otomatis) + image GHCR**, alur CI/CD GitHub Actions, backup/restore database SQLite, update, dan rollback.

> **Singkatnya:** satu container Node menjalankan Express (API + serve `dist/` + SEO/OG) dan menyimpan data di volume `/app/server/data`. Di produksi, Caddy menjadi reverse proxy HTTPS di depan container tersebut.

---

## 1. Arsitektur Produksi

```
Internet (HTTPS 443)
        │
        ▼
┌──────────────────────┐        ┌──────────────────────────────┐
│ Caddy (container)    │ ─────▶ │ app (container, port 8787)    │
│ TLS otomatis (ACME)  │  HTTP  │ Express 5 + node:sqlite       │
│ gzip/zstd, headers   │        │ dist/ + /api + SEO + OG PNG   │
└──────────────────────┘        └──────────────┬───────────────┘
        ▲                                      │
   ports 80/443                    volume d4nn_data (/app/server/data)
                                    ├─ portfolio.db
                                    └─ backups/portfolio-*.db
```

- **Satu origin** untuk frontend, API, sitemap, dan OG image — tidak perlu konfigurasi CORS.
- **Cookie admin** (`d4nn_admin`) bersifat `HttpOnly`, `SameSite=Strict`, `Path=/api/admin`, dan otomatis `Secure` di belakang Caddy (Express `trust proxy` + `X-Forwarded-Proto`).
- **Migrasi database** berjalan otomatis dan idempoten saat container start (`published`, `updated_at`, tabel `admin_sessions`, `settings`).

---

## 2. Menjalankan Lokal dengan Docker

Prasyarat: Docker Engine + Docker Compose v2.

```bash
cp .env.example .env
# Edit .env: ganti ADMIN_KEY dengan kunci acak (minimal 8 karakter).
# Untuk uji lokal tanpa HTTPS, COOKIE_SECURE=false atau kosongkan.
docker compose up -d --build
```

Buka:

- Situs: `http://localhost:8787`
- Admin: `http://localhost:8787/admin` (masuk dengan `ADMIN_KEY` dari `.env`)

Perintah berguna:

```bash
docker compose logs -f app
docker compose ps
docker compose down            # container berhenti, volume data tetap ada
docker compose down -v         # HATI-HATI: menghapus volume database
```

Data tersimpan di named volume `d4nn_data`. Image dibangun multi-stage (`node:22-bookworm-slim`), dependency dev di-prune, dan proses berjalan sebagai user non-root `node`.

### Tanpa Docker (lokal)

```bash
npm install
npm run build
ADMIN_KEY="kunci-lokal-panjang" npm start
```

Atau untuk pengembangan: `npm run dev` (Vite di 5173, API di 8787).

---

## 3. Persiapan Repository & Image GHCR

Workflow `.github/workflows/release.yml` membangun image multi-arch (`linux/amd64`, `linux/arm64`) dan mendorongnya ke GitHub Container Registry setiap kali tag `v*` di-push.

1. Push repo ke GitHub (branch `main`).
2. Pastikan Actions aktif di repo **Settings → Actions → General**.
3. Buat rilis pertama:

   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```

4. Tunggu workflow **Release container image** selesai. Image akan tersedia di:

   ```
   ghcr.io/<owner>/<repo>:1.0.0
   ghcr.io/<owner>/<repo>:1.0
   ghcr.io/<owner>/<repo>:latest
   ```

   > Nama image di GHCR selalu huruf kecil. Workflow sudah mengonversi `github.repository` ke lowercase.

5. Visibilitas package: secara default package yang dibuat `GITHUB_TOKEN` bisa **private**. Pilih salah satu:
   - **Public (paling mudah):** GitHub → Packages → pilih package → *Package settings* → *Change visibility* → Public.
   - **Private:** di VPS lakukan login dengan Personal Access Token (classic) ber-scope `read:packages`:

     ```bash
     echo "$GHCR_TOKEN" | docker login ghcr.io -u <username-github> --password-stdin
     ```

Jika registry dipakai privat, tambahkan login yang sama sebelum `docker compose pull` di VPS.

---

## 4. Deploy ke VPS

Prasyarat:

- VPS Linux (Ubuntu 22.04/24.04 atau Debian 12) dengan Docker Engine + Compose v2.
- Domain yang **A record**-nya (dan AAAA bila ada IPv6) mengarah ke IP VPS.
- Port **80** dan **443** (TCP) serta **443/UDP** (HTTP/3) terbuka di firewall/security group.
- Contoh firewall UFW:

  ```bash
  sudo ufw allow OpenSSH
  sudo ufw allow 80/tcp
  sudo ufw allow 443/tcp
  sudo ufw allow 443/udp
  sudo ufw enable
  ```

### 4.1 Siapkan direktori

```bash
sudo mkdir -p /opt/d4nn && sudo chown "$USER":"$USER" /opt/d4nn
cd /opt/d4nn
```

Salin file berikut dari repo (minimal):

- `docker-compose.prod.yml`
- `deploy/Caddyfile`
- `.env.production.example` → disalin menjadi `.env.production`

### 4.2 Buat file environment

**`.env`** — untuk interpolasi Docker Compose:

```dotenv
SITE_DOMAIN=d4nn.dev
GHCR_IMAGE=ghcr.io/<owner>/<repo>
IMAGE_TAG=1.0.0
```

**`.env.production`** — untuk environment container app (jangan pernah di-commit):

```dotenv
ADMIN_KEY=<hasil openssl rand -base64 32>
SITE_URL=https://d4nn.dev
COOKIE_SECURE=true
BACKUP_KEEP=14
```

Buat kunci admin:

```bash
openssl rand -base64 32
```

> App **menolak start** jika `NODE_ENV=production` dan `ADMIN_KEY` kosong, masih `d4nn-admin`, atau kurang dari 8 karakter. Ini disengaja (fail-fast).

### 4.3 Jalankan

```bash
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d
docker compose -f docker-compose.prod.yml ps
```

Caddy akan meminta sertifikat TLS otomatis saat pertama kali diakses. Cek log bila ada kendala:

```bash
docker compose -f docker-compose.prod.yml logs -f caddy
docker compose -f docker-compose.prod.yml logs -f app
```

### 4.4 Verifikasi

```bash
curl -fsS https://d4nn.dev/api/health
curl -fsS https://d4nn.dev/api/projects | head -c 200
curl -fsS -I https://d4nn.dev/work/mono-commerce | head -n 5
curl -fsS https://d4nn.dev/sitemap.xml | head -n 20
curl -fsS https://d4nn.dev/robots.txt
curl -s -o /dev/null -w '%{http_code}\n' https://d4nn.dev/work/tidak-ada   # harus 404
```

Checklist manual:

- [ ] Beranda tampil, 6 proyek muncul, filter & modal bekerja.
- [ ] `/work/mono-commerce` bisa dibuka langsung (deep link) dan OG image `/og/mono-commerce.png` tampil.
- [ ] `/admin` bisa login dengan `ADMIN_KEY`, buat draft → tidak muncul di publik, terbitkan → muncul.
- [ ] Ubah status ketersediaan di tab Pengaturan → navbar/hero/kontak ikut berubah.
- [ ] Kirim pesan dari form kontak → muncul di Inbox admin.
- [ ] `https://d4nn.dev/robots.txt` menunjuk ke sitemap domain yang benar.

---

## 5. Update & Rollback

### Update

1. Di lokal: commit, tag versi baru, push:

   ```bash
   git tag v1.1.0
   git push origin v1.1.0
   ```

2. Tunggu workflow release selesai.
3. **Backup dulu** (lihat bagian 6).
4. Di VPS:

   ```bash
   cd /opt/d4nn
   # Opsional: ubah IMAGE_TAG=1.1.0 di .env atau override lewat environment:
   IMAGE_TAG=1.1.0 docker compose -f docker-compose.prod.yml pull app
   IMAGE_TAG=1.1.0 docker compose -f docker-compose.prod.yml up -d
   ```

   Catatan: `IMAGE_TAG=... docker compose ... up -d` hanya mengubah nilai untuk perintah itu; agar permanen, ubah `IMAGE_TAG` di `.env`. Jika `.env` sudah diubah, cukup `pull` lalu `up -d`.

5. Cek `docker compose -f docker-compose.prod.yml ps` dan log. Migrasi skema berjalan otomatis.

### Rollback

```bash
# Ganti IMAGE_TAG di .env ke versi sebelumnya, lalu:
docker compose -f docker-compose.prod.yml pull app
docker compose -f docker-compose.prod.yml up -d
```

Jika rilis baru merusak data, restore backup database (bagian 6) **sebelum** menaikkan versi lama.

---

## 6. Backup & Restore Database

Database SQLite berada di volume `d4nn_data` pada `/app/server/data/portfolio.db`. Backup memakai `VACUUM INTO` sehingga aman dijalankan saat aplikasi hidup.

### Manual

```bash
docker compose -f docker-compose.prod.yml exec app npm run db:backup
```

Hasil tersimpan di `/app/server/data/backups/portfolio-YYYYMMDDTHHMMSSZ.db` di dalam container (rotasi otomatis menyisakan `BACKUP_KEEP`, default 14 file).

### Salin ke host / offsite

```bash
mkdir -p /opt/d4nn/backups
docker compose -f docker-compose.prod.yml cp app:/app/server/data/backups/. /opt/d4nn/backups/
```

Salin juga ke penyimpanan eksternal (S3, rclone, dsb.) agar tidak hanya tersimpan di VPS yang sama.

### Cron harian di VPS

```cron
0 3 * * * cd /opt/d4nn && docker compose -f docker-compose.prod.yml exec -T app npm run db:backup >> /var/log/d4nn-backup.log 2>&1
15 3 * * * mkdir -p /opt/d4nn/backups && cd /opt/d4nn && docker compose -f docker-compose.prod.yml cp app:/app/server/data/backups/. /opt/d4nn/backups/ >> /var/log/d4nn-backup.log 2>&1
```

### Restore

```bash
cd /opt/d4nn
docker compose -f docker-compose.prod.yml stop app

docker compose -f docker-compose.prod.yml run --rm --no-deps \
  -v "/opt/d4nn/backups/portfolio-YYYYMMDDTHHMMSSZ.db:/restore.db:ro" \
  app sh -c 'rm -f /app/server/data/portfolio.db-wal /app/server/data/portfolio.db-shm && cp /restore.db /app/server/data/portfolio.db'

docker compose -f docker-compose.prod.yml up -d app
docker compose -f docker-compose.prod.yml logs -f app
```

Verifikasi jumlah proyek/pesan setelah restore lewat `/admin` atau `curl -fsS https://d4nn.dev/api/stats`.

> Uji restore secara berkala di lingkungan terpisah. Backup yang belum pernah diuji restore belum bisa diandalkan.

---

## 7. CI/CD (GitHub Actions)

| Workflow | Pemicu | Isi |
| --- | --- | --- |
| `.github/workflows/ci.yml` | push/PR ke `main`, manual | `npm ci` → `typecheck` → `vitest` (API/SEO/auth) → `build` → Playwright E2E (Chromium) → build image Docker + smoke test container (`/api/health`, `/api/projects`, `/`, `/sitemap.xml`, `/og/default.png`, 404) |
| `.github/workflows/release.yml` | tag `v*` | build multi-arch image dan push ke GHCR dengan tag semver (`1.2.3`, `1.2`) + `latest` |

Laporan Playwright diunggah sebagai artifact bila E2E gagal.

---

## 8. Alternatif Tanpa Docker / PaaS

### VPS manual (Node + systemd + Caddy)

1. Install Node.js 22 LTS (≥ 22.5, karena memakai `node:sqlite`), clone repo ke `/opt/d4nn`, jalankan `npm ci && npm run build`.
2. Buat `/etc/d4nn.env` (mode `600`) berisi `NODE_ENV=production`, `PORT=8787`, `ADMIN_KEY=...`, `SITE_URL=https://d4nn.dev`, `DB_PATH=/var/lib/d4nn/portfolio.db`.
3. Unit systemd:

   ```ini
   [Unit]
   Description=D4NN Portfolio
   After=network.target

   [Service]
   WorkingDirectory=/opt/d4nn
   ExecStart=/usr/bin/npm start
   EnvironmentFile=/etc/d4nn.env
   Restart=always
   RestartSec=3
   User=d4nn

   [Install]
   WantedBy=multi-user.target
   ```

4. Caddy di host cukup `d4nn.dev { reverse_proxy 127.0.0.1:8787 }`.
5. Backup: `npm run db:backup` dengan `DB_PATH` yang sama.

### PaaS (Railway / Render / Fly.io)

Dockerfile sudah siap dipakai. Syarat utamanya:

- Set environment `ADMIN_KEY` (acak, kuat), `SITE_URL=https://domain-anda`, `COOKIE_SECURE=true`.
- Pasang **persistent volume** di `/app/server/data` agar database dan backup tidak hilang saat redeploy.
- Pastikan platform meneruskan `X-Forwarded-Proto` (umumnya sudah) dan hanya satu hop proxy.
- Untuk Fly.io/Render, health check path: `/api/health`.

---

## 9. Troubleshooting

| Gejala | Penyebab & solusi |
| --- | --- |
| Container `app` langsung restart | Cek `docker compose -f docker-compose.prod.yml logs app`. Biasanya `ADMIN_KEY` kosong/default/terlalu pendek atau `SITE_URL` tidak valid. |
| Caddy gagal menerbitkan sertifikat | DNS belum mengarah ke IP VPS, port 80/443 tertutup, atau domain salah di `SITE_DOMAIN`. Cek log Caddy. |
| 502 Bad Gateway | `app` belum sehat. Cek `docker compose ... ps` dan log app. |
| Login berhasil tapi langsung terlempar lagi | Cookie `Secure` tidak terkirim. Pastikan akses via HTTPS dan `SITE_URL` memakai `https://`; di belakang Caddy `trust proxy` sudah aktif. Untuk uji HTTP lokal set `COOKIE_SECURE=false`. |
| Volume permission denied | Volume harus dibuat dari image (direktori sudah dimiliki user `node`, uid 1000). Jika memakai bind mount host, jalankan `sudo chown -R 1000:1000 ./data`. |
| `npm run db:backup` tidak menemukan DB | Pastikan `DB_PATH` benar. Di container default `/app/server/data/portfolio.db`. |
| Canonical/sitemap memakai `localhost` | `SITE_URL` belum di-set di environment produksi. Perbaiki lalu restart container. |
| Like/contact terkena 429 | Rate limit in-memory: contact 6/10 menit, login 12/10 menit, like 40/menit, visits 60/menit per IP. Tunggu jendela berikutnya atau restart untuk mereset di lingkungan uji. |

---

## 10. Checklist Keamanan Sebelum Go-Live

- [ ] `ADMIN_KEY` acak ≥ 32 byte, disimpan hanya di `.env.production` / secret manager.
- [ ] `SITE_URL` memakai domain HTTPS final.
- [ ] `COOKIE_SECURE=true` dan akses hanya lewat HTTPS.
- [ ] `.env`, `.env.production`, database, dan folder backup tidak masuk git (sudah ada di `.gitignore`).
- [ ] Port 8787 **tidak** dibuka langsung ke publik di VPS (hanya lewat Caddy).
- [ ] Backup terjadwal + offsite, dan pernah diuji restore.
- [ ] Placeholder konten sudah diganti (email, sosial, link proyek, CV, testimoni, paket layanan — lihat README).
- [ ] `/admin` tidak diindeks (robots + meta `noindex`) dan kunci default tidak dipakai.
- [ ] Uji `npm test`, `npm run test:e2e`, dan `npm run build` lulus di CI.
