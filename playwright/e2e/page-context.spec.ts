import { analyticsEvents } from '../support/analytics.ts';
import { expect, test } from '../support/test.ts';

for (const [path, product] of [
  ['/influxdb3/core/get-started/', 'core'],
  ['/influxdb3/enterprise/get-started/', 'enterprise'],
  ['/influxdb3/cloud-serverless/get-started/', 'serverless'],
  ['/influxdb3/cloud-dedicated/get-started/', 'dedicated'],
  ['/influxdb3/clustered/get-started/', 'clustered'],
  ['/influxdb/cloud/', 'cloud'],
  ['/influxdb/v2/', 'oss/enterprise'],
  ['/influxdb/v1/', 'oss/enterprise'],
  ['/enterprise_influxdb/v1/', 'oss/enterprise'],
  ['/telegraf/v1/', 'other'],
  ['/', 'other'],
]) {
  test(`${path} has the ${product} product context`, async ({ page }) => {
    await page.addInitScript(() => {
      // Embedded videos run this script too, but can't use storage.
      if (window !== window.top) return;
      localStorage.setItem(
        'influxdata_docs_preferences',
        JSON.stringify({ v3_wayfinding_show: false })
      );
    });
    await page.goto(path);
    await page
      .getByRole('button', { name: 'Customize InfluxDB URLs in code samples' })
      .click();

    await expect(page.locator('#influxdb-url-list')).toBeVisible();
    expect(await analyticsEvents(page, 'url_selector_open')).toEqual([
      { page_path: path, product },
    ]);
  });
}
