import { expect, test } from '@playwright/test';
import {
  expectNoBrokenImages,
  expectNoHorizontalOverflow,
  gotoHome,
  waitForProjects,
} from './helpers';

test.describe('Beranda', () => {
  test('menampilkan hero, seluruh section berurutan, dan enam proyek', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await gotoHome(page);
    await waitForProjects(page, 6);

    // Hero & document metadata.
    await expect(page.locator('h1.hero__title')).toHaveAttribute(
      'aria-label',
      'D4NN — Full Stack Developer dan Creative Engineer',
    );
    await expect(page).toHaveTitle(/D4NN® — Full Stack Developer/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      'content',
      /Portofolio D4NN/,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/$/);
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);

    // Section order: Hero → Work → Testimoni → About → Stack → Layanan → Process → FAQ → Contact.
    const order = await page.evaluate(() => {
      const ids = ['home', 'work', 'testimonials', 'about', 'stack', 'layanan', 'process', 'faq', 'contact'];
      const elements = ids.map((id) => document.getElementById(id));
      if (elements.some((element) => !element)) return { missing: true, ids: [] as string[] };
      const sorted = [...elements].sort((a, b) => {
        const relation = a!.compareDocumentPosition(b!);
        return relation & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
      });
      return { missing: false, ids: sorted.map((element) => element!.id) };
    });
    expect(order.missing).toBe(false);
    expect(order.ids).toEqual([
      'home',
      'work',
      'testimonials',
      'about',
      'stack',
      'layanan',
      'process',
      'faq',
      'contact',
    ]);

    // Key content of the new sections.
    await expect(page.getByRole('heading', { name: /Kerja sama yang/ })).toBeVisible();
    await expect(page.locator('.testimonial')).toHaveCount(3);
    await expect(page.getByRole('heading', { name: /Masih ragu/ })).toBeVisible();
    await expect(page.locator('.faq__item')).toHaveCount(6);
    await expect(page.locator('.packages__grid .package')).toHaveCount(3);

    // Projects loaded from SQLite (all six published, seeded order).
    await expect(page.locator('#work .project-card__title-link')).toHaveText([
      'MONO Commerce',
      'PULSE Analytics',
      'ECHO AI',
      'LEDGER.',
      'ORBIT CLI',
      'NOIR Studio',
    ]);
    await expect(page.locator('.work__count')).toContainText('Menampilkan 06 dari 06');
    // First project is featured (full-width card) and the odd trailing card goes wide.
    await expect(page.locator('#work .project-card--featured')).toHaveCount(1);
    await expect(page.locator('#work .project-card--wide')).toHaveCount(1);
    await expect(page.locator('#work .project-card--wide .project-card__title-link')).toHaveText(
      'NOIR Studio',
    );

    // Anchor links are real links to case study pages.
    const firstCard = page.locator('#work .project-card').first();
    await expect(firstCard.locator('.project-card__title-link')).toHaveAttribute(
      'href',
      '/work/mono-commerce',
    );
    await expect(firstCard.getByRole('link', { name: /Baca studi kasus/ })).toHaveAttribute(
      'href',
      '/work/mono-commerce',
    );

    await expectNoBrokenImages(page);
    await expectNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });

  test('reduced motion: tanpa preloader, tanpa Lenis, konten langsung terlihat', async ({ page }) => {
    await gotoHome(page);
    await expect(page.locator('.preloader')).toHaveCount(0);
    const state = await page.evaluate(() => ({
      lenis: Boolean(window.__lenis),
      locked: document.documentElement.classList.contains('scroll-locked'),
      revealOpacity: getComputedStyle(document.querySelector('#work [data-reveal]')!).opacity,
    }));
    expect(state.lenis).toBe(false);
    expect(state.locked).toBe(false);
    expect(state.revealOpacity).toBe('1');
  });

  test('filter kategori memperbarui jumlah dan kartu proyek', async ({ page }) => {
    await gotoHome(page);
    await waitForProjects(page, 6);

    const filters = page.getByRole('group', { name: 'Filter kategori proyek' });

    await filters.getByRole('button', { name: /^SaaS/ }).click();
    await expect(page.locator('#work .project-card')).toHaveCount(1);
    await expect(page.locator('#work .project-card__title-link')).toHaveText('PULSE Analytics');
    await expect(page.locator('.work__count')).toContainText('Menampilkan 01 dari 06');
    await expect(filters.getByRole('button', { name: /^SaaS/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await filters.getByRole('button', { name: /^Open Source/ }).click();
    await expect(page.locator('#work .project-card')).toHaveCount(1);
    await expect(page.locator('#work .project-card__title-link')).toHaveText('ORBIT CLI');
    // Single non-featured card stretches wide.
    await expect(page.locator('#work .project-card--wide')).toHaveCount(1);

    await filters.getByRole('button', { name: /^Web App/ }).click();
    await expect(page.locator('#work .project-card__title-link')).toHaveText([
      'MONO Commerce',
      'LEDGER.',
      'NOIR Studio',
    ]);

    await filters.getByRole('button', { name: /^Semua/ }).click();
    await waitForProjects(page, 6);
    await expect(page.locator('.work__count')).toContainText('Menampilkan 06 dari 06');
  });

  test('modal pratinjau: buka, like, tutup dengan Escape, fokus kembali, lalu ke studi kasus', async ({
    page,
  }) => {
    await gotoHome(page);
    await waitForProjects(page, 6);

    const trigger = page.getByRole('button', { name: 'Pratinjau cepat studi kasus MONO Commerce' });
    await trigger.click();

    const dialog = page.getByRole('dialog', { name: 'MONO Commerce' });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('.modal__title')).toHaveText('MONO Commerce');
    await expect(dialog.locator('.modal__metric')).toHaveCount(3);
    await expect(dialog.getByRole('link', { name: /Baca studi kasus lengkap/ })).toHaveAttribute(
      'href',
      '/work/mono-commerce',
    );

    // Like once via the modal.
    const like = dialog.getByRole('button', { name: /Suka proyek ini/ });
    await expect(like).toContainText('248');
    await like.click();
    await expect(dialog.getByRole('button', { name: /Proyek disukai/ })).toBeDisabled();
    await expect(dialog.getByRole('button', { name: /Proyek disukai/ })).toContainText('249');
    const stored = await page.evaluate(() => localStorage.getItem('d4nn:liked-projects'));
    expect(JSON.parse(stored ?? '[]')).toContain('mono-commerce');

    // Card like counter updates without a reload.
    const firstCard = page.locator('#work .project-card').first();
    await expect(firstCard.locator('.project-card__likes')).toContainText('249');

    // Escape closes the modal and restores focus to the trigger.
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();

    // Reopening reflects the persisted like state.
    await trigger.click();
    const reopened = page.getByRole('dialog', { name: 'MONO Commerce' });
    await expect(reopened.getByRole('button', { name: /Proyek disukai/ })).toBeDisabled();
    await expect(reopened.getByRole('button', { name: /Proyek disukai/ })).toContainText('249');

    // The modal links to the full case study page via client-side navigation.
    await reopened.getByRole('link', { name: /Baca studi kasus lengkap/ }).click();
    await expect(page).toHaveURL(/\/work\/mono-commerce$/);
    await expect(page.getByRole('heading', { level: 1, name: 'MONO Commerce' })).toBeVisible();
  });

  test('anchor kartu membuka halaman studi kasus tanpa membuka modal', async ({ page }) => {
    await gotoHome(page);
    await waitForProjects(page, 6);

    const card = page.locator('#work .project-card').filter({ hasText: 'PULSE Analytics' });
    await card.getByRole('link', { name: /Baca studi kasus/ }).click();

    await expect(page).toHaveURL(/\/work\/pulse-analytics$/);
    await expect(page.getByRole('heading', { level: 1, name: 'PULSE Analytics' })).toBeVisible();
    await expect(page.locator('#project-modal-title')).toHaveCount(0);
  });

  test('FAQ accordion: satu panel terbuka, aria-expanded & inert sinkron', async ({ page }) => {
    await gotoHome(page);

    const firstTrigger = page.locator('#faq-trigger-0');
    const secondTrigger = page.locator('#faq-trigger-1');
    await expect(firstTrigger).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#faq-panel-0')).not.toHaveAttribute('inert', /.*/);
    await expect(page.locator('#faq-panel-1')).toHaveAttribute('inert', /.*/);

    await secondTrigger.click();
    await expect(secondTrigger).toHaveAttribute('aria-expanded', 'true');
    await expect(firstTrigger).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#faq-panel-1')).not.toHaveAttribute('inert', /.*/);
    await expect(page.locator('#faq-panel-0')).toHaveAttribute('inert', /.*/);

    await secondTrigger.click();
    await expect(secondTrigger).toHaveAttribute('aria-expanded', 'false');
  });

  test('form kontak: validasi klien, kirim pesan, lalu reset untuk pesan lain', async ({ page }) => {
    await gotoHome(page);
    const contact = page.locator('#contact');
    await contact.scrollIntoViewIfNeeded();

    // Empty submit produces inline errors and focuses the first invalid field.
    await contact.getByRole('button', { name: 'Kirim pesan' }).click();
    await expect(contact.locator('#contact-name-error')).toBeVisible();
    await expect(contact.locator('#contact-email-error')).toBeVisible();
    await expect(contact.locator('#contact-type-error')).toBeVisible();
    await expect(contact.locator('#contact-budget-error')).toBeVisible();
    await expect(contact.locator('#contact-message-error')).toBeVisible();
    await expect(page.locator('#contact-name')).toBeFocused();

    // Invalid email + short message stay on the client.
    await contact.getByLabel(/Nama lengkap/).fill('Rani Wijaya');
    await contact.getByLabel(/^Email/).fill('bukan-email');
    await contact.getByLabel(/Jenis proyek/).selectOption('Website / Web App');
    await contact.getByLabel(/Kisaran budget/).selectOption('Rp10jt - Rp30jt');
    await contact.getByLabel(/Ceritakan proyek Anda/).fill('pendek');
    await contact.getByRole('button', { name: 'Kirim pesan' }).click();
    await expect(contact.locator('#contact-email-error')).toBeVisible();
    await expect(contact.locator('#contact-message-error')).toBeVisible();

    // Valid submission reaches the API and shows the success state.
    await contact.getByLabel(/^Email/).fill('rani@example.com');
    await contact
      .getByLabel(/Ceritakan proyek Anda/)
      .fill('Halo D4NN, saya ingin membuat ulang situs studio kami dengan animasi.');
    const contactResponse = page.waitForResponse(
      (response) => response.url().endsWith('/api/contact') && response.request().method() === 'POST',
    );
    await contact.getByRole('button', { name: 'Kirim pesan' }).click();
    expect((await contactResponse).status()).toBe(201);

    const success = contact.locator('.contact-success');
    await expect(success).toBeVisible();
    await expect(success.getByRole('heading', { name: /Terima kasih, Rani/ })).toBeVisible();
    await expect(success).toContainText('rani@example.com');

    // Reset form for another message.
    await success.getByRole('button', { name: 'Kirim pesan lain' }).click();
    await expect(contact.locator('#contact-name')).toHaveValue('');
    await expect(contact.getByRole('button', { name: 'Kirim pesan' })).toBeVisible();
  });
});

test.describe('Responsif — mobile 390×844', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('menu mobile, navigasi anchor, dan tanpa overflow horizontal', async ({ page }) => {
    await gotoHome(page);
    await waitForProjects(page, 6);
    await expectNoHorizontalOverflow(page);

    const burger = page.locator('.nav__burger');
    await expect(burger).toBeVisible();
    await expect(burger).toHaveAttribute('aria-expanded', 'false');

    await burger.click();
    await expect(burger).toHaveAttribute('aria-expanded', 'true');
    const menu = page.locator('#mobile-menu');
    await expect(menu).toHaveClass(/is-open/);
    await expect(menu).not.toHaveAttribute('inert', /.*/);
    // Focus moves into the menu and is trapped.
    await expect(menu.locator('a').first()).toBeFocused();

    // Escape closes the menu and restores focus to the burger.
    await page.keyboard.press('Escape');
    await expect(menu).not.toHaveClass(/is-open/);
    await expect(burger).toBeFocused();

    // Navigate to a section through the mobile menu.
    await burger.click();
    await menu.getByRole('link', { name: /Work/ }).click();
    await expect(menu).not.toHaveClass(/is-open/);
    await expect(page).toHaveURL(/#work$/);
    await expect(page.locator('#work')).toBeInViewport();

    // All sections still fit the viewport width.
    await expectNoHorizontalOverflow(page);

    // Mobile card modal works with touch viewport.
    await page
      .getByRole('button', { name: 'Pratinjau cepat studi kasus LEDGER.' })
      .click();
    const dialog = page.getByRole('dialog', { name: 'LEDGER.' });
    await expect(dialog).toBeVisible();
    await page.getByRole('button', { name: 'Tutup detail proyek' }).click();
    await expect(dialog).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
  });
});

test.describe('Animasi (prefers-reduced-motion: no-preference)', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('preloader tampil lalu terangkat, Lenis aktif, dan hero siap', async ({ page }) => {
    await page.goto('/');
    const preloader = page.locator('.preloader');
    await expect(preloader).toBeVisible();
    await expect(page.locator('html')).toHaveClass(/scroll-locked/);

    await expect(preloader).toHaveCount(0, { timeout: 10_000 });
    await expect(page.locator('.hero--ready')).toBeVisible();
    await expect(page.locator('html')).not.toHaveClass(/scroll-locked/);
    const lenis = await page.evaluate(() => Boolean(window.__lenis));
    expect(lenis).toBe(true);

    // Anchor navigation scrolls smoothly through Lenis and triggers reveal-on-scroll.
    await page.locator('.nav__links a[href="#work"]').click();
    await expect(page).toHaveURL(/#work$/);
    await expect(page.locator('#work')).toBeInViewport();
    await expect
      .poll(
        () =>
          page.evaluate(() =>
            document.querySelectorAll('#work [data-reveal].is-inview').length,
          ),
        { timeout: 8_000 },
      )
      .toBeGreaterThan(0);
  });
});
