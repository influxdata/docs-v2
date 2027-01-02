import { expect, type Page } from './test.ts';

/** Closes the visible announcements, which can cover the controls under test. */
export async function dismissNotifications(page: Page): Promise<void> {
  const closeButtons = page.locator(
    '.notification:visible .close-notification'
  );
  for (let count = await closeButtons.count(); count > 0; count -= 1) {
    await closeButtons.first().click();
    await expect(closeButtons).toHaveCount(count - 1);
  }
}
