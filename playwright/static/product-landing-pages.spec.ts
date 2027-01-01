import { readFileSync } from 'node:fs';
import { load } from 'js-yaml';
import { expect, test } from '../support/test.ts';

interface Product {
  name: string;
  content_path?: string | Record<string, string>;
  versions?: string[];
  [versionedName: `name__${string}`]: string;
}

const products = load(readFileSync('data/products.yml', 'utf8')) as Record<
  string,
  Product
>;
const headingsThatDifferFromData: Record<string, string> = {
  '/influxdb/v2/': 'InfluxDB v2',
  '/influxdb/v1/': 'InfluxDB OSS v1',
  '/influxdb/cloud/': 'InfluxDB Cloud',
};

function landingPages({ name, content_path, versions = [], ...data }: Product) {
  if (!content_path) return [];
  const paths =
    typeof content_path === 'string'
      ? [
          content_path.includes('/')
            ? content_path
            : `${content_path}/${versions[0]}`,
        ]
      : Object.values(content_path);
  return paths.map((contentPath) => {
    const path = `/${contentPath}/`;
    const version = contentPath.split('/')[1];
    return {
      path,
      heading: headingsThatDifferFromData[path] ?? name,
      title: `${data[`name__${version}`] ?? name} Documentation`,
    };
  });
}

for (const { path, heading, title } of Object.values(products).flatMap(
  landingPages
)) {
  test(`${path} is the landing page for ${heading}`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('h1')).toContainText(heading);
  });
}
