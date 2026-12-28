import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { expect, test, type Page } from '@playwright/test';
import { gotoHome, loginAdmin, waitForProjects } from './helpers';

const require = createRequire(import.meta.url);
const AXE_PATH = path.join(path.dirname(require.resolve('axe-core/package.json')), 'axe.min.js');
const AXE_SOURCE = fs.readFileSync(AXE_PATH, 'utf8');

interface AxeViolation {
  id: string;
  impact: string | null;
  help: string;
  nodes: Array<{
    target: string[];
    failureSummary?: string;
    any?: Array<{ id: string; data?: Record<string, unknown> }>;
  }>;
}

async function runAxe(page: Page): Promise<AxeViolation[]> {
  // Evaluate the axe source through CDP (not an inline <script> tag) so the
  // strict CSP (`script-src 'self' 'nonce-…'`) does not block the test tool.
  await page.evaluate(AXE_SOURCE);
  return page.evaluate(async () => {
    const axe = (window as unknown as {
      axe: {
        run: (
          context: Document,
          options: Record<string, unknown>,
        ) => Promise<{ violations: AxeViolation[] }>;
      };
    }).axe;
    const results = await axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      resultTypes: ['violations'],
    });
    return results.violations;
  });
}

async function expectNoAxeViolations(page: Page, label = 'page'): Promise<void> {
  const violations = await runAxe(page);
  const lines = violations.flatMap((violation) =>
    violation.nodes.map((node) => {
      const contrast = node.any?.find((check) => check.id === 'color-contrast')?.data;
      const detail = contrast
        ? ` [${contrast.fgColor} on ${contrast.bgColor}, ratio ${contrast.contrastRatio}]`
        : '';
      return `${violation.id} (${violation.impact}) | ${node.target.join(' ')}${detail}`;
    }),
  );
  if (lines.length > 0) {
    fs.writeFileSync(
      path.join(process.cwd(), 'test-results', 'a11y-report.txt'),
      `${label}\n${lines.join('\n')}\n`,
      { flag: 'a' },
    );
  }
  expect(violations.length, lines.join('\n')).toBe(0);
}

test.describe('Aksesibilitas (axe-core, WCAG 2.1 A/AA)', () => {
  test('beranda', async ({ page }) => {
    await gotoHome(page);
    await waitForProjects(page, 6);
    await expectNoAxeViolations(page);
  });

  test('modal pratinjau proyek', async ({ page }) => {
    await gotoHome(page);
    await waitForProjects(page, 6);
    await page.getByRole('button', { name: 'Pratinjau cepat studi kasus MONO Commerce' }).click();
    await expect(page.getByRole('dialog', { name: 'MONO Commerce' })).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('halaman studi kasus', async ({ page }) => {
    await page.goto('/work/mono-commerce');
    await expect(page.getByRole('heading', { level: 1, name: 'MONO Commerce' })).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('halaman 404', async ({ page }) => {
    await page.goto('/halaman-tidak-ada');
    await expect(page.locator('.not-found__code')).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('admin login', async ({ page }) => {
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: /Masuk ke/ })).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('admin dashboard: inbox, proyek, pengaturan', async ({ page }) => {
    await loginAdmin(page);
    await expectNoAxeViolations(page);

    await page.getByRole('tab', { name: 'Proyek' }).click();
    await expect(page.locator('.admin-project')).toHaveCount(6);
    await expectNoAxeViolations(page);

    await page.getByRole('button', { name: 'Proyek baru' }).click();
    await expect(page.locator('form.admin-editor')).toBeVisible();
    await expectNoAxeViolations(page);

    await page.getByRole('tab', { name: 'Pengaturan' }).click();
    await expect(page.locator('#availability-label')).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('beranda mobile 390×844 dengan menu terbuka', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoHome(page);
    await waitForProjects(page, 6);
    await expectNoAxeViolations(page);
    await page.locator('.nav__burger').click();
    await expect(page.locator('#mobile-menu')).toHaveClass(/is-open/);
    await expectNoAxeViolations(page);
  });
});
