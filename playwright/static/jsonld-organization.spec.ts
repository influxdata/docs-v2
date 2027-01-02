import { expect, test } from '../support/test.ts';

for (const [pageClass, path] of [
  ['homepage', '/'],
  ['namespace hub', '/influxdb3/'],
  ['product landing page', '/influxdb3/core/'],
  ['deep article', '/influxdb3/core/admin/'],
]) {
  test(`${pageClass} emits one InfluxData Organization (#7243)`, async ({
    page,
  }) => {
    await page.goto(path);
    const scripts = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    const organizations = scripts
      .map((script) => JSON.parse(script))
      .filter((node) => node['@type'] === 'Organization');

    expect(organizations).toEqual([
      expect.objectContaining({
        '@context': 'https://schema.org',
        '@id': expect.stringMatching(/\/#organization$/),
        name: 'InfluxData',
        url: 'https://www.influxdata.com',
      }),
    ]);
    expect(organizations[0].sameAs.length).toBeGreaterThanOrEqual(4);
  });
}
