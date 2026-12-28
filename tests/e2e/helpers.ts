import { expect, type Page } from '@playwright/test';

export const ADMIN_KEY = process.env.E2E_ADMIN_KEY || 'e2e-admin-key-2026';

export async function gotoHome(page: Page): Promise<void> {
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  await expect(page.locator('.hero--ready')).toBeVisible();
}

export async function waitForProjects(page: Page, count = 6): Promise<void> {
  const cards = page.locator('#work .project-card');
  await expect(cards).toHaveCount(count);
}

export async function loginAdmin(page: Page, key = ADMIN_KEY): Promise<void> {
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: /Masuk ke/ })).toBeVisible();
  await page.getByLabel('Kunci admin').fill(key);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Selamat datang/ })).toBeVisible();
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => {
    const doc = document.documentElement;
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      bodyScrollWidth: document.body.scrollWidth,
    };
  });
  expect(metrics.scrollWidth, `scrollWidth ${metrics.scrollWidth} > clientWidth ${metrics.clientWidth}`).toBeLessThanOrEqual(
    metrics.clientWidth + 1,
  );
}

export async function expectNoBrokenImages(page: Page): Promise<void> {
  const broken = await page.evaluate(() =>
    Array.from(document.images)
      .filter((img) => !img.complete || img.naturalWidth === 0)
      .map((img) => img.currentSrc || img.src),
  );
  expect(broken).toEqual([]);
}
