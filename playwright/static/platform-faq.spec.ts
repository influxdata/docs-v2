import { expect, test } from '../support/test.ts';

// Search engines and LLMs link to these anchors, so changing one breaks links.
const questions = [
  { text: 'What is time series data?', anchor: 'what-is-time-series-data' },
  { text: 'What is InfluxDB used for?', anchor: 'what-is-influxdb-used-for' },
  {
    text: 'What industries use InfluxDB?',
    anchor: 'what-industries-use-influxdb',
  },
  {
    text: 'When should I use a time series database?',
    anchor: 'when-should-i-use-a-time-series-database',
  },
  {
    text: "What's the difference between a time series database and a relational database?",
    anchor:
      'whats-the-difference-between-a-time-series-database-and-a-relational-database',
  },
  { text: 'Is InfluxDB open source?', anchor: 'is-influxdb-open-source' },
  {
    text: 'Which version of InfluxDB should I use?',
    anchor: 'which-version-of-influxdb-should-i-use',
  },
  {
    text: 'Is InfluxDB 1 still available?',
    anchor: 'is-influxdb-1-still-available',
  },
  {
    text: 'Should I choose InfluxDB 1 or InfluxDB 3?',
    anchor: 'should-i-choose-influxdb-1-or-influxdb-3',
  },
];

test.beforeEach(async ({ page }) => {
  await page.goto('/platform/faq/');
});

test('answers each question under a stable H2 anchor', async ({ page }) => {
  await expect(page.locator('h2:has(+ div.faq-answer)')).toHaveText(
    questions.map(({ text }) => text)
  );
  for (const { text, anchor } of questions) {
    await expect(page.locator(`h2#${anchor}`)).toHaveText(text);
    await expect(
      page.locator(`h2#${anchor} + div.faq-answer > p`).first()
    ).toHaveText(/\S/);
  }
});

test('links answers to the pages that help a reader choose', async ({
  page,
}) => {
  for (const [anchor, href] of [
    ['which-version-of-influxdb-should-i-use', '/influxdb3/which-influxdb-3/'],
    ['is-influxdb-1-still-available', '/platform/#influxdb-1x'],
    ['is-influxdb-1-still-available', 'https://influxdata.com/contact-sales/'],
    ['should-i-choose-influxdb-1-or-influxdb-3', '/platform/#influxdb-1x'],
  ]) {
    await expect(
      page.locator(`h2#${anchor} + div.faq-answer a[href="${href}"]`)
    ).toHaveCount(1);
  }
});

test('does not leak raw Markdown into the HTML', async ({ page }) => {
  const html = await page.locator('article.article--content').innerHTML();
  expect(html).not.toMatch(/(^|\n)## /);
  expect(html).not.toMatch(/(^|\n)- \[/);
});

test('emits FAQPage JSON-LD that matches the visible questions', async ({
  page,
}) => {
  const scripts = await page
    .locator('script[type="application/ld+json"]')
    .allTextContents();
  const faq = scripts
    .map((script) => JSON.parse(script))
    .find((node) => node['@type'] === 'FAQPage');

  expect(faq).toEqual({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: questions.map(({ text }) => ({
      '@type': 'Question',
      name: text,
      acceptedAnswer: { '@type': 'Answer', text: expect.stringMatching(/\S/) },
    })),
  });
  for (const { acceptedAnswer } of faq.mainEntity) {
    expect(acceptedAnswer.text).not.toMatch(/<[a-z][^>]*>/i);
  }
});
