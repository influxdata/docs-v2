import { expect, test } from '../support/test.ts';
import { dismissNotifications } from '../support/notifications.ts';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

test('Copy section for AI copies the complete section file (#6792)', async ({
  page,
  request,
}) => {
  const section = '/influxdb3/enterprise/admin/last-value-cache/';
  const response = await request.get(`${section}index.section.md`);
  expect(response.status()).toBe(200);
  const markdown = await response.text();

  await page.goto(section);
  await dismissNotifications(page);
  const selector = page.locator('[data-component="format-selector"]');
  await selector.locator('.format-selector__button').click();
  await selector.locator('[data-option="copy-section"]').click();
  await expect(page.getByText('Section copied to clipboard')).toBeVisible();

  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toHaveLength(markdown.length);
  expect(copied).toBe(markdown);
});
