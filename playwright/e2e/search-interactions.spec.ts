import { expect, test, type Page } from '../support/test.ts';

const searchInput = (page: Page) => page.locator('input#algolia-search-input');

/** Stands in for DocSearch: typing shows a suggestion panel. */
function installDocSearch() {
  Object.assign(window, {
    docsearch({ inputSelector }: { inputSelector: string }) {
      const suggestions = document.createElement('div');
      suggestions.className = 'ds-dropdown-menu';
      suggestions.textContent = 'Perform a basic SQL query';
      suggestions.style.display = 'none';
      const input = document.querySelector(inputSelector);
      input?.after(suggestions);
      input?.addEventListener('input', () => {
        suggestions.style.display = 'block';
      });
    },
  });
}

async function mockDocSearch(page: Page) {
  await page.route('https://cdn.jsdelivr.net/npm/docsearch.js@2/**', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `(${installDocSearch.toString()})()`,
    })
  );
}

for (const path of ['/', '/influxdb3/core/install/']) {
  test(`search suggestions close when focus leaves search on ${path}`, async ({
    page,
  }) => {
    await mockDocSearch(page);
    await page.goto(path);
    const suggestions = page.locator('.ds-dropdown-menu');
    await expect(suggestions).toHaveAttribute('data-monitored', 'true');
    await searchInput(page).fill('sql query');
    await expect(suggestions).toBeVisible();
    await searchInput(page).blur();
    await expect(suggestions).toBeHidden();
  });
}

test('search focus fades the article and blur restores it', async ({
  page,
}) => {
  await page.goto('/influxdb3/core/install/');
  const article = page.locator('.content-wrapper');
  await searchInput(page).focus();
  await expect(article).toHaveCSS('opacity', '0.35');
  await searchInput(page).blur();
  await expect(article).toHaveCSS('opacity', '1');
});
