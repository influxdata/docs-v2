import { expect, test } from '../support/test.ts';

for (const [path, name, href] of [
  ['/telegraf/v1/missing/', 'Telegraf', '/telegraf/'],
  ['/influxdb/v1.8/missing/', 'InfluxDB v1.8', '/influxdb/v1.8/'],
  ['/platform/missing/', 'InfluxData Platform', '/platform/'],
]) {
  test(`${path} links to ${name}`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    const link = page.getByRole('link', { name, exact: true });
    await expect(link).toHaveAttribute('href', href);
  });
}

test('an unknown product has no product link', async ({ page }) => {
  await page.goto('/missing/');
  await expect(page.locator('.btn.back')).toBeVisible();
  await expect(page.locator('.btn.version')).toBeHidden();
});
