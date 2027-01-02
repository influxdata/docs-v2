import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import yaml from 'js-yaml';

const jobs = yaml.load(
  readFileSync(new URL('../workflows/test.yml', import.meta.url), 'utf8')
).jobs;

test('a failed runtime command records its status and fails the matrix job', () => {
  const step = jobs['test-codeblocks'].steps.find((s) => s.id === 'test');
  const output = join(mkdtempSync(join(tmpdir(), 'runtime-')), 'outputs');
  const script = step.run
    .replaceAll('${{ matrix.product }}', 'cloud')
    .replaceAll('${{ steps.start-ent.outputs.skip-pytest }}', 'false');
  const result = spawnSync(
    'bash',
    ['-e', '-c', 'yarn() { return 17; }\n' + script],
    { env: { ...process.env, GITHUB_OUTPUT: output }, encoding: 'utf8' }
  );
  assert.match(
    readFileSync(output, 'utf8'),
    /test-status=failed\nexit-code=17/
  );
  assert.equal(result.status, 17, result.stderr);
  assert.ok(!step['continue-on-error']);
});
