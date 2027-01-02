import { expect, test, type Page } from '../support/test.ts';

const installPage = '/telegraf/controller/install/';
const storageKey = 'influxdata_docs_tc_dl';

async function expectDownloadsShown(page: Page) {
  await expect(page.locator('#tc-downloads-links')).toBeVisible();
  await expect(page.locator('#tc-download-btn')).toBeHidden();
  await expect(page.locator('.tc-download-link').first()).toBeVisible();
}

test('hides the downloads until the reader submits the form', async ({
  page,
}) => {
  await page.goto(installPage);

  await expect(page.locator('#tc-download-btn')).toBeVisible();
  await expect(page.locator('#tc-downloads-links')).toBeHidden();
  await expect(page.locator('.tc-download-link')).toHaveCount(0);
});

test('shows a signed file for each build to a returning reader', async ({
  page,
}) => {
  await page.addInitScript(
    (key) => localStorage.setItem(key, 'true'),
    storageKey
  );
  await page.goto(installPage);
  await expectDownloadsShown(page);

  const files = await page.locator('.tc-build-row').evaluateAll((rows) =>
    rows.map((row) => ({
      downloads: Array.from(
        row.querySelectorAll<HTMLAnchorElement>('.tc-download-link'),
        (link) => link.href
      ),
      signatures: Array.from(
        row.querySelectorAll<HTMLAnchorElement>('.tc-signature-link'),
        (link) => link.href
      ),
    }))
  );
  expect(files.length).toBeGreaterThan(1);
  for (const { downloads, signatures } of files) {
    expect(downloads).toHaveLength(1);
    expect(signatures).toEqual([`${downloads[0]}.asc`]);
  }
  await expect(page.locator('.tc-digests .tc-download-link')).toHaveAttribute(
    'href',
    /\/telegraf_controller-[0-9.]+\.digests$/
  );
});

for (const [link, hash] of [
  [`${installPage}?ref=tc`, ''],
  [`${installPage}#linux?ref=tc`, '#linux'],
]) {
  test(`${link} unlocks the downloads`, async ({ page }) => {
    await page.goto(link);

    await expectDownloadsShown(page);
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === installPage &&
        url.hash === hash &&
        !url.searchParams.has('ref')
    );
    expect(
      await page.evaluate((key) => localStorage.getItem(key), storageKey)
    ).toBe('true');
  });
}
