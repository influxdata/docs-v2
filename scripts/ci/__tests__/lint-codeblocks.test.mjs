import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';

const __dirname = dirname(fileURLToPath(import.meta.url));
const cli = join(__dirname, '../lint-codeblocks.mjs');
const fx = (name) => join(__dirname, 'fixtures/lint', name);

function run(files, env = {}) {
  return spawnSync('node', [cli, ...files], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
}

test('exits 0 when all JSON blocks are valid', () => {
  const r = run([fx('good-json.md')]);
  assert.equal(r.status, 0, r.stderr);
});

test('exits 1 when a JSON block fails to parse', () => {
  const r = run([fx('bad-json.md')]);
  assert.equal(r.status, 1);
  assert.match(r.stdout + r.stderr, /bad-json\.md/);
});

test('fails blocking lp fences and maps diagnostics to Markdown lines', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lint-lp-'));
  const file = join(dir, 'invalid-lp.md');
  writeFileSync(
    file,
    '# Example\n\n```lp\ncpu usage=1.0\ncpu field=NaN\n```\n'
  );
  const r = run([file]);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /line=5/);
  assert.match(r.stdout, /lp: invalid field value/);
});

test('dedupes inputs that resolve to the same canonical source', () => {
  // Pass the same consumer file twice — canonical should be grouped once.
  const consumer = fx('consumer.md');
  const cwd = mkdtempSync(join(tmpdir(), 'lint-consumers-'));
  mkdirSync(join(cwd, 'content/shared'), { recursive: true });
  writeFileSync(
    join(cwd, 'content/shared/example.md'),
    readFileSync(fx('_shared-example.md'))
  );
  const r = spawnSync('node', [cli, consumer, consumer], {
    cwd,
    encoding: 'utf8',
  });
  assert.equal(r.stdout.match(/::group::/g)?.length, 1);
  // No code blocks in the shared fixture, exit 0.
  assert.equal(r.status, 0, r.stderr);
  // The grouped log shows the canonical (shared) path, not the consumer.
  assert.match(r.stdout, /content\/shared\/example\.md/);
});

test('writes a step summary when GITHUB_STEP_SUMMARY is set', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lint-summary-'));
  const summaryPath = join(dir, 'summary.md');
  writeFileSync(summaryPath, '');
  const r = run([fx('bad-json.md')], { GITHUB_STEP_SUMMARY: summaryPath });
  assert.equal(r.status, 1);
  const summary = readFileSync(summaryPath, 'utf8');
  assert.match(summary, /## Code-block lint/);
  assert.match(summary, /\| File \| Line \| Language \| Message \|/);
  assert.match(summary, /bad-json\.md/);
});

test('an unreadable input fails the command and identifies the file', () => {
  const result = run([fx('missing-input.md')]);
  assert.equal(result.status, 1);
  assert.match(result.stdout + result.stderr, /missing-input\.md/);
});

test('requires python on quoted and continuation fences', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'lint-python-')), 'sample.md');
  const text = [
    '> ```py',
    '> print(1)',
    '> ```',
    '',
    '```python',
    'print(2)',
    '```',
    '',
    '<!--pytest-codeblocks:cont-->',
    '',
    '```py',
    'print(3)',
    '```',
  ].join('\n');
  writeFileSync(file, text);
  const bad = run([file]);
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /line=1,.*python|line=1::.*python/);
  assert.match(bad.stdout, /line=11,.*python|line=11::.*python/);
  writeFileSync(file, text.replaceAll(/`py\b/g, '`python'));
  assert.equal(run([file]).status, 0);
});

test('valid shared examples need no consumer search, errors still name the consumer', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'lint-shared-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, 'content/shared'), { recursive: true });
  const shared = 'content/shared/example.md';
  writeFileSync(join(cwd, 'content/page.md'), '---\nsource: /shared/example.md\n---\n');
  const lint = (env) => spawnSync(process.execPath, [cli, shared], {
    cwd, encoding: 'utf8', env,
  });
  writeFileSync(join(cwd, shared), readFileSync(fx('good-json.md')));
  const valid = lint({ ...process.env, PATH: cwd });
  assert.equal(valid.status, 0, valid.stderr);
  writeFileSync(join(cwd, shared), readFileSync(fx('bad-json.md')));
  const invalid = lint(process.env);
  assert.equal(invalid.status, 1);
  assert.match(invalid.stdout, /referenced by 1 page: page\.md/);
});
