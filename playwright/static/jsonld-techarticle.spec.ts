import { expect, test, type Page } from '../support/test.ts';

interface StructuredData {
  '@type'?: string;
  '@id'?: string;
  articleSection?: string;
  description?: string;
  about?: StructuredData;
  isPartOf?: StructuredData;
  url?: string;
}

async function readStructuredData(
  page: Page,
  path: string
): Promise<StructuredData[]> {
  const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
  expect(response?.ok()).toBe(true);

  const scripts = await page
    .locator('script[type="application/ld+json"]')
    .allTextContents();
  return scripts.map((script) => JSON.parse(script));
}

test('TechArticle description renders the product-name shortcode', async ({
  page,
}) => {
  const nodes = await readStructuredData(
    page,
    '/influxdb3/enterprise/admin/license/'
  );
  const article = nodes.find((node) => node['@type'] === 'TechArticle');

  expect(article?.description).toBe(
    'InfluxDB 3 Enterprise licenses authorize the use of the InfluxDB 3 Enterprise software. Learn how licenses work, how to activate and renew licenses, and more.'
  );
});

test('TechArticle description renders Markdown shortcodes', async ({
  page,
}) => {
  const nodes = await readStructuredData(
    page,
    '/influxdb3/core/plugins/library/'
  );
  const article = nodes.find((node) => node['@type'] === 'TechArticle');

  expect(article?.description).toBe(
    'Browse available plugins for InfluxDB 3 Core to extend your database functionality with custom Python code.'
  );
});

test('TechArticle description preserves plain-text punctuation', async ({
  page,
}) => {
  const nodes = await readStructuredData(
    page,
    '/chronograf/v1/about_the_project/release-notes/'
  );
  const article = nodes.find((node) => node['@type'] === 'TechArticle');

  expect(article?.description).toBe(
    "Important changes and what's new in each version of Chronograf."
  );
});

test.describe('Product landing page JSON-LD', () => {
  test('emits TechArticle with required fields', async ({ page }) => {
    const nodes = await readStructuredData(page, '/influxdb3/core/');
    const article = nodes.find((node) => node['@type'] === 'TechArticle');
    const applicationRef = {
      '@id': expect.stringMatching(/\/influxdb3\/core\/#software$/),
    };

    expect(article).toMatchObject({
      '@context': 'https://schema.org',
      name: expect.stringMatching(/\S/),
      mainEntityOfPage: expect.stringMatching(/\/influxdb3\/core\/$/),
      dateModified: expect.stringMatching(
        /T\d{2}:\d{2}:\d{2}([+-]\d{2}:\d{2}|Z)$/
      ),
    });
    expect(article?.about).toEqual(applicationRef);
    expect(article?.isPartOf).toEqual(applicationRef);
  });

  test('emits SoftwareApplication with required fields', async ({ page }) => {
    const nodes = await readStructuredData(page, '/influxdb3/core/');
    const application = nodes.find(
      (node) => node['@type'] === 'SoftwareApplication'
    );

    expect(application).toMatchObject({
      name: expect.stringMatching(/\S/),
      url: expect.stringMatching(/\S/),
      applicationCategory: 'DatabaseApplication',
    });
    expect(application?.['@id']).toBe(`${application?.url}#software`);
  });
});

test('reference page emits only the article schema for the product', async ({
  page,
}) => {
  const nodes = await readStructuredData(
    page,
    '/influxdb3/core/reference/cli/'
  );
  const types = nodes.map((node) => node['@type']);

  expect(types.filter((type) => type === 'TechArticle')).toHaveLength(1);
  expect(types).not.toContain('SoftwareApplication');
});

test('tags page excludes TechArticle and SoftwareApplication', async ({
  page,
}) => {
  const nodes = await readStructuredData(page, '/influxdb3/core/tags/');
  const types = nodes.map((node) => node['@type']);

  expect(types).not.toContain('TechArticle');
  expect(types).not.toContain('SoftwareApplication');
});

test.describe('Versioned product landing JSON-LD', () => {
  test('Telegraf landing emits its versioned SoftwareApplication', async ({
    page,
  }) => {
    const nodes = await readStructuredData(page, '/telegraf/v1/');
    const application = nodes.find(
      (node) => node['@type'] === 'SoftwareApplication'
    );

    expect(application).toMatchObject({
      '@id': expect.stringMatching(/\/telegraf\/v1\/#software$/),
      softwareVersion: expect.stringMatching(/^1\.\d+/),
    });
  });

  test('Telegraf article links to the versioned landing', async ({ page }) => {
    const nodes = await readStructuredData(page, '/telegraf/v1/install/');
    const article = nodes.find((node) => node['@type'] === 'TechArticle');

    expect(article?.isPartOf?.['@id']).toMatch(/\/telegraf\/v1\/#software$/);
    expect(article?.articleSection).not.toMatch(/^V?\d/i);
  });

  test('InfluxDB v2 landing emits its versioned SoftwareApplication', async ({
    page,
  }) => {
    const nodes = await readStructuredData(page, '/influxdb/v2/');
    const application = nodes.find(
      (node) => node['@type'] === 'SoftwareApplication'
    );

    expect(application).toMatchObject({
      '@id': expect.stringMatching(/\/influxdb\/v2\/#software$/),
      softwareVersion: expect.stringMatching(/^2\./),
    });
  });
});
