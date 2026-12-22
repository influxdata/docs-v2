import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { generatePreviewComment } from './preview-comment.js';

// Entrypoints invoked only from the trusted default-branch workflows.
export async function admitBuild(github, context, requestedRunId) {
  if (!['workflow_run', 'workflow_dispatch'].includes(context.eventName))
    return null;
  if (
    context.eventName === 'workflow_dispatch' &&
    String(Number(requestedRunId)) !== requestedRunId
  )
    return null;
  const runId =
    context.eventName === 'workflow_run'
      ? context.payload.workflow_run.id
      : Number(requestedRunId);
  if (!Number.isSafeInteger(runId) || runId < 1) return null;
  const { data: run } = await github.rest.actions.getWorkflowRun({
    ...context.repo,
    run_id: runId,
  });
  const { data: repository } = await github.rest.repos.get(context.repo);
  const { data: workflow } = await github.rest.actions.getWorkflow({
    ...context.repo,
    workflow_id: 'pr-preview.yml',
  });
  if (
    repository.full_name !== 'influxdata/docs-v2' ||
    repository.default_branch !== 'master' ||
    run.id !== runId ||
    run.repository?.id !== repository.id ||
    run.head_repository?.id !== repository.id ||
    run.event !== 'pull_request' ||
    run.status !== 'completed' ||
    run.conclusion !== 'success' ||
    run.workflow_id !== workflow.id ||
    run.path !== '.github/workflows/pr-preview.yml' ||
    workflow.path !== '.github/workflows/pr-preview.yml' ||
    !Number.isSafeInteger(run.run_attempt) ||
    run.run_attempt < 1 ||
    !/^[a-f0-9]{40}$/.test(run.head_sha)
  )
    return null;
  if (
    context.eventName === 'workflow_run' &&
    (context.payload.workflow_run.run_attempt !== run.run_attempt ||
      context.payload.workflow_run.head_sha !== run.head_sha)
  )
    return null;
  if (
    run.pull_requests?.length !== 1 ||
    !Number.isSafeInteger(run.pull_requests[0].number) ||
    run.pull_requests[0].number < 1
  )
    return null;
  const { data: pr } = await github.rest.pulls.get({
    ...context.repo,
    pull_number: run.pull_requests[0].number,
  });
  if (
    pr.number !== run.pull_requests[0].number ||
    pr.state !== 'open' ||
    pr.draft !== false ||
    pr.head?.sha !== run.head_sha ||
    pr.head?.repo?.id !== repository.id ||
    pr.base?.repo?.id !== repository.id ||
    pr.base?.ref !== 'master'
  )
    return null;
  const runs = await github.paginate(github.rest.actions.listWorkflowRuns, {
    ...context.repo,
    workflow_id: workflow.id,
    event: 'pull_request',
    branch: pr.head.ref,
    head_sha: run.head_sha,
    per_page: 100,
  });
  const artifacts = await github.paginate(
    github.rest.actions.listWorkflowRunArtifacts,
    { ...context.repo, run_id: runId, per_page: 100 }
  );
  const jobs = await github.paginate(
    github.rest.actions.listJobsForWorkflowRunAttempt,
    {
      ...context.repo,
      run_id: runId,
      attempt_number: run.run_attempt,
      per_page: 100,
    }
  );
  const builds = jobs.filter(
    (job) => job.name === 'preview-build' && job.conclusion === 'success'
  );
  if (builds.length !== 1) return null;
  const matches = artifacts.filter(
    (artifact) => artifact.name === `pr-preview-${pr.number}-${run.run_attempt}`
  );
  if (matches.length !== 1) return null;
  const artifact = matches[0];
  const created = Date.parse(artifact.created_at);
  const started = Date.parse(builds[0].started_at);
  const completed = Date.parse(builds[0].completed_at);
  if (
    !Number.isSafeInteger(artifact.id) ||
    artifact.id < 1 ||
    artifact.expired !== false ||
    !Number.isSafeInteger(artifact.size_in_bytes) ||
    artifact.size_in_bytes < 1 ||
    artifact.size_in_bytes > 5 * 1024 ** 3 ||
    artifact.workflow_run?.id !== run.id ||
    artifact.workflow_run?.repository_id !== repository.id ||
    artifact.workflow_run?.head_repository_id !== repository.id ||
    artifact.workflow_run?.head_sha !== run.head_sha ||
    !Number.isFinite(created) ||
    !Number.isFinite(started) ||
    !Number.isFinite(completed) ||
    created < started ||
    created > completed
  )
    return null;
  // Run IDs survive reruns. Compare successful build attempts, not workflow IDs
  // or title-only runs that never produced a preview.
  for (const other of runs) {
    if (
      other.id === run.id ||
      other.head_sha !== run.head_sha ||
      other.head_repository?.id !== repository.id ||
      !other.pull_requests?.some((entry) => entry.number === pr.number)
    )
      continue;
    if (!Number.isSafeInteger(other.run_attempt) || other.run_attempt < 1)
      return null;
    // The latest rerun may fail or still be running; prior successes still count.
    for (let attempt = other.run_attempt; attempt >= 1; attempt--) {
      const otherJobs = await github.paginate(
        github.rest.actions.listJobsForWorkflowRunAttempt,
        {
          ...context.repo,
          run_id: other.id,
          attempt_number: attempt,
          per_page: 100,
        }
      );
      for (const job of otherJobs) {
        if (job.name !== 'preview-build' || job.conclusion !== 'success')
          continue;
        const otherCompleted = Date.parse(job.completed_at);
        if (
          !Number.isFinite(otherCompleted) ||
          otherCompleted > completed ||
          (otherCompleted === completed && other.id > run.id)
        )
          return null;
      }
    }
  }
  return {
    'pr-number': pr.number,
    'head-sha': run.head_sha,
    'run-id': run.id,
    'run-attempt': run.run_attempt,
    'artifact-id': artifact.id,
  };
}

function invalidatePreview(env) {
  execFileSync(
    'aws',
    [
      'cloudfront',
      'create-invalidation',
      '--distribution-id',
      env.CF_DISTRIBUTION_ID,
      '--paths',
      `/pr-preview/pr-${env.PR_NUMBER}/*`,
    ],
    { env, stdio: 'inherit' }
  );
}

function removePreviewFiles(env) {
  execFileSync(
    'aws',
    [
      's3',
      'rm',
      `s3://${env.STAGING_BUCKET}/pr-preview/pr-${env.PR_NUMBER}/`,
      '--recursive',
    ],
    { env, stdio: 'inherit' }
  );
  invalidatePreview(env);
}

export async function deployPreview(github, context, env) {
  const admitted = await admitBuild(github, context, env.BUILD_RUN_ID);
  if (!admitted) {
    // Honor closure even when a queued deployment is now ineligible.
    await cleanupPreview(github, context, env);
    return false;
  }
  if (
    String(admitted['pr-number']) !== env.PR_NUMBER ||
    admitted['head-sha'] !== env.HEAD_SHA ||
    String(admitted['run-id']) !== env.BUILD_RUN_ID ||
    String(admitted['run-attempt']) !== env.BUILD_RUN_ATTEMPT ||
    String(admitted['artifact-id']) !== env.ARTIFACT_ID
  )
    return false;
  try {
    execFileSync(
      join(env.RUNNER_TEMP, 's3deploy/s3deploy'),
      [
        `-source=${env.RUNNER_TEMP}/preview-artifact/public/`,
        `-config=${env.GITHUB_WORKSPACE}/.s3deploy.yml`,
        `-bucket=${env.STAGING_BUCKET}`,
        `-region=${env.AWS_REGION}`,
        '-path',
        `pr-preview/pr-${env.PR_NUMBER}`,
        '-max-delete',
        '50000',
        '-v',
      ],
      { env, stdio: 'inherit' }
    );
    const { data: current } = await github.rest.pulls.get({
      ...context.repo,
      pull_number: admitted['pr-number'],
    });
    if (
      current.state !== 'open' ||
      current.draft !== false ||
      current.head?.sha !== env.HEAD_SHA
    ) {
      removePreviewFiles(env);
      return false;
    }
    invalidatePreview(env);
    return true;
  } catch (error) {
    // Even a partial upload must not outlive a failed or unverifiable deployment.
    removePreviewFiles(env);
    throw error;
  }
}

export function readPreviewMetadata(env) {
  let input;
  try {
    const contents = readFileSync(
      join(env.RUNNER_TEMP, 'preview-artifact/preview-metadata.json'),
      'utf8'
    );
    if (Buffer.byteLength(contents) > 65536)
      throw new Error('Oversized metadata');
    input = JSON.parse(contents);
  } catch {
    return { metadata: { pages: [] }, transferSeconds: null };
  }
  const pages = Array.isArray(input?.pages)
    ? input.pages
        .filter(
          (page) =>
            typeof page === 'string' &&
            page.length > 0 &&
            page.length < 1000 &&
            [...page].every((character) =>
              /[a-zA-Z0-9_./%~-]/.test(character)
            ) &&
            !page.startsWith('//') &&
            !page.split('/').includes('..')
        )
        .filter((page) => {
          try {
            // Browsers normalize percent-encoded dot segments when resolving links.
            return !decodeURIComponent(page).split(/[\\/]/).includes('..');
          } catch {
            return false;
          }
        })
        .slice(0, 20)
    : [];
  const metadata = { pages };
  if (
    typeof input?.buildTime === 'string' &&
    /^[0-9]{1,6}s$/.exec(input.buildTime)?.[0] === input.buildTime
  )
    metadata.buildTime = input.buildTime;
  const started = input?.transferStartedAt;
  if (!Number.isSafeInteger(started) || started <= 0) {
    return { metadata, transferSeconds: null };
  }
  const elapsed = Date.now() - started;
  return {
    metadata,
    transferSeconds:
      Number.isSafeInteger(started) &&
      started > 0 &&
      elapsed >= 0 &&
      elapsed < 7 * 86400000
        ? Math.floor(elapsed / 1000)
        : null,
  };
}

async function latestPreviewDeployment(github, context, env) {
  const runId = Number(env.GITHUB_RUN_ID);
  const attempt = Number(env.GITHUB_RUN_ATTEMPT);
  const number = Number(env.PR_NUMBER);
  if (
    ![runId, attempt, number].every(
      (value) => Number.isSafeInteger(value) && value > 0
    )
  )
    return null;
  const name = `preview-deploy-pr-${number}`;
  const jobs = await github.paginate(
    github.rest.actions.listJobsForWorkflowRunAttempt,
    { ...context.repo, run_id: runId, attempt_number: attempt, per_page: 100 }
  );
  const own = jobs.filter((job) => job.name === name);
  if (own.length !== 1 || !Number.isFinite(Date.parse(own[0].completed_at)))
    return null;
  const current = own[0];
  const runs = await github.paginate(github.rest.actions.listWorkflowRuns, {
    ...context.repo,
    workflow_id: 'pr-preview-deploy.yml',
    per_page: 100,
  });
  for (const run of runs) {
    if (!Number.isSafeInteger(run.run_attempt) || run.run_attempt < 1)
      return null;
    for (let previous = run.run_attempt; previous >= 1; previous--) {
      if (run.id === runId && previous === attempt) continue;
      const others = await github.paginate(
        github.rest.actions.listJobsForWorkflowRunAttempt,
        {
          ...context.repo,
          run_id: run.id,
          attempt_number: previous,
          per_page: 100,
        }
      );
      if (
        others.some(
          (job) =>
            job.name === name &&
            job.completed_at &&
            (Date.parse(job.completed_at) > Date.parse(current.completed_at) ||
              (job.completed_at === current.completed_at &&
                job.id > current.id))
        )
      )
        return null;
    }
  }
  return current.conclusion;
}

export async function synchronizePreviewComment(github, context, env) {
  // The comment job holds the same per-PR lock as storage jobs. Check the
  // persisted deployment job, since a head SHA cannot distinguish redeploys.
  const conclusion = await latestPreviewDeployment(github, context, env);
  if (conclusion === 'success') {
    if (env.DEPLOYED === 'true')
      await publishPreviewComment(github, context, env);
    else await removeClosedPreviewComments(github, context, env);
  } else if (['failure', 'cancelled', 'timed_out'].includes(conclusion)) {
    await deletePreviewComments(github, context, Number(env.PR_NUMBER));
  }
}

async function publishPreviewComment(github, context, env) {
  const number = Number(env.PR_NUMBER);
  if (
    !Number.isSafeInteger(number) ||
    number < 1 ||
    String(number) !== env.PR_NUMBER
  )
    throw new Error('Invalid PR number');
  const { data: pr } = await github.rest.pulls.get({
    ...context.repo,
    pull_number: number,
  });
  if (
    pr.state !== 'open' ||
    pr.draft !== false ||
    pr.head?.sha !== env.HEAD_SHA
  )
    return;
  const metadata = JSON.parse(env.PREVIEW_METADATA || '{}');
  const body = generatePreviewComment({
    ...metadata,
    status: 'success',
    previewUrl: `https://test2.docs.influxdata.com/pr-preview/pr-${number}/`,
  });
  const comments = await github.paginate(github.rest.issues.listComments, {
    ...context.repo,
    issue_number: number,
    per_page: 100,
  });
  const existing = comments.find(
    (entry) =>
      entry.user?.login === 'github-actions[bot]' &&
      entry.body?.includes('<!-- pr-preview-comment -->')
  );
  let commentId = existing?.id;
  if (existing)
    await github.rest.issues.updateComment({
      ...context.repo,
      comment_id: existing.id,
      body,
    });
  else {
    const { data: created } = await github.rest.issues.createComment({
      ...context.repo,
      issue_number: number,
      body,
    });
    commentId = created.id;
  }
  const { data: current } = await github.rest.pulls.get({
    ...context.repo,
    pull_number: number,
  });
  if (current.state !== 'open' || current.head?.sha !== env.HEAD_SHA) {
    await github.rest.issues.deleteComment({
      ...context.repo,
      comment_id: commentId,
    });
  }
}

export async function cleanupPreview(github, context, env) {
  const number = Number(env.PR_NUMBER);
  if (
    !Number.isSafeInteger(number) ||
    number < 1 ||
    String(number) !== env.PR_NUMBER
  )
    return false;
  const { data: pr } = await github.rest.pulls.get({
    ...context.repo,
    pull_number: Number(env.PR_NUMBER),
  });
  if (
    pr.number !== number ||
    pr.state !== 'closed' ||
    pr.head?.repo?.full_name !== 'influxdata/docs-v2' ||
    pr.base?.repo?.full_name !== 'influxdata/docs-v2'
  )
    return false;
  // The PR may have been retargeted after its master preview was deployed.
  if (env.DRY_RUN === 'true') return false;
  removePreviewFiles(env);
  return true;
}

export async function planPreviewCleanup(github, context, env) {
  const open = await github.paginate(github.rest.pulls.list, {
    ...context.repo,
    state: 'open',
    per_page: 100,
  });
  const openNumbers = new Set(open.map((pr) => pr.number));
  const listing = JSON.parse(
    execFileSync(
      'aws',
      [
        's3api',
        'list-objects-v2',
        '--bucket',
        env.STAGING_BUCKET,
        '--prefix',
        'pr-preview/',
        '--delimiter',
        '/',
        '--output',
        'json',
      ],
      { env, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }
    )
  );
  const numbers = new Set();
  for (const { Prefix: prefix } of listing.CommonPrefixes || []) {
    const number = Number(prefix?.split('/')[1]?.replace(/^pr-/, ''));
    if (
      !Number.isSafeInteger(number) ||
      number < 1 ||
      prefix !== `pr-preview/pr-${number}/` ||
      openNumbers.has(number)
    )
      continue;
    numbers.add(number);
  }
  // GitHub matrix jobs are limited to 256; do not silently omit candidates.
  if (numbers.size > 256)
    throw new Error(
      'More than 256 stale previews; split cleanup into reviewed batches before running'
    );
  return [...numbers];
}

export async function removeClosedPreviewComments(github, context, env) {
  const number = Number(env.PR_NUMBER);
  if (
    !Number.isSafeInteger(number) ||
    number < 1 ||
    String(number) !== env.PR_NUMBER
  )
    throw new Error('Invalid PR number');
  const { data: pr } = await github.rest.pulls.get({
    ...context.repo,
    pull_number: number,
  });
  if (pr.state !== 'closed') return;
  await deletePreviewComments(github, context, number);
}

async function deletePreviewComments(github, context, number) {
  const comments = await github.paginate(github.rest.issues.listComments, {
    ...context.repo,
    issue_number: number,
    per_page: 100,
  });
  for (const entry of comments) {
    if (
      entry.user?.login === 'github-actions[bot]' &&
      entry.body?.includes('<!-- pr-preview-comment -->')
    ) {
      await github.rest.issues.deleteComment({
        ...context.repo,
        comment_id: entry.id,
      });
    }
  }
}
