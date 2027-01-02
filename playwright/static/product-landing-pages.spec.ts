import { landingPages } from '../support/landing-pages.ts';
import { expect, test } from '../support/test.ts';

for (const { path, heading, title } of landingPages) {
  test(`${path} is the landing page for ${heading}`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('h1')).toContainText(heading);
  });
}
