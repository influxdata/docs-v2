import { readDataFile } from '../support/data-files.ts';
import { dismissNotifications } from '../support/notifications.ts';
import { expect, test, type Page } from '../support/test.ts';

interface Product {
  ai_source_group_ids: string;
  ai_source_group_ids__v1?: string;
}

const products = readDataFile<Record<string, Product>>('products');
const testPage = '/__tests__/test-version-detector/';

async function openDetector(page: Page, path = testPage) {
  await page.goto(path);
  await dismissNotifications(page);
  await page.getByRole('link', { name: 'Detect my InfluxDB version' }).click();
  await expect(page.locator('#q-url-known')).toBeVisible();
}

async function choose(page: Page, answer: string) {
  await page
    .locator('.question.active .option-button')
    .filter({ hasText: new RegExp(`^\\s*${answer}`) })
    .click();
}

async function detectUrl(page: Page, url: string) {
  await choose(page, 'Yes, I know the URL');
  await page.locator('#url-input').fill(url);
  await page.locator('#q-url-input .submit-button').click();
}

async function answerQuestions(page: Page, answers: string[]) {
  await choose(page, "No, I don't know");
  for (const answer of answers) await choose(page, answer);
}

const coreAnswers = ['Free', 'Self-hosted', 'Recently installed', 'SQL'];

function productResult(page: Page, name: string) {
  return page.locator('.product-ranking').filter({
    has: page.locator('.product-title', {
      hasText: new RegExp(`^(\\d+\\. )?${name}$`),
    }),
  });
}

test('opens the first question without script errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    const blockedRequest = message.text().startsWith('Failed to load resource');
    if (message.type() === 'error' && !blockedRequest) {
      errors.push(message.text());
    }
  });
  await openDetector(page);

  await expect(page.locator('#q-url-known .option-button')).toHaveCount(4);
  expect(errors).toEqual([]);
});

test.describe('URL detection', () => {
  test.beforeEach(async ({ page }) => openDetector(page));

  for (const [url, product] of [
    ['https://instance-id.enterprise.influxdb.io', 'InfluxDB 3 Cloud'],
    ['enterprise.influxdb.io', 'InfluxDB 3 Cloud'],
    ['https://cluster-id.a.influxdb.io', 'InfluxDB Cloud Dedicated'],
    ['a.influxdb.io', 'InfluxDB Cloud Dedicated'],
    ['cloud 2', 'InfluxDB Cloud'],
  ]) {
    test(`${url} is ${product}`, async ({ page }) => {
      await detectUrl(page, url);
      await expect(page.locator('.product-ranking .product-title')).toHaveText([
        product,
      ]);
    });
  }

  for (const { url, heading, command } of [
    {
      url: 'http://localhost:8086',
      heading: 'Port 8086 detected - likely InfluxDB OSS',
      command: 'influxd version',
    },
    {
      url: 'http://localhost:8181',
      heading:
        'Port 8181 detected - likely InfluxDB 3 Core or InfluxDB 3 Enterprise',
      command: 'curl -I http://localhost:8181/ping',
    },
  ]) {
    test(`${url} shows how to identify the product`, async ({ page }) => {
      await detectUrl(page, url);
      const result = page.locator('#result');
      await expect(result).toBeVisible();
      await expect(result).toContainText(heading);
      await expect(result).toContainText(command);
    });
  }

  test('influxdb.io suggests the hosted products', async ({ page }) => {
    await detectUrl(page, 'influxdb.io');
    for (const answer of ['Paid', "I'm not sure", 'SQL']) {
      await choose(page, answer);
    }

    const titles = page.locator('.product-ranking .product-title');
    await expect(titles.nth(0)).toHaveText('1. InfluxDB 3 Cloud');
    await expect(titles.nth(1)).toHaveText('2. InfluxDB Cloud Dedicated');
  });

  test('a hostname that only ends like a product domain is not detected', async ({
    page,
  }) => {
    await detectUrl(page, 'notenterprise.influxdb.io');

    await expect(page.locator('#q-paid')).toBeVisible();
    await expect(page.locator('.product-ranking')).toHaveCount(0);
  });
});

test.describe('questionnaire results', () => {
  test('SQL on a recent free server is most likely InfluxDB 3 Core', async ({
    page,
  }) => {
    await openDetector(page);
    await answerQuestions(page, coreAnswers);

    const topResult = page.locator('.product-ranking').first();
    await expect(topResult).toContainText('1. InfluxDB 3 Core');
    await expect(topResult).toContainText('Most Likely');
  });

  for (const { product, answers, path, query, sourceGroup } of [
    {
      product: 'InfluxDB 3 Core',
      answers: coreAnswers,
      path: '/influxdb3/core/',
      query: 'Help me with InfluxDB 3 Core',
      sourceGroup: products.influxdb3_core.ai_source_group_ids,
    },
    {
      product: 'InfluxDB OSS 2.x',
      answers: ['Free', 'Self-hosted', 'Recently installed', 'Flux'],
      path: '/influxdb/v2/',
      query: 'Help me with InfluxDB OSS v2',
      sourceGroup: products.influxdb.ai_source_group_ids,
    },
    {
      product: 'InfluxDB OSS 1.x',
      answers: ['Free', 'Self-hosted', 'More than 5 years', 'InfluxQL'],
      path: '/influxdb/v1/',
      query: 'Help me with InfluxDB OSS v1',
      sourceGroup: products.influxdb.ai_source_group_ids__v1 ?? '',
    },
  ]) {
    test(`${product} links to its docs and Ask AI sources`, async ({
      page,
    }) => {
      await openDetector(page);
      await answerQuestions(page, answers);

      const result = productResult(page, product);
      const docs = result.getByRole('link', {
        name: `View ${product} documentation`,
      });
      await expect(docs).toBeVisible();
      await expect(docs).toHaveAttribute('href', path);
      await expect(docs).toHaveAttribute('target', '_blank');

      const askAi = result.getByRole('link', {
        name: `Ask AI about ${product}`,
      });
      await expect(askAi).toBeVisible();
      await expect(askAi).toHaveAttribute('data-query', query);
      await expect(askAi).toHaveAttribute('data-source-group-ids', sourceGroup);
      await expect(page.locator('#result')).not.toContainText(
        'Configure Grafana'
      );
    });
  }

  test('Grafana pages link to Grafana setup instead', async ({ page }) => {
    await openDetector(page, '/influxdb3/core/visualize-data/grafana/');
    await answerQuestions(page, coreAnswers);

    const result = productResult(page, 'InfluxDB 3 Core');
    await expect(
      result.getByRole('link', {
        name: 'Configure Grafana for InfluxDB 3 Core',
      })
    ).toHaveAttribute('href', '/influxdb3/core/visualize-data/grafana/');
    await expect(result.getByRole('link')).toHaveCount(1);
  });
});
