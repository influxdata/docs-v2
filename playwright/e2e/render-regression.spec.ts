import { dismissNotifications } from '../support/notifications.ts';
import { expect, test, type Page } from '../support/test.ts';

const escapedChromaFragments = [
  '<div class="highlight">',
  '<pre tabindex="0"',
  '<span class="line"><span class="cl"',
];
const highlightedCodeBlock = [
  'bash',
  'sh',
  'js',
  'python',
  'sql',
  'yaml',
  'json',
  'diff',
]
  .map((language) => `pre code.language-${language}`)
  .join(', ');

const representativePages = [
  {
    path: '/influxdb3/core/reference/sample-data/',
    exercises:
      'placeholders inside code-tab-content + custom-timestamps wrapper',
  },
  {
    path: '/influxdb3/enterprise/admin/backup-restore/',
    exercises:
      'placeholders inside tab-content wrapper (the page that regressed the most in #7079)',
  },
  {
    path: '/influxdb3/cloud-dedicated/reference/sample-data/',
    exercises:
      'placeholders with DATABASE_(TOKEN|NAME) regex grouping inside custom-timestamps wrapper',
  },
  {
    path: '/influxdb3/clustered/admin/users/add/',
    exercises: 'placeholders + callouts in nested expand wrappers',
  },
  {
    path: '/influxdb3/cloud-serverless/reference/sample-data/',
    exercises:
      'post-migration placeholders fence attribute with mixed legacy/new syntax',
  },
];

async function expectHighlightedCodeBlock(page: Page) {
  await expect(page.locator(highlightedCodeBlock).first()).toBeAttached();
}

async function expectNoEscapedChromaFragments(page: Page) {
  const codeTexts = await page.locator('pre code').allTextContents();
  for (const fragment of escapedChromaFragments) {
    expect(
      codeTexts.filter((text) => text.includes(fragment)),
      `code blocks containing escaped chroma fragment "${fragment}"`
    ).toEqual([]);
  }
}

function sectionUnderHeading(page: Page, headingId: string) {
  return page.locator(
    `xpath=//*[@id="${headingId}"]/following-sibling::*` +
      `[not(self::h3)][preceding-sibling::h3[1][@id="${headingId}"]]`
  );
}

function diffLines(page: Page, headingId: string, lineClasses: string[]) {
  return sectionUnderHeading(page, headingId).locator(
    lineClasses.map((lineClass) => `pre.chroma .${lineClass}`).join(', ')
  );
}

test.describe('Shortcode examples page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/example/');
  });

  test('renders /example/ with no escaped chroma fragments (#7079)', async ({
    page,
  }) => {
    await expectHighlightedCodeBlock(page);
    await expectNoEscapedChromaFragments(page);
  });

  test('highlights line protocol field families without changing source text', async ({
    page,
  }) => {
    const lineProtocol = page
      .locator(
        'xpath=//h3[contains(., "Line protocol fence")]/following-sibling::*'
      )
      .locator('code.language-lp')
      .first();

    await expect(lineProtocol).toContainText('a::b::c="quoted-value"');
    await expect(
      lineProtocol.locator('.nx', { hasText: 'cpu' }).first()
    ).toBeAttached();
    await expect(lineProtocol.locator('.lp-family-delimiter')).toHaveText([
      '::',
      '::',
      '::',
      '::',
    ]);
    await expect(
      lineProtocol.locator('.na', { hasText: 'b::c' }).first()
    ).toBeAttached();
    await expect(
      lineProtocol.locator('.s', { hasText: 'Unicode-value' }).first()
    ).toBeAttached();
  });

  test('uses escaped plain text for malformed line protocol', async ({
    page,
  }) => {
    const malformedFence = page
      .locator('p', { hasText: 'The malformed fence falls back' })
      .locator(
        'xpath=following-sibling::*[1][contains(concat(" ", normalize-space(@class), " "), " highlight ")]'
      )
      .locator('code.language-lp');

    await expect(malformedFence).toContainText('cpu field="unterminated');
  });
});

test.describe('Representative product pages (#7079)', () => {
  for (const { path, exercises } of representativePages) {
    test(`${path} — ${exercises}`, async ({ page }) => {
      await page.goto(path);
      await expectHighlightedCodeBlock(page);
      await expectNoEscapedChromaFragments(page);
    });
  }
});

test.describe('Diff fence highlighting (#7173)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/example/');
  });

  test('renders each .gd line on its own row in the subtractive fixture', async ({
    page,
  }) => {
    const deletedLines = diffLines(page, 'diff-fence--subtractive-only', [
      'gd',
    ]);
    await expect(deletedLines).toHaveCount(3);
    const rowTops = await deletedLines.evaluateAll((lines) =>
      lines.map((line) => Math.round(line.getBoundingClientRect().top))
    );
    expect(new Set(rowTops).size).toBe(rowTops.length);
  });

  test('applies display:block to .gd and .gi', async ({ page }) => {
    const changedLines = diffLines(
      page,
      'diff-fence--mixed-additions-and-deletions',
      ['gd', 'gi']
    );
    const displays = await changedLines.evaluateAll((lines) =>
      lines.map((line) => getComputedStyle(line).display)
    );
    expect(displays.length).toBeGreaterThanOrEqual(2);
    expect(new Set(displays)).toEqual(new Set(['block']));
  });

  test('extends the highlight past the visible width on overflowing lines', async ({
    page,
  }) => {
    const firstDeletedLine = diffLines(
      page,
      'diff-fence--subtractive-with-overflow',
      ['gd']
    ).first();
    const { lineWidth, visibleWidth } = await firstDeletedLine.evaluate(
      (line: HTMLElement) => ({
        lineWidth: line.offsetWidth,
        visibleWidth: line.parentElement?.clientWidth ?? Infinity,
      })
    );
    expect(lineWidth).toBeGreaterThan(visibleWidth);
  });

  test('does not tint context lines in the surrounding-context fixture', async ({
    page,
  }) => {
    await expect(
      diffLines(page, 'diff-fence--subtractive-with-surrounding-context', [
        'gd',
      ])
    ).toHaveCount(2);
  });
});

test.describe('Cloud trial discovery on the docs homepage', () => {
  for (const [device, viewport] of Object.entries({
    desktop: { width: 1280, height: 800 },
    mobile: { width: 390, height: 844 },
  })) {
    test(`shows Cloud trial and documentation links on ${device}`, async ({
      page,
    }) => {
      const cloudLink = page.locator('a[data-product-path="influxdb3/cloud"]');
      const category = page
        .locator('#influxdb3 .category')
        .filter({ has: cloudLink });
      const product = category.locator('.product').filter({ has: cloudLink });
      await page.setViewportSize(viewport);
      await page.goto('/');
      await dismissNotifications(page);

      await expect(category.locator('.category-head')).toContainText(
        'Fully-Managed'
      );
      const heading = product.getByRole('link', {
        name: 'InfluxDB 3 Cloud',
        exact: true,
      });
      await expect(heading).toBeVisible();
      await expect(heading).toHaveAttribute('href', '/influxdb3/cloud/');
      await expect(product.locator('p')).toContainText(
        'fully managed, single-tenant InfluxDB 3 service'
      );
      const trialLink = product.getByRole('link', {
        name: 'Evaluate with a trial',
      });
      await expect(trialLink).toBeVisible();
      await expect(trialLink).toHaveAttribute(
        'href',
        'https://www.influxdata.com/influxdb3-cloud-signup/'
      );

      await product
        .getByRole('link', { name: 'Get started with InfluxDB 3 Cloud' })
        .click();
      await expect(page).toHaveURL(
        (url) => url.pathname === '/influxdb3/cloud/get-started/'
      );
      await expect(page.locator('h1')).toContainText('Get started');

      await page.goto('/');
      await product.getByRole('link', { name: 'View documentation' }).click();
      await expect(page).toHaveURL(
        (url) => url.pathname === '/influxdb3/cloud/'
      );
      await expect(page.locator('h1')).toContainText('InfluxDB 3 Cloud');
    });
  }
});
