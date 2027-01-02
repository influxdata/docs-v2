import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  countMissingPages,
  dropRedirects,
  separatePreexisting,
  worksInProduction,
} from './link-check-classify.js';

const page = (path, root = '') => `${root}public/${path}/index.html`;
const missingHeading = (path, url, root) => ({
  url,
  error: `Fragment not found: ${url.replace(/^.*#/, '#')}`,
  file: page(path, root),
});
const missingPage = (path, target, root) => ({
  url: `file:///${root ?? 'head/'}public${target}`,
  error:
    'File not found. Check if file exists and path is correct: File not found.',
  file: page(path, root),
});
const deadSite = (path, url) => ({
  url,
  status: 404,
  error: 'Not Found',
  file: page(path),
});
const results = (errors, warnings = []) => ({
  summary: { total_checked: 10 },
  errors,
  warnings,
});

test('a link to a missing page is an error, and other warnings are not', () => {
  const timeout = { url: 'https://a.example/', error: 'Timeout' };
  const { errors, warnings, summary } = countMissingPages(
    results([], [missingPage('influxdb/v2', '/gone'), timeout])
  );
  assert.equal(errors.length, 1);
  assert.deepEqual(warnings, [timeout]);
  assert.equal(summary.error_count, 1);
});

test('links that are broken on the base branch are not errors', () => {
  const head = results([
    missingHeading('influxdb/v2', '/influxdb/cloud/#old'),
    missingPage('influxdb/v2', '/gone'),
  ]);
  const base = results(
    [missingHeading('influxdb/v2', '/influxdb/cloud/#old', '/tmp/base/')],
    [missingPage('influxdb/v2', '/gone', '/tmp/base/')]
  );
  const { errors, preexisting, summary } = separatePreexisting(
    head,
    base,
    () => ''
  );
  assert.deepEqual(errors, []);
  assert.equal(preexisting.length, 2);
  assert.equal(summary.error_count, 0);
});

test('a link whose heading the pull request removes is an error', () => {
  const removed = missingHeading('influxdb/v2', '/influxdb/v2/#removed');
  const base = results([missingHeading('influxdb/v2', '/influxdb/v2/#other')]);
  const { errors } = separatePreexisting(
    results([removed]),
    base,
    () => '<a href="/influxdb/v2/#removed">'
  );
  assert.deepEqual(errors, [removed]);
});

test('the same broken link on another page is an error', () => {
  const added = missingHeading('influxdb/cloud', '/influxdb/v2/#old');
  const base = results([missingHeading('influxdb/v2', '/influxdb/v2/#old')]);
  const { errors } = separatePreexisting(results([added]), base, () => '');
  assert.deepEqual(errors, [added]);
});

test('an external link is an error only if the pull request adds it', () => {
  const existing = deadSite('influxdb/v2', 'https://a.example/?b=1&c=2');
  const added = deadSite('influxdb/v2', 'https://new.example/');
  const { errors, preexisting } = separatePreexisting(
    results([existing, added]),
    results([]),
    () => '<a href="https://a.example/?b=1&amp;c=2">'
  );
  assert.deepEqual(errors, [added]);
  assert.deepEqual(preexisting, [existing]);
});

test('a missing page that production redirects is not broken', async () => {
  const redirected = missingPage('influxdb/v2', '/moved');
  const gone = missingPage('influxdb/v2', '/gone');
  const heading = missingHeading('influxdb/v2', '#old');
  const requests = [];
  const errors = await dropRedirects(
    [redirected, redirected, gone, heading],
    async (path) => {
      requests.push(path);
      return path === '/moved';
    }
  );
  assert.deepEqual(errors, [gone, heading]);
  assert.deepEqual(requests.sort(), ['/gone', '/moved']);
});

test('production requests go to the documentation site, and can fail', async () => {
  const respond = (ok) => async (url) => {
    assert.equal(url.origin, 'https://docs.influxdata.com');
    return { ok };
  };
  assert.equal(await worksInProduction('/a', respond(true)), true);
  assert.equal(await worksInProduction('/a', respond(false)), false);
  const offline = async () => {
    throw new Error('offline');
  };
  assert.equal(await worksInProduction('/a', offline), false);
});
