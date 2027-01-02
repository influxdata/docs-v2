import { readDataFile } from '../support/data-files.ts';
import { expect, test } from '../support/test.ts';

const { influxdb } =
  readDataFile<Record<string, { latest_cli: { v2: string } }>>('products');

for (const url of [
  '/influxdb/v2/tools/influx-cli/',
  '/influxdb/cloud/tools/influx-cli/',
  '/influxdb3/cloud-serverless/reference/cli/influx/',
]) {
  test(`${url} offers the latest influx CLI`, async ({ page }) => {
    await page.goto(url);
    await expect(page.locator('.article--content')).toContainText(
      `influx CLI v${influxdb.latest_cli.v2}`
    );
  });
}
