import { expect, test } from '@playwright/test';
import { gotoHome } from './helpers';

test.describe('Deep link, studi kasus & 404', () => {
  test('/work/:slug dirender server + klien dengan meta, breadcrumb, like, dan CTA', async ({
    page,
  }) => {
    const response = await page.goto('/work/orbit-cli');
    expect(response?.status()).toBe(200);

    // Server-injected head is present before/after hydration.
    await expect(page).toHaveTitle('ORBIT CLI — Studi Kasus | D4NN®');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/work\/orbit-cli$/,
    );
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      /\/og\/orbit-cli\.png$/,
    );
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'index, follow, max-image-preview:large',
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      'content',
      /Tooling CLI open source/,
    );

    await expect(page.getByRole('heading', { level: 1, name: 'ORBIT CLI' })).toBeVisible();
    const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
    await expect(crumbs.getByRole('link', { name: 'Beranda' })).toHaveAttribute('href', '/');
    await expect(crumbs.getByRole('link', { name: 'Karya' })).toHaveAttribute('href', '/#work');
    await expect(crumbs.locator('[aria-current="page"]')).toHaveText('ORBIT CLI');

    // Story blocks, features, stack, results.
    await expect(page.locator('.case__block')).toHaveCount(3);
    await expect(page.locator('.case__features li')).toHaveCount(6);
    await expect(page.locator('.case__stack span').first()).toBeVisible();
    await expect(page.locator('.case__metrics .case__metric').first()).toBeVisible();
    await expect(page.locator('.case__cta-cv')).toHaveAttribute('href', /cv-d4nn\.pdf$/);

    // Like from the case study page.
    const like = page.locator('.case__actions .like-btn');
    const before = Number((await like.locator('b').textContent())?.trim());
    await like.click();
    await expect(like).toHaveAttribute('aria-pressed', 'true');
    await expect(like).toBeDisabled();
    await expect(like.locator('b')).toHaveText(String(before + 1));

    // Client-side navigation back to a home anchor.
    await page.locator('.case__panel-link').click();
    await expect(page).toHaveURL(/\/#contact$/);
    await expect(page.locator('.hero--ready')).toBeVisible();
  });

  test('/work/:slug yang tidak ada mengembalikan HTTP 404 dan tampilan tidak tersedia', async ({
    page,
  }) => {
    const response = await page.goto('/work/proyek-yang-tidak-ada');
    expect(response?.status()).toBe(404);

    await expect(page).toHaveTitle('Proyek tidak ditemukan — D4NN®');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, follow',
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);

    await expect(page.getByText('Proyek tidak ditemukan', { exact: true })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: /Studi kasus ini tidak tersedia/ }),
    ).toBeVisible();
    await page.getByRole('link', { name: /Lihat semua karya/ }).click();
    await expect(page).toHaveURL(/\/#work$/);
    await expect(page.locator('#work')).toBeVisible();
  });

  test('halaman tidak dikenal: HTTP 404 asli, halaman 404, lalu kembali ke beranda via SPA', async ({
    page,
  }) => {
    const response = await page.goto('/halaman-yang-tidak-ada');
    expect(response?.status()).toBe(404);
    await expect(page).toHaveTitle('Halaman tidak ditemukan — D4NN®');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, follow',
    );
    await expect(page.getByRole('heading', { name: /Sepertinya Anda tersesat/ })).toBeVisible();
    await expect(page.locator('.not-found__code')).toBeVisible();

    await page.getByRole('link', { name: 'Kembali ke beranda', exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('h1.hero__title')).toBeVisible();
    await expect(page).toHaveTitle(/D4NN® — Full Stack Developer/);
  });

  test('/admin tanpa sesi menampilkan login dan tidak dapat diindeks', async ({ page }) => {
    const response = await page.goto('/admin');
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle('Admin — D4NN®');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: /Masuk ke/ })).toBeVisible();
    await expect(page.getByLabel('Kunci admin')).toHaveAttribute('type', 'password');
    // The preloader and marketing sections never render on the admin route.
    await expect(page.locator('.preloader')).toHaveCount(0);
    await expect(page.locator('.hero')).toHaveCount(0);
  });

  test('navigasi internal dari beranda ke studi kasus memperbarui URL dan scroll ke atas', async ({
    page,
  }) => {
    await gotoHome(page);
    await page.evaluate(() => window.scrollTo(0, 1200));
    const card = page.locator('#work .project-card').filter({ hasText: 'Echo AI' });
    await card.locator('.project-card__title-link').click();

    await expect(page).toHaveURL(/\/work\/echo-ai$/);
    await expect(page.getByRole('heading', { level: 1, name: 'ECHO AI' })).toBeVisible();
    await expect(page).toHaveTitle('ECHO AI — Studi Kasus | D4NN®');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(50);
  });
});
