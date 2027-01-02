import { componentModuleUrl } from '../support/component.ts';
import { expect, test, type Page } from '../support/test.ts';

const DESKTOP = { width: 1280, height: 800 };
const NARROW = { width: 500, height: 800 };
const TOPNAV_HEIGHT = 50;
const moduleUrl = componentModuleUrl('page-toc');

const toggle = `
  <button class="page-toc-toggle" type="button" hidden
    aria-expanded="false" aria-controls="page-toc-navigation">
    <span class="page-toc-toggle-icon"><svg aria-hidden="true"></svg></span>
    <span class="page-toc-toggle-label">On this page</span>
  </button>`;

function rail(navigation = ''): string {
  return `
    <aside class="api-toc" data-page-rail>
      ${toggle}
      <nav class="api-toc-nav" id="page-toc-navigation">${navigation}</nav>
    </aside>`;
}

const headings = Array.from({ length: 8 }, (_, index) => index);

function longArticle({ css = '', navigation = '' } = {}): string {
  return `
    <style>
      .topnav { position: fixed; top: 0; height: ${TOPNAV_HEIGHT}px; }
      h2 { height: 300px; }
      aside { position: fixed; right: 0; top: 100px; }
      ${css}
    </style>
    <header class="topnav">Docs</header>
    <div class="content-wrapper">
      <article class="article--content">
        ${headings.map((n) => `<h2 id="heading-${n}">Heading ${n}</h2>`).join('')}
        <div style="height: 1000px">Last section content</div>
      </article>
      ${rail(navigation)}
    </div>`;
}

async function mount(page: Page, html: string, viewport = DESKTOP) {
  await page.setViewportSize(viewport);
  await page.setContent(html);
  await page.evaluate(async (url) => {
    const { default: PageToc } = await import(url);
    PageToc({ component: document.querySelector('[data-page-rail]') });
  }, moduleUrl);
}

function links(page: Page) {
  return page.locator('[data-page-rail] a');
}

function activeLink(page: Page) {
  return page.locator('[data-page-rail] a[aria-current="location"]');
}

async function scrollToHeading(page: Page, index: number) {
  await page
    .locator(`#heading-${index}`)
    .evaluate(
      (heading: HTMLElement, offset) => scrollTo(0, heading.offsetTop - offset),
      TOPNAV_HEIGHT
    );
}

async function selectHeading(page: Page, index: number): Promise<number> {
  await expect(activeLink(page)).toHaveAttribute('href', '#heading-0');
  const destination = await page
    .locator(`#heading-${index}`)
    .evaluate(
      (heading, offset) =>
        heading.getBoundingClientRect().top + scrollY - offset,
      TOPNAV_HEIGHT
    );
  await links(page).nth(index).click();
  return destination;
}

function activeHashAfterFrames(page: Page, frames: number) {
  return page.evaluate(async (count) => {
    for (let frame = 0; frame < count; frame += 1)
      await new Promise(requestAnimationFrame);
    return document.querySelector<HTMLAnchorElement>(
      '[data-page-rail] a[aria-current="location"]'
    )?.hash;
  }, frames);
}

function publishedScrollAt(page: Page, offset: number) {
  return page.evaluate(async (top) => {
    scrollTo(0, top);
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    return document
      .querySelector<HTMLElement>('[data-page-rail]')
      ?.style.getPropertyValue('--page-rail-scroll');
  }, offset);
}

test('navigation uses visible headings, literal labels, and real fragments', async ({
  page,
}) => {
  await mount(
    page,
    `<div class="content-wrapper">
      <article class="article--content">
        <h1 id="title">Page title</h1>
        <h2 id="syntax/measurement">Line protocol &lt;measurement&gt;</h2>
        <h2 id="construct">Construct line protocol</h2>
        <div hidden><h2 id="hidden">Hidden tab</h2></div>
        <div class="feedback"><h2 id="feedback">Support and feedback</h2></div>
      </article>
      ${rail()}
    </div>`
  );
  const visible = ['Line protocol <measurement>', 'Construct line protocol'];
  await expect(links(page)).toHaveText(visible);
  await expect(page.locator('[data-page-rail] measurement')).toHaveCount(0);
  expect(
    await links(page)
      .first()
      .evaluate(
        (link: HTMLAnchorElement) =>
          document.getElementById(decodeURIComponent(link.hash.slice(1)))?.id
      )
  ).toBe('syntax/measurement');

  await page
    .locator('[hidden]:has(#hidden)')
    .evaluate((tab) => tab.removeAttribute('hidden'));
  await expect(links(page)).toHaveText([...visible, 'Hidden tab']);
});

test('scrolling the article keeps the active link visible in a scrolling rail', async ({
  page,
}) => {
  await mount(
    page,
    longArticle({
      css: 'aside { height: 100px; overflow: auto; } li { height: 30px; }',
    })
  );
  await scrollToHeading(page, 7);
  await expect(activeLink(page)).toHaveAttribute('href', '#heading-7');
  const panel = await page.locator('[data-page-rail]').boundingBox();
  const link = await activeLink(page).boundingBox();
  if (!panel || !link) throw new Error('The rail or its link has no box');
  expect(link.y).toBeGreaterThanOrEqual(panel.y);
  expect(link.y + link.height).toBeLessThanOrEqual(panel.y + panel.height);
});

test('a selected link survives a resize while the page scrolls to it', async ({
  page,
}) => {
  await mount(page, longArticle());
  await expect(activeLink(page)).toHaveAttribute('href', '#heading-0');
  const selected = await links(page).nth(6).elementHandle();
  const destination = await selectHeading(page, 6);
  const samples = await page.evaluate(
    async ({ selected, target }) => {
      dispatchEvent(new Event('resize'));
      const seen = [];
      const started = performance.now();
      do {
        await new Promise(requestAnimationFrame);
        seen.push({
          hash: document.querySelector<HTMLAnchorElement>(
            '[data-page-rail] a[aria-current="location"]'
          )?.hash,
          rebuilt: !document.contains(selected),
          y: Math.round(scrollY),
        });
      } while (
        Math.abs(scrollY - target) > 1 &&
        performance.now() - started < 3000
      );
      return seen;
    },
    { selected, target: destination }
  );
  const midway = samples.filter(({ y }) => y < destination - 1);
  expect(midway.some(({ y }) => y > 0)).toBe(true);
  expect(midway.some(({ rebuilt }) => rebuilt)).toBe(true);
  expect(
    Math.abs(samples[samples.length - 1].y - destination)
  ).toBeLessThanOrEqual(1);
  expect([...new Set(samples.map(({ hash }) => hash))]).toEqual(['#heading-6']);
});

test('a scroll away from the target releases the selection at once', async ({
  page,
}) => {
  await mount(page, longArticle());
  await selectHeading(page, 6);
  await page.waitForFunction(() => scrollY > 200);
  await page.evaluate(() => scrollTo(0, 0));
  expect(await activeHashAfterFrames(page, 3)).toBe('#heading-0');
});

test('a scroll that stops short releases the selection once it settles', async ({
  page,
}) => {
  await mount(page, longArticle());
  const destination = await selectHeading(page, 6);
  await page.waitForFunction(() => scrollY > 200);
  await page.evaluate((top) => scrollTo(0, top), destination - 300);
  expect(await activeHashAfterFrames(page, 3)).toBe('#heading-6');
  await expect(activeLink(page)).toHaveAttribute('href', '#heading-5');
});

test('the component adopts the template toggle', async ({ page }) => {
  await mount(page, longArticle(), NARROW);
  const toggles = page.locator('[data-page-rail] .page-toc-toggle');
  await expect(toggles).toHaveCount(1);
  await expect(toggles).toBeVisible();
  await expect(toggles).toHaveAttribute('aria-expanded', 'false');
});

test('the rail publishes the page offset only at narrow widths', async ({
  page,
}) => {
  await mount(page, longArticle(), NARROW);
  for (const offset of [50, 500, 0])
    expect(await publishedScrollAt(page, offset)).toBe(`${offset}px`);

  await mount(page, longArticle(), DESKTOP);
  expect(await publishedScrollAt(page, 500)).toBe('');
});

test('the first highlight does not animate, while later changes do', async ({
  page,
}) => {
  await mount(
    page,
    longArticle({
      css:
        '.api-toc.is-ready .api-toc-link { transition: padding-left 1s; }' +
        '.api-toc-link.is-active { padding-left: 8px; }',
      navigation: headings
        .map(
          (n) => `<a class="api-toc-link" href="#heading-${n}">Heading ${n}</a>`
        )
        .join(''),
    })
  );
  const transitions = () =>
    activeLink(page).evaluate(async (link) => {
      await new Promise(requestAnimationFrame);
      return link
        .getAnimations()
        .map((animation) => (animation as CSSTransition).transitionProperty);
    });
  await expect(page.locator('[data-page-rail]')).toHaveClass(/is-ready/);
  await expect(activeLink(page)).toHaveAttribute('href', '#heading-0');
  expect(await transitions()).toEqual([]);
  await scrollToHeading(page, 3);
  await expect(activeLink(page)).toHaveAttribute('href', '#heading-3');
  expect(await transitions()).toEqual(['padding-left']);
});
