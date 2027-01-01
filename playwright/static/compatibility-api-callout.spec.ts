import { expect, test } from '../support/test.ts';

for (const { product, mentionsV3 } of [
  { product: 'core', mentionsV3: true },
  { product: 'enterprise', mentionsV3: true },
  { product: 'cloud-dedicated', mentionsV3: false },
  { product: 'clustered', mentionsV3: false },
]) {
  test(`${product} renders one intact write endpoint callout`, async ({
    page,
  }) => {
    await page.goto(
      `/influxdb3/${product}/write-data/http-api/compatibility-apis/`
    );
    const callout = page.locator('.block.tip', {
      has: page.locator('#choose-the-write-endpoint-for-your-workload'),
    });
    await expect(callout).toHaveCount(1);
    for (const text of [
      'When bringing existing v1 write workloads',
      'When bringing existing v2 write workloads',
      'For Telegraf',
      'See how to use Telegraf to write data',
    ]) {
      await expect(callout).toContainText(text);
    }
    if (mentionsV3) {
      await expect(callout).toContainText('/api/v3/write_lp');
    } else {
      await expect(callout).not.toContainText('/api/v3/write_lp');
    }
    await expect(callout.locator('+ .block.note')).toHaveCount(1);
  });
}
