import { expect, test } from '../support/test.ts';

const section = '/telegraf/v1/configuration/';

// A closed list has no height but keeps its items laid out, so check the lists.
test('the sidebar opens the lists that contain the current page', async ({
  page,
}) => {
  const path = `${section}agent/`;
  await page.goto(path);
  const item = page.locator(`li[data-nav-url="${path}"]`);
  await expect(item).toHaveClass(/\bactive\b/);
  await expect(page.locator('#nav-tree li.active')).toHaveCount(1);
  const lists = page.locator('#nav-tree ul.children');
  await expect(lists.filter({ has: item })).toHaveCount(1);
  await expect(lists.filter({ has: item })).toBeVisible();
  await expect(lists.filter({ hasNot: item, visible: true })).toHaveCount(0);
});

test('the sidebar opens the children of the current section', async ({
  page,
}) => {
  await page.goto(section);
  const item = page.locator(`#nav-tree li[data-nav-url="${section}"]`);
  await expect(item).toHaveClass(/\bactive\b/);
  await expect(item.locator('> ul.children')).toBeVisible();
  await expect(item.locator('> a.children-toggle')).toHaveClass(/\bopen\b/);
});
