import { readDataFile } from '../support/data-files.ts';
import { expect, test } from '../support/test.ts';

interface Product {
  name: string;
  altname?: string;
  namespace: string;
  link?: string;
  latest?: string;
  latest_patch?: string;
  latest_patches?: Record<string, string>;
  latest_cli?: Record<string, string>;
  version_label?: string;
  placeholder_host?: string;
  home_sample_data_anchor?: string;
  limits?: { database?: number };
}

const products = readDataFile<Record<string, Product>>('products');
const iconSets =
  readDataFile<Record<string, Record<string, string>>>('clockface');

const testPages = [
  { key: 'influxdb3_core', path: 'influxdb3/core' },
  { key: 'influxdb3_enterprise', path: 'influxdb3/enterprise' },
  { key: 'influxdb3_explorer', path: 'influxdb3/explorer' },
  { key: 'influxdb3_cloud_serverless', path: 'influxdb3/cloud-serverless' },
  { key: 'influxdb3_cloud_dedicated', path: 'influxdb3/cloud-dedicated' },
  { key: 'influxdb3_clustered', path: 'influxdb3/clustered' },
  { key: 'influxdb', path: 'influxdb/v2' },
  { key: 'influxdb', path: 'influxdb/v1' },
  { key: 'influxdb_cloud', path: 'influxdb/cloud' },
  { key: 'telegraf', path: 'telegraf/v1' },
  { key: 'chronograf', path: 'chronograf/v1' },
  { key: 'kapacitor', path: 'kapacitor/v1' },
  { key: 'enterprise_influxdb', path: 'enterprise_influxdb/v1' },
  { key: 'flux', path: 'flux/v0' },
];

function latestPatch(product: Product, version: string): string {
  return product.latest_patch ?? product.latest_patches?.[version] ?? '';
}

function currentVersion(product: Product, version: string): string {
  return (
    product.version_label ??
    (product.latest_patches?.[version] ?? '').replace(/\.\d+$/, '')
  );
}

function expectedText(product: Product, version: string) {
  const host = product.placeholder_host ?? 'localhost:8086';
  const isCore = version === 'core';
  return {
    'product-name': product.name,
    'product-name-short': product.altname ?? '',
    'product-key': version,
    'current-version': currentVersion(product, version),
    host,
    'latest-patch': latestPatch(product, version),
    'api-endpoint': `GET https://${host}/api/v2/query`,
    'show-in-core': isCore ? 'VISIBLE_IN_CORE' : '',
    'hide-in-core': isCore ? '' : 'HIDDEN_IN_CORE',
  };
}

test.describe('Shortcodes that read the page product', () => {
  for (const { key, path } of testPages) {
    const product = products[key];
    const [, version] = path.split('/');

    test(`${path} renders its product values`, async ({ page }) => {
      await page.goto(`/${path}/__tests__/shortcodes/`);
      for (const [id, text] of Object.entries(expectedText(product, version))) {
        await expect.soft(page.getByTestId(id), id).toHaveText(text);
      }

      const icons = iconSets[product.namespace];
      const iconSet = icons?.[version] ?? icons?.default;
      await expect
        .soft(page.getByTestId('icon-check').locator('span'))
        .toHaveClass(iconSet === 'v2' ? /\bicon-checkmark\b/ : /\bcf-icon\b/);
    });
  }
});

test.describe('InfluxDB 3 shortcodes', () => {
  for (const { key, path } of testPages.filter(({ path }) =>
    path.startsWith('influxdb3/')
  )) {
    const anchor = products[key].home_sample_data_anchor ?? 'home-sensor-data';

    test(`${path} links to its home sensor sample data`, async ({ page }) => {
      await page.goto(`/${path}/__tests__/shortcodes/`);
      await expect(
        page.getByTestId('home-sample-link').locator('a')
      ).toHaveAttribute('href', `/${path}/reference/sample-data/#${anchor}`);
    });
  }

  for (const { version, databaseLinkText } of [
    { version: 'core', databaseLinkText: 'token' },
    { version: 'enterprise', databaseLinkText: 'database token' },
  ]) {
    test(`${version} renders its database limit and token links`, async ({
      page,
    }) => {
      await page.goto(`/influxdb3/${version}/__tests__/shortcodes/`);
      await expect(page.getByTestId('limit-database')).toHaveText(
        String(products[`influxdb3_${version}`].limits?.database)
      );
      const url = `/influxdb3/${version}/admin/tokens/`;
      await expect(page.getByTestId('token-link')).toHaveText(
        `[token](${url})`
      );
      await expect(page.getByTestId('token-link-database')).toHaveText(
        `[${databaseLinkText}](${url})`
      );
    });
  }

  for (const { key, path, mentionsBuckets } of [
    { key: 'influxdb3_core', path: 'influxdb3/core', mentionsBuckets: true },
    {
      key: 'influxdb3_cloud_dedicated',
      path: 'influxdb3/cloud-dedicated',
      mentionsBuckets: false,
    },
  ]) {
    test(`${path} names the product in its data model notes`, async ({
      page,
    }) => {
      await page.goto(`/${path}/__tests__/shortcodes/`);
      const schemaIntro = page.getByTestId('sql-schema-intro');
      await expect(schemaIntro).toContainText(products[key].name);
      await expect(schemaIntro).toContainText(
        mentionsBuckets ? 'a bucket is equivalent to' : 'a measurement is'
      );
      await expect(schemaIntro.getByText('bucket')).toHaveCount(
        mentionsBuckets ? 1 : 0
      );
      await expect(page.getByTestId('v1-v3-data-model-note')).toContainText(
        products[key].name
      );
    });
  }

  for (const product of ['cloud_dedicated', 'clustered']) {
    test(`${product} renders its sales link`, async ({ page }) => {
      const path = product.replace('_', '-');
      await page.goto(`/influxdb3/${path}/__tests__/shortcodes/`);
      await expect(page.getByTestId('cta-link')).toHaveText(
        products[`influxdb3_${product}`].link ?? ''
      );
    });
  }
});

test.describe('InfluxDB v2 and Cloud (TSM) shortcodes', () => {
  for (const { version, seriesDiagrams } of [
    { version: 'v2', seriesDiagrams: 2 },
    { version: 'cloud', seriesDiagrams: 4 },
  ]) {
    test(`${version} renders CLI, release, and series content`, async ({
      page,
    }) => {
      await page.goto(`/influxdb/${version}/__tests__/shortcodes/`);
      await expect(page.getByTestId('latest-patch-cli')).toHaveText(
        products.influxdb.latest_cli?.v2 ?? 'missing CLI version'
      );

      const credentialsNote = page.getByTestId('influx-creds-note');
      await expect(credentialsNote).toContainText('Authentication credentials');
      await expect(
        credentialsNote.locator('a[href*="/reference/cli/influx/"]').first()
      ).toBeAttached();

      const releaseToc = page
        .getByTestId('release-toc')
        .locator('#release-toc');
      await expect(releaseToc).toHaveClass(version);
      await expect(releaseToc).toHaveAttribute('data-component', 'release-toc');

      await expect(
        page.getByTestId('points-series-flux').locator('.series-diagram')
      ).toHaveCount(seriesDiagrams);
    });
  }
});

test('telegraf/verify names the latest Telegraf release', async ({ page }) => {
  await page.goto('/telegraf/v1/__tests__/shortcodes/');
  await expect(page.locator('.article--content')).toContainText(
    `telegraf-${latestPatch(products.telegraf, 'v1')}`
  );
});

test.describe('show-in and hide-in product identifiers', () => {
  for (const path of ['influxdb/v1', 'enterprise_influxdb/v1']) {
    test(`${path} matches composite, bare, and spaced identifiers`, async ({
      page,
    }) => {
      await page.goto(`/${path}/__tests__/shortcodes/`);
      for (const [id, text] of [
        ['show-in-composite-self', 'VISIBLE'],
        ['show-in-composite-other', ''],
        ['hide-in-composite-self', ''],
        ['hide-in-composite-other', 'HIDDEN'],
        ['show-in-product', 'VISIBLE'],
        ['show-in-spaced', 'VISIBLE'],
      ]) {
        await expect.soft(page.getByTestId(id), id).toHaveText(text);
      }
    });
  }
});
