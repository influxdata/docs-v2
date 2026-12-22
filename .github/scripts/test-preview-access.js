import assert from 'node:assert/strict';
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
  existsSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { load } from 'js-yaml';

const workflow = () =>
  load(
    readFileSync(
      new URL('../workflows/pr-preview-access.yml', import.meta.url),
      'utf8'
    )
  );
const prSubject = 'repo:influxdata/docs-v2:pull_request';
const masterSubject = 'repo:influxdata/docs-v2:ref:refs/heads/master';

function probe(
  t,
  subject,
  {
    result = 'AccessDenied',
    claims = {},
    curlFailure = false,
    retryAnnotation = false,
  } = {}
) {
  const directory = mkdtempSync(join(tmpdir(), 'preview-denial-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  mkdirSync(join(directory, 'bin'));
  const token = [
    'header',
    Buffer.from(
      JSON.stringify({
        iss: 'https://token.actions.githubusercontent.com',
        aud: 'sts.amazonaws.com',
        sub: subject,
        ...claims,
      })
    ).toString('base64url'),
    'test-signature',
  ].join('.');
  writeFileSync(
    join(directory, 'bin/curl'),
    `#!/usr/bin/env node
if (process.env.CURL_FAILURE === 'true') process.exit(22);
console.log(JSON.stringify({value: process.env.FIXTURE_TOKEN}));
`,
    { mode: 0o755 }
  );
  writeFileSync(
    join(directory, 'bin/aws'),
    `#!/usr/bin/env node
const fs = require('node:fs');
fs.writeFileSync(process.env.AWS_CALLED, JSON.stringify(process.argv.slice(2)));
if (process.env.AWS_RESULT === 'success') {
  console.log(JSON.stringify({Credentials: {SecretAccessKey: 'must-not-leak'}}));
  process.exit(0);
}
console.error('An error occurred (' + process.env.AWS_RESULT + ') when calling the AssumeRoleWithWebIdentity operation' + (process.env.RETRY_ANNOTATION === 'true' ? ' (reached max retries: 0)' : '') + ': rejected');
process.exit(254);
`,
    { mode: 0o755 }
  );
  const step = workflow().jobs.deny.steps.find((s) => s.id === 'probe');
  const run = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', step.run], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${join(directory, 'bin')}:${process.env.PATH}`,
      RUNNER_TEMP: directory,
      GITHUB_STEP_SUMMARY: join(directory, 'summary'),
      GITHUB_RUN_ID: '123',
      GITHUB_RUN_ATTEMPT: '1',
      EXPECTED_SUBJECT: subject,
      AWS_PR_PREVIEW_TEST_ROLE_ARN:
        'arn:aws:iam::111111111111:role/docs-v2-pr-preview',
      AWS_REGION: 'us-east-1',
      ACTIONS_ID_TOKEN_REQUEST_URL: 'https://oidc.example/token?job=123',
      ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'request-secret',
      FIXTURE_TOKEN: token,
      AWS_RESULT: result,
      RETRY_ANNOTATION: String(retryAnnotation),
      AWS_CALLED: join(directory, 'called.json'),
      CURL_FAILURE: String(curlFailure),
    },
  });
  return {
    ...run,
    directory,
    token,
    awsCalled: existsSync(join(directory, 'called.json')),
    args: existsSync(join(directory, 'called.json'))
      ? JSON.parse(readFileSync(join(directory, 'called.json'), 'utf8'))
      : [],
    summary: existsSync(join(directory, 'summary'))
      ? readFileSync(join(directory, 'summary'), 'utf8')
      : '',
  };
}

test('both legacy GitHub subjects pass the probe only when AWS denies the preview role', (t) => {
  for (const subject of [prSubject, masterSubject]) {
    const run = probe(t, subject);
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.summary, /AccessDenied/);
    assert.ok(run.summary.includes(subject));
    assert.ok(run.args.includes('--no-sign-request'));
    assert.ok(
      run.args.includes('arn:aws:iam::111111111111:role/docs-v2-pr-preview')
    );
    assert.equal(
      run.stdout.replace(/^::add-mask::.*$/gm, '').includes(run.token),
      false
    );
    assert.doesNotMatch(run.summary, /test-signature|request-secret/);
  }
});

test('an unexpected AWS grant fails and discards returned credentials', (t) => {
  const run = probe(t, prSubject, { result: 'success' });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /AWS granted credentials/);
  assert.doesNotMatch(run.stdout + run.stderr + run.summary, /must-not-leak/);
  assert.equal(run.summary, '');
});

test('identity-provider and transport errors never count as AWS denial', (t) => {
  for (const result of [
    'InvalidIdentityToken',
    'ExpiredToken',
    'ServiceUnavailable',
    'NetworkingError',
  ]) {
    const run = probe(t, masterSubject, { result });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /expected AWS AccessDenied/);
    assert.ok(run.stderr.includes(result));
    assert.equal(run.summary, '');
  }
  const run = probe(t, prSubject, { curlFailure: true });
  assert.notEqual(run.status, 0);
  assert.equal(run.awsCalled, false);
});

test('wrong issuer, audience, or subject fails before attempting STS', (t) => {
  for (const claims of [
    { sub: 'repo:influxdata/docs-v2:environment:pr-preview' },
    { aud: 'other-service' },
    { iss: 'https://untrusted.example' },
  ]) {
    const run = probe(t, prSubject, { claims });
    assert.notEqual(run.status, 0);
    assert.equal(run.awsCalled, false);
    assert.equal(run.summary, '');
  }
});

test('forks and drafts cannot run the token-bearing probe; manual runs require master', () => {
  const definition = workflow();
  const job = definition.jobs.deny;
  const permitted = ({
    event = 'pull_request',
    fork = false,
    draft = false,
    ref = 'refs/heads/test',
  } = {}) =>
    new Function('github', `return (${job.if});`)({
      event_name: event,
      ref,
      repository: 'influxdata/docs-v2',
      event: {
        pull_request: {
          draft,
          head: {
            repo: {
              full_name: fork ? 'someone/docs-v2' : 'influxdata/docs-v2',
            },
          },
        },
      },
    });
  assert.equal(permitted(), true);
  assert.equal(permitted({ fork: true }), false);
  assert.equal(permitted({ draft: true }), false);
  assert.equal(
    permitted({ event: 'workflow_dispatch', ref: 'refs/heads/master' }),
    true
  );
  assert.equal(permitted({ event: 'workflow_dispatch' }), false);
  assert.deepEqual(definition.permissions, {});
  assert.deepEqual(job.permissions, { 'id-token': 'write' });
  assert.equal(job.environment, undefined);
  assert.equal(
    job.steps.some((s) => s.uses),
    false
  );
  const ci = load(
    readFileSync(
      new URL('../workflows/pr-preview-policy.yml', import.meta.url),
      'utf8'
    )
  );
  assert.ok(
    ci.jobs.test.steps.some((s) => s.run?.includes('test-preview-access.js'))
  );
});

test('the current AWS CLI retry annotation still permits an explicit AccessDenied result', (t) => {
  const run = probe(t, prSubject, { retryAnnotation: true });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.summary, /AccessDenied/);
  const invalid = probe(t, prSubject, {
    retryAnnotation: true,
    result: 'InvalidIdentityToken',
  });
  assert.notEqual(invalid.status, 0);
  assert.equal(invalid.summary, '');
});
