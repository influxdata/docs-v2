import { expect, type Page } from './test.ts';
import { installKapaWidget } from './kapa-widget.js';
import type { KapaHarnessSettings } from './widget-harness.ts';

export const KAPA_SCRIPT = 'https://widget.kapa.ai/kapa-widget.bundle.js';

/** Serves a fake Ask AI widget in place of the vendor script. */
export async function mockWidget(
  page: Page,
  settings: KapaHarnessSettings = {}
): Promise<void> {
  await page.route(KAPA_SCRIPT, (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `(${installKapaWidget.toString()})(${JSON.stringify(settings)})`,
    })
  );
}

export async function expectChatState(
  page: Page,
  state: 'ready' | 'loading' | 'opening' | 'open' | 'error'
): Promise<void> {
  await expect(page.locator('body')).toHaveAttribute(
    'data-ask-ai-state',
    state
  );
}

export async function completeWidgetRender(page: Page): Promise<void> {
  await page.waitForFunction(() => window.kapaHarness?.finishRender);
  await page.evaluate(() => {
    const render = window.kapaHarness.finishRender;
    if (!render) throw new Error('Widget has not received a render request');
    render();
  });
}

export async function finishRender(page: Page): Promise<void> {
  await completeWidgetRender(page);
  await expectChatState(page, 'open');
}

export async function closeChat(page: Page): Promise<void> {
  await page.locator('#kapa-modal-content button:visible').first().click();
  await expect(page.locator('.ask-ai-button')).toBeVisible();
}
