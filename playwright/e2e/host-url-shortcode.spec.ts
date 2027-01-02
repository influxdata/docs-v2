import { readDataFile } from '../support/data-files.ts';
import { expect, test } from '../support/test.ts';

interface Product {
  scheme: string;
  placeholder_host: string;
}

const products = readDataFile<Record<string, Product>>('products');
const otherScheme: Record<string, string> = { http: 'https', https: 'http' };

for (const { key, scheme, path } of [
  {
    key: 'influxdb3_core',
    scheme: 'http',
    path: '/influxdb3/core/write-data/http-api/v3-write-lp/',
  },
  {
    key: 'influxdb3_enterprise',
    scheme: 'http',
    path: '/influxdb3/enterprise/write-data/http-api/v3-write-lp/',
  },
  {
    key: 'influxdb3_cloud',
    scheme: 'https',
    path: '/influxdb3/cloud/query-data/execute-queries/influxdb-v1-api/',
  },
  {
    key: 'influxdb3_cloud_serverless',
    scheme: 'https',
    path: '/influxdb3/cloud-serverless/reference/sample-data/',
  },
  {
    key: 'influxdb3_cloud_dedicated',
    scheme: 'https',
    path: '/influxdb3/cloud-dedicated/reference/sample-data/',
  },
  {
    key: 'influxdb3_clustered',
    scheme: 'https',
    path: '/influxdb3/clustered/reference/sample-data/',
  },
]) {
  test(`${key} URLs use ${scheme} (#7502)`, async ({ page }) => {
    const product = products[key];
    expect(product.scheme).toBe(scheme);
    await page.goto(path);

    const article = page.locator('.article--content');
    await expect(article).toContainText(
      `${scheme}://${product.placeholder_host}`
    );
    await expect(article).not.toContainText(
      `${otherScheme[scheme]}://${product.placeholder_host}`
    );
  });
}

for (const { path, endpoint } of [
  { path: '/example/', endpoint: 'https://localhost:8086/query' },
  {
    path: '/influxdb3/cloud/query-data/execute-queries/influxdb-v1-api/',
    endpoint: `https://${products.influxdb3_cloud.placeholder_host}/query`,
  },
]) {
  test(`api-endpoint renders a nested host-url on ${path}`, async ({
    page,
  }) => {
    await page.goto(path);

    const endpoints = page.locator('pre.api-endpoint');
    await expect(endpoints.filter({ hasText: endpoint })).not.toHaveCount(0);
    await expect(endpoints.filter({ hasText: '{{' })).toHaveCount(0);
  });
}
