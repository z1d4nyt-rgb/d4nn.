import { expect, test, type Page } from '@playwright/test';
import { ADMIN_KEY, gotoHome, loginAdmin, waitForProjects } from './helpers';

async function createInboxMessage(page: Page, name = 'Budi Santoso') {
  const response = await page.request.post('/api/contact', {
    data: {
      name,
      email: 'budi@example.com',
      company: 'Budi Studio',
      projectType: 'SaaS Product',
      budget: 'Rp30jt - Rp75jt',
      message: 'Kami butuh dashboard langganan dengan integrasi pembayaran.',
    },
  });
  expect(response.status()).toBe(201);
}

test.describe('Admin D4NN', () => {
  test('autentikasi: kunci salah ditolak, kunci benar memberi cookie HttpOnly + SameSite', async ({
    page,
    context,
  }) => {
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: /Masuk ke/ })).toBeVisible();

    // Empty key is rejected client-side.
    await page.getByRole('button', { name: 'Masuk', exact: true }).click();
    await expect(page.locator('.admin-login__error')).toContainText('Masukkan kunci admin');

    // Wrong key is rejected by the API.
    const wrongResponse = page.waitForResponse(
      (response) => response.url().endsWith('/api/admin/login'),
    );
    await page.getByLabel('Kunci admin').fill('kunci-yang-salah');
    await page.getByRole('button', { name: 'Masuk', exact: true }).click();
    expect((await wrongResponse).status()).toBe(401);
    await expect(page.locator('.admin-login__error')).toContainText('Kunci admin salah');
    expect((await context.cookies()).find((cookie) => cookie.name === 'd4nn_admin')).toBeUndefined();

    // Correct key logs in.
    await page.getByLabel('Kunci admin').fill(ADMIN_KEY);
    await page.getByRole('button', { name: 'Masuk', exact: true }).click();
    await expect(page.getByRole('heading', { name: /Selamat datang/ })).toBeVisible();
    await expect(page.getByText('Live database')).toBeVisible();

    const cookie = (await context.cookies()).find((item) => item.name === 'd4nn_admin');
    expect(cookie).toBeDefined();
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe('Strict');
    expect(cookie?.path).toBe('/api/admin');
    expect(cookie?.value.length).toBeGreaterThanOrEqual(43);

    // No admin key is persisted in browser storage.
    const storage = await page.evaluate(() => ({
      local: Object.keys(localStorage),
      session: Object.keys(sessionStorage),
    }));
    expect(storage.local.join(',')).not.toContain('admin');
    expect(storage.session.join(',')).not.toContain('admin');
  });

  test('inbox: tandai dibaca/belum, hapus, dan navigasi tab dengan keyboard', async ({ page }) => {
    await createInboxMessage(page);
    await loginAdmin(page);

    const message = page.locator('.admin-message').filter({ hasText: 'Budi Santoso' });
    await expect(message).toHaveCount(1);
    await expect(message).toContainText('Baru');
    await expect(page.locator('.admin-stat').filter({ hasText: 'Belum dibaca' }).locator('b')).toHaveText('1');

    await message.getByRole('button', { name: 'Tandai dibaca' }).click();
    await expect(message).toContainText('Dibaca');
    await expect(message.getByRole('button', { name: 'Tandai belum dibaca' })).toBeVisible();
    await expect(page.locator('.admin-stat').filter({ hasText: 'Belum dibaca' }).locator('b')).toHaveText('0');
    // The project sidebar still lists all projects.
    await expect(page.locator('.admin-likes li')).toHaveCount(6);

    await message.getByRole('button', { name: 'Tandai belum dibaca' }).click();
    await expect(message).toContainText('Baru');
    await message.getByRole('button', { name: 'Tandai dibaca' }).click();
    await expect(message).toContainText('Dibaca');

    // Delete with confirmation dialog.
    page.once('dialog', async (dialog) => {
      expect(dialog.message()).toContain('Budi Santoso');
      await dialog.accept();
    });
    await message.getByRole('button', { name: 'Hapus' }).click();
    await expect(page.locator('.admin__notice')).toContainText('Pesan dihapus');
    await expect(message).toHaveCount(0);
    await expect(page.locator('.admin-empty')).toContainText('Belum ada pesan masuk.');

    // Keyboard navigation across tabs (roving tabindex pattern).
    const inboxTab = page.getByRole('tab', { name: 'Inbox' });
    await inboxTab.focus();
    await page.keyboard.press('ArrowRight');
    const projectsTab = page.getByRole('tab', { name: 'Proyek' });
    await expect(projectsTab).toBeFocused();
    await expect(projectsTab).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel')).toHaveAttribute('id', 'admin-panel-projects');

    await page.keyboard.press('ArrowRight');
    const settingsTab = page.getByRole('tab', { name: 'Pengaturan' });
    await expect(settingsTab).toBeFocused();
    await expect(settingsTab).toHaveAttribute('aria-selected', 'true');

    await page.keyboard.press('Home');
    await expect(inboxTab).toBeFocused();
    await expect(inboxTab).toHaveAttribute('aria-selected', 'true');

    await page.keyboard.press('End');
    await expect(settingsTab).toBeFocused();
    await expect(page.locator('#availability-label')).toBeVisible();
  });

  test('proyek: validasi, buat draft, ubah jadi terbit + unggulan, reorder, tampil publik, hapus', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await loginAdmin(page);
    await page.getByRole('tab', { name: 'Proyek' }).click();
    await expect(page.locator('.admin-project')).toHaveCount(6);

    // Open editor and test empty submit validation.
    await page.getByRole('button', { name: 'Proyek baru' }).click();
    const editor = page.locator('form.admin-editor');
    await expect(editor).toBeVisible();
    await expect(page.locator('#proj-title')).toBeFocused();
    await editor.getByRole('button', { name: 'Buat proyek' }).click();
    await expect(page.locator('.admin-editor .admin__alert')).toContainText(
      'Periksa kembali data proyek',
    );
    await expect(page.locator('#proj-title-error')).toBeVisible();
    await expect(page.locator('#proj-title')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#proj-title')).toHaveAttribute(
      'aria-describedby',
      'proj-title-error',
    );

    // Fill required fields; slug is generated from the title.
    await page.locator('#proj-title').fill('Neon Notes');
    await expect(page.locator('#proj-slug')).toHaveValue('neon-notes');
    await page.locator('#proj-subtitle').fill('Catatan kolaboratif realtime untuk tim produk.');
    await page.locator('#proj-category').selectOption('SaaS');
    await page.locator('#proj-visual').selectOption('dashboard');
    await page.locator('#proj-year').fill('2026');
    await page.locator('#proj-timeline').fill('8 minggu');
    await page.locator('#proj-role').fill('Lead Full Stack Developer');
    await page.locator('#proj-client').fill('Tim Neon');
    await page
      .locator('#proj-summary')
      .fill('Aplikasi catatan kolaboratif dengan sinkronisasi realtime dan pencarian instan.');
    await page
      .locator('#proj-challenge')
      .fill('Tim tersebar kesulitan menjaga konteks catatan dan keputusan produk tetap sinkron.');
    await page
      .locator('#proj-solution')
      .fill('Membangun editor blok realtime di atas WebSocket dengan presence dan riwayat versi.');
    await page
      .locator('#proj-outcome')
      .fill('Waktu rapat berkurang 30% dan adopsi mingguan naik dua kali lipat dalam sebulan.');
    await page.locator('#proj-stack').fill('React, TypeScript, Node.js, SQLite');
    await page.locator('#proj-features').fill('Editor blok realtime\nPencarian instan\nRiwayat versi');
    await page.locator('#proj-metrics').fill('+2x | Adopsi mingguan\n-30% | Waktu rapat');
    await page.locator('#proj-live').fill('https://example.com/neon');
    await page.locator('#proj-repo').fill('https://github.com/example/neon');

    // Save as an unpublished draft.
    const publishToggle = editor.getByRole('checkbox', { name: /Publikasikan proyek/ });
    await expect(publishToggle).toBeChecked();
    await publishToggle.uncheck();
    const createResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/admin/projects') && response.request().method() === 'POST',
    );
    await editor.getByRole('button', { name: 'Buat proyek' }).click();
    expect((await createResponse).status()).toBe(201);

    await expect(page.locator('.admin__notice')).toContainText('berhasil dibuat');
    await expect(editor).toHaveCount(0);
    const draftItem = page.locator('.admin-project').filter({ hasText: 'Neon Notes' });
    await expect(draftItem).toHaveCount(1);
    await expect(draftItem).toContainText('Draft');
    await expect(draftItem.locator('.admin-project__slug')).toHaveText('/work/neon-notes');
    await expect(page.locator('.admin-project')).toHaveCount(7);

    // Draft is not reachable publicly.
    expect((await page.request.get('/api/projects/neon-notes')).status()).toBe(404);
    expect((await page.request.get('/api/projects')).status()).toBe(200);
    expect((await (await page.request.get('/api/projects')).json()).total).toBe(6);

    // Edit the draft: rename, publish, and feature.
    await draftItem.getByRole('button', { name: 'Edit' }).click();
    const editForm = page.locator('form.admin-editor');
    await expect(editForm).toBeVisible();
    await expect(page.locator('#proj-title')).toHaveValue('Neon Notes');
    await expect(page.locator('#proj-slug')).toHaveValue('neon-notes');
    await expect(editForm.getByRole('checkbox', { name: /Publikasikan proyek/ })).not.toBeChecked();
    await page.locator('#proj-title').fill('Neon Notes Rilis');
    await editForm.getByRole('checkbox', { name: /Publikasikan proyek/ }).check();
    await editForm.getByRole('checkbox', { name: /Tampilkan sebagai kartu unggulan/ }).check();
    const updateResponse = page.waitForResponse(
      (response) =>
        /\/api\/admin\/projects\/\d+$/.test(response.url()) &&
        response.request().method() === 'PUT',
    );
    await editForm.getByRole('button', { name: 'Simpan perubahan' }).click();
    expect((await updateResponse).status()).toBe(200);
    await expect(page.locator('.admin__notice')).toContainText('tersimpan');

    const publishedItem = page.locator('.admin-project').filter({ hasText: 'Neon Notes Rilis' });
    await expect(publishedItem).toContainText('Terbit');
    await expect(publishedItem).toContainText('Featured');
    expect((await page.request.get('/api/projects/neon-notes')).status()).toBe(200);

    // Reorder: move PULSE Analytics down, then restore. The admin UI lists
    // projects in sort_order order (same as the public site).
    const orderTitles = () => page.locator('.admin-project__info b').allTextContents();
    await expect.poll(orderTitles).toEqual([
      'MONO Commerce',
      'PULSE Analytics',
      'ECHO AI',
      'LEDGER.',
      'ORBIT CLI',
      'NOIR Studio',
      'Neon Notes Rilis',
    ]);
    const reorderDown = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/admin/projects/reorder') &&
        response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Turunkan urutan PULSE Analytics' }).click();
    expect((await reorderDown).status()).toBe(200);
    await expect
      .poll(orderTitles)
      .toEqual([
        'MONO Commerce',
        'ECHO AI',
        'PULSE Analytics',
        'LEDGER.',
        'ORBIT CLI',
        'NOIR Studio',
        'Neon Notes Rilis',
      ]);
    const publicAfterMove = await (await page.request.get('/api/projects')).json();
    expect(publicAfterMove.projects.map((project: { slug: string }) => project.slug)).toEqual([
      'mono-commerce',
      'echo-ai',
      'pulse-analytics',
      'ledger',
      'orbit-cli',
      'noir-studio',
      'neon-notes',
    ]);

    const reorderUp = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/admin/projects/reorder') &&
        response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Naikkan urutan PULSE Analytics' }).click();
    expect((await reorderUp).status()).toBe(200);
    await expect
      .poll(orderTitles)
      .toEqual([
        'MONO Commerce',
        'PULSE Analytics',
        'ECHO AI',
        'LEDGER.',
        'ORBIT CLI',
        'NOIR Studio',
        'Neon Notes Rilis',
      ]);

    // Public site reflects the newly published project (featured card).
    await page.goto('/');
    const homeResponse = await page.request.get('/api/projects');
    expect((await homeResponse.json()).total).toBe(7);
    await waitForProjects(page, 7);
    const newCard = page.locator('#work .project-card').filter({ hasText: 'Neon Notes Rilis' });
    await expect(newCard).toHaveCount(1);
    await expect(newCard).toHaveClass(/project-card--featured/);
    await newCard.getByRole('link', { name: /Baca studi kasus/ }).click();
    await expect(page).toHaveURL(/\/work\/neon-notes$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Neon Notes Rilis' })).toBeVisible();
    await expect(page.locator('.case__metrics')).toContainText('+2x');
    await expect(page.locator('.case__metrics')).toContainText('-30%');

    // Back to admin (cookie session survives reload) and delete the project.
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: /Selamat datang/ })).toBeVisible();
    await page.getByRole('tab', { name: 'Proyek' }).click();
    await expect(page.locator('.admin-project')).toHaveCount(7);
    const toDelete = page.locator('.admin-project').filter({ hasText: 'Neon Notes Rilis' });
    page.once('dialog', async (dialog) => {
      expect(dialog.message()).toContain('Neon Notes Rilis');
      await dialog.accept();
    });
    const deleteResponse = page.waitForResponse(
      (response) =>
        /\/api\/admin\/projects\/\d+$/.test(response.url()) &&
        response.request().method() === 'DELETE',
    );
    await toDelete.getByRole('button', { name: 'Hapus' }).click();
    expect((await deleteResponse).status()).toBe(200);
    await expect(page.locator('.admin__notice')).toContainText('dihapus');
    await expect(page.locator('.admin-project')).toHaveCount(6);
    expect((await page.request.get('/api/projects/neon-notes')).status()).toBe(404);
    expect((await (await page.request.get('/api/projects')).json()).total).toBe(6);
  });

  test('pengaturan ketersediaan tersimpan, tampil di situs publik, lalu logout mencabut sesi', async ({
    page,
    context,
  }) => {
    await loginAdmin(page);
    await page.getByRole('tab', { name: 'Pengaturan' }).click();

    const openSwitch = page.getByRole('switch', { name: /Terbuka untuk proyek baru/ });
    await expect(openSwitch).toBeChecked();
    await expect(page.locator('#availability-label')).toHaveValue('Open for projects — 2027');

    await openSwitch.uncheck();
    await page.locator('#availability-closed').fill('Tutup sampai Januari 2027');
    const saveResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/admin/settings') && response.request().method() === 'PUT',
    );
    await page.getByRole('button', { name: 'Simpan pengaturan' }).click();
    expect((await saveResponse).status()).toBe(200);
    await expect(page.locator('.admin__notice')).toContainText('Pengaturan ketersediaan disimpan');
    await expect(page.locator('.settings-preview')).toContainText('Tutup sampai Januari 2027');

    const site = await (await page.request.get('/api/site')).json();
    expect(site.availability).toEqual({
      open: false,
      label: 'Open for projects — 2027',
      closedLabel: 'Tutup sampai Januari 2027',
    });

    // Public site shows the closed state in the navbar, hero terminal and contact section.
    await gotoHome(page);
    await expect(page.locator('.nav__status')).toContainText('Not accepting projects');
    await expect(page.locator('.terminal__out').last()).toContainText('Tutup sampai Januari 2027');
    await expect(page.locator('#contact .contact__info')).toContainText('Tutup sampai Januari 2027');

    // Restore defaults from the admin panel.
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: /Selamat datang/ })).toBeVisible();
    await page.getByRole('tab', { name: 'Pengaturan' }).click();
    await expect(page.locator('#availability-closed')).toHaveValue('Tutup sampai Januari 2027');
    await page.getByRole('switch', { name: /Terbuka untuk proyek baru/ }).check();
    await page.locator('#availability-closed').fill('Sedang tidak menerima proyek baru');
    const restoreResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/admin/settings') && response.request().method() === 'PUT',
    );
    await page.getByRole('button', { name: 'Simpan pengaturan' }).click();
    expect((await restoreResponse).status()).toBe(200);
    const restored = await (await page.request.get('/api/site')).json();
    expect(restored.availability.open).toBe(true);

    // Logout revokes the server-side session and clears the cookie.
    const logoutResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/admin/logout') && response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Keluar' }).click();
    expect((await logoutResponse).status()).toBe(200);
    await expect(page.getByRole('heading', { name: /Masuk ke/ })).toBeVisible();
    expect((await context.cookies()).find((cookie) => cookie.name === 'd4nn_admin')).toBeUndefined();
    expect((await page.request.get('/api/admin/overview')).status()).toBe(401);

    await page.reload();
    await expect(page.getByRole('heading', { name: /Masuk ke/ })).toBeVisible();
    expect((await page.request.get('/api/admin/projects')).status()).toBe(401);
  });
});
