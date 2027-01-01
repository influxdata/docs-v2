import { analyticsEvents } from '../support/analytics.ts';
import { dismissNotifications } from '../support/notifications.ts';
import { expect, test, type Page } from '../support/test.ts';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

const leafPage = '/influxdb3/core/get-started/setup/';
const sectionPage = '/influxdb3/core/get-started/';

async function openFormatMenu(page: Page, path: string) {
  await page.goto(path);
  await dismissNotifications(page);
  await page.locator('.format-selector__button').click();
  const menu = page.locator('[data-dropdown-menu].is-open');
  await expect(menu).toBeVisible();
  return menu;
}

for (const { path, label, copyOption, sublabel } of [
  {
    path: leafPage,
    label: 'Copy page for AI',
    copyOption: 'copy-page',
    sublabel: 'Clean Markdown optimized for AI assistants',
  },
  {
    path: sectionPage,
    label: 'Copy section for AI',
    copyOption: 'copy-section',
    sublabel: /[1-9]\d* pages combined as clean Markdown for AI assistants/,
  },
]) {
  test(`${path} offers "${label}" and the AI links`, async ({
    page,
    baseURL,
  }) => {
    const menu = await openFormatMenu(page, path);
    await expect(page.locator('.format-selector__button')).toHaveText(label);

    const options = menu.locator('[data-option]');
    expect(
      await options.evaluateAll((items: HTMLElement[]) =>
        items.map((item) => item.dataset.option)
      )
    ).toEqual([copyOption, 'open-chatgpt', 'open-claude', 'connect-mcp-docs']);
    await expect(options.locator('.format-selector__icon svg')).toHaveCount(4);

    const copy = menu.locator(`[data-option="${copyOption}"]`);
    await expect(copy).toContainText(label);
    await expect(copy).toContainText(sublabel);

    for (const { option, name, origin } of [
      {
        option: 'open-chatgpt',
        name: 'Open in ChatGPT',
        origin: 'https://chatgpt.com',
      },
      {
        option: 'open-claude',
        name: 'Open in Claude',
        origin: 'https://claude.ai',
      },
    ]) {
      const link = menu.locator(`[data-option="${option}"]`);
      await expect(link).toBeVisible();
      await expect(link).toContainText(name);
      await expect(link).toContainText('↗');
      await expect(link).toContainText('Ask questions about this page');
      await expect(link).toHaveAttribute('target', '_blank');
      const url = new URL((await link.getAttribute('href')) ?? '');
      expect(url.origin).toBe(origin);
      expect(url.searchParams.get('q')).toContain(`${baseURL}${path}index.md`);
    }
  });
}

test('copies the page as clean Markdown', async ({ page }) => {
  const menu = await openFormatMenu(page, leafPage);
  const title = (await page.locator('h1').first().innerText()).trim();
  const firstParagraph = await page
    .locator('.article--content > p')
    .first()
    .innerText();
  await menu.locator('[data-option="copy-page"]').click();
  await expect(page.getByText('Copied to clipboard!')).toBeVisible();

  const markdown = await page.evaluate(() => navigator.clipboard.readText());
  expect(markdown).toMatch(/^---\n/);
  expect(markdown).toMatch(/^## /m);
  expect(markdown).toContain(title);
  expect(markdown).toContain(firstParagraph);
  for (const leak of ['<!DOCTYPE html>', '<div', '<!--', '{{<', '{{%']) {
    expect(markdown).not.toContain(leak);
  }
});

for (const { option, action, path, pageType } of [
  {
    option: 'copy-page',
    action: 'copy_page_md',
    path: leafPage,
    pageType: 'leaf',
  },
  {
    option: 'copy-section',
    action: 'copy_section_md',
    path: sectionPage,
    pageType: 'branch',
  },
  {
    option: 'open-chatgpt',
    action: 'open_chatgpt',
    path: leafPage,
    pageType: 'leaf',
  },
  {
    option: 'open-claude',
    action: 'open_claude',
    path: leafPage,
    pageType: 'leaf',
  },
  {
    option: 'connect-mcp-docs',
    action: 'connect_mcp',
    path: leafPage,
    pageType: 'leaf',
  },
]) {
  test(`reports ${action}`, async ({ page }) => {
    const menu = await openFormatMenu(page, path);
    await menu.locator(`[data-option="${option}"]`).click();

    await expect
      .poll(() => analyticsEvents(page, 'ai_format_action'))
      .toEqual([
        {
          action,
          page_type: pageType,
          page_path: path,
          product: 'influxdb3_core',
        },
      ]);
  });
}

test('reports copy_failed and tells the reader when the clipboard is unavailable', async ({
  page,
}) => {
  const menu = await openFormatMenu(page, leafPage);
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('denied'));
  });
  await menu.locator('[data-option="copy-page"]').click();

  await expect(page.getByText('Failed to copy to clipboard')).toBeVisible();
  await expect
    .poll(() => analyticsEvents(page, 'ai_format_action'))
    .toEqual([
      expect.objectContaining({
        action: 'copy_failed',
        action_target: 'copy_page_md',
      }),
    ]);
});
