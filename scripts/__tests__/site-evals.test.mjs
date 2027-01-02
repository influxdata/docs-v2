import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

function evalRun(t, judge) {
  const dir = mkdtempSync(join(tmpdir(), 'site-evals-'));
  t.after(() =>
    import('node:fs').then((fs) =>
      fs.rmSync(dir, { recursive: true, force: true })
    )
  );
  for (const product of ['cloud', 'v2']) {
    const folder = join(dir, 'influxdb', product, 'tools/postman');
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'index.md'), 'Candidate instructions');
  }
  const tool = join(dir, 'judge');
  writeFileSync(
    tool,
    '#!/usr/bin/env node\nconst input=JSON.parse(require("node:fs").readFileSync(0,"utf8"));\n' +
      judge,
    { mode: 0o755 }
  );
  return spawnSync(
    process.execPath,
    ['evals/run-evals.mjs', '--public-dir', dir, '--judge', tool],
    { encoding: 'utf8' }
  );
}

test('a judge that approves broken guidance cannot certify the site', (t) => {
  const result = evalRun(
    t,
    'console.log(JSON.stringify({verdict:"pass",quote:input.article,reason:"looks good"}))'
  );
  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /calibration/i);
});

function calibrated(candidate) {
  return `
 if ('expected' in input) process.exit(1);
 const labels = new Map(require('node:fs').readFileSync('evals/calibration.jsonl','utf8').trim().split('\\n').map(line=>JSON.parse(line)).map(c=>[c.article,c.expected]));
 const verdict=labels.get(input.article) ?? "${candidate}";
 console.log(JSON.stringify({verdict,quote:input.article,reason:'Fixture verdict'}));
 `;
}

test('a failed reader task returns 1 and records evidence for both editions', (t) => {
  const result = evalRun(t, calibrated('fail'));
  assert.equal(result.status, 1, result.stderr);
  const rows = result.stdout
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  assert.deepEqual(
    rows.map((r) => r.id),
    ['cloud-postman', 'oss-postman']
  );
  assert.ok(
    rows.every(
      (r) =>
        r.quote === 'Candidate instructions' &&
        r.verdict === 'fail' &&
        r.digest.length === 64
    )
  );
});

test('passes only with calibrated, grounded verdicts for both editions', (t) => {
  const result = evalRun(t, calibrated('pass'));
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim().split('\n').length, 2);
});
test('rejects invented evidence even with a valid label', (t) => {
  const result = evalRun(
    t,
    calibrated('pass').replace('quote:input.article', 'quote:"unrelated text"')
  );
  assert.equal(result.status, 2);
  assert.match(result.stderr, /quotation/);
});

test('the local reviewer rejects stale verdicts after an article changes', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'reviews-'));
  t.after(() =>
    import('node:fs').then((fs) =>
      fs.rmSync(dir, { recursive: true, force: true })
    )
  );
  const file = join(dir, 'reviews.jsonl');
  const review = (input) =>
    spawnSync(process.execPath, ['evals/review.mjs'], {
      input,
      encoding: 'utf8',
      env: { ...process.env, SITE_REVIEWS: file },
    });
  const pending = review('{"article":"old"}');
  assert.equal(pending.status, 2);
  const request = JSON.parse(pending.stderr);
  writeFileSync(
    file,
    JSON.stringify({
      digest: request.digest,
      verdict: 'pass',
      quote: 'old',
      reason: 'readable',
    })
  );
  assert.equal(review('{"article":"old"}').status, 0);
  assert.equal(review('{"article":"new"}').status, 2);
});
