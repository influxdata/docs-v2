import { componentModuleUrl } from '../support/component.ts';
import { expect, test, type Page } from '../support/test.ts';

declare global {
  interface Window {
    closeCount: number;
    disposeSidebar: () => void;
  }
}

const vendorHeader =
  '<header class="mantine-Modal-header">' +
  '<button class="mantine-Modal-close">Vendor close</button></header>';

async function mountWidget(page: Page, body: string, widget: string) {
  await page.setContent(body);
  await page.locator('#kapa-widget-container').evaluate((host, html) => {
    host.attachShadow({ mode: 'open' }).innerHTML = html;
  }, widget);
}

async function adaptSidebar(page: Page) {
  await page.locator('#kapa-widget-container').evaluate(async (host, url) => {
    const { adaptKapaSidebar } = await import(url);
    window.closeCount = 0;
    window.disposeSidebar = adaptKapaSidebar(host, () => {
      window.closeCount += 1;
    });
  }, componentModuleUrl('kapa-sidebar'));
}

test('desktop chat permits Tab traversal and narrow chat stays modal', async ({
  page,
}) => {
  const composer = page.locator('textarea');
  const dialog = page.locator('#kapa-modal-content');
  await page.setViewportSize({ width: 1280, height: 800 });
  await mountWidget(
    page,
    '<button id="before">Article</button>' +
      '<div id="kapa-widget-container"></div>' +
      '<button id="after">Navigation</button>',
    '<section id="kapa-modal-content" role="dialog" aria-modal="true">' +
      '<textarea></textarea><button>Send</button></section>'
  );
  await dialog.evaluate((section: HTMLElement) =>
    section.addEventListener('keydown', (event) => {
      if (event.key !== 'Tab') return;
      event.preventDefault();
      section.querySelector('textarea')?.focus();
    })
  );
  await composer.focus();
  await page.keyboard.press('Tab');
  await expect(composer).toBeFocused();

  await adaptSidebar(page);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.locator('#after')).toBeFocused();
  for (let press = 0; press < 3; press += 1)
    await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#before')).toBeFocused();

  await page.setViewportSize({ width: 1279, height: 800 });
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  await composer.focus();
  await page.keyboard.press('Tab');
  await expect(composer).toBeFocused();

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(dialog).toHaveAttribute('aria-modal', 'false');
  await dialog.evaluate((section) =>
    section.setAttribute('aria-modal', 'true')
  );
  await expect(dialog).toHaveAttribute('aria-modal', 'false');
});

test('mobile close survives a header replacement and cleans up', async ({
  page,
}) => {
  const close = page.locator('.docs-ask-ai-close');
  await page.setViewportSize({ width: 390, height: 844 });
  await mountWidget(
    page,
    '<div id="kapa-widget-container"></div>',
    `<section id="kapa-modal-content" role="dialog">${vendorHeader}` +
      '<div class="scrollable-container" style="height:200px;overflow:auto">' +
      '<p>Retained conversation</p><div style="height:3000px"></div>' +
      '</div></section>'
  );
  await adaptSidebar(page);

  const position = await close.boundingBox();
  await page
    .locator('.scrollable-container')
    .evaluate((messages) => messages.scrollTo(0, messages.scrollHeight));
  expect(await close.boundingBox()).toEqual(position);
  await close.click();
  expect(await page.evaluate(() => window.closeCount)).toBe(1);

  await page
    .locator('header')
    .evaluate((header, html) => (header.outerHTML = html), vendorHeader);
  await expect(close).toHaveCount(1);
  await close.click();
  expect(await page.evaluate(() => window.closeCount)).toBe(2);

  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(close).toHaveCSS('outline-style', 'solid');

  await page.setViewportSize({ width: 601, height: 844 });
  await expect(close).toBeHidden();
  await expect(page.locator('.mantine-Modal-close')).toBeVisible();

  await close.evaluate((button: HTMLElement) => {
    window.disposeSidebar();
    button.click();
  });
  expect(await page.evaluate(() => window.closeCount)).toBe(2);
  await expect(close).toHaveCount(0);
  await expect(page.locator('#kapa-widget-container style')).toHaveCount(0);
  await expect(page.locator('p')).toHaveText('Retained conversation');
});
