import { readDataFile } from '../support/data-files.ts';
import { dismissNotifications } from '../support/notifications.ts';
import { expect, test } from '../support/test.ts';

interface Product {
  name: string;
  name__v1?: string;
  name__v2?: string;
}

const productNames = Object.values(
  readDataFile<Record<string, Product>>('products')
).flatMap(({ name, name__v1, name__v2 }) => {
  const versionNames = [name__v1, name__v2].filter(
    (item) => item !== undefined
  );
  return versionNames.length > 0 ? versionNames : [name];
});
const withoutLandingPage = 'InfluxDB 1 Cloud';

test('theme switcher changes the page colors', async ({ page }) => {
  // The switcher can't apply a stylesheet that was still loading when main.js
  // started, so hold main.js until the dark stylesheet is ready.
  await page.route('**/js/main.js*', async (route) => {
    await page.waitForFunction(
      () =>
        document.querySelector<HTMLLinkElement>('link[title="dark-theme"]')
          ?.sheet
    );
    await route.continue();
  });
  await page.goto('/');
  await dismissNotifications(page);

  const body = page.locator('body.home');
  const light = 'rgb(243, 244, 251)';
  const dark = 'rgb(7, 7, 14)';

  await expect(body).toHaveCSS('background-color', light);
  await page.locator('.theme-switch-dark').click();
  await expect(body).toHaveCSS('background-color', dark);
  await page.locator('.theme-switch-light').click();
  await expect(body).toHaveCSS('background-color', light);
});

test.describe('product dropdown', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await dismissNotifications(page);
    await expect(page.locator('#product-dropdown')).toHaveText(
      'Select product'
    );
    await page.locator('#product-dropdown').click();
  });

  test('lists every product', async ({ page }) => {
    const links = page.locator('#dropdown-items a');
    await expect(links.first()).toBeVisible();
    const listedNames = await links.evaluateAll((items) =>
      items.map((item) => item.firstChild?.textContent?.trim())
    );
    expect(listedNames.sort()).toEqual([...productNames].sort());
  });

  for (const name of productNames) {
    test(`opens ${name}`, async ({ page }) => {
      const items = page.locator('#dropdown-items');
      await items
        .getByRole('link', { name, exact: true })
        .or(items.getByRole('link', { name: `${name} New`, exact: true }))
        .click();

      if (name === withoutLandingPage) {
        await expect(page).toHaveURL(
          ({ pathname, hash }) =>
            pathname === '/platform/' && hash === '#influxdb-cloud-1'
        );
        await expect(page.locator('#influxdb-cloud-1')).toBeInViewport();
      } else {
        await expect(page).not.toHaveURL('/');
        await expect(page.locator('#product-dropdown')).toHaveText(name);
      }
    });
  }
});
