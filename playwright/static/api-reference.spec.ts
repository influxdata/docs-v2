import {
  multiSpecProducts,
  readApiArticles,
  singleSpecProducts,
  specSections,
  type ApiArticle,
} from '../support/api-products.ts';
import { expect, test, type Locator, type Page } from '../support/test.ts';

const formatSelector = '.api-header-actions [data-component="format-selector"]';
const specDownload = '.api-header-actions .api-spec-download';
const specPath = /^\/openapi\/.+\.yml$/;

function navSection(page: Page, url: string): Locator {
  return page.locator(`#nav-tree li[data-nav-url="${url}"] > ul.children`);
}

async function expectNavTags(
  nav: Locator,
  sectionUrl: string,
  articles: ApiArticle[]
) {
  const links = nav.locator('> li.nav-item > a');
  const tags = (await links.allTextContents()).map((text) => text.trim());
  expect(tags.slice(0, -1).sort()).toEqual(
    articles.map(({ tag }) => tag).sort()
  );
  await expect(links.last()).toHaveText('All endpoints');
  await expect(links.last()).toHaveAttribute(
    'href',
    `${sectionUrl}all-endpoints/`
  );
}

async function expectConceptualContent(
  page: Page,
  sectionUrl: string,
  articles: ApiArticle[]
) {
  const conceptual = articles.filter(({ isConceptual }) => isConceptual);
  expect(conceptual.length).toBeGreaterThan(0);
  for (const { slug } of conceptual) {
    await page.goto(`${sectionUrl}${slug}/`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator(formatSelector)).toHaveAttribute(
      'data-child-count',
      '0'
    );
    await expect(page.locator('.api-conceptual-content')).toHaveText(
      /\S[\s\S]{48,}\S/
    );
  }
}

for (const { name, base, operationsPage } of singleSpecProducts) {
  test.describe(`${name} API`, () => {
    test('section page lists every tag in the sidebar and links its children', async ({
      page,
    }) => {
      await page.goto(base);
      await expectNavTags(navSection(page, base), base, readApiArticles(base));
      await expect(page.locator(specDownload)).toHaveAttribute(
        'href',
        specPath
      );
      expect(
        await page.locator('.children-links h3 a').count()
      ).toBeGreaterThanOrEqual(3);
    });

    test('tag page renders operations with their supporting content', async ({
      page,
      request,
    }) => {
      await page.goto(`${base}${operationsPage}/`);
      await expect(page.locator('#nav-tree a').first()).toHaveAttribute(
        'href',
        /^\/[^/]+\/[^/]+\/$/
      );

      const download = page.locator(specDownload);
      await expect(download).toHaveAttribute('href', specPath);
      await expect(download).toHaveAttribute('download');
      const spec = await request.get(
        (await download.getAttribute('href')) ?? ''
      );
      expect(spec.ok()).toBe(true);

      await expect(
        page.locator('.api-toc-link .api-method').first()
      ).toBeAttached();
      const operation = page.locator('.api-operation').first();
      await expect(operation.locator('.api-method').first()).toHaveText(/\S/);
      await expect(operation.locator('.api-path').first()).toHaveText(/^\//);
      await expect(
        page.locator('.api-code-sample .api-code-block code').first()
      ).toContainText('curl');
      await expect(page.locator('.related ul li a').first()).toBeAttached();
    });

    test('conceptual pages have content', async ({ page }) => {
      await expectConceptualContent(page, base, readApiArticles(base));
    });
  });
}

for (const { name, base } of multiSpecProducts) {
  test.describe(`${name} API`, () => {
    for (const { slug, label } of specSections) {
      const sectionUrl = `${base}${slug}/`;

      test(`sidebar nests every ${label} tag`, async ({ page }) => {
        await page.goto(base);
        const item = navSection(page, base).locator(
          `> li[data-nav-url="${sectionUrl}"]`
        );
        await expect(item.locator(`> a[href="${sectionUrl}"]`)).toHaveText(
          label
        );
        await expectNavTags(
          item.locator('> ul.children'),
          sectionUrl,
          readApiArticles(base, slug)
        );
      });

      test(`${label} conceptual pages have content`, async ({ page }) => {
        await expectConceptualContent(
          page,
          sectionUrl,
          readApiArticles(base, slug)
        );
      });
    }
  });
}

for (const { url, operations } of [
  {
    url: '/enterprise_influxdb/v1/api/write/',
    operations: ['PostWrite', 'PostApiV2Write'],
  },
  {
    url: '/influxdb3/core/api/write-data/',
    operations: ['PostWriteLP', 'PostV2Write', 'PostV1Write'],
  },
]) {
  test(`${url} lists native operations first`, async ({ page }) => {
    await page.goto(url);
    const bodyOrder = await page
      .locator('.api-operation[data-operation-id]')
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute('data-operation-id'))
      );
    const tocOrder = await page
      .locator('.api-toc .api-toc-link--operation')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    expect(bodyOrder).toEqual(operations);
    expect(tocOrder).toEqual(operations.map((id) => `#operation/${id}`));
  });
}

test('all-endpoints page links each operation card to its tag page', async ({
  page,
}) => {
  await page.goto('/influxdb3/core/api/all-endpoints/');
  await expect(page.locator(formatSelector)).toBeAttached();
  await expect(page.locator(specDownload)).toHaveAttribute('href', specPath);

  const hrefs = await page
    .locator('.api-operation-card')
    .evaluateAll((cards) => cards.map((card) => card.getAttribute('href')));
  expect(hrefs.length).toBeGreaterThanOrEqual(3);
  for (const href of hrefs) {
    expect(href).toMatch(/^\/influxdb3\/core\/api\/[^/]+\/#operation\/.+/);
  }
});

for (const { url, operation, status, label } of [
  {
    url: '/influxdb3/enterprise/api/query-groups/',
    operation: 'GetEnterpriseConfigureQueryGroups',
    status: 'not-operational',
    label: 'Not operational',
  },
  {
    url: '/influxdb/v2/api/backup/',
    operation: 'GetBackupKV',
    status: 'deprecated',
    label: 'Deprecated',
  },
]) {
  test(`${operation} shows the "${label}" badge`, async ({ page }) => {
    await page.goto(url);
    await expect(
      page.locator(
        `[data-operation-id="${operation}"] .api-lifecycle-badge--${status}`
      )
    ).toHaveText(label);
  });
}

test.describe('Request schema rendering', () => {
  let operation: Locator;

  function property(name: string) {
    const header = '> .api-schema-property-header > .api-schema-property-name';
    return operation.locator(
      `.api-schema-property:has(${header}:text-is("${name}"))`
    );
  }

  test.beforeEach(async ({ page }) => {
    await page.goto('/influxdb3/enterprise/api/processing-engine/');
    operation = page.locator(
      '[data-operation-id="PostConfigureProcessingEngineTrigger"]'
    );
  });

  test('flattens an allOf reference into its nested properties', async () => {
    const settings = property('trigger_settings');
    await expect(
      settings.locator('.api-schema-property-type').first()
    ).toHaveText('object');
    await expect(
      settings.locator(
        '.api-schema--nested > * > * > * > .api-schema-property-name'
      )
    ).toHaveText(['error_behavior', 'run_async']);
    await expect(
      property('error_behavior').locator('.api-enum-value')
    ).toHaveText(['log', 'retry', 'disable']);
  });

  test('renders both variants of an optional oneOf property', async () => {
    const nodeSpec = property('node_spec');
    await expect(nodeSpec).toHaveCount(1);
    await expect(nodeSpec).not.toHaveClass(/api-schema-property--required/);

    const variants = nodeSpec.locator('.api-schema-oneof-variant');
    await expect(variants).toHaveCount(2);
    await expect(variants.nth(0).locator('.api-enum-value')).toHaveText('all');
    await expect(
      variants.nth(1).locator('.api-schema-property-name')
    ).toHaveText('nodes');
  });

  test('describes an object property and shows its example', async () => {
    const triggerArguments = property('trigger_arguments');
    await expect(
      triggerArguments.locator('.api-schema-property-type')
    ).toHaveText('object');
    const description = triggerArguments.locator(
      '.api-schema-property-description'
    );
    await expect(description).toContainText(
      'Optional, plugin-specific arguments'
    );
    await expect(description).toContainText('string key-value pairs');
    expect(
      JSON.parse(
        (await triggerArguments.locator('.api-example-value').textContent()) ??
          ''
      )
    ).toEqual({ target_table: 'alerts', threshold: '90' });
  });

  test('resolves object properties in the example request', async () => {
    const sample = await operation.locator('.api-code-block').textContent();
    expect(sample).toMatch(/"trigger_settings":\s*{/);
    expect(sample).toMatch(/"run_async":\s*false/);
    expect(sample).toMatch(/"error_behavior":\s*"log"/);
    expect(sample).toMatch(/"trigger_arguments":\s*{/);
    expect(sample).toMatch(/"target_table":\s*"alerts"/);
    expect(sample).toMatch(/"threshold":\s*"90"/);
  });
});

test.describe('Legacy API URL redirects', () => {
  for (const [from, to] of [
    [
      '/influxdb3/cloud-dedicated/reference/api/',
      '/influxdb3/cloud-dedicated/api/',
    ],
    [
      '/influxdb3/cloud-serverless/reference/api/',
      '/influxdb3/cloud-serverless/api/',
    ],
    ['/influxdb3/clustered/reference/api/', '/influxdb3/clustered/api/'],
    ['/influxdb/v2/reference/api/', '/influxdb/v2/api/'],
    ['/influxdb/cloud/reference/api/', '/influxdb/cloud/api/'],
    ['/influxdb3/core/api/v3/', '/influxdb3/core/api/'],
    ['/influxdb3/enterprise/api/v3/', '/influxdb3/enterprise/api/'],
    ['/influxdb3/cloud-dedicated/api/v2/', '/influxdb3/cloud-dedicated/api/'],
    ['/influxdb3/cloud-serverless/api/v2/', '/influxdb3/cloud-serverless/api/'],
    ['/influxdb3/clustered/api/v2/', '/influxdb3/clustered/api/'],
    ['/influxdb/v2/api/v2/', '/influxdb/v2/api/'],
    ['/influxdb/v2/api/v1/', '/influxdb/v2/api/'],
    ['/influxdb/cloud/api/v2/', '/influxdb/cloud/api/'],
  ]) {
    test(`${from} → ${to}`, async ({ page }) => {
      await page.goto(from, { waitUntil: 'commit' });
      await expect(page).toHaveURL(to);
    });
  }
});
