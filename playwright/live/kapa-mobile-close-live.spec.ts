import { expect, test, type Page, type TestInfo } from '@playwright/test';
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

const phone = { width: 390, height: 700 };
const desktop = { width: 1280, height: 1024 };
const question =
  'How do I write data to InfluxDB 3 Core? Give a detailed step-by-step tutorial with line protocol, CLI, Python examples, timestamps, and common troubleshooting steps.';

const docsClose = (page: Page) =>
  page.locator('#kapa-modal-content .docs-ask-ai-close');
const vendorClose = (page: Page) =>
  page.locator('#kapa-modal-content .mantine-Modal-close');

function luminance(color: string) {
  const [red, green, blue] = (color.match(/[\d.]+/g) ?? [])
    .slice(0, 3)
    .map((channel) => Number(channel) / 255)
    .map((value) =>
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    );
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

function contrast(...colors: [string, string]) {
  const [darker, lighter] = colors.map(luminance).sort((a, b) => a - b);
  return (lighter + 0.05) / (darker + 0.05);
}

async function expectOneCloseControl(page: Page, width: number) {
  await expect(
    page.locator('#kapa-modal-content .mantine-Modal-header h4')
  ).toHaveText('Ask AI');
  await expect(docsClose(page)).toHaveCount(1);
  if (width > 600) {
    await expect(docsClose(page)).toBeHidden();
    await expect(vendorClose(page)).toBeVisible();
    return;
  }
  await expect(vendorClose(page)).toBeHidden();
  await expect(docsClose(page)).toHaveAttribute('aria-label', 'Close Ask AI');
  await expect(docsClose(page)).toBeInViewport({ ratio: 1 });
  const measureControl = () =>
    docsClose(page).evaluate((button) => {
      const { left, width, height } = button.getBoundingClientRect();
      const { color, backgroundColor } = getComputedStyle(button);
      const otherActions = [
        ...(button
          .closest('header')
          ?.querySelectorAll('button, [role="button"]') ?? []),
      ].filter((action) => action !== button && action.getClientRects().length);
      return {
        size: [width, height],
        overlaps: otherActions.filter(
          (action) => action.getBoundingClientRect().right > left
        ).length,
        color,
        backgroundColor,
      };
    });
  await expect(async () => {
    const control = await measureControl();
    expect(control).toMatchObject({ size: [44, 44], overlaps: 0 });
    expect(
      contrast(control.color, control.backgroundColor)
    ).toBeGreaterThanOrEqual(4.5);
  }).toPass({ timeout: 10_000 });
}

/** Checks the close control, then closes and reopens the chat on phones. */
async function checkEachThemeAndWidth(
  page: Page,
  testInfo: TestInfo,
  checkContent: (width: number) => Promise<void> = async () => {}
) {
  for (const theme of themes) {
    await page.setViewportSize(desktop);
    await switchTheme(page, theme);
    for (const [index, width] of [390, 600, 601, 390].entries()) {
      await test.step(`${theme} theme at ${width}px`, async () => {
        await page.setViewportSize({ width, height: phone.height });
        await checkContent(width);
        await expectOneCloseControl(page, width);
        await page.screenshot({
          path: testInfo.outputPath(`${theme}-${index + 1}-${width}.png`),
        });
        if (width > 600) return;
        await docsClose(page).click();
        await expectChatState(page, 'ready');
        await expect(page.locator('.article--content')).toBeVisible();
        await reopenChat(page);
        await checkContent(width);
      });
    }
  }
}

test('each theme and width has one usable close control', async ({
  page,
}, testInfo) => {
  await openLiveChat(page, desktop);
  await checkEachThemeAndWidth(page, testInfo);
});

test('closing on a phone keeps a long conversation', async ({
  page,
}, testInfo) => {
  await openLiveChat(page, phone);
  const [answer] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().includes('/proxy/query/v2/chat/stream'),
      { timeout: 90_000 }
    ),
    askQuestion(page, question),
  ]);
  expect(answer.status(), 'Kapa answer HTTP status').toBe(200);

  await docsClose(page).click();
  await expectChatState(page, 'ready');
  await reopenChat(page);
  await expect(page.locator('#kapa-modal-content')).toContainText(question);
  await expectAnswerProgress(page, 'completed', 90_000);

  const messages = page.locator('#kapa-modal-content .scrollable-container');
  const conversation = (await messages.textContent()) ?? '';
  await checkEachThemeAndWidth(page, testInfo, async (width) => {
    await expect
      .poll(() => messages.textContent(), 'the conversation is unchanged')
      .toBe(conversation);
    if (width > 600) return;
    expect(
      await messages.evaluate((element) => {
        element.scrollTop = element.scrollHeight;
        return element.scrollHeight > element.clientHeight;
      }),
      'the conversation scrolls'
    ).toBe(true);
  });
  await expectOneKapaScript(page);
});
