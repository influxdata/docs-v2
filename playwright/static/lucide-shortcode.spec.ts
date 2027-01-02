import { expect, test, type Locator } from '../support/test.ts';

let article: Locator;

test.beforeEach(async ({ page }) => {
  await page.goto('/example/');
  article = page.locator('.article--content');
});

test('inlines each icon with its modifiers', async () => {
  await expect(article.locator('svg.lucide')).toHaveClass([
    'lucide lucide-circle-plus',
    'lucide lucide-settings',
    'lucide large lucide-circle-check',
    'lucide small lucide-circle-check',
    'lucide bordered lucide-regex',
    'lucide bordered lucide-case-sensitive',
    'lucide lucide-fullscreen',
  ]);
});

test('hides icons from screen readers and inherits the text color', async () => {
  const icons = await article.locator('svg.lucide').all();
  expect(icons.length).toBeGreaterThan(0);
  for (const icon of icons) {
    await expect(icon).toHaveAttribute('aria-hidden', 'true');
    await expect(icon).not.toHaveAttribute('aria-label');
    await expect(icon).toHaveAttribute('stroke', 'currentColor');
  }
});

test('renders markup, not escaped text, inside a list and bold text', async () => {
  const shape = article.locator('li strong svg.lucide-fullscreen rect');
  await expect(shape).toHaveAttribute('width', /\d/);
  await expect(shape).toHaveAttribute('height', /\d/);
  await expect(
    article.locator('li', { has: shape.page().locator('svg.lucide') })
  ).not.toContainText('<svg');
});
