import { expect, test, type Page } from '@playwright/test';
import { expectChatState } from '../support/kapa.ts';
import {
  askQuestion,
  expectAnswerProgress,
  expectOneKapaScript,
  openLiveChat,
  reopenChat,
  switchTheme,
  themes,
} from '../support/kapa-live.ts';

const desktop = { width: 1280, height: 1024 };

test.beforeEach(({ page }) => openLiveChat(page, desktop));

async function expectChatLayout(page: Page, width: number) {
  await page.setViewportSize({ width, height: 1024 });
  const chat = page.locator('#kapa-modal-content');
  const expected = width <= 600 ? width : width > 1440 ? 386 : 360;
  await expect(async () => {
    const box = await chat.boundingBox();
    expect(Math.abs((box?.width ?? 0) - expected)).toBeLessThanOrEqual(1);
    expect(
      Math.abs((box?.x ?? 0) + (box?.width ?? 0) - width)
    ).toBeLessThanOrEqual(1);
  }).toPass({ timeout: 10_000 });
  await expect(chat).toHaveAttribute('aria-modal', String(width < 1280));
  if (width < 1280) {
    await expect(page.locator('[data-page-rail]')).toBeHidden();
    return;
  }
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
}

test('the chat fits each breakpoint', async ({ page }) => {
  for (const width of [
    1280, 1281, 1440, 1441, 1920, 1279, 1024, 801, 800, 601, 600, 390,
  ])
    await test.step(`${width}px`, () => expectChatLayout(page, width));
});

test('the page stays usable beside the desktop chat', async ({ page }) => {
  const focusIsInChat = () =>
    page.evaluate(() => document.activeElement?.id === 'kapa-widget-container');
  await page.locator('#kapa-modal-content textarea').focus();
  for (let presses = 0; presses < 20 && (await focusIsInChat()); presses += 1)
    await page.keyboard.press('Tab');
  expect(await focusIsInChat(), 'Tab leaves the chat').toBe(false);

  await page
    .locator('[data-page-rail] a[href="#construct-line-protocol"]')
    .click();
  await expect(page).toHaveURL(/#construct-line-protocol$/);

  for (const state of ['closed', 'open']) {
    await page
      .locator(`.sidebar-toggle[data-state="${state}"] [data-action="toggle"]`)
      .click();
    await expect(page.locator('body')).toHaveAttribute(
      'data-sidebar-state',
      state
    );
  }

  const backgrounds = new Set<string>();
  for (const theme of themes) {
    await switchTheme(page, theme);
    backgrounds.add(
      await page
        .locator('#kapa-modal-content')
        .evaluate((chat) => getComputedStyle(chat).backgroundColor)
    );
  }
  expect(backgrounds.size, 'one chat background for each theme').toBe(2);
});

test('the chat answers a question and keeps it after reopening', async ({
  page,
}) => {
  const question = 'How do I write data to InfluxDB 3?';
  const chat = page.locator('#kapa-modal-content');
  await askQuestion(page, question);
  await expectAnswerProgress(page, 'completed', 90_000);
  await expect(chat).toContainText(question);

  await page.evaluate(() =>
    (window as unknown as { Kapa: { close(): void } }).Kapa.close()
  );
  await expectChatState(page, 'ready');
  await reopenChat(page);
  await expect(chat).toContainText(question);
  await expectOneKapaScript(page);
});
