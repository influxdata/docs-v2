import { expect, test, type Page } from '../support/test.ts';
import { analyticsEvents } from '../support/analytics.ts';
import {
  closeChat,
  expectChatState,
  finishRender,
  KAPA_SCRIPT,
  mockWidget,
} from '../support/kapa.ts';
import { dismissNotifications } from '../support/notifications.ts';

const article = '/influxdb3/core/get-started/write/';
const launcher = (page: Page) => page.locator('.ask-ai-button');
const tocToggle = (page: Page) => page.locator('[data-page-rail] button');
const tocNav = (page: Page) => page.locator('[data-page-rail] nav');

test('an article link reports analytics and loads the configured widget', async ({
  page,
}) => {
  await mockWidget(page);
  await page.goto('/influxdb3/core/admin/identify-version/');
  await dismissNotifications(page);
  const link = page.locator('.article--content .ask-ai-open').first();
  await link.click();
  await finishRender(page);

  expect(await analyticsEvents(page, 'ask_ai_link')).toEqual([
    expect.objectContaining({
      'custom_map.section': '/influxdb3/core/admin/identify-version/',
    }),
  ]);
  expect(await page.evaluate(() => window.kapaHarness.requests)).toEqual([
    expect.objectContaining({
      query: await link.getAttribute('data-query'),
      submit: false,
    }),
  ]);
  const script = page.locator(`script[src="${KAPA_SCRIPT}"]`);
  await expect(script).toHaveAttribute(
    'data-modal-disclaimer',
    /Privacy Policy/
  );
  await expect(script).toHaveAttribute(
    'data-user-analytics-fingerprint-enabled',
    'true'
  );
});

test.describe('with the narrow table of contents expanded', () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test.beforeEach(async ({ page }) => {
    await mockWidget(page);
    await page.goto(article);
    await dismissNotifications(page);
    await tocToggle(page).click();
    await expect(tocNav(page)).toBeVisible();
  });

  test('chat hides the table of contents and closing restores it', async ({
    page,
  }) => {
    await launcher(page).click();
    await expect(page.locator('[data-page-rail]')).toBeHidden();
    await finishRender(page);
    await expect(page.locator('#kapa-modal-content')).toHaveAttribute(
      'aria-modal',
      'true'
    );
    await closeChat(page);
    await expect(tocNav(page)).toBeVisible();
    await expect(launcher(page)).toBeFocused();
  });

  test('closing returns focus to the entry that had it before the shortcut', async ({
    page,
  }) => {
    const origin = tocNav(page).locator('a').first();
    await origin.focus();
    await page.keyboard.press('Control+k');
    await expect(launcher(page)).toBeFocused();
    await expect(launcher(page)).toHaveAttribute('aria-busy', 'true');
    await finishRender(page);
    await closeChat(page);
    await expect(origin).toBeFocused();
  });

  test('a script failure restores the table of contents', async ({ page }) => {
    await page.route(KAPA_SCRIPT, (route) => route.fulfill({ status: 503 }));
    await launcher(page).click();
    await expectChatState(page, 'error');
    await expect(tocNav(page)).toBeVisible();
  });
});
