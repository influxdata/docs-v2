import { expect, test, type Page } from '../support/test.ts';
import { dismissNotifications } from '../support/notifications.ts';

test.use({
  viewport: { width: 1280, height: 1024 },
  permissions: ['clipboard-read', 'clipboard-write'],
});

const dateTrigger = (page: Page) =>
  page.locator('.custom-time-trigger__button');
const datePanel = (page: Page) => page.locator('#influxdb-gs-date-select');
const sampleBlocks = (page: Page) => page.locator('.custom-timestamps pre');
const seconds = (time: string) => String(Date.parse(time) / 1000);

async function visitWithSavedDate(page: Page, path: string) {
  await page.addInitScript(() => {
    const key = 'influxdata_docs_preferences';
    if (!localStorage.getItem(key))
      localStorage.setItem(
        key,
        JSON.stringify({ sample_get_started_date: '2025-02-10' })
      );
  });
  await page.goto(path);
  await dismissNotifications(page);
}

async function closeModal(page: Page) {
  await page.locator('#modal-close').click();
  await expect(page.locator('.modal')).toBeHidden();
}

async function selectDay(page: Page, day: number) {
  await dateTrigger(page).click();
  await expect(datePanel(page)).toBeVisible();
  await page
    .locator('#custom-date-selector .datepicker-cell.day:not(.prev, .next)')
    .getByText(String(day), { exact: true })
    .click();
  await page.locator('#submit-custom-date').click();
  await expect(page.locator('.modal')).toBeHidden();
}

test('sample timestamps follow the selected date in text, code, and copies', async ({
  page,
}) => {
  await visitWithSavedDate(page, '/influxdb3/core/get-started/write/');
  const timeRange = page.locator('span.custom-timestamps').first();
  const sample = sampleBlocks(page).filter({ hasText: 'home,room=' }).first();
  await expect(timeRange).toContainText('2025-02-10T08:00:00Z');
  await expect(sample).toContainText(seconds('2025-02-10T08:00:00Z'));

  for (const day of [12, 14]) {
    await selectDay(page, day);
    await expect(timeRange).toContainText(`2025-02-${day}T08:00:00Z`);
    await expect(sample).toContainText(seconds(`2025-02-${day}T08:00:00Z`));
  }

  const controls = page.locator('.custom-timestamps .code-controls').first();
  await controls.locator('.code-controls-toggle').click();
  await controls.locator('.copy-code').click();
  await expect(controls.locator('.copy-code')).toHaveText('Copied!');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    seconds('2025-02-14T08:00:00Z')
  );

  await page.reload();
  await expect(timeRange).toContainText('2025-02-14T08:00:00Z');
  await dateTrigger(page).click();
  await expect(
    page.locator('#custom-date-selector .datepicker-cell.selected')
  ).toHaveText('14');
  await closeModal(page);
});

test('a date change keeps placeholder and code controls', async ({ page }) => {
  await visitWithSavedDate(page, '/example/');
  await selectDay(page, 12);
  await expect(sampleBlocks(page).first()).toContainText(
    seconds('2025-02-12T08:00:00Z')
  );
  for (const control of ['.code-placeholder', '.code-controls'])
    await expect(
      page.locator(`.custom-timestamps ${control}`).first()
    ).toBeAttached();
});

test('the date and URL triggers each show only their own panel', async ({
  page,
}) => {
  await visitWithSavedDate(page, '/influxdb3/core/get-started/write/');
  const urlPanel = page.locator('#influxdb-url-list');
  await selectDay(page, 12);
  await page.locator('.url-trigger').first().click();
  await expect(urlPanel).toBeVisible();
  await expect(datePanel(page)).toBeHidden();
  await closeModal(page);
  await dateTrigger(page).click();
  await expect(datePanel(page)).toBeVisible();
  await expect(urlPanel).toBeHidden();
});

test('result tables change dates but not numeric field values', async ({
  page,
}) => {
  await visitWithSavedDate(
    page,
    '/influxdb3/enterprise/reference/influxql/functions/aggregates/'
  );
  const results = page.locator('.custom-timestamps');
  await expect(
    results.filter({ hasText: '3.6742346141747673' })
  ).not.toHaveCount(0);
  await selectDay(page, 12);
  await expect(
    results.filter({ hasText: '2025-02-12T18:00:00Z' })
  ).not.toHaveCount(0);
  await expect(
    results.filter({ hasText: '3.6742346141747673' })
  ).not.toHaveCount(0);
});

test('every Serverless write example covers the whole selected day', async ({
  page,
}) => {
  await visitWithSavedDate(
    page,
    '/influxdb3/cloud-serverless/get-started/write/'
  );
  await selectDay(page, 12);
  const examples = page
    .locator('.custom-timestamps')
    .filter({ hasText: 'home,room=Kitchen' });
  await expect(examples.first()).toContainText(seconds('2025-02-12T08:00:00Z'));
  const texts = await examples.allTextContents();
  expect(texts.length).toBeGreaterThanOrEqual(7);
  for (const text of texts) {
    expect(text).toContain(seconds('2025-02-12T08:00:00Z'));
    expect(text).toContain(seconds('2025-02-12T20:00:00Z'));
  }
});

for (const edition of ['enterprise', 'core', 'cloud']) {
  test(`${edition} write API: every precision tab follows the date`, async ({
    page,
  }) => {
    await visitWithSavedDate(
      page,
      `/influxdb3/${edition}/write-data/http-api/v3-write-lp/?t=Milliseconds`
    );
    const tabs = page.locator('.code-tabs-wrapper').first();
    const shownCode = tabs.locator('.code-tab-content:visible pre');
    for (const day of [12, 14]) {
      await selectDay(page, day);
      const milliseconds = BigInt(Date.parse(`2025-02-${day}T19:42:47Z`));
      await expect(shownCode).toContainText(String(milliseconds));
      for (const [label, expected] of [
        ['Auto (default)', milliseconds / 1000n],
        ['Nanoseconds', milliseconds * 1_000_000n],
        ['Seconds', milliseconds / 1000n],
        ['Milliseconds', milliseconds],
      ] as const) {
        await tabs
          .locator('.code-tabs')
          .getByText(label, { exact: true })
          .click();
        await expect(shownCode).toHaveText(new RegExp(`\\b${expected}\\b`));
      }
      await expect(sampleBlocks(page).last()).toContainText(
        seconds(`2025-02-${day}T08:00:00Z`)
      );
    }
  });
}

test('pages without sample timestamps have no date picker', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.locator('.custom-time-trigger, #custom-date-selector')
  ).toHaveCount(0);
});
