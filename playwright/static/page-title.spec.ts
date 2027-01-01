import { expect, test } from '../support/test.ts';

for (const [path, title] of [
  ['/', 'InfluxData Documentation'],
  ['/example/', 'InfluxData Documentation'],
  ['/create/', 'InfluxData Documentation'],
  ['/influxdb3/cloud/', 'InfluxDB 3 Cloud Documentation'],
  ['/influxdb3/core/', 'InfluxDB 3 Core Documentation'],
  [
    '/influxdb3/core/get-started/setup/',
    'Set up InfluxDB | Get started with InfluxDB 3 Core | InfluxDB 3 Core Documentation',
  ],
  ['/telegraf/v1/', 'Telegraf Documentation'],
]) {
  test(`title of ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
  });
}
