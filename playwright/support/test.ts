import { expect, test as base } from '@playwright/test';

export { expect } from '@playwright/test';
export type { Locator, Page } from '@playwright/test';

/**
 * Blocks requests to other origins. To supply an external script, call
 * `page.route`, which takes precedence over this context-wide handler.
 */
export const test = base.extend<{
  blockExternalRequests: void;
  expectedPageErrors: RegExp[];
  failOnPageErrors: void;
}>({
  expectedPageErrors: [[], { option: true }],
  blockExternalRequests: [
    async ({ context, baseURL }, use) => {
      const { origin } = new URL(baseURL ?? '');
      await context.route(
        (url) => url.protocol.startsWith('http') && url.origin !== origin,
        (route) => route.abort('blockedbyclient')
      );
      await use();
    },
    { auto: true },
  ],
  failOnPageErrors: [
    async ({ context, expectedPageErrors }, use) => {
      const errors: string[] = [];
      context.on('weberror', (webError) => {
        errors.push(webError.error().stack ?? String(webError.error()));
      });
      await use();
      const expected = (error: string) =>
        expectedPageErrors.some((pattern) => pattern.test(error));
      expect(
        errors.filter((error) => !expected(error)),
        'uncaught page errors'
      ).toEqual([]);
      for (const pattern of expectedPageErrors) {
        expect(errors, 'expected page error').toContainEqual(
          expect.stringMatching(pattern)
        );
      }
    },
    { auto: true },
  ],
});
