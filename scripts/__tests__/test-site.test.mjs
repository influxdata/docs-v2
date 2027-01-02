import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import {
  createSiteServer,
  digestInputs,
  readCurrentManifest,
  writeManifest,
} from '../../playwright/support/site.mjs';

function checkout(t) {
  const root = mkdtempSync(join(tmpdir(), 'test-site-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  execFileSync('git', ['init', '-q'], { cwd: root });
  mkdirSync(join(root, 'content/__tests__'), { recursive: true });
  mkdirSync(join(root, 'site/docs'), { recursive: true });
  writeFileSync(join(root, 'content/page.md'), 'one');
  return { root, site: join(root, 'site') };
}

async function serve(t, site, options) {
  const server = createSiteServer(site, options).listen(0, 'localhost');
  await once(server, 'listening');
  t.after(() => server.close());
  return (path) =>
    new Promise((resolve, reject) => {
      request({ port: server.address().port, path, agent: false }, (response) =>
        response
          .setEncoding('utf8')
          .toArray()
          .then((chunks) =>
            resolve({
              body: chunks.join(''),
              headers: response.headers,
              status: response.statusCode,
            })
          )
      )
        .on('error', reject)
        .end();
    });
}

test('a build is current until a source file is edited, added, or removed', (t) => {
  const { root, site } = checkout(t);
  assert.throws(() => readCurrentManifest(site, root), /No test site/);
  writeManifest(site, { digest: digestInputs(root), markdown: true });
  assert.equal(readCurrentManifest(site, root).markdown, true);

  writeFileSync(join(root, 'README.md'), 'not an input');
  readCurrentManifest(site, root);

  const stale = () =>
    assert.throws(() => readCurrentManifest(site, root), /doesn't match/);
  writeFileSync(join(root, 'content/page.md'), 'two');
  stale();
  writeFileSync(join(root, 'content/page.md'), 'one');
  readCurrentManifest(site, root);
  writeFileSync(join(root, 'content/new.md'), 'new');
  stale();
  rmSync(join(root, 'content/new.md'));
  writeFileSync(join(root, 'content/__tests__/fixture.md'), 'fixture page');
  stale();
  rmSync(join(root, 'content/__tests__/fixture.md'));
  readCurrentManifest(site, root);
  rmSync(join(root, 'content/page.md'));
  stale();
});

test('the server resolves directories, missing pages, and Markdown', async (t) => {
  const { site } = checkout(t);
  writeFileSync(join(site, '404.html'), 'Missing');
  writeFileSync(join(site, 'docs/index.html'), 'Docs');
  writeFileSync(join(site, 'docs/index.md'), '# Docs');
  writeManifest(site, { digest: 'secret' });
  const get = await serve(t, site);

  assert.deepEqual(
    [(await get('/docs/?ref=a')).body, (await get('/docs/')).status],
    ['Docs', 200]
  );
  const redirect = await get('/docs');
  assert.deepEqual(
    [redirect.status, redirect.headers.location],
    [301, '/docs/']
  );
  const markdown = await get('/docs/index.md');
  assert.equal(
    markdown.headers['content-type'],
    'text/markdown; charset=utf-8'
  );
  for (const path of ['/nope/', '/.build-manifest.json']) {
    const missing = await get(path);
    assert.deepEqual([missing.status, missing.body], [404, 'Missing'], path);
  }
});

test('the server refuses paths outside the site', async (t) => {
  const { root, site } = checkout(t);
  writeFileSync(join(root, 'private.txt'), 'private');
  mkdirSync(join(root, 'site-other'));
  writeFileSync(join(root, 'site-other/index.html'), 'private');
  const get = await serve(t, site);
  for (const path of [
    '/../private.txt',
    '/%2e%2e/private.txt',
    '/%2e%2e%2fprivate.txt',
    '/../site-other/',
    '/%',
  ]) {
    const response = await get(path);
    assert.equal(response.status, 400, path);
    assert.doesNotMatch(response.body, /private/);
  }
});

test('a build without Markdown explains how to get it', async (t) => {
  const { site } = checkout(t);
  const get = await serve(t, site, { markdown: false });
  const response = await get('/docs/index.md');
  assert.equal(response.status, 503);
  assert.match(response.body, /build:test-site/);
});

test('every spec uses the fixture that blocks external requests', () => {
  const root = new URL('../../playwright/', import.meta.url);
  const specs = readdirSync(root, { recursive: true }).filter(
    (file) => file.endsWith('.spec.ts') && !file.startsWith('live/')
  );
  assert.ok(specs.length > 0);
  for (const file of specs) {
    const source = readFileSync(new URL(file, root), 'utf8');
    assert.match(source, /from '\.\.\/support\/test\.ts'/, file);
    assert.doesNotMatch(source, /@playwright\/test/, file);
  }
});
