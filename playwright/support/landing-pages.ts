import { readFileSync } from 'node:fs';
import { load } from 'js-yaml';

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

function pagesOf({ name, content_path, versions = [], ...data }: Product) {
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

/** The landing page of each product and version in data/products.yml. */
export const landingPages = Object.values(products).flatMap(pagesOf);
