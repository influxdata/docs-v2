import {
  multiSpecProducts,
  readApiArticles,
  singleSpecProducts,
  specSections,
} from '../support/api-products.ts';
import { expect, test } from '../support/test.ts';

function firstConceptualPage(base: string, specSlug?: string) {
  const article = readApiArticles(base, specSlug).find(
    ({ isConceptual }) => isConceptual
  );
  return `${article?.slug}/`;
}

const formatLabels = [
  ...singleSpecProducts.flatMap(({ base, operationsPage }) => [
    { url: base, label: 'Copy section for AI' },
    { url: `${base}${operationsPage}/`, label: 'Copy page for AI' },
    { url: base + firstConceptualPage(base), label: 'Copy page for AI' },
  ]),
  ...multiSpecProducts.flatMap(({ base }) =>
    specSections.map(({ slug }) => ({
      url: `${base}${slug}/${firstConceptualPage(base, slug)}`,
      label: 'Copy page for AI',
    }))
  ),
];

for (const { url, label } of formatLabels) {
  test(`${url} offers "${label}"`, async ({ page }) => {
    await page.goto(url);
    await expect(
      page.locator('.api-header-actions .format-selector__button')
    ).toHaveText(label);
  });
}

test('a long summary does not collapse the path on an operation card', async ({
  page,
}) => {
  await page.goto('/influxdb/v2/api/all-endpoints/');
  const card = page.locator(
    '.api-operation-card[href$="#operation/GetBackupKV"]'
  );
  await expect(card.locator('.api-lifecycle-badge--deprecated')).toHaveText(
    'Deprecated'
  );

  const path = card.locator('.api-path');
  await expect(path).toHaveText('/api/v2/backup/kv');
  await expect(path).toBeVisible();
  expect((await path.boundingBox())?.height).toBeLessThan(30);
});
