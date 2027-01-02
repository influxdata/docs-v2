import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const checker = fileURLToPath(
  new URL('../check-preview-parity.mjs', import.meta.url)
);
const productionUrl = 'https://docs.example/';
const previewUrl = 'https://preview.example/pr-preview/pr-1/';

function site(t, pages) {
  const directory = mkdtempSync(join(tmpdir(), 'preview-parity-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  for (const [file, html] of Object.entries(pages)) {
    mkdirSync(dirname(join(directory, file)), { recursive: true });
    writeFileSync(join(directory, file), html);
  }
  return directory;
}

function compare(t, production, preview) {
  return spawnSync(
    process.execPath,
    [checker, site(t, production), productionUrl, site(t, preview), previewUrl],
    { encoding: 'utf8' }
  );
}

test('accepts pages that differ only by base URL and build values', (t) => {
  const page = (base, hash) =>
    `<link rel=canonical href=${base}influxdb/cloud/>` +
    `<a href=${new URL(base).pathname}influxdb/cloud/>Cloud</a>` +
    `<script src=${new URL(base).pathname}js/main.${hash.repeat(64)}.js integrity="sha256-${hash}"></script>` +
    `<h2 id=install-hahahugoshortcode${hash.charCodeAt(0)}s2hbhb>Install</h2>`;
  const { status, stdout, stderr } = compare(
    t,
    { 'influxdb/cloud/index.html': page(productionUrl, 'a') },
    { 'influxdb/cloud/index.html': page(previewUrl, 'b') }
  );
  assert.equal(status, 0, stderr);
  assert.match(stdout, /matches production on 1 pages/);
});

test('reports a product read from the preview path', (t) => {
  const pages = (version) => ({
    'influxdb/v2/index.html': `<h1>InfluxDB ${version}</h1>`,
    'influxdb/cloud/index.html': `<h1>InfluxDB ${version}</h1>`,
  });
  const { status, stderr } = compare(t, pages('v2'), pages('pr-1'));
  assert.equal(status, 1);
  assert.match(stderr, /2 of 2 pages render differently/);
  assert.match(stderr, /2 pages, such as influxdb\/cloud\/index\.html/);
  assert.match(stderr, /preview: +<h1>InfluxDB pr-1/);
});

test('reports an element that only production has', (t) => {
  const { status, stderr } = compare(
    t,
    { 'index.html': '<main></main><div id=dialog></div>' },
    { 'index.html': '<main></main>' }
  );
  assert.equal(status, 1);
  assert.match(stderr, /production: <div id=dialog>/);
});

test('reports a page that the preview lacks, and an empty build', (t) => {
  assert.match(
    compare(t, { 'index.html': 'Home' }, {}).stderr,
    /page is missing/
  );
  assert.equal(compare(t, {}, {}).status, 1);
});
