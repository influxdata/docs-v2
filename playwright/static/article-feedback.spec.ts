import { expect, test, type Page } from '../support/test.ts';

const influxdbIssues =
  'https://github.com/influxdata/influxdb/issues/new/choose/';
const openSourcePages = [
  ['/influxdb/v2/get-started/', 'InfluxDB OSS v2', influxdbIssues],
  ['/influxdb/v1/introduction/', 'InfluxDB 1 OSS', influxdbIssues],
  ['/influxdb3/core/get-started/', 'InfluxDB 3 Core', influxdbIssues],
  ['/influxdb3/explorer/', 'InfluxDB 3 Explorer', influxdbIssues],
  [
    '/telegraf/v1/',
    'Telegraf',
    'https://github.com/influxdata/telegraf/issues/new/choose/',
  ],
  [
    '/chronograf/v1/',
    'Chronograf',
    'https://github.com/influxdata/chronograf/issues/new/choose/',
  ],
  [
    '/kapacitor/v1/',
    'Kapacitor',
    'https://github.com/influxdata/kapacitor/issues/new/choose/',
  ],
];
const licensedPages = [
  '/influxdb3/enterprise/get-started/',
  '/influxdb3/cloud/',
  '/influxdb3/clustered/',
  '/influxdb3/cloud-dedicated/',
  '/influxdb3/cloud-serverless/',
  '/influxdb/cloud/get-started/',
  '/enterprise_influxdb/v1/introduction/',
  '/telegraf/controller/',
  '/telegraf/enterprise/',
];

function issueButtons(page: Page) {
  return page.locator('.feedback.block .actions a.btn.issue');
}

async function expectDocsIssueButton(page: Page) {
  await expect(
    issueButtons(page).filter({ hasText: 'Submit docs issue' })
  ).toHaveAttribute(
    'href',
    /^https:\/\/github\.com\/influxdata\/docs-v2\/issues\/new\?/
  );
}

for (const [path, product, issuesUrl] of openSourcePages) {
  test(`${path} takes docs issues and ${product} issues`, async ({ page }) => {
    await page.goto(path);
    await expect(issueButtons(page)).toHaveText([
      'Submit docs issue',
      `Submit ${product} issue`,
    ]);
    await expectDocsIssueButton(page);
    await expect(issueButtons(page).last()).toHaveAttribute('href', issuesUrl);
  });
}

for (const path of licensedPages) {
  test(`${path} takes only docs issues (#7089)`, async ({ page }) => {
    await page.goto(path);
    await expect(issueButtons(page)).toHaveText(['Submit docs issue']);
    await expectDocsIssueButton(page);
  });
}
