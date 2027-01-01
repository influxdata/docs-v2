import { expect, test } from '../support/test.ts';

const banner = '.warn.block.old-version';

for (const url of [
  '/influxdb/v1/',
  '/influxdb/v1/introduction/install/',
  '/influxdb/v2/get-started/',
]) {
  test(`${url} links to InfluxDB 3 Core`, async ({ page }) => {
    await page.goto(url);
    const successor = page.locator(`${banner} a`).first();
    await expect(successor).toHaveText('InfluxDB 3 Core');
    await expect(successor).toHaveAttribute('href', '/influxdb3/core/');
  });
}

test('InfluxDB 1 article pages say InfluxDB 3 Core is also available', async ({
  page,
}) => {
  await page.goto('/influxdb/v1/introduction/install/');
  const text = page.locator(`${banner} p`);
  await expect(text).toContainText('This page documents InfluxDB 1 OSS');
  await expect(text).toContainText('is also available');
  await expect(text).not.toContainText('earlier version');
  await expect(text).not.toContainText('latest stable version');
});

test('a product without a successor has no banner', async ({ page }) => {
  await page.goto('/telegraf/v1/');
  await expect(page.locator('.article--content')).toBeAttached();
  await expect(page.locator(banner)).toHaveCount(0);
});
