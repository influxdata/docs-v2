import { expect, test } from '../support/test.ts';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('the home page introduces InfluxDB 3 as the current generation', async ({
  page,
}) => {
  await expect(page).toHaveTitle('InfluxData Documentation');
  await expect(page.locator('h1')).toContainText('InfluxData Documentation');
  const influxdb3 = page.locator('#influxdb3');
  await expect(influxdb3).toContainText('current generation of InfluxDB');
  await expect(influxdb3).toContainText(
    'recommended platform for new time series workloads'
  );
});

test('the home page links to the InfluxDB 3 decision page', async ({
  page,
}) => {
  await page.locator('#influxdb3 .decision-cta a').click();
  await expect(page).toHaveURL(/\/influxdb3\/which-influxdb-3\//);
  await expect(page.locator('h1')).toContainText(
    'Which InfluxDB 3 should I use?'
  );
});

test('every product heading links to a published page', async ({
  page,
  request,
}) => {
  const hrefs = await page
    .locator('.home-content h3 > a')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
  expect(hrefs.length).toBeGreaterThanOrEqual(13);
  for (const href of hrefs) {
    expect(href).toBeTruthy();
    const response = await request.get(href ?? '');
    expect(response.status(), href ?? '').toBe(200);
  }
});
