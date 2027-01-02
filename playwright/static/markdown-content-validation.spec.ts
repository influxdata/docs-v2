import { parseMarkdown } from '../support/markdown.ts';
import { expect, test } from '../support/test.ts';

const core = { product: 'InfluxDB 3 Core', version: 'core' };
const enterprise = { product: 'InfluxDB 3 Enterprise', version: 'enterprise' };
const pages = [
  { path: '/influxdb3/core/', ...core },
  { path: '/influxdb3/core/get-started/', ...core },
  { path: '/influxdb3/core/get-started/setup/', ...core },
  { path: '/influxdb3/enterprise/', ...enterprise },
  { path: '/influxdb3/enterprise/get-started/', ...enterprise },
];
const nonArticleText = {
  shortcodes: ['{{<', '>}}', '{{%', '%}}'],
  'source comments': ['<!--', '-->', 'content/shared/'],
  'page controls': ['Copy page', 'Copy section', 'Edit this page'],
  'support section': [
    'Thank you for being part of our community',
    'InfluxDB Discord Server',
    'Submit docs issue',
  ],
};

for (const { path, product, version } of pages) {
  test.describe(`${path}index.md`, () => {
    test('has the metadata of its page', async ({ request, baseURL }) => {
      const response = await request.get(`${path}index.md`);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toMatch(
        /^text\/(plain|markdown)/
      );

      const markdown = await response.text();
      expect(markdown).toMatch(/^---\n/);
      const pageUrl = new URL(path, baseURL).href;
      expect(parseMarkdown(markdown).frontmatter).toMatchObject({
        title: expect.stringMatching(/\S/),
        description: expect.stringMatching(/\S/),
        url: pageUrl,
        canonical: pageUrl,
        product,
        version,
        date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
        lastmod: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      });
    });

    test('contains only the rendered article', async ({ request }) => {
      const markdown = await (await request.get(`${path}index.md`)).text();
      const { article, headingDepths } = parseMarkdown(markdown);

      expect(article).toContain(product);
      for (const [kind, fragments] of Object.entries(nonArticleText)) {
        expect(
          fragments.filter((fragment) => markdown.includes(fragment)),
          kind
        ).toEqual([]);
      }
      expect(markdown, 'extra blank lines').not.toMatch(/\n{3}/);
      expect(markdown, 'repeated final rules').not.toMatch(
        /\* \* \*\n\n\* \* \*\s*$/
      );
      expect(
        headingDepths,
        'the title is only in the frontmatter'
      ).not.toContain(1);
    });
  });
}

test('setup page keeps its headings, lists, code blocks, and callouts', async ({
  request,
}) => {
  const response = await request.get(
    '/influxdb3/core/get-started/setup/index.md'
  );
  const markdown = await response.text();
  const { headingDepths, listCount, codeLanguages } = parseMarkdown(markdown);

  expect(headingDepths).toContain(2);
  expect(listCount).toBeGreaterThan(0);
  expect(codeLanguages).toEqual(expect.arrayContaining(['bash', 'yaml']));
  expect((markdown.match(/```/g) ?? []).length % 2, 'unclosed fences').toBe(0);
  expect(markdown).toMatch(/^> \[!(Note|Warning|Important|Tip|Caution)\]$/m);
});

test('get-started page keeps its links', async ({ request }) => {
  const response = await request.get('/influxdb3/core/get-started/index.md');
  const { linkUrls } = parseMarkdown(await response.text());

  expect(linkUrls).toEqual(
    expect.arrayContaining([
      '/influxdb3/core/get-started/setup/',
      '/influxdb3/core/get-started/write/',
      '/influxdb3/core/get-started/query/',
      '/telegraf/v1/',
    ])
  );
});

test('get-started page keeps its table of tools', async ({ request }) => {
  const response = await request.get(
    '/influxdb3/enterprise/get-started/index.md'
  );
  const [tools] = parseMarkdown(await response.text()).tables;

  expect(tools[0]).toEqual(['Tool', 'Administration', 'Write', 'Query']);
  expect(new Set(tools.map((row) => row.length))).toEqual(new Set([4]));
  expect(tools.map(([tool]) => tool)).toEqual(
    expect.arrayContaining([
      'influxdb3 CLI',
      'InfluxDB HTTP API',
      'InfluxDB 3 Explorer',
      'Telegraf',
      'Grafana',
    ])
  );
});
