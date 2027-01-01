import { expect, test, type Page } from '../support/test.ts';
import { closeChat, finishRender, mockWidget } from '../support/kapa.ts';
import { dismissNotifications } from '../support/notifications.ts';

test.use({
  viewport: { width: 1440, height: 900 },
  permissions: ['clipboard-read', 'clipboard-write'],
});

test.beforeEach(async ({ page }) => {
  await mockWidget(page);
  await page.goto('/influxdb3/core/admin/identify-version/');
  await dismissNotifications(page);
});

const codeBlocks = (page: Page) => page.locator('.article--content .codeblock');

async function openFirstMenu(page: Page) {
  const block = codeBlocks(page).filter({ visible: true }).first();
  const toggle = block.locator('.code-controls-toggle');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const menu = block.getByRole('menu');
  await expect(menu).toBeVisible();
  return {
    toggle,
    menu,
    code: await block.locator('pre').innerText(),
  };
}

test('every code block has an accessible menu in a fixed order', async ({
  page,
}) => {
  const blocks = codeBlocks(page);
  await expect(blocks.first()).toBeAttached();
  await expect(blocks).toHaveCount(
    await page.locator('.article--content pre').count()
  );
  for (const block of await blocks.all()) {
    await expect(block.locator('> pre')).toHaveCount(1);
    await expect(
      block.locator('.code-controls-toggle[aria-label="Code block options"]')
    ).toHaveAttribute('aria-expanded', 'false');
    await expect(
      block.locator('[role="menu"] button[role="menuitem"]')
    ).toHaveText(['Copy', 'Ask AI', 'Fill window']);
  }
});

test('a click outside closes the menu', async ({ page }) => {
  const { toggle, menu } = await openFirstMenu(page);
  await page.locator('h1').click();
  await expect(menu).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('copy confirms briefly and leaves the menu open', async ({ page }) => {
  await page.clock.install();
  const { menu, code } = await openFirstMenu(page);
  const copy = menu.locator('.copy-code');
  await copy.click();
  await expect(copy).toHaveText('Copied!');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);
  await expect(menu).toBeVisible();
  await page.clock.runFor(2_500);
  await expect(copy).toHaveText('Copy');
});

test('the full-window view shows the code and restores the page', async ({
  page,
}) => {
  const { menu, code } = await openFirstMenu(page);
  const viewer = page.locator('.fullscreen-code');
  await menu.getByRole('menuitem', { name: 'Fill window' }).click();
  await expect(viewer).toBeVisible();
  expect(await viewer.locator('pre').innerText()).toBe(code);
  await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');

  await viewer.locator('.fullscreen-close').click();
  await expect(viewer).toBeHidden();
  await expect(viewer.locator('pre')).toHaveCount(0);
  await expect(page.locator('body')).toHaveCSS('overflow', 'auto');
});

test('Ask AI prefills a question about the code without submitting it', async ({
  page,
}) => {
  const { menu, code } = await openFirstMenu(page);
  await menu.getByRole('menuitem', { name: 'Ask AI' }).click();
  await finishRender(page);
  const requests = await page.evaluate(() => window.kapaHarness.requests);
  expect(requests).toHaveLength(1);
  expect(requests[0].submit).toBe(false);
  expect(requests[0].query).toContain('Explain this code');
  expect(requests[0].query).toContain(code.trim().split('\n')[0]);
  await closeChat(page);
  await expect(page.locator('.ask-ai-button')).toBeFocused();
});
