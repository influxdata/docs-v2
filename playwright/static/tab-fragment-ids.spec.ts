import { expect, test, type Locator, type Page } from '../support/test.ts';

const tabLinks = ':scope > :is(.tabs, .code-tabs) a';
const tabSections = ':scope > :is(.tab-content, .code-tab-content)';

function tabGroup(page: Page, headingId: string): Locator {
  return page.locator(
    `h4#${headingId} ~ :is(.tabs-wrapper, .code-tabs-wrapper)`
  );
}

async function expectPairedIds(
  group: Locator,
  expectedIds: (string | RegExp)[]
) {
  const sections = group.locator(tabSections);
  const links = group.locator(tabLinks);
  await expect(sections).toHaveCount(expectedIds.length);
  await expect(links).toHaveCount(expectedIds.length);
  for (const [index, id] of expectedIds.entries()) {
    await expect(sections.nth(index)).toHaveAttribute('id', id);
    await expect(links.nth(index)).toHaveAttribute(
      'href',
      `#${await sections.nth(index).getAttribute('id')}`
    );
  }
}

test.describe('Tab content fragment ids (#7703)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/example/');
  });

  test('pairs code tabs with sections by label', async ({ page }) => {
    await expectPairedIds(tabGroup(page, 'basic-code-tabs-pairing').first(), [
      'linux',
      'macos',
    ]);
  });

  test('slugifies labels the way headings are slugified', async ({ page }) => {
    await expectPairedIds(
      tabGroup(page, 'basic-tabs-pairing-with-a-slugified-label').first(),
      ['sql--influxql', /^flux(-\d+)?$/]
    );
  });

  test('pairs nested groups separately', async ({ page }) => {
    const outer = tabGroup(
      page,
      'nested-wrapper-pairing-does-not-bleed-across-the-boundary'
    ).first();
    await expectPairedIds(outer, ['windows', 'freebsd']);
    await expectPairedIds(outer.locator('.code-tabs-wrapper'), ['apt', 'yum']);
  });

  test('leaves an existing heading id with the heading', async ({ page }) => {
    await expectPairedIds(
      tabGroup(page, 'tab-label-collides-with-an-existing-heading-id').first(),
      [/^docker-\d+$/, 'podman']
    );
    await expect(page.locator('[id="docker"]')).toHaveCount(1);
    await expect(page.locator('h5#docker')).toHaveCount(1);
  });

  test('numbers the ids of a repeated label', async ({ page }) => {
    const groups = tabGroup(
      page,
      'tab-link-hrefs-match-their-paired-section-id'
    );
    await expectPairedIds(groups.nth(0), ['go']);
    await expectPairedIds(groups.nth(1), [/^go-\d+$/]);
  });

  test('prefixes ids with the wrapper id', async ({ page }) => {
    await expectPairedIds(
      tabGroup(
        page,
        'wrapper-level-id-opts-a-tab-group-into-a-durable-fragment'
      ).first(),
      ['install-linux', 'install-macos']
    );
  });
});

test('tab ids yield to heading ids on a page that uses shared content', async ({
  page,
}) => {
  await page.goto('/influxdb3/core/get-started/query/');
  await expect(page.locator('.code-tab-content').first()).toBeAttached();
  for (const id of ['sql', 'influxql']) {
    await expect(page.locator(`[id="${id}"]`)).toHaveCount(1);
    await expect(page.locator(`h3#${id}`)).toHaveCount(1);
  }
});
