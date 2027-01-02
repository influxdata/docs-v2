import { expect, test } from '../support/test.ts';

const gaNotice = '#influxdb3-cloud-general-availability';
const oldNotice = '#influxdb3-cloud-ga';

for (const dismissedTrial of [false, true]) {
  test(`Cloud GA announcement for ${dismissedTrial ? 'returning' : 'new'} readers`, async ({
    page,
  }) => {
    await page.addInitScript(
      (messages) => {
        const key = 'influxdata_docs_notifications';
        if (localStorage.getItem(key) === null) {
          localStorage.setItem(key, JSON.stringify({ messages, callouts: [] }));
        }
      },
      dismissedTrial ? ['influxdb3-cloud-ga'] : []
    );

    for (const path of ['/', '/influxdb3/cloud/']) {
      await page.goto(path);
      await expect(page.locator(gaNotice)).toBeVisible();
      await expect(page.locator(oldNotice)).toHaveCount(0);
      await expect(
        page.locator(gaNotice).getByRole('link', { name: 'Cloud docs' })
      ).toHaveAttribute('href', '/influxdb3/cloud/');
      await expect(
        page.locator(gaNotice).getByRole('link', { name: 'Supported regions' })
      ).toHaveAttribute('href', '/influxdb3/cloud/reference/regions/');
    }

    await page.goto('/platform/');
    await expect(page.locator(gaNotice)).toBeHidden();
    await page.goto('/influxdb3/cloud/');
    await page.locator(gaNotice).locator('.close-notification').click();
    await expect(page.locator(gaNotice)).toBeHidden();
    await page.reload();
    await expect(page.locator(gaNotice)).toBeHidden();
    await page.goto('/');
    await expect(page.locator(gaNotice)).toBeHidden();
  });
}

test('Cloud availability and security are reachable from the homepage', async ({
  page,
}) => {
  await page.goto('/');
  const product = page.locator('.product').filter({
    has: page.locator('[data-product-path="influxdb3/cloud"]'),
  });
  await expect(product).toContainText('Microsoft Azure and AWS');
  await expect(product).toContainText('AWS');
  await expect(product).toContainText('Azure');
  await product.locator('[data-product-path="influxdb3/cloud"]').click();
  const article = page.locator('article.article--content');
  await expect(article).toContainText('Microsoft Azure and AWS');
  await expect(article.locator('#security-and-compliance')).toBeVisible();
  await expect(
    article.getByRole('link', { name: 'Database permissions', exact: true })
  ).toHaveAttribute(
    'href',
    '/influxdb3/cloud/admin/users/permissions/#database-permissions'
  );
  await expect(
    article.getByRole('link', { name: 'InfluxData Security', exact: true })
  ).toHaveAttribute('href', 'https://www.influxdata.com/security/');
  await article
    .getByRole('link', {
      name: 'Cloud provider security capabilities',
      exact: true,
    })
    .click();
  const providers = page.locator('article.article--content');
  for (const service of [
    'AWS PrivateLink',
    'Azure Private Link',
    'AWS Key Management Service',
    'Azure Key Vault',
  ]) {
    await expect(providers).toContainText(service);
  }
  await expect(providers).toContainText(
    'contact your InfluxData representative'
  );
});

test('Cloud setup separates trial signup from an existing instance', async ({
  page,
}) => {
  await page.goto('/influxdb3/cloud/get-started/setup/');
  const article = page.locator('article.article--content');
  await expect(article).toContainText(
    'AWS object storage in the United States'
  );
  await expect(
    article
      .locator('p')
      .getByRole('link', { name: 'connect to your instance', exact: true })
  ).toHaveAttribute('href', '#connect-to-your-instance');
  await expect(
    article.getByRole('link', {
      name: /^Sign up for an InfluxDB 3 Cloud trial/,
    })
  ).toHaveAttribute(
    'href',
    'https://www.influxdata.com/influxdb3-cloud-signup/'
  );
});
