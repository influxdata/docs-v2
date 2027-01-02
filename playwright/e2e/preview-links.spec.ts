import { expect, test } from '../support/test.ts';

// .ci/scripts/check-preview-links.mjs checks the links that Hugo renders.
test('the generated MCP link keeps the deployment base path', async ({
  page,
}) => {
  const path = '/influxdb3/enterprise/';
  const mcpPage = '/influxdb3/enterprise/admin/mcp-server/';
  const previewPage = `/pr-preview/pr-7791${mcpPage}`;
  const option = page.locator('[data-option="connect-mcp-docs"]');

  await page.goto(path);
  await expect(option).toHaveAttribute('href', mcpPage);

  await page.route(`**${path}`, async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    await route.fulfill({
      response,
      body: html.replace(
        `data-mcp-docs-url="${mcpPage}"`,
        `data-mcp-docs-url="${previewPage}"`
      ),
    });
  });
  await page.goto(path);
  await expect(option).toHaveAttribute('href', previewPage);
});
