import process from 'node:process';
import { expect, test } from '../support/test.ts';

// To test a deployment build, set this to the HUGO_PARAMS_DEPLOYEDCOMMIT value.
const expectedCommit = process.env.DEPLOYED_COMMIT;

for (const url of [
  '/',
  '/influxdb3/core/',
  '/influxdb3/core/install/',
  '/telegraf/v1/configuration/',
  '/influxdb/v2/api/',
  '/404.html',
]) {
  test(`${url} ${expectedCommit ? 'exposes the build commit' : 'omits an unknown commit'}`, async ({
    page,
  }) => {
    await page.goto(url);
    await expect(page.locator('head title')).toHaveCount(1);
    const commit = page.locator('head meta[name="deployed-commit"]');
    await expect(commit).toHaveCount(expectedCommit ? 1 : 0);
    if (expectedCommit) {
      await expect(commit).toHaveAttribute('content', expectedCommit);
    }
  });
}
