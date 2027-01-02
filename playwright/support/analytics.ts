import type { Page } from './test.ts';

/**
 * Returns the parameters of each Google Analytics event with the given name.
 * Tests block gtag.js, so every event stays queued in `dataLayer`.
 */
export async function analyticsEvents(
  page: Page,
  name: string
): Promise<Record<string, unknown>[]> {
  return page.evaluate((eventName) => {
    const { dataLayer } = window as unknown as { dataLayer: IArguments[] };
    return dataLayer
      .map((entry) => Array.from(entry))
      .filter(([command, event]) => command === 'event' && event === eventName)
      .map(([, , params]) => params);
  }, name);
}
