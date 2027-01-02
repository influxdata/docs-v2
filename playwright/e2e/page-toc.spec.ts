import { expect, test, type Page } from '../support/test.ts';
import { finishRender, mockWidget } from '../support/kapa.ts';
import { dismissNotifications } from '../support/notifications.ts';

const article = '/influxdb3/core/get-started/write/';
const apiArticle = '/influxdb3/core/api/write-data/';
const desktop = { width: 1280, height: 1024 };
const narrow = { width: 1024, height: 768 };

const rail = (page: Page) => page.locator('[data-page-rail]');
const toggle = (page: Page) => rail(page).getByRole('button');
const nav = (page: Page) => rail(page).locator('nav');

async function open(
  page: Page,
  path: string,
  viewport: { width: number; height: number }
) {
  await page.setViewportSize(viewport);
  await page.goto(path);
  await dismissNotifications(page);
}

test('the home page has no table of contents', async ({ page }) => {
  await page.goto('/');
  await expect(rail(page)).toHaveCount(0);
});

test('a narrow table of contents closes after navigation', async ({ page }) => {
  await open(page, article, narrow);
  await expect(nav(page)).toBeHidden();
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
  await nav(page)
    .getByRole('link', { name: 'Construct line protocol' })
    .click();
  await expect(page).toHaveURL(/#construct-line-protocol$/);
  await expect(nav(page)).toBeHidden();
  await expect(page.locator('#construct-line-protocol')).toBeFocused();
});

test('a desktop table of contents tracks headings from shared content', async ({
  page,
}) => {
  await open(page, article, desktop);
  await nav(page)
    .getByRole('link', { name: 'Construct line protocol' })
    .click();
  await expect(page).toHaveURL(/#construct-line-protocol$/);
  await expect(nav(page).locator('a[aria-current="location"]')).toHaveAttribute(
    'href',
    '#construct-line-protocol'
  );
  await expect(rail(page)).not.toContainText('Support and feedback');
});

test('rebuilding the links does not animate the active indentation', async ({
  page,
}) => {
  await open(page, article, desktop);
  const active = nav(page).locator('a[aria-current="location"]');
  await expect(active).toHaveCSS('padding-left', '8px');
  const transitions = await page.evaluate(async () => {
    const nav = document.querySelector('[data-page-rail] nav');
    if (!nav) throw new Error('The page has no table of contents');
    const properties: string[] = [];
    nav.addEventListener('transitionrun', (event) =>
      properties.push((event as TransitionEvent).propertyName)
    );
    await new Promise<void>((resolve) => {
      new MutationObserver(() => resolve()).observe(nav, { childList: true });
      window.dispatchEvent(new Event('resize'));
    });
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    return properties;
  });
  await expect(active).toHaveCSS('padding-left', '8px');
  expect(
    transitions.filter((property) => property.startsWith('padding'))
  ).toEqual([]);
});

test('phones show an icon that follows the scroll to 2rem from the top', async ({
  page,
}) => {
  await open(page, article, { width: 500, height: 800 });
  const icon = toggle(page).locator('.page-toc-toggle-icon');
  const label = toggle(page).locator('.page-toc-toggle-label');
  const labelWidth = async () => (await label.boundingBox())?.width ?? 0;
  const railTop = async () =>
    Math.round((await rail(page).boundingBox())?.y ?? -1);

  await expect(icon).toBeVisible();
  expect(await labelWidth()).toBeLessThanOrEqual(1);
  expect(await railTop()).toBeGreaterThan(32);
  await page.evaluate(() => scrollTo(0, 1000));
  await expect.poll(railTop).toBe(32);

  await toggle(page).click();
  await expect(icon).toBeHidden();
  expect(await labelWidth()).toBeGreaterThan(1);
});

test('the active API operation keeps the padding of its siblings', async ({
  page,
}) => {
  await open(page, apiArticle, desktop);
  const operations = rail(page).locator('a.api-toc-link--operation');
  const padding = (link: Element) => {
    const { paddingTop, paddingRight, paddingBottom, paddingLeft } =
      getComputedStyle(link);
    return { paddingTop, paddingRight, paddingBottom, paddingLeft };
  };
  const active = await operations
    .and(page.locator('[aria-current]'))
    .evaluate(padding);
  const inactive = await operations
    .and(page.locator(':not([aria-current])'))
    .first()
    .evaluate(padding);
  expect(active).toEqual({
    ...inactive,
    paddingLeft: inactive.paddingRight,
    paddingRight: '0px',
  });
});

test('a narrow API drawer keeps operation links and method badges', async ({
  page,
}) => {
  await open(page, apiArticle, narrow);
  await toggle(page).click();
  const operation = nav(page).locator('a[href^="#operation/"]').first();
  await expect(operation.locator('.api-method')).toHaveText(/\S/);
  const fragment = (await operation.getAttribute('href')) ?? '';
  await operation.click();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe(fragment);
  await expect(page.locator(`[id="${fragment.slice(1)}"]`)).toBeFocused();
  await expect(nav(page)).toBeHidden();
});

test('API header controls stay inside the article beside open chat', async ({
  page,
}) => {
  await mockWidget(page);
  await open(page, apiArticle, desktop);
  await page.locator('.ask-ai-button').click();
  await finishRender(page);
  const controls = page.locator('.article--content .api-header-actions > *');
  await expect(controls).not.toHaveCount(0);
  await expect
    .poll(() =>
      controls.evaluateAll((elements) =>
        elements
          .filter((element) => {
            const article = element.closest('.article--content');
            return (
              !article ||
              element.getBoundingClientRect().right >
                article.getBoundingClientRect().right + 1
            );
          })
          .map((element) => element.className)
      )
    )
    .toEqual([]);
});
