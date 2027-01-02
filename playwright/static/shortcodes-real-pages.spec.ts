import { readDataFile } from '../support/data-files.ts';
import { expect, test } from '../support/test.ts';

test('cli/mapped links to the mapped environment variables', async ({
  page,
}) => {
  await page.goto('/influxdb/v2/reference/cli/influx/bucket/');
  await expect(
    page.locator('a.q-link[href$="#view-mapped-environment-variables"]').first()
  ).toBeAttached();
});

test('children links to the pages in the section', async ({ page }) => {
  await page.goto('/telegraf/v1/data_formats/');
  await expect(
    page
      .locator('.children-links a[href^="/telegraf/v1/data_formats/"]')
      .first()
  ).toBeAttached();
});

test('flux/list-all-functions links to function pages', async ({ page }) => {
  await page.goto('/flux/v0/stdlib/all-functions/');
  expect(
    await page
      .locator('ul.function-list li a[href^="/flux/v0/stdlib/"]')
      .count()
  ).toBeGreaterThanOrEqual(10);
});

test('telegraf/plugins lists every plugin with its name and ID', async ({
  page,
}) => {
  await page.goto('/telegraf/v1/plugins/');
  const cards = page.locator('.plugin-card');
  const count = await cards.count();
  expect(count).toBeGreaterThanOrEqual(10);

  const names = await cards.locator('.info h3').allTextContents();
  expect(names).toHaveLength(count);
  expect(names.filter((name) => !name.trim())).toEqual([]);

  const ids = await cards.locator('.info .meta code').allTextContents();
  expect(ids.length).toBeGreaterThanOrEqual(count);
  const pluginId = /^(input|output|processor|aggregator|secretstore)s\./;
  expect(ids.filter((id) => !pluginId.test(id))).toEqual([]);
});

test('html-diagram/sso-auth-flow names the product', async ({ page }) => {
  const products = readDataFile<Record<string, { name: string }>>('products');
  await page.goto('/influxdb3/cloud-dedicated/admin/sso/');
  await expect(page.locator('#sso-auth-flow .auth-item#influxdb')).toHaveText(
    products.influxdb3_cloud_dedicated.name
  );
});

test('cli/influxd-flags links each flag to its configuration option', async ({
  page,
}) => {
  await page.goto('/influxdb/v2/reference/cli/influxd/');
  const flags = page.locator(
    'h2#flags ~ ul a[href^="/influxdb/v2/reference/config-options/#"]'
  );
  expect(await flags.count()).toBeGreaterThanOrEqual(3);
  await expect(flags.first()).toHaveText(/^--/);
});

for (const product of ['influxdb', 'enterprise_influxdb']) {
  test(`shared v1 content links within ${product}`, async ({ page }) => {
    await page.goto(`/${product}/v1/supported_protocols/graphite/`);
    await expect(
      page.locator('.article--content a[href*="supported_protocols/udp/"]')
    ).toHaveAttribute(
      'href',
      new RegExp(`^/${product}/v1/supported_protocols/udp/`)
    );
  });
}
