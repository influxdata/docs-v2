import { expect, test } from '../support/test.ts';

const core = '/influxdb3/core/';
const release = 'reference/client-libraries/v3/go/release-notes/';
for (const [url, expected] of [
  [core, core],
  [core + 'install/', core + 'install/'],
  [core + 'get-started/', core + 'get-started/'],
  [core + 'write-data/', '/influxdb3/enterprise/write-data/'],
  ['/influxdb3/enterprise/' + release, core + release],
  [
    core + 'admin/upgrade-to-enterprise/',
    core + 'admin/upgrade-to-enterprise/',
  ],
]) {
  test('canonical routing for ' + url, async ({ page }) => {
    const response = await page.goto(url, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);
    const canonical = page.locator('head link[rel="canonical"]');
    await expect(canonical).toHaveCount(1);
    expect(
      new URL((await canonical.getAttribute('href')) ?? '', page.url()).pathname
    ).toBe(expected);
  });
}
