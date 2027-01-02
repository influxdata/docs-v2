import { expect, test, type Page } from '../support/test.ts';

function markdownAlternate(page: Page) {
  return page.locator('link[rel="alternate"][type="text/markdown"]');
}

for (const path of [
  '/influxdb3/core/install/',
  '/influxdb3/core/',
  '/telegraf/v1/configuration/',
]) {
  test(`${path} links to its Markdown version`, async ({ page, request }) => {
    await page.goto(path);
    await expect(markdownAlternate(page)).toHaveCount(1);
    const href = (await markdownAlternate(page).getAttribute('href')) ?? '';
    const { pathname } = new URL(href);
    expect(pathname).toBe(`${path}index.md`);
    expect((await request.get(pathname)).status()).toBe(200);
  });
}

for (const [kind, path] of [
  ['feature board', '/influxdb3/core/feature-board/'],
  ['noindex', '/telegraf/v1/__tests__/shortcodes/'],
]) {
  test(`${kind} page has no Markdown link`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(markdownAlternate(page)).toHaveCount(0);
  });
}

test('sitemap-md.xml lists the Markdown version of indexed pages', async ({
  request,
}) => {
  const response = await request.get('/sitemap-md.xml');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toMatch(/xml/);
  const sitemap = await response.text();
  expect(sitemap).toMatch(/<urlset[^>]*>[\s\S]*<\/urlset>\s*$/);

  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    ([, url]) => url
  );
  expect(urls.length).toBeGreaterThan(100);
  expect(urls.filter((url) => !url.endsWith('/index.md'))).toEqual([]);
  expect(
    urls.filter((url) => /feature-board|__tests__\/shortcodes/.test(url))
  ).toEqual([]);

  const htmlSitemap = await (await request.get('/sitemap.xml')).text();
  const htmlUrlCount = htmlSitemap.split('<loc>').length - 1;
  expect(urls.length).toBeGreaterThan(htmlUrlCount * 0.5);
  expect(urls.length).toBeLessThan(htmlUrlCount);
});

test('robots.txt lists both sitemaps', async ({ request }) => {
  const response = await request.get('/robots.txt');
  expect(response.status()).toBe(200);
  const robots = await response.text();
  expect(robots).toMatch(/^Sitemap:\s+\S+\/sitemap\.xml$/m);
  expect(robots).toMatch(/^Sitemap:\s+\S+\/sitemap-md\.xml$/m);
});
