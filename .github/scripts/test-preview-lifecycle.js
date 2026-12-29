import assert from 'node:assert/strict';
import {
  readFileSync,
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
  existsSync,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { load } from 'js-yaml';

const workflow = (name) =>
  load(readFileSync(new URL(`../workflows/${name}`, import.meta.url), 'utf8'));

test('PR-controlled workflow jobs cannot request AWS deployment capability', () => {
  const build = workflow('pr-preview.yml');
  assert.deepEqual(build.permissions, {});
  for (const job of Object.values(build.jobs)) {
    assert.notEqual(job.permissions?.['id-token'], 'write');
    assert.equal(job.environment, undefined);
    assert.doesNotMatch(
      JSON.stringify(job),
      /AWS_PR_PREVIEW_ROLE_ARN|configure-aws-credentials/
    );
  }
});

const sha = 'a'.repeat(40);
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
function buildScenario() {
  const repository = {
    id: 1,
    full_name: 'influxdata/docs-v2',
    default_branch: 'master',
  };
  const pr = {
    number: 123,
    state: 'open',
    draft: false,
    head: { sha, ref: 'feature/preview', repo: repository },
    base: { ref: 'master', repo: repository },
  };
  const run = {
    id: 9001,
    workflow_id: 17,
    path: '.github/workflows/pr-preview.yml',
    event: 'pull_request',
    status: 'completed',
    conclusion: 'success',
    run_attempt: 2,
    head_sha: sha,
    repository,
    head_repository: repository,
    pull_requests: [{ number: 123 }],
    run_started_at: '2026-12-18T12:00:00Z',
    updated_at: '2026-12-18T12:05:00Z',
  };
  const artifact = {
    id: 55,
    name: 'pr-preview-123-2',
    expired: false,
    size_in_bytes: 100,
    created_at: '2026-12-18T12:04:00Z',
    workflow_run: {
      id: 9001,
      repository_id: 1,
      head_repository_id: 1,
      head_sha: sha,
    },
  };
  const scenario = {
    repository,
    pr,
    run,
    artifacts: [artifact],
    newerRuns: [],
    jobs: [
      {
        name: 'preview-build',
        conclusion: 'success',
        started_at: run.run_started_at,
        completed_at: run.updated_at,
      },
    ],
  };
  const data = (value) => ({ data: value });
  scenario.github = {
    rest: {
      repos: { get: async () => data(scenario.repository) },
      actions: {
        getWorkflow: async () =>
          data({ id: 17, path: '.github/workflows/pr-preview.yml' }),
        getWorkflowRun: async () => data(scenario.run),
        listWorkflowRuns: () => {},
        listWorkflowRunArtifacts: () => {},
        listJobsForWorkflowRunAttempt: () => {},
      },
      pulls: { get: async () => data(scenario.pr) },
    },
    paginate: async (method, args) => {
      if (method === scenario.github.rest.actions.listWorkflowRuns)
        return scenario.newerRuns;
      if (method === scenario.github.rest.actions.listWorkflowRunArtifacts)
        return scenario.artifacts;
      if (method === scenario.github.rest.actions.listJobsForWorkflowRunAttempt)
        return (
          scenario.jobsByAttempt?.[`${args.run_id}:${args.attempt_number}`] ||
          scenario.jobsByRun?.[args.run_id] ||
          scenario.jobs
        );
      throw new Error('Unexpected API boundary');
    },
  };
  scenario.context = {
    repo: { owner: 'influxdata', repo: 'docs-v2' },
    eventName: 'workflow_run',
    payload: { repository, workflow_run: structuredClone(run) },
  };
  return scenario;
}
async function admit(scenario, env = {}) {
  const outputs = {};
  const script = workflow('pr-preview-deploy.yml').jobs.admit.steps.find(
    (entry) => entry.id === 'admit'
  ).with.script;
  await new AsyncFunction('github', 'context', 'core', 'process', script)(
    scenario.github,
    scenario.context,
    {
      setOutput: (key, value) => {
        outputs[key] = value;
      },
      info() {},
    },
    {
      env: {
        GITHUB_WORKSPACE: new URL('../..', import.meta.url).pathname,
        ...env,
      },
    }
  );
  return outputs;
}

test('trusted entry point admits the successful current PR build and its exact artifact', async () => {
  const outputs = await admit(buildScenario());
  assert.deepEqual(outputs, {
    eligible: 'true',
    'pr-number': 123,
    'head-sha': sha,
    'run-id': 9001,
    'run-attempt': 2,
    'artifact-id': 55,
  });
});

test('admission rejects runs outside the successful PR workflow identity', async () => {
  for (const change of [
    (s) => {
      s.run.event = 'push';
    },
    (s) => {
      s.run.conclusion = 'failure';
    },
    (s) => {
      s.run.status = 'in_progress';
    },
    (s) => {
      s.run.workflow_id = 99;
    },
    (s) => {
      s.run.path = '.github/workflows/attacker.yml';
    },
    (s) => {
      s.run.id = 9002;
    },
    (s) => {
      s.run.repository = { id: 2 };
    },
    (s) => {
      s.run.head_repository = { id: 2 };
    },
    (s) => {
      s.context.payload.workflow_run.run_attempt = 1;
    },
    (s) => {
      s.context.payload.workflow_run.head_sha = 'b'.repeat(40);
    },
  ]) {
    const scenario = buildScenario();
    change(scenario);
    assert.deepEqual(
      await admit(scenario),
      { eligible: 'false' },
      change.toString()
    );
  }
});

test('admission requires exactly one open same-repository PR at the build head', async () => {
  for (const change of [
    (s) => {
      s.run.pull_requests = [];
    },
    (s) => {
      s.run.pull_requests.push({ number: 124 });
    },
    (s) => {
      s.pr.state = 'closed';
    },
    (s) => {
      s.pr.draft = true;
    },
    (s) => {
      s.pr.head.sha = 'b'.repeat(40);
    },
    (s) => {
      s.pr.head.repo = { id: 2 };
    },
    (s) => {
      s.pr.base.repo = { id: 2 };
    },
    (s) => {
      s.pr.number = 124;
    },
  ]) {
    const scenario = buildScenario();
    change(scenario);
    assert.deepEqual(
      await admit(scenario),
      { eligible: 'false' },
      change.toString()
    );
  }
});

test('admission selects one bounded artifact created by the successful build attempt', async () => {
  for (const change of [
    (s) => {
      s.artifacts = [];
    },
    (s) => {
      s.artifacts.push(structuredClone(s.artifacts[0]));
    },
    (s) => {
      s.artifacts[0].name = 'pr-preview-123-1';
    },
    (s) => {
      s.artifacts[0].expired = true;
    },
    (s) => {
      s.artifacts[0].workflow_run.id = 1;
    },
    (s) => {
      s.artifacts[0].workflow_run.repository_id = 2;
    },
    (s) => {
      s.artifacts[0].workflow_run.head_repository_id = 2;
    },
    (s) => {
      s.artifacts[0].workflow_run.head_sha = 'b'.repeat(40);
    },
    (s) => {
      s.artifacts[0].created_at = '2026-12-17T12:00:00Z';
    },
    (s) => {
      s.artifacts[0].size_in_bytes = 6 * 1024 ** 3;
    },
    (s) => {
      s.jobs[0].conclusion = 'skipped';
    },
    (s) => {
      s.jobs = [];
    },
  ]) {
    const scenario = buildScenario();
    change(scenario);
    assert.deepEqual(
      await admit(scenario),
      { eligible: 'false' },
      change.toString()
    );
  }
});

test('manual retries use the same admission rules and reject malformed run IDs', async () => {
  const scenario = buildScenario();
  scenario.context.eventName = 'workflow_dispatch';
  assert.equal(
    (await admit(scenario, { BUILD_RUN_ID: '9001' })).eligible,
    'true'
  );
  for (const value of ['', '9001;echo injected', '-1', '9e3', '9001\n']) {
    assert.deepEqual(await admit(scenario, { BUILD_RUN_ID: value }), {
      eligible: 'false',
    });
  }
});

test('trusted deployment uses the admitted artifact and Environment with default-branch instructions', () => {
  const deploy = workflow('pr-preview-deploy.yml');
  assert.equal(deploy.on.workflow_run.types[0], 'completed');
  const caller = deploy.jobs.deploy;
  const job = workflow('pr-preview-publish.yml').jobs.deploy;
  assert.equal(job.environment, 'pr-preview');
  assert.equal(job.permissions['id-token'], 'write');
  assert.equal(caller.concurrency['cancel-in-progress'], false);
  assert.equal(
    caller.concurrency.group,
    'preview-write-${{ needs.admit.outputs.pr-number }}'
  );
  assert.match(caller.if, /eligible == 'true'/);
  const checkout = job.steps.find((entry) =>
    entry.uses?.startsWith('actions/checkout@')
  );
  assert.equal(checkout.with.ref, '${{ github.workflow_sha }}');
  assert.equal(checkout.with['persist-credentials'], false);
  assert.equal(
    job.steps.some((entry) => /download-artifact@/.test(entry.uses)),
    false
  );
  const fetch = job.steps.find((entry) => entry.id === 'artifact');
  assert.equal(fetch.env.ARTIFACT_ID, '${{ inputs.artifact-id }}');
  assert.ok(
    job.steps.findIndex((entry) => entry.id === 'verify') <
      job.steps.findIndex((entry) => entry.name === 'Configure AWS credentials')
  );
});

function commandFixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'trusted-preview-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  mkdirSync(join(directory, 'bin'));
  mkdirSync(join(directory, 's3deploy'));
  const log = join(directory, 'commands.jsonl');
  writeFileSync(log, '');
  const executable = (kind) => `#!/usr/bin/env node
const fs = require('node:fs');
fs.appendFileSync(process.env.COMMAND_LOG, JSON.stringify(['${kind}', ...process.argv.slice(2)]) + '\\n');
if ('${kind}' === 'upload' && process.env.FAIL_UPLOAD) process.exit(42);
if ('${kind}' === 'aws' && process.argv[2] === 'cloudfront' && process.env.FAIL_INVALIDATION) process.exit(43);
if (process.argv[2] === 's3api') console.log(process.env.AWS_LIST_FIXTURE || '{}');
`;
  writeFileSync(join(directory, 'bin/aws'), executable('aws'), { mode: 0o755 });
  writeFileSync(join(directory, 's3deploy/s3deploy'), executable('upload'), {
    mode: 0o755,
  });
  return {
    env: {
      ...process.env,
      PATH: `${join(directory, 'bin')}:${process.env.PATH}`,
      COMMAND_LOG: log,
      RUNNER_TEMP: directory,
      GITHUB_WORKSPACE: new URL('../..', import.meta.url).pathname,
      BUILD_RUN_ID: '9001',
      BUILD_RUN_ATTEMPT: '2',
      PR_NUMBER: '123',
      HEAD_SHA: sha,
      ARTIFACT_ID: '55',
      GITHUB_RUN_ID: '7000',
      GITHUB_RUN_ATTEMPT: '1',
      STORAGE_OUTCOME: 'deployed',
      DEPLOY_RESULT: 'success',
      STAGING_BUCKET: 'staging.example',
      AWS_REGION: 'us-east-1',
      CF_DISTRIBUTION_ID: 'STAGING',
    },
    commands: () =>
      readFileSync(log, 'utf8')
        .trim()
        .split('\n')
        .filter(Boolean)
        .map(JSON.parse),
  };
}
async function deploy(scenario, env) {
  const outputs = {};
  const script = workflow('pr-preview-publish.yml').jobs.deploy.steps.find(
    (entry) => entry.id === 'deploy'
  ).with.script;
  await new AsyncFunction('github', 'context', 'core', 'process', script)(
    scenario.github,
    scenario.context,
    {
      setOutput: (name, value) => {
        outputs[name] = value;
      },
    },
    { env }
  );
  return outputs;
}

test('deployment uploads static files to the admitted PR prefix with trusted headers and invalidates only that prefix', async (t) => {
  const f = commandFixture(t);
  assert.deepEqual(await deploy(buildScenario(), f.env), {
    outcome: 'deployed',
  });
  assert.deepEqual(f.commands(), [
    [
      'upload',
      `-source=${f.env.RUNNER_TEMP}/preview-artifact/public/`,
      `-config=${f.env.GITHUB_WORKSPACE}/.s3deploy.yml`,
      '-bucket=staging.example',
      '-region=us-east-1',
      '-path',
      'pr-preview/pr-123',
      '-max-delete',
      '50000',
      '-v',
    ],
    [
      'aws',
      'cloudfront',
      'create-invalidation',
      '--distribution-id',
      'STAGING',
      '--paths',
      '/pr-preview/pr-123/*',
    ],
  ]);
});

test('deployment rechecks admission after queueing and cannot redirect an admitted prefix', async (t) => {
  for (const mutate of [
    (s, e) => {
      s.pr.head.sha = 'b'.repeat(40);
    },
    (s, e) => {
      e.PR_NUMBER = '124';
    },
    (s, e) => {
      e.PR_NUMBER = '123/../../production';
    },
    (s, e) => {
      e.ARTIFACT_ID = '99';
    },
    (s, e) => {
      e.BUILD_RUN_ATTEMPT = '1';
    },
  ]) {
    const f = commandFixture(t);
    const scenario = buildScenario();
    mutate(scenario, f.env);
    assert.deepEqual(await deploy(scenario, f.env), { outcome: 'skipped' });
    assert.deepEqual(f.commands(), []);
  }
});

test('a PR closed or updated during upload has its just-written preview removed', async (t) => {
  for (const changed of [
    { state: 'closed' },
    { head: { sha: 'b'.repeat(40) } },
  ]) {
    const f = commandFixture(t);
    const scenario = buildScenario();
    let reads = 0;
    scenario.github.rest.pulls.get = async () => ({
      data: ++reads === 1 ? scenario.pr : { ...scenario.pr, ...changed },
    });
    assert.deepEqual(await deploy(scenario, f.env), { outcome: 'removed' });
    assert.deepEqual(f.commands().slice(1), [
      [
        'aws',
        's3',
        'rm',
        's3://staging.example/pr-preview/pr-123/',
        '--recursive',
      ],
      [
        'aws',
        'cloudfront',
        'create-invalidation',
        '--distribution-id',
        'STAGING',
        '--paths',
        '/pr-preview/pr-123/*',
      ],
    ]);
  }
});

test('failed uploads and unverifiable post-upload state remove partial previews and fail the job', async (t) => {
  for (const failure of ['upload', 'api']) {
    const f = commandFixture(t);
    const scenario = buildScenario();
    if (failure === 'upload') f.env.FAIL_UPLOAD = 'true';
    else {
      let reads = 0;
      scenario.github.rest.pulls.get = async () => {
        if (++reads > 1) throw new Error('GitHub unavailable');
        return { data: scenario.pr };
      };
    }
    await assert.rejects(deploy(scenario, f.env));
    assert.ok(
      f.commands().some((args) => args[1] === 's3' && args[2] === 'rm')
    );
    assert.ok(f.commands().some((args) => args[1] === 'cloudfront'));
  }
});

test('preview metadata preserves safe comment links and rejects injected display data', async (t) => {
  const f = commandFixture(t);
  mkdirSync(join(f.env.RUNNER_TEMP, 'preview-artifact'));
  writeFileSync(
    join(f.env.RUNNER_TEMP, 'preview-artifact/preview-metadata.json'),
    JSON.stringify({
      pages: [
        '/influxdb3/core/install/',
        'javascript:alert(1)',
        '//evil.example/',
        '../outside',
        'x](https://evil)',
        'good/page/',
      ],
      buildTime: '42s',
      transferStartedAt: Date.now() - 1000,
    })
  );
  const script = workflow('pr-preview-publish.yml').jobs.deploy.steps.find(
    (entry) => entry.id === 'metadata'
  ).with.script;
  const outputs = {};
  await new AsyncFunction('core', 'process', script)(
    {
      setOutput: (name, value) => {
        outputs[name] = value;
      },
      summary: {
        addRaw() {
          return this;
        },
        async write() {},
      },
    },
    { env: f.env }
  );
  assert.deepEqual(JSON.parse(outputs.metadata), {
    pages: ['/influxdb3/core/install/', 'good/page/'],
    buildTime: '42s',
  });
});

test('build artifact carries static files and display metadata, never uploader configuration', (t) => {
  const f = commandFixture(t);
  mkdirSync(join(f.env.RUNNER_TEMP, 'public/.well-known'), { recursive: true });
  writeFileSync(join(f.env.RUNNER_TEMP, 'public/index.html'), 'preview');
  writeFileSync(
    join(f.env.RUNNER_TEMP, 'public/.well-known/security.txt'),
    'contact'
  );
  const prepare = workflow('pr-preview.yml').jobs['preview-build'].steps.find(
    (entry) => entry.name === 'Prepare preview artifact'
  );
  const result = spawnSync(
    'bash',
    ['-e', '-o', 'pipefail', '-c', prepare.run],
    {
      cwd: f.env.RUNNER_TEMP,
      env: { ...f.env, CHANGED_PAGES: '["/safe/"]', BUILD_TIME: '42s' },
      encoding: 'utf8',
    }
  );
  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    readFileSync(
      join(
        f.env.RUNNER_TEMP,
        'preview-artifact/public/.well-known/security.txt'
      ),
      'utf8'
    ),
    'contact'
  );
  const metadata = JSON.parse(
    readFileSync(
      join(f.env.RUNNER_TEMP, 'preview-artifact/preview-metadata.json'),
      'utf8'
    )
  );
  assert.deepEqual(metadata.pages, ['/safe/']);
  assert.equal(metadata.buildTime, '42s');
  assert.equal(
    existsSync(join(f.env.RUNNER_TEMP, 'preview-artifact/.s3deploy.yml')),
    false
  );
});

function commentApi(scenario) {
  scenario.currentControllerJobs = [
    {
      name: 'deploy / preview-storage-pr-123',
      run_attempt: 1,
      status: 'completed',
    },
  ];
  scenario.comments = [];
  scenario.writtenComments = [];
  scenario.deletedComments = [];
  scenario.github.rest.issues = {
    listComments() {},
    createComment: async (value) => {
      scenario.writtenComments.push(value);
      return { data: { id: 77 } };
    },
    updateComment: async (value) => {
      scenario.writtenComments.push(value);
    },
    deleteComment: async (value) => {
      scenario.deletedComments.push(value.comment_id);
    },
  };
  const paginate = scenario.github.paginate;
  scenario.github.paginate = async (method, args) =>
    method === scenario.github.rest.issues.listComments
      ? scenario.comments
      : method === scenario.github.rest.actions.listJobsForWorkflowRunAttempt &&
          args.run_id === 7000
        ? scenario.currentControllerJobs
        : paginate(method, args);
}
async function comment(scenario, env) {
  const script = workflow('pr-preview-publish.yml').jobs.comment.steps.find(
    (entry) => entry.id === 'comment'
  ).with.script;
  await new AsyncFunction('github', 'context', 'process', script)(
    scenario.github,
    scenario.context,
    { env }
  );
}

test('successful deployment posts a sticky preview comment without AWS access', async (t) => {
  const scenario = buildScenario();
  commentApi(scenario);
  const f = commandFixture(t);
  f.env.PREVIEW_METADATA = JSON.stringify({
    pages: ['/safe/'],
    buildTime: '42s',
  });
  await comment(scenario, f.env);
  assert.equal(scenario.writtenComments.length, 1);
  assert.equal(scenario.writtenComments[0].issue_number, 123);
  assert.match(
    scenario.writtenComments[0].body,
    /https:\/\/test2.docs.influxdata.com\/pr-preview\/pr-123\//
  );
  assert.match(scenario.writtenComments[0].body, /42s/);
  const job = workflow('pr-preview-publish.yml').jobs.comment;
  assert.match(job.if, /always\(\)/);
  assert.equal(job.permissions['id-token'], undefined);
  assert.equal(job.environment, undefined);
});

test('sticky comments update only the Actions bot comment and skip closed or superseded previews', async (t) => {
  const f = commandFixture(t);
  const scenario = buildScenario();
  commentApi(scenario);
  scenario.comments = [
    {
      id: 1,
      body: '<!-- pr-preview-comment -->',
      user: { login: 'contributor' },
    },
    {
      id: 2,
      body: '<!-- pr-preview-comment -->',
      user: { login: 'github-actions[bot]' },
    },
  ];
  await comment(scenario, f.env);
  assert.equal(scenario.writtenComments[0].comment_id, 2);
  scenario.writtenComments = [];
  scenario.pr.state = 'closed';
  await comment(scenario, f.env);
  assert.deepEqual(scenario.writtenComments, []);
  scenario.pr.state = 'open';
  scenario.pr.head.sha = 'b'.repeat(40);
  await comment(scenario, f.env);
  assert.deepEqual(scenario.writtenComments, []);
});

async function closePreview(scenario, env) {
  const script = workflow(
    'pr-preview-close-controller.yml'
  ).jobs.cleanup.steps.find((entry) => entry.id === 'cleanup').with.script;
  const outputs = {};
  await new AsyncFunction('github', 'context', 'core', 'process', script)(
    scenario.github,
    scenario.context,
    {
      setOutput: (key, value) => {
        outputs[key] = value;
      },
    },
    { env }
  );
  return outputs;
}

test('trusted close cleanup deletes only the API-confirmed closed PR prefix', async (t) => {
  const f = commandFixture(t);
  const scenario = buildScenario();
  scenario.pr.state = 'closed';
  assert.deepEqual(await closePreview(scenario, f.env), { removed: 'true' });
  assert.deepEqual(f.commands(), [
    [
      'aws',
      's3',
      'rm',
      's3://staging.example/pr-preview/pr-123/',
      '--recursive',
    ],
    [
      'aws',
      'cloudfront',
      'create-invalidation',
      '--distribution-id',
      'STAGING',
      '--paths',
      '/pr-preview/pr-123/*',
    ],
  ]);
  const close = workflow('pr-preview-close-controller.yml');
  assert.deepEqual(close.on.workflow_run.types, ['completed']);
  assert.equal(close.jobs.cleanup.environment, 'pr-preview');
  assert.equal(
    close.jobs.cleanup.concurrency.group,
    'preview-write-${{ needs.admit.outputs.pr-number }}'
  );
  assert.equal(close.jobs.cleanup.concurrency['cancel-in-progress'], false);
});

test('cleanup preserves reopened previews and refuses unverified PR identities', async (t) => {
  for (const mutate of [
    (s, e) => {
      s.pr.state = 'open';
    },
    (s, e) => {
      e.PR_NUMBER = '123/../../other';
    },
    (s, e) => {
      e.PR_NUMBER = '124';
    },
    (s, e) => {
      s.pr.head.repo = { full_name: 'attacker/docs-v2' };
    },
    (s, e) => {
      s.pr.base.repo = { full_name: 'attacker/docs-v2' };
    },
  ]) {
    const f = commandFixture(t);
    const scenario = buildScenario();
    scenario.pr.state = 'closed';
    mutate(scenario, f.env);
    assert.deepEqual(await closePreview(scenario, f.env), { removed: 'false' });
    assert.deepEqual(f.commands(), []);
  }
});

async function planCleanup(scenario, env) {
  const script = workflow(
    'cleanup-stale-previews.yml'
  ).jobs.inventory.steps.find((entry) => entry.id === 'plan').with.script;
  const outputs = {};
  await new AsyncFunction('github', 'context', 'core', 'process', script)(
    scenario.github,
    scenario.context,
    {
      setOutput: (name, value) => {
        outputs[name] = value;
      },
      info() {},
    },
    { env }
  );
  return outputs;
}

test('scheduled cleanup preserves open PRs beyond the first API page and ignores malformed prefixes', async (t) => {
  const f = commandFixture(t);
  const scenario = buildScenario();
  const open = Array.from({ length: 130 }, (_, index) => ({
    number: index + 1,
  }));
  scenario.github.rest.pulls.list = async () => ({ data: open.slice(0, 30) });
  const paginate = scenario.github.paginate;
  scenario.github.paginate = async (method, args) =>
    method === scenario.github.rest.pulls.list ? open : paginate(method, args);
  f.env.AWS_LIST_FIXTURE = JSON.stringify({
    CommonPrefixes: [
      ...open.map(({ number }) => ({ Prefix: `pr-preview/pr-${number}/` })),
      { Prefix: 'pr-preview/pr-999/' },
      { Prefix: 'pr-preview/pr-999/' },
      { Prefix: 'pr-preview/pr-999/elsewhere/' },
      { Prefix: 'pr-preview/pr-999/\n' },
      { Prefix: 'pr-preview/pr-../' },
    ],
  });
  const outputs = await planCleanup(scenario, f.env);
  assert.deepEqual(JSON.parse(outputs.numbers), [999]);
  assert.equal(
    f.commands().some((args) => args.includes('rm')),
    false
  );
});

async function sweepOne(scenario, env) {
  const script = workflow('cleanup-stale-previews.yml').jobs.cleanup.steps.find(
    (entry) => entry.id === 'cleanup'
  ).with.script;
  await new AsyncFunction('github', 'context', 'core', 'process', script)(
    scenario.github,
    scenario.context,
    {
      summary: {
        addRaw() {
          return this;
        },
        async write() {},
      },
    },
    { env }
  );
}

test('scheduled cleanup dry runs never delete and rechecks a candidate reopened after inventory', async (t) => {
  const f = commandFixture(t);
  const scenario = buildScenario();
  scenario.pr.state = 'closed';
  await sweepOne(scenario, { ...f.env, DRY_RUN: 'true' });
  assert.deepEqual(f.commands(), []);
  scenario.pr.state = 'open';
  await sweepOne(scenario, { ...f.env, DRY_RUN: 'false' });
  assert.deepEqual(f.commands(), []);
  scenario.pr.state = 'closed';
  await sweepOne(scenario, { ...f.env, DRY_RUN: 'false' });
  assert.equal(f.commands()[0][1], 's3');
});

async function closeComments(scenario, env) {
  const script = workflow(
    'pr-preview-close-controller.yml'
  ).jobs.comment.steps.find((entry) => entry.id === 'comment').with.script;
  await new AsyncFunction('github', 'context', 'process', script)(
    scenario.github,
    scenario.context,
    { env }
  );
}

test('close cleanup removes only bot preview comments, even beyond the first comments page', async (t) => {
  const f = commandFixture(t);
  const scenario = buildScenario();
  commentApi(scenario);
  scenario.pr.state = 'closed';
  scenario.comments = [
    {
      id: 1,
      user: { login: 'contributor' },
      body: '<!-- pr-preview-comment -->',
    },
    ...Array.from({ length: 100 }, (_, index) => ({
      id: index + 10,
      user: { login: 'github-actions[bot]' },
      body: 'other comment',
    })),
    {
      id: 200,
      user: { login: 'github-actions[bot]' },
      body: '<!-- pr-preview-comment -->',
    },
  ];
  await closeComments(scenario, f.env);
  assert.deepEqual(scenario.deletedComments, [200]);
  scenario.deletedComments = [];
  scenario.pr.state = 'open';
  await closeComments(scenario, f.env);
  assert.deepEqual(scenario.deletedComments, []);
  const job = workflow('pr-preview-close-controller.yml').jobs.comment;
  assert.equal(job.environment, undefined);
  assert.equal(job.permissions['id-token'], undefined);
});

test('every privileged preview job uses the protected Environment and pinned trusted instructions', () => {
  for (const filename of [
    'pr-preview-deploy.yml',
    'pr-preview-publish.yml',
    'pr-preview-close-controller.yml',
    'cleanup-stale-previews.yml',
  ]) {
    const definition = workflow(filename);
    assert.deepEqual(definition.permissions, {});
    for (const job of Object.values(definition.jobs)) {
      if (job.uses) {
        assert.equal(job.uses, './.github/workflows/pr-preview-publish.yml');
        continue;
      }
      for (const entry of job.steps) {
        if (entry.uses) assert.match(entry.uses, /@[a-f0-9]{40}$/);
        if (entry.uses?.startsWith('actions/checkout@')) {
          assert.equal(entry.with.ref, '${{ github.workflow_sha }}');
          assert.equal(entry.with['persist-credentials'], false);
        }
        assert.doesNotMatch(entry.run || entry.with?.script || '', /\$\{\{/);
      }
      if (job.permissions?.['id-token'] === 'write') {
        assert.equal(job.environment, 'pr-preview');
        assert.equal(job.permissions['pull-requests'], 'read');
        assert.doesNotMatch(
          JSON.stringify(job),
          /needs\.[^.]+\.outputs\.(?:script|config)|actions\/cache@|npm install|yarn install/
        );
        const credentials = job.steps.find((entry) =>
          entry.uses?.startsWith('aws-actions/configure-aws-credentials@')
        );
        assert.equal(
          credentials.with['role-to-assume'],
          '${{ vars.AWS_PR_PREVIEW_ROLE_ARN }}'
        );
        assert.equal(
          credentials.with['allowed-account-ids'],
          '${{ vars.AWS_ACCOUNT_ID }}'
        );
      }
    }
  }
});

test('PR checks run all three preview boundary suites without AWS capability', () => {
  const checks = workflow('pr-preview-policy.yml');
  assert.ok(checks.on.pull_request);
  const job = checks.jobs.test;
  assert.equal(job.permissions['id-token'], 'none');
  assert.equal(job.environment, undefined);
  const scripts = job.steps.map((entry) => entry.run || '').join('\n');
  assert.match(
    scripts,
    /node --test .*test-preview-isolation\.js .*test-preview-lifecycle\.js/
  );
  assert.match(scripts, /python .*test-preview-artifact\.py/);
  assert.match(scripts, /--frozen-lockfile --ignore-scripts/);
});

test('an older build cannot overwrite a newer run for the same PR head', async (t) => {
  const f = commandFixture(t);
  const scenario = buildScenario();
  scenario.newerRuns = [{ ...scenario.run, id: 9002 }];
  assert.deepEqual(await admit(scenario), { eligible: 'false' });
  assert.deepEqual(await deploy(scenario, f.env), { outcome: 'skipped' });
  assert.deepEqual(f.commands(), []);
});

test('a queued deployment that observes closure also removes the old preview if a pending close job was superseded', async (t) => {
  const f = commandFixture(t);
  const scenario = buildScenario();
  scenario.pr.state = 'closed';
  assert.deepEqual(await deploy(scenario, f.env), { outcome: 'removed' });
  assert.deepEqual(f.commands(), [
    [
      'aws',
      's3',
      'rm',
      's3://staging.example/pr-preview/pr-123/',
      '--recursive',
    ],
    [
      'aws',
      'cloudfront',
      'create-invalidation',
      '--distribution-id',
      'STAGING',
      '--paths',
      '/pr-preview/pr-123/*',
    ],
  ]);
});

test('a skipped deployment still removes a closed PR bot comment without AWS access', async (t) => {
  const f = commandFixture(t);
  const scenario = buildScenario();
  commentApi(scenario);
  scenario.pr.state = 'closed';
  scenario.comments = [
    {
      id: 2,
      body: '<!-- pr-preview-comment -->',
      user: { login: 'github-actions[bot]' },
    },
  ];
  await comment(scenario, { ...f.env, STORAGE_OUTCOME: 'skipped' });
  assert.deepEqual(scenario.deletedComments, [2]);
  assert.deepEqual(f.commands(), []);
});

test('a success comment racing with PR closure removes its own newly created comment', async (t) => {
  const f = commandFixture(t);
  const scenario = buildScenario();
  commentApi(scenario);
  let reads = 0;
  scenario.github.rest.pulls.get = async () => ({
    data: ++reads === 1 ? scenario.pr : { ...scenario.pr, state: 'closed' },
  });
  await comment(scenario, f.env);
  assert.deepEqual(scenario.deletedComments, [77]);
});

test('storage jobs queue rather than replace pending deploys or cleanups for the same PR', () => {
  for (const [name, jobId] of [
    ['pr-preview-deploy.yml', 'deploy'],
    ['pr-preview-close-controller.yml', 'cleanup'],
    ['cleanup-stale-previews.yml', 'cleanup'],
  ]) {
    const concurrency = workflow(name).jobs[jobId].concurrency;
    assert.equal(concurrency.queue, 'max');
    assert.equal(concurrency['cancel-in-progress'], false);
  }
});

test('build timing rejects malformed values before shell arithmetic can execute them', (t) => {
  const f = commandFixture(t);
  const script = workflow('pr-preview.yml').jobs['preview-build'].steps.find(
    (entry) => entry.name === 'Record build time'
  ).run;
  const value = 'x[$(touch "$RUNNER_TEMP/executed")]';
  const result = spawnSync(
    'bash',
    [
      '-e',
      '-o',
      'pipefail',
      '-c',
      script.replaceAll('${{ steps.timer-start.outputs.ts }}', value),
    ],
    {
      env: {
        ...f.env,
        BUILD_STARTED_AT: value,
        GITHUB_OUTPUT: join(f.env.RUNNER_TEMP, 'output'),
      },
      encoding: 'utf8',
    }
  );
  assert.notEqual(result.status, 0);
  assert.equal(existsSync(join(f.env.RUNNER_TEMP, 'executed')), false);
});

test('a fresh attempt of an older run can deploy after later metadata-only or older build runs', async () => {
  const scenario = buildScenario();
  scenario.newerRuns = [{ ...scenario.run, id: 9002 }];
  scenario.jobsByRun = {
    9002: [
      {
        name: 'preview-build',
        conclusion: 'success',
        started_at: '2026-12-18T11:00:00Z',
        completed_at: '2026-12-18T11:05:00Z',
      },
    ],
  };
  assert.equal((await admit(scenario)).eligible, 'true');
  scenario.jobsByRun[9002][0].conclusion = 'skipped';
  assert.equal((await admit(scenario)).eligible, 'true');
});

test('AWS account configuration is validated before credentials are requested', () => {
  for (const name of [
    'pr-preview-deploy.yml',
    'pr-preview-publish.yml',
    'pr-preview-close-controller.yml',
    'cleanup-stale-previews.yml',
  ]) {
    for (const job of Object.values(workflow(name).jobs)) {
      if (!job.steps) continue;
      const auth = job.steps.findIndex((step) =>
        step.uses?.startsWith('aws-actions/configure-aws-credentials@')
      );
      if (auth < 0) continue;
      const gate = job.steps.findIndex(
        (step) => step.name === 'Validate AWS account configuration'
      );
      assert.ok(gate >= 0 && gate < auth);
      const step = job.steps[gate];
      assert.equal(
        step.env.EXPECTED_AWS_ACCOUNT_ID,
        '${{ vars.AWS_ACCOUNT_ID }}'
      );
      for (const [value, status] of [
        ['000000000001', 0],
        ['', 1],
        ['123', 1],
        ['000000000001; echo unsafe', 1],
      ]) {
        const result = spawnSync('bash', ['-e', '-c', step.run], {
          env: { ...process.env, EXPECTED_AWS_ACCOUNT_ID: value },
        });
        assert.equal(result.status, status);
      }
    }
  }
});

test('malformed transfer timestamps cannot fail the display metadata workflow step', async (t) => {
  const f = commandFixture(t);
  mkdirSync(join(f.env.RUNNER_TEMP, 'preview-artifact'));
  const script = workflow('pr-preview-publish.yml').jobs.deploy.steps.find(
    (step) => step.id === 'metadata'
  ).with.script;
  for (const transferStartedAt of [
    { toString: null },
    { valueOf: null, toString: null },
    [],
    '123',
    null,
  ]) {
    writeFileSync(
      join(f.env.RUNNER_TEMP, 'preview-artifact/preview-metadata.json'),
      JSON.stringify({ pages: ['/safe/'], buildTime: '42s', transferStartedAt })
    );
    const outputs = {};
    let summaries = 0;
    await new AsyncFunction('core', 'process', script)(
      {
        setOutput: (name, value) => {
          outputs[name] = value;
        },
        summary: {
          addRaw() {
            summaries++;
            return this;
          },
          async write() {},
        },
      },
      { env: f.env }
    );
    assert.deepEqual(JSON.parse(outputs.metadata), {
      pages: ['/safe/'],
      buildTime: '42s',
    });
    assert.equal(summaries, 0);
  }
});

test('preview publication and closed-comment cleanup share the per-PR storage queue', () => {
  for (const [filename, storageJob] of [
    ['pr-preview-close-controller.yml', 'cleanup'],
  ]) {
    const jobs = workflow(filename).jobs;
    assert.deepEqual(jobs.comment.concurrency, jobs[storageJob].concurrency);
    assert.equal(jobs.comment.concurrency.queue, 'max');
    assert.equal(jobs.comment.concurrency['cancel-in-progress'], false);
    assert.equal(jobs.comment.permissions['id-token'], undefined);
    assert.equal(jobs.comment.environment, undefined);
  }
});

test('changed-page metadata rejects encoded parent segments and preserves safe encoded names', async (t) => {
  const f = commandFixture(t);
  mkdirSync(join(f.env.RUNNER_TEMP, 'preview-artifact'));
  writeFileSync(
    join(f.env.RUNNER_TEMP, 'preview-artifact/preview-metadata.json'),
    JSON.stringify({
      pages: [
        '/safe/',
        '/caf%C3%A9/',
        '/%2e%2e/%2e%2e/influxdb3/core/',
        '/.%2E/outside/',
        '/%2e./outside/',
        '/%2e%2e%2foutside/',
        '/safe/%2e%2e/outside/',
        '/bad%ZZ/',
      ],
    })
  );
  const outputs = {};
  const script = workflow('pr-preview-publish.yml').jobs.deploy.steps.find(
    (step) => step.id === 'metadata'
  ).with.script;
  await new AsyncFunction('core', 'process', script)(
    {
      setOutput: (key, value) => {
        outputs[key] = value;
      },
      summary: {
        addRaw() {
          return this;
        },
        async write() {},
      },
    },
    { env: f.env }
  );
  assert.deepEqual(JSON.parse(outputs.metadata).pages, [
    '/safe/',
    '/caf%C3%A9/',
  ]);
  const scenario = buildScenario();
  commentApi(scenario);
  await comment(scenario, { ...f.env, PREVIEW_METADATA: outputs.metadata });
  const links = [
    ...scenario.writtenComments[0].body.matchAll(/\]\((https:[^)]+)\)/g),
  ].map((match) => new URL(match[1]));
  assert.ok(links.length >= 3);
  for (const url of links)
    assert.ok(
      url.href.startsWith(
        'https://test2.docs.influxdata.com/pr-preview/pr-123/'
      )
    );
});

test('scheduled cleanup reclaims a deployed preview after retargeting and closure', async (t) => {
  const f = commandFixture(t);
  const scenario = buildScenario();
  assert.deepEqual(await deploy(scenario, f.env), { outcome: 'deployed' });
  scenario.pr.base.ref = 'release';
  await sweepOne(scenario, { ...f.env, DRY_RUN: 'false' });
  assert.equal(f.commands().length, 2);
  scenario.pr.state = 'closed';
  await sweepOne(scenario, { ...f.env, DRY_RUN: 'false' });
  assert.deepEqual(f.commands().slice(2), [
    [
      'aws',
      's3',
      'rm',
      's3://staging.example/pr-preview/pr-123/',
      '--recursive',
    ],
    [
      'aws',
      'cloudfront',
      'create-invalidation',
      '--distribution-id',
      'STAGING',
      '--paths',
      '/pr-preview/pr-123/*',
    ],
  ]);
});

test('failed or unfinished reruns cannot hide an earlier newer successful build', async () => {
  for (const conclusion of ['failure', null, 'success']) {
    const scenario = buildScenario();
    scenario.newerRuns = [
      {
        ...scenario.run,
        id: 9002,
        run_attempt: 3,
        conclusion,
        status: conclusion === null ? 'in_progress' : 'completed',
      },
    ];
    scenario.jobsByAttempt = {
      '9002:1': [
        {
          name: 'preview-build',
          conclusion: 'success',
          completed_at: '2026-12-18T12:06:00Z',
        },
      ],
      '9002:2': [{ name: 'preview-build', conclusion: 'failure' }],
      '9002:3': [
        {
          name: 'preview-build',
          conclusion: conclusion === 'success' ? 'skipped' : conclusion,
        },
      ],
    };
    assert.deepEqual(await admit(scenario), { eligible: 'false' });
  }
});

test('scheduled cleanup also removes closed retargeted preview comments without AWS access', async (t) => {
  const f = commandFixture(t);
  const scenario = buildScenario();
  commentApi(scenario);
  scenario.pr.base.ref = 'release';
  scenario.pr.state = 'closed';
  scenario.comments = [
    {
      id: 1,
      body: '<!-- pr-preview-comment -->',
      user: { login: 'contributor' },
    },
    {
      id: 2,
      body: '<!-- pr-preview-comment -->',
      user: { login: 'github-actions[bot]' },
    },
  ];
  await sweepOne(scenario, { ...f.env, DRY_RUN: 'false' });
  const job = workflow('cleanup-stale-previews.yml').jobs.comment;
  const script = job.steps.find((step) => step.id === 'comment').with.script;
  const run = (dry) =>
    new AsyncFunction('github', 'context', 'process', script)(
      scenario.github,
      scenario.context,
      { env: { ...f.env, DRY_RUN: dry } }
    );
  await run('true');
  assert.deepEqual(scenario.deletedComments, []);
  await run('false');
  assert.deepEqual(scenario.deletedComments, [2]);
  scenario.deletedComments = [];
  scenario.pr.state = 'open';
  await run('false');
  assert.deepEqual(scenario.deletedComments, []);
  assert.equal(job.environment, undefined);
  assert.equal(job.permissions['id-token'], undefined);
  assert.deepEqual(
    job.concurrency,
    workflow('cleanup-stale-previews.yml').jobs.cleanup.concurrency
  );
});

test('comment synchronization does not scan controller history while holding the storage lock', async (t) => {
  const f = commandFixture(t);
  const scenario = buildScenario();
  commentApi(scenario);
  scenario.github.rest.actions.listWorkflowRuns = () => {
    throw new Error('Controller history is forbidden');
  };
  await comment(scenario, f.env);
  assert.equal(scenario.writtenComments.length, 1);
});

test('a failed deployment replaces success with a visible failure and controller logs without AWS access', async (t) => {
  const f = commandFixture(t);
  const scenario = buildScenario();
  commentApi(scenario);
  scenario.comments = [
    {
      id: 1,
      body: '<!-- pr-preview-comment -->',
      user: { login: 'contributor' },
    },
    {
      id: 2,
      body: '<!-- pr-preview-comment --> DEPLOYED',
      user: { login: 'github-actions[bot]' },
    },
  ];
  await comment(scenario, {
    ...f.env,
    STORAGE_OUTCOME: 'skipped',
    DEPLOY_RESULT: 'failure',
  });
  assert.deepEqual(scenario.deletedComments, [2]);
  assert.equal(scenario.writtenComments.length, 1);
  assert.match(scenario.writtenComments[0].body, /FAILED/);
  assert.match(scenario.writtenComments[0].body, /### Deployment error/);
  assert.doesNotMatch(
    scenario.writtenComments[0].body,
    /Build Error|\]\(https:\/\/github.com\/influxdata\/docs-v2\/actions\)/
  );
  assert.match(
    scenario.writtenComments[0].body,
    /https:\/\/github.com\/influxdata\/docs-v2\/actions\/runs\/7000\/attempts\/1/
  );
  assert.doesNotMatch(
    scenario.writtenComments[0].body,
    /DEPLOYED|View preview/
  );
  assert.deepEqual(f.commands(), []);
  assert.match(
    workflow('pr-preview-publish.yml').jobs.comment.if,
    /always\(\)/
  );
});

test('one per-PR lock covers the entire deployment and AWS-free comment workflow', () => {
  const caller = workflow('pr-preview-deploy.yml').jobs.deploy;
  assert.equal(caller.uses, './.github/workflows/pr-preview-publish.yml');
  assert.equal(
    caller.concurrency.group,
    'preview-write-${{ needs.admit.outputs.pr-number }}'
  );
  const pair = workflow('pr-preview-publish.yml');
  assert.equal(pair.jobs.comment.needs, 'deploy');
  assert.equal(pair.jobs.deploy.concurrency, undefined);
  assert.equal(pair.jobs.comment.concurrency, undefined);
  assert.equal(pair.jobs.comment.permissions['id-token'], undefined);
});

test('a stale no-op preserves the last real preview comment without scanning deployment history', async (t) => {
  const f = commandFixture(t);
  const scenario = buildScenario();
  commentApi(scenario);
  scenario.comments = [
    {
      id: 2,
      body: '<!-- pr-preview-comment --> DEPLOYED',
      user: { login: 'github-actions[bot]' },
    },
  ];
  scenario.pr.head.sha = 'b'.repeat(40);
  const outcome = await deploy(scenario, f.env);
  assert.equal(outcome.outcome, 'skipped');
  await comment(scenario, { ...f.env, STORAGE_OUTCOME: outcome.outcome });
  assert.deepEqual(scenario.deletedComments, []);
  assert.deepEqual(scenario.writtenComments, []);
  assert.deepEqual(f.commands(), []);
});

test('a push or draft transition during upload removes the existing success comment after rollback', async (t) => {
  for (const change of [{ head: { sha: 'b'.repeat(40) } }, { draft: true }]) {
    const f = commandFixture(t);
    const scenario = buildScenario();
    commentApi(scenario);
    scenario.comments = [
      {
        id: 2,
        body: '<!-- pr-preview-comment --> DEPLOYED',
        user: { login: 'github-actions[bot]' },
      },
    ];
    let reads = 0;
    scenario.github.rest.pulls.get = async () => ({
      data: ++reads === 1 ? scenario.pr : { ...scenario.pr, ...change },
    });
    const outcome = await deploy(scenario, f.env);
    assert.equal(outcome.outcome, 'removed');
    await comment(scenario, { ...f.env, STORAGE_OUTCOME: outcome.outcome });
    assert.deepEqual(scenario.deletedComments, [2]);
    assert.deepEqual(scenario.writtenComments, []);
  }
});

test('closed comment cleanup still runs when deletion succeeds but invalidation fails', async (t) => {
  const f = commandFixture(t);
  const scenario = buildScenario();
  commentApi(scenario);
  scenario.pr.state = 'closed';
  scenario.comments = [
    {
      id: 2,
      body: '<!-- pr-preview-comment --> DEPLOYED',
      user: { login: 'github-actions[bot]' },
    },
  ];
  await assert.rejects(
    closePreview(scenario, { ...f.env, FAIL_INVALIDATION: 'true' })
  );
  assert.deepEqual(
    f.commands().map((entry) => entry.slice(0, 3)),
    [
      ['aws', 's3', 'rm'],
      ['aws', 'cloudfront', 'create-invalidation'],
    ]
  );
  const closed = workflow('pr-preview-close-controller.yml');
  assert.match(closed.jobs.comment.if, /always\(\)/);
  assert.doesNotMatch(closed.jobs.comment.if, /outputs.removed/);
  await closeComments(scenario, f.env);
  assert.deepEqual(scenario.deletedComments, [2]);
});

test('retrying only an old failed comment job cannot publish or delete comments for a newer deployment', async (t) => {
  const f = commandFixture(t);
  for (const [result, jobs] of [
    ['success', []],
    ['failure', []],
    [
      'success',
      [
        {
          name: 'deploy / preview-storage-pr-123',
          run_attempt: 1,
          status: 'completed',
        },
      ],
    ],
    [
      'failure',
      [
        {
          name: 'deploy / preview-storage-pr-123',
          run_attempt: 1,
          status: 'completed',
        },
      ],
    ],
  ]) {
    const scenario = buildScenario();
    commentApi(scenario);
    scenario.comments = [
      {
        id: 2,
        body: '<!-- pr-preview-comment --> DEPLOYED',
        user: { login: 'github-actions[bot]' },
      },
    ];
    // GitHub reuses the successful dependency when rerunning only failed jobs.
    // The current attempt therefore has no storage job of its own.
    scenario.currentControllerJobs = jobs;
    await comment(scenario, {
      ...f.env,
      GITHUB_RUN_ATTEMPT: '2',
      DEPLOY_RESULT: result,
    });
    assert.deepEqual(scenario.writtenComments, []);
    assert.deepEqual(scenario.deletedComments, []);
  }
});

test('a full rerun can publish after its own storage job completes', async (t) => {
  const f = commandFixture(t);
  const scenario = buildScenario();
  commentApi(scenario);
  scenario.currentControllerJobs[0].run_attempt = 2;
  await comment(scenario, { ...f.env, GITHUB_RUN_ATTEMPT: '2' });
  assert.equal(scenario.writtenComments.length, 1);
});

test('release-targeting PRs retain previews through the trusted controller', async (t) => {
  const scenario = buildScenario();
  scenario.pr.base.ref = 'release/influxdb3.13';
  assert.equal((await admit(scenario)).eligible, 'true');
  const f = commandFixture(t);
  assert.deepEqual(await deploy(scenario, f.env), { outcome: 'deployed' });
});

test('a PR close emits only an unprivileged signal, with cleanup controlled from master', () => {
  const signal = workflow('pr-preview-close.yml');
  assert.deepEqual(signal.on.pull_request.types, ['closed']);
  assert.equal(signal.on.pull_request_target, undefined);
  for (const job of Object.values(signal.jobs)) {
    assert.equal(job.environment, undefined);
    assert.equal(job.permissions['id-token'], 'none');
    assert.doesNotMatch(
      JSON.stringify(job),
      /secrets\.|configure-aws-credentials|checkout@/
    );
  }
  const controller = workflow('pr-preview-close-controller.yml');
  assert.deepEqual(controller.on.workflow_run.workflows, [
    'Remove Closed PR Preview',
  ]);
  assert.match(controller.jobs.admit.if, /refs\/heads\/master/);
});

function closeSignalScenario() {
  const scenario = buildScenario();
  scenario.pr.state = 'closed';
  scenario.run.path = '.github/workflows/pr-preview-close.yml';
  scenario.run.pull_requests = []; // GitHub may omit associations after closure.
  scenario.context.payload.workflow_run = structuredClone(scenario.run);
  scenario.jobs = [{ name: 'close-pr-123', conclusion: 'success' }];
  scenario.github.rest.actions.getWorkflow = async () => ({
    data: { id: 17, path: '.github/workflows/pr-preview-close.yml' },
  });
  return scenario;
}

async function admitCloseSignal(scenario) {
  const outputs = {};
  const script = workflow(
    'pr-preview-close-controller.yml'
  ).jobs.admit.steps.find((step) => step.id === 'admit').with.script;
  await new AsyncFunction('github', 'context', 'core', 'process', script)(
    scenario.github,
    scenario.context,
    {
      setOutput: (name, value) => {
        outputs[name] = value;
      },
    },
    { env: { GITHUB_WORKSPACE: new URL('../..', import.meta.url).pathname } }
  );
  return outputs;
}

test('the default-branch close controller admits a successful signal bound to an API-confirmed closed PR', async () => {
  assert.deepEqual(await admitCloseSignal(closeSignalScenario()), {
    eligible: 'true',
    'pr-number': 123,
  });
});

test('close admission rejects forged, stale, forked, reopened, or unrelated cleanup signals', async () => {
  for (const change of [
    (s) => {
      s.context.eventName = 'pull_request';
    },
    (s) => {
      s.run.event = 'workflow_dispatch';
    },
    (s) => {
      s.run.conclusion = 'failure';
    },
    (s) => {
      s.run.status = 'in_progress';
    },
    (s) => {
      s.run.workflow_id = 99;
    },
    (s) => {
      s.run.path = '.github/workflows/attacker.yml';
    },
    (s) => {
      s.run.repository = { id: 2 };
    },
    (s) => {
      s.run.head_repository = { id: 2 };
    },
    (s) => {
      s.context.payload.workflow_run.run_attempt = 1;
    },
    (s) => {
      s.context.payload.workflow_run.head_sha = 'b'.repeat(40);
    },
    (s) => {
      s.jobs = [{ name: 'close-pr-123/../../other', conclusion: 'success' }];
    },
    (s) => {
      s.jobs.push({ ...s.jobs[0] });
    },
    (s) => {
      s.jobs[0].conclusion = 'failure';
    },
    (s) => {
      s.pr.state = 'open';
    },
    (s) => {
      s.pr.head = { ...s.pr.head, repo: { id: 2 } };
    },
    (s) => {
      s.pr.base = { ...s.pr.base, repo: { id: 2 } };
    },
    (s) => {
      s.pr.head.sha = 'b'.repeat(40);
    },
    (s) => {
      s.jobs[0].name = 'close-pr-124';
    },
    (s) => {
      s.github.rest.pulls.get = async () => {
        throw Object.assign(new Error('Not a PR'), { status: 404 });
      };
    },
  ]) {
    const scenario = closeSignalScenario();
    change(scenario);
    assert.deepEqual(
      await admitCloseSignal(scenario),
      { eligible: 'false' },
      change.toString()
    );
  }
});

test('close admission supports release targets and API-confirmed merge commits', async () => {
  const scenario = closeSignalScenario();
  scenario.pr.base.ref = 'release/influxdb3.13';
  scenario.pr.merged = true;
  scenario.pr.merge_commit_sha = 'b'.repeat(40);
  scenario.run.head_sha = scenario.pr.merge_commit_sha;
  scenario.context.payload.workflow_run.head_sha = scenario.run.head_sha;
  assert.equal((await admitCloseSignal(scenario)).eligible, 'true');
});
