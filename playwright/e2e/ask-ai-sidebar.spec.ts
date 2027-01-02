import { expect, test, type Page } from '../support/test.ts';
import {
  closeChat,
  completeWidgetRender,
  expectChatState,
  finishRender,
  KAPA_SCRIPT,
  mockWidget,
} from '../support/kapa.ts';
import { dismissNotifications } from '../support/notifications.ts';
import type { KapaHarnessSettings } from '../support/widget-harness.ts';

const launcher = (page: Page) => page.locator('.ask-ai-button');
const tocNav = (page: Page) => page.locator('[data-page-rail] nav');

async function openArticle(page: Page, settings?: KapaHarnessSettings) {
  await mockWidget(page, settings);
  await page.goto('/influxdb3/core/get-started/write/');
  await dismissNotifications(page);
}

async function expectOneWidget(page: Page) {
  await expect(page.locator(`script[src="${KAPA_SCRIPT}"]`)).toHaveCount(1);
  await expect(page.locator('#kapa-widget-container')).toHaveCount(1);
}

async function expectRetryOffered(page: Page) {
  await expectChatState(page, 'error');
  await expect(page.locator('#ask-ai-status')).toContainText('Try again');
  await expect(launcher(page)).toHaveAttribute('aria-disabled', 'false');
  await expect(launcher(page)).toBeFocused();
}

for (const [width, shown, hidden] of [
  [600, '.docs-ask-ai-close', '.mantine-Modal-close'],
  [601, '.mantine-Modal-close', '.docs-ask-ai-close'],
] as const) {
  test(`chat has one close control at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await openArticle(page);
    await launcher(page).click();
    await finishRender(page);
    await expect(page.locator(hidden)).toHaveCount(1);
    await expect(page.locator(hidden)).toBeHidden();
    await page.locator(shown).click();
    await expectChatState(page, 'ready');
    await expect(page.locator('.article--content')).toBeVisible();
  });
}

test('the article keeps a readable width beside chat at 1280px', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 1024 });
  await openArticle(page);
  await launcher(page).click();
  await finishRender(page);
  await expect
    .poll(() =>
      page.locator('.article--content').evaluate((article) => {
        const { paddingLeft, paddingRight } = getComputedStyle(article);
        return (
          article.clientWidth -
          parseFloat(paddingLeft) -
          parseFloat(paddingRight)
        );
      })
    )
    .toBeGreaterThanOrEqual(400);
});

test('desktop chat opens once, leaves the page usable, and keeps its history', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 1024 });
  await openArticle(page);
  await launcher(page).click();
  await expect(launcher(page)).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Control+k');
  await expect(tocNav(page)).toBeVisible();
  await finishRender(page);

  const chat = page.locator('#kapa-modal-content');
  const question = 'How do I write data?';
  await chat.locator('textarea').fill(question);
  await chat.locator('textarea').press('Enter');
  await expect(chat).toContainText(question);
  await tocNav(page)
    .getByRole('link', { name: 'Construct line protocol' })
    .click();
  await expect(page).toHaveURL(/#construct-line-protocol$/);
  await expect(chat).toBeVisible();

  await closeChat(page);
  await expect(launcher(page)).toBeFocused();
  await launcher(page).click();
  await expect(chat).toContainText(question);
  const { requests, queries } = await page.evaluate(() => window.kapaHarness);
  expect(requests.map(({ submit }) => submit)).toEqual([false, false]);
  expect(queries).toEqual([question]);
  await expectOneWidget(page);
});

test('a widget that renders after the readiness timeout is reused', async ({
  page,
}) => {
  await openArticle(page);
  await page.clock.install();
  await launcher(page).click();
  await page.waitForFunction(() => window.kapaHarness?.finishRender);
  await page.clock.runFor(30_001);
  await expectRetryOffered(page);
  await launcher(page).click();
  await finishRender(page);
  await expectOneWidget(page);
  expect(await page.evaluate(() => window.kapaHarness.requests)).toEqual([
    expect.objectContaining({ submit: false }),
  ]);
});

test('a render failure allows retry without a second widget', async ({
  page,
}) => {
  await openArticle(page, { renderFailures: 1 });
  await launcher(page).click();
  await expectRetryOffered(page);
  await launcher(page).click();
  await finishRender(page);
  await expectOneWidget(page);
});

test('a widget that never confirms opening allows retry', async ({ page }) => {
  await openArticle(page, { openAcknowledgment: false });
  await page.clock.install();
  await launcher(page).click();
  await completeWidgetRender(page);
  await expectChatState(page, 'opening');
  await page.clock.runFor(10_001);
  await expectRetryOffered(page);
  await expect(tocNav(page)).toBeVisible();
  await page.evaluate(() => {
    window.kapaHarness.openAcknowledgment = true;
  });
  await launcher(page).click();
  await expectChatState(page, 'open');
  await expectOneWidget(page);
});
