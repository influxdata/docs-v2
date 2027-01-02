import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
  rmSync,
  unlinkSync,
} from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import yaml from 'js-yaml';

const workflow = yaml.load(
  readFileSync(
    new URL('../workflows/pr-link-check.yml', import.meta.url),
    'utf8'
  )
);
const linkCheck = workflow.jobs['link-check'];
// GitHub sets pipefail only if the workflow names the shell.
const shellFlags =
  linkCheck.defaults?.run?.shell === 'bash' ? ['-eo', 'pipefail'] : ['-e'];

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'docs-links-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const put = (name, text) =>
    writeFileSync(join(cwd, name), text, { mode: 0o755 });
  const git = (...args) =>
    execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  const run = (id, env = {}) => {
    const script = linkCheck.steps.find((step) => step.id === id).run;
    const expanded = script.replace(
      /\$\{\{\s*([^}]*?)\s*\}\}/g,
      (_, key) =>
        ({
          'github.event_name': 'pull_request',
          'github.event.pull_request.base.sha': env.BASE_SHA,
          'github.event.pull_request.head.sha': env.HEAD_SHA,
          'steps.detect.outputs.changed-content': env.FILES,
          'steps.mapping.outputs.public-files': 'public/a.html',
        })[key] ?? ''
    );
    return spawnSync('bash', [...shellFlags, '-c', expanded], {
      cwd,
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: cwd + ':' + process.env.PATH,
        GITHUB_OUTPUT: join(cwd, 'output'),
        ...env,
      },
    });
  };
  return { cwd, put, git, run };
}

test('PR selection covers files beyond the first 30 and excludes deletions', (t) => {
  const { cwd, put, git, run } = fixture(t);
  git('init', '-q');
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'test@example.org');
  execFileSync('mkdir', ['content'], { cwd });
  put('content/deleted.md', 'old');
  git('add', 'content');
  git('commit', '-qm', 'base');
  const base = git('rev-parse', 'HEAD');
  unlinkSync(join(cwd, 'content/deleted.md'));
  const pages = Array.from(
    { length: 32 },
    (_, i) => 'content/page-' + String(i).padStart(2, '0') + '.md'
  );
  for (const file of pages) put(file, 'body');
  git('add', 'content');
  git('commit', '-qm', 'head');
  put(
    'curl',
    "#!/bin/sh\necho '" +
      JSON.stringify(pages.slice(0, 30).map((filename) => ({ filename }))) +
      "'\n"
  );
  const result = run('detect', {
    BASE_SHA: base,
    HEAD_SHA: git('rev-parse', 'HEAD'),
  });
  assert.equal(result.status, 0, result.stderr);
  const selected = readFileSync(join(cwd, 'all_changed_files.txt'), 'utf8')
    .trim()
    .split('\n');
  assert.deepEqual(selected, pages);
});

test('mapping fails when one published page has no output', (t) => {
  const { put, run } = fixture(t);
  put(
    'npx',
    '#!/bin/sh\nprintf "path,title\\ncontent/a.md,A\\ncontent/b.md,B\\n"'
  );
  put('changed-files.txt', 'content/a.md\ncontent/b.md\n');
  put(
    'link-checker',
    '#!/bin/sh\ncase "$*" in *a.md*) echo public/a.html;; esac\n'
  );
  const result = run('mapping');
  assert.equal(result.status, 1, result.stdout);
  assert.match(result.stderr + result.stdout, /content\/b.md/);
});

test('a checker that produces no report fails even on exit zero', (t) => {
  const { put, run } = fixture(t);
  put('public-files.txt', 'public/a.html\n');
  put('link-checker', '#!/bin/sh\nexit 0\n');
  const result = run('link-check');
  assert.notEqual(result.status, 0);
});

test('unfinished checks and broken links fail, and a clean check passes', (t) => {
  const { cwd, put, run } = fixture(t);
  const repo = join(import.meta.dirname, '../..');
  cpSync(import.meta.dirname, join(cwd, '.github/scripts'), {
    recursive: true,
  });
  symlinkSync(join(repo, 'node_modules'), join(cwd, 'node_modules'));
  const report = (COMPLETE, errors = []) => {
    put('link-check-results.json', JSON.stringify({ errors, warnings: [] }));
    return run('report', {
      COMPLETE,
      GITHUB_STEP_SUMMARY: join(cwd, 'summary'),
    });
  };
  const unfinished = report('false');
  assert.notEqual(unfinished.status, 0);
  assert.match(unfinished.stdout, /didn't finish/);
  assert.equal(report('true').status, 0);
  const broken = { url: '#old', error: 'Fragment not found: #old', file: 'a' };
  assert.notEqual(report('true', [broken]).status, 0);
});

test('required workflows report even on README-only PRs and merge groups', () => {
  for (const name of [
    'pr-unit',
    'pr-render-check',
    'pr-link-check',
    'pr-ai-artifacts-check',
  ]) {
    const { on } = yaml.load(
      readFileSync(
        new URL('../workflows/' + name + '.yml', import.meta.url),
        'utf8'
      )
    );
    assert.ok('pull_request' in on && !on.pull_request?.paths, name);
    assert.ok('merge_group' in on, name);
  }
});

test('the Chromium job can run on merge groups and includes every Playwright spec', () => {
  const { jobs } = yaml.load(
    readFileSync(
      new URL('../workflows/pr-render-check.yml', import.meta.url),
      'utf8'
    )
  );
  const job = jobs['playwright-render'];
  assert.ok(!job.if, 'job-level PR filter excludes merge groups');
  const commands = job.steps.map((step) => step.run?.trim());
  const build = commands.indexOf('yarn build:test-site');
  assert.ok(build > -1);
  assert.ok(commands.indexOf('yarn test:e2e') > build);
});

test('the hook builds a site and runs the shortcode examples', () => {
  const scripts = JSON.parse(readFileSync('package.json', 'utf8')).scripts;
  const hook = yaml.load(readFileSync('lefthook.yml', 'utf8'))['pre-push']
    .commands['e2e-shortcode-examples'];
  for (const name of ['test:render-regression', 'test:shortcode-examples']) {
    assert.match(scripts[name], /^playwright test render-regression\b/);
  }
  assert.match(
    hook.run,
    /yarn build:test-site --skip-markdown && yarn test:shortcode-examples/
  );
});

test('unit checks install locked dependencies without provisioning Hugo', () => {
  const { jobs } = yaml.load(
    readFileSync(new URL('../workflows/pr-unit.yml', import.meta.url), 'utf8')
  );
  const steps = jobs.unit.steps;
  assert.ok(
    !steps.some((step) => step.uses === './.github/actions/setup-docs-env')
  );
  const install = steps.find((step) => step.run?.startsWith('yarn install'));
  assert.match(install.run, /--frozen-lockfile/);
  assert.equal(String(install.env.HUGO_SKIP_DOWNLOAD), '1');
  assert.ok(steps.some((step) => step.run === 'yarn test:unit'));
});

test('Playwright serves its own built site by default', () => {
  const config = readFileSync('playwright.config.ts', 'utf8');
  assert.match(config, /command: 'node playwright\/support\/serve-site.mjs'/);
  assert.match(config, /reuseExistingServer: false/);
});

test('Chromium runs for toolchain changes and skips unrelated prose', (t) => {
  const { jobs } = yaml.load(
    readFileSync(
      new URL('../workflows/pr-render-check.yml', import.meta.url),
      'utf8'
    )
  );
  const detect = jobs['playwright-render'].steps.find(
    (step) => step.id === 'detect'
  );
  const { cwd, put } = fixture(t);
  put('git', '#!/bin/sh\nprintf "%s\\n" "$CHANGED"\n');
  for (const file of [
    'yarn.lock',
    'package.json',
    '.nvmrc',
    '.github/actions/setup-docs-env/action.yml',
    'README.md',
  ]) {
    const output = join(cwd, 'result');
    writeFileSync(output, '');
    execFileSync(
      'bash',
      ['-eo', 'pipefail', '-c', detect.run.replace(/\$\{\{.*?\}\}/g, 'ref')],
      {
        cwd,
        env: {
          ...process.env,
          PATH: cwd + ':' + process.env.PATH,
          CHANGED: file,
          GITHUB_OUTPUT: output,
        },
      }
    );
    assert.equal(
      readFileSync(output, 'utf8').trim(),
      'should-run=' + (file !== 'README.md'),
      file
    );
  }
});
