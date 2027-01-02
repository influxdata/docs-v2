import { analyticsEvents } from '../support/analytics.ts';
import { dismissNotifications } from '../support/notifications.ts';
import { expect, test, type Page } from '../support/test.ts';

const storageKey = 'influxdata_docs_urls';
const corePage = '/influxdb3/core/plugins/';
const dedicatedPage = '/influxdb3/cloud-dedicated/get-started/setup/';
const cloudPage = '/influxdb/cloud/get-started/';

async function openUrlSelector(page: Page, path: string) {
  await page.addInitScript(() =>
    localStorage.setItem(
      'influxdata_docs_preferences',
      JSON.stringify({ influxdb_url: 'cloud', v3_wayfinding_show: false })
    )
  );
  await page.goto(path);
  await dismissNotifications(page);
  await page
    .getByRole('button', { name: 'Customize InfluxDB URLs in code samples' })
    .click();
  const selector = page.locator('#influxdb-url-list');
  await expect(selector).toBeVisible();
  return selector;
}

async function applyUrl(page: Page, field: string, url: string) {
  await page.locator(field).fill(url);
  await page.locator(field).blur();
}

test.describe('stored URLs', () => {
  test('keeps default hosts when stored URLs predate a product (#6960)', async ({
    page,
  }) => {
    await page.addInitScript(
      (key) =>
        localStorage.setItem(
          key,
          JSON.stringify({
            oss: 'http://localhost:8086',
            cloud: 'https://us-west-2-1.aws.cloud2.influxdata.com',
            prev_oss: 'http://localhost:8086',
            prev_cloud: 'https://us-west-2-1.aws.cloud2.influxdata.com',
            custom: '',
          })
        ),
      storageKey
    );
    await page.goto(corePage);

    const samples = page.locator('.article--content pre:not(.preserve)');
    await expect(page.locator('pre.api-endpoint').first()).toContainText(
      'localhost:8181'
    );
    await expect(samples.filter({ hasText: 'undefined/api/' })).toHaveCount(0);
  });

  test('stores a default URL for every product', async ({ page }) => {
    await page.goto(corePage);

    const nonEmpty = expect.stringMatching(/\S/);
    await expect
      .poll(() =>
        page.evaluate(
          (key) => JSON.parse(localStorage.getItem(key) ?? '{}'),
          storageKey
        )
      )
      .toMatchObject({
        oss: nonEmpty,
        cloud: nonEmpty,
        core: nonEmpty,
        enterprise: nonEmpty,
        serverless: nonEmpty,
        dedicated: nonEmpty,
        clustered: nonEmpty,
      });
  });
});

test.describe('preset URLs', () => {
  test('reports the preset that is already selected (#7577)', async ({
    page,
  }) => {
    const selector = await openUrlSelector(page, corePage);
    const preset = selector.getByRole('radio', { name: 'localhost:8181' });
    await expect(preset).toBeChecked();
    await selector.getByText('localhost:8181').click();

    expect(await analyticsEvents(page, 'url_selector_preset')).toEqual([
      {
        page_path: corePage,
        product: 'core',
        host_type: 'localhost',
        selected_url: 'http://localhost:8181',
      },
    ]);
  });

  test('reports a changed selection once', async ({ page }) => {
    const selector = await openUrlSelector(page, cloudPage);
    const preset = selector.getByRole('radio', { name: 'EU Frankfurt' });
    await expect(preset).not.toBeChecked();
    await selector.getByText('EU Frankfurt').click();

    await expect(preset).toBeChecked();
    expect(await analyticsEvents(page, 'url_selector_preset')).toEqual([
      expect.objectContaining({
        product: 'cloud',
        selected_url: 'https://eu-central-1-1.aws.cloud2.influxdata.com',
      }),
    ]);
  });

  test('a region heading selects and reports its first cluster', async ({
    page,
  }) => {
    const selector = await openUrlSelector(page, cloudPage);
    const region = selector.locator('p.region').first();
    await expect(region.locator('.fake-radio')).not.toHaveClass(/checked/);
    await region.click();

    await expect(region.locator('.fake-radio')).toHaveClass(/checked/);
    await expect(
      selector.getByRole('radio', { name: 'us-west-2-1' })
    ).toBeChecked();
    expect(await analyticsEvents(page, 'url_selector_preset')).toEqual([
      expect.objectContaining({ product: 'cloud' }),
    ]);
  });
});

test.describe('custom URLs', () => {
  for (const { path, product, field, url, hostType } of [
    {
      path: corePage,
      product: 'core',
      field: '#custom-url-field',
      url: 'http://localhost:9999',
      hostType: 'localhost',
    },
    {
      path: corePage,
      product: 'core',
      field: '#custom-url-field',
      url: 'https://influxdb.example.com:8181',
      hostType: 'remote',
    },
    {
      path: dedicatedPage,
      product: 'dedicated',
      field: '#dedicated-url-field',
      url: 'mycluster.example.com',
      hostType: 'remote',
    },
  ]) {
    test(`${url} updates samples and reports only its host type`, async ({
      page,
    }) => {
      await openUrlSelector(page, path);
      await applyUrl(page, field, url);

      await expect(
        page.locator('.article--content pre').filter({ hasText: url })
      ).not.toHaveCount(0);
      expect(await analyticsEvents(page, 'custom_influxdb_url')).toEqual([
        { page_path: path, product, host_type: hostType },
      ]);
      expect(await analyticsEvents(page, 'url_selector_preset')).toEqual([]);
    });
  }

  test('rejects an invalid URL without reporting it', async ({ page }) => {
    await openUrlSelector(page, corePage);
    await applyUrl(page, '#custom-url-field', 'ftp://not-valid');

    await expect(page.locator('#custom-url')).toHaveClass(/error/);
    await expect(page.locator('#custom-url')).toHaveAttribute(
      'data-message',
      'Invalid protocol, use http[s]'
    );
    expect(await analyticsEvents(page, 'custom_influxdb_url')).toEqual([]);
  });

  test('reports a URL again after the reader clears it', async ({ page }) => {
    await openUrlSelector(page, corePage);
    for (const url of ['http://localhost:9999', '', 'http://localhost:9999']) {
      await applyUrl(page, '#custom-url-field', url);
    }

    expect(await analyticsEvents(page, 'custom_influxdb_url')).toHaveLength(2);
  });
});
