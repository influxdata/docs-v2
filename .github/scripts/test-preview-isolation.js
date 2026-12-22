import assert from 'node:assert/strict';
import {
  readFileSync,
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import process from 'node:process';
import { load } from 'js-yaml';

const workflow = load(
  readFileSync(
    process.env.PREVIEW_WORKFLOW_PATH ||
      new URL('../workflows/pr-preview.yml', import.meta.url),
    'utf8'
  )
);
const jobs = workflow.jobs;
const build = jobs['preview-build'];
const deploy = load(
  readFileSync(
    new URL('../workflows/pr-preview-publish.yml', import.meta.url),
    'utf8'
  )
).jobs.deploy;
const stepNamed = (job, name) => job.steps.find((step) => step.name === name);
const gateScript = jobs['check-draft'].steps.find((step) => step.id === 'check')
  .with.script;
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

function previewEvent(action, { bodyChange = false, draft = false } = {}) {
  return {
    number: 8121,
    action,
    changes: bodyChange ? { body: { from: 'previous text' } } : {},
    pull_request: {
      draft,
      head: { repo: { full_name: 'influxdata/docs-v2' } },
      base: { repo: { full_name: 'influxdata/docs-v2' } },
    },
  };
}

async function gateDecision(event, attempt) {
  const outputs = {};
  await new AsyncFunction('context', 'core', 'github', 'process', gateScript)(
    { payload: event },
    {
      info() {},
      warning() {},
      setOutput(name, value) {
        outputs[name] = value;
      },
    },
    {},
    { env: { GITHUB_RUN_ATTEMPT: String(attempt) } }
  );
  return outputs['should-run'];
}

function previewGroup(event, attempt) {
  // This workflow's group uses only JS-compatible property access,
  // comparisons, boolean operators and string literals. Exercise the actual
  // YAML expression with event fixtures rather than copying its decision.
  const github = { event, run_attempt: String(attempt) };
  return workflow.concurrency.group.replace(
    /\$\{\{([\s\S]+?)\}\}/g,
    (_, expr) => new Function('github', `return (${expr});`)(github)
  );
}

test('an explicit rerun can build after a title-only edit', async () => {
  assert.equal(await gateDecision(previewEvent('edited'), 2), 'true');
});

test('automatic title-only edits still skip, while content events build', async () => {
  assert.equal(await gateDecision(previewEvent('edited'), 1), 'false');
  assert.equal(await gateDecision(previewEvent('synchronize'), 1), 'true');
  assert.equal(
    await gateDecision(previewEvent('edited', { bodyChange: true }), 1),
    'true'
  );
});

test('draft PRs remain skipped even on an explicit rerun', async () => {
  assert.equal(
    await gateDecision(previewEvent('edited', { draft: true }), 2),
    'false'
  );
});

test('skipped title-only runs cannot cancel pending or running content builds', () => {
  const buildGroup = previewGroup(previewEvent('synchronize'), 1);
  assert.notEqual(previewGroup(previewEvent('edited'), 1), buildGroup);
  assert.equal(previewGroup(previewEvent('edited'), 2), buildGroup);
  assert.equal(
    previewGroup(previewEvent('edited', { bodyChange: true }), 1),
    buildGroup
  );
  assert.notEqual(
    previewGroup({ ...previewEvent('synchronize'), number: 8122 }, 1),
    buildGroup
  );
});

const capabilities = [
  'ACTIONS_ID_TOKEN_REQUEST_URL',
  'ACTIONS_ID_TOKEN_REQUEST_TOKEN',
  'AWS_ACCESS_KEY_ID',
  'AWS_SECRET_ACCESS_KEY',
  'AWS_SESSION_TOKEN',
  'AWS_WEB_IDENTITY_TOKEN_FILE',
];

function runShell(script, env = {}) {
  const cleanEnv = { ...process.env, ...env };
  for (const name of capabilities) {
    if (!(name in env)) delete cleanEnv[name];
  }
  return spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], {
    env: cleanEnv,
    encoding: 'utf8',
  });
}

test('dependency execution has no OIDC, AWS secrets, or write token', () => {
  assert.deepEqual(workflow.permissions, {});
  assert.equal(build.permissions['id-token'], 'none');
  assert.ok(
    Object.values(build.permissions).every((value) =>
      ['read', 'none'].includes(value)
    )
  );
  assert.equal(build['runs-on'], 'ubuntu-latest');
  assert.equal(build.environment, undefined);
  assert.doesNotMatch(
    JSON.stringify(build),
    /secrets\.|configure-aws-credentials/
  );
  const checkout = build.steps.find((step) =>
    step.uses?.startsWith('actions/checkout@')
  );
  assert.equal(checkout.with['persist-credentials'], false);
});

test('build credential probe accepts absence and rejects every deployment capability', () => {
  const probe = stepNamed(build, 'Verify build credential isolation').run;
  assert.equal(runShell(probe).status, 0);
  for (const name of capabilities) {
    const result = runShell(probe, { [name]: 'unexpected-capability' });
    assert.equal(result.status, 1, name);
    assert.match(result.stderr, new RegExp(name));
    assert.doesNotMatch(result.stderr, /unexpected-capability/);
  }
});

test('uploader checksum is mandatory before extraction and authentication', () => {
  const install = stepNamed(deploy, 'Install checksum-verified s3deploy');
  assert.match(install.env.S3DEPLOY_VERSION_HASH, /^[a-f0-9]{64}$/);
  assert.ok(
    install.run.indexOf('sha256sum --check') < install.run.indexOf('tar -xzf')
  );
  assert.ok(
    deploy.steps.indexOf(install) <
      deploy.steps.indexOf(stepNamed(deploy, 'Configure AWS credentials'))
  );
  const directory = mkdtempSync(join(tmpdir(), 'preview-uploader-'));
  try {
    const bin = join(directory, 'bin');
    mkdirSync(bin);
    writeFileSync(
      join(bin, 'curl'),
      '#!/bin/bash\nprintf tampered > "${@: -1}"\n',
      { mode: 0o755 }
    );
    writeFileSync(
      join(bin, 'tar'),
      '#!/bin/bash\ntouch "$RUNNER_TEMP/extracted"\n',
      { mode: 0o755 }
    );
    const result = runShell(install.run, {
      ...install.env,
      RUNNER_TEMP: directory,
      PATH: `${bin}:${process.env.PATH}`,
    });
    assert.notEqual(result.status, 0);
    assert.throws(() => readFileSync(join(directory, 'extracted')), /ENOENT/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
