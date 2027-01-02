import { landingPages } from '../support/landing-pages.ts';
import { PREVIEW_PATH } from '../support/site.mjs';
import { expect, test } from '../support/test.ts';

test.describe('in a PR preview', () => {
  for (const { path, heading } of landingPages) {
    test(`${path} is visible and names its product`, async ({ page }) => {
      const response = await page.goto(PREVIEW_PATH + path.slice(1));
      expect(response?.status()).toBe(200);
      await expect(page.locator('body')).toBeVisible();
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.locator('h1')).toContainText(heading);
    });
  }
});

test.describe('when a script module fails', () => {
  test.use({ expectedPageErrors: [/setting 'onclick'/] });

  test('the page is still visible and later components work', async ({
    page,
  }) => {
    const path = '/influxdb/cloud/';
    await page.route(`**${path}`, async (route) => {
      const response = await route.fetch();
      const html = await response.text();
      await route.fulfill({
        response,
        body: html.replace('id="v3-wayfinding-stay"', ''),
      });
    });
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('body')).toHaveAttribute('data-theme', 'light');
  });
});
