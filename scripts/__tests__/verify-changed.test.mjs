import assert from 'assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import test from 'node:test';
import { classify, parseArgs, plan, runCommand } from '../verify-changed.mjs';

test('validates explicit paths and staged selection', () => {
  assert.deepEqual(parseArgs(['--run', 'content/a.md']), {
    paths: ['content/a.md'],
    run: true,
    staged: false,
  });
  assert.deepEqual(parseArgs(['--staged']), {
    paths: [],
    run: false,
    staged: true,
  });
  assert.throws(() => parseArgs([]), /Provide one/);
  assert.throws(() => parseArgs(['--staged', 'content/a.md']), /not both/);
});
test('classifies supported and deferred paths', () => {
  const result = classify(['content/a.md', 'AGENTS.md', 'assets/js/app.ts']);
  assert.deepEqual(result.content, ['content/a.md']);
  assert.deepEqual(result.agent, ['AGENTS.md']);
  assert.deepEqual(result.render, ['assets/js/app.ts']);
});
test('discovers shared consumers and plans checks', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-changed-'));
  fs.mkdirSync(path.join(root, 'content', 'shared'), { recursive: true });
  fs.mkdirSync(path.join(root, 'content', 'influxdb3', 'core'), {
    recursive: true,
  });
  fs.writeFileSync(path.join(root, 'content/shared/page.md'), 'Body\n');
  fs.writeFileSync(
    path.join(root, 'content/influxdb3/core/page.md'),
    '---\nsource: /shared/page.md\n---\n'
  );
  const result = plan(['content/shared/page.md'], root);
  assert.deepEqual(result.consumers, ['content/influxdb3/core/page.md']);
  assert.deepEqual(result.commands.slice(1), [
    ['link-checker', ['map', 'content/shared/page.md']],
    ['link-checker', ['map', 'content/influxdb3/core/page.md']],
  ]);
});
test('keeps a failure log and deletes successful logs', () => {
  const output = { error: () => {}, log: () => {} };
  const failed = runCommand('node', ['-e', ''], {
    output,
    spawn: () => ({ status: 1, stdout: '', stderr: 'failure\n' }),
  });
  assert.equal(failed.ok, false);
  assert.equal(fs.existsSync(failed.log), true);
  fs.unlinkSync(failed.log);
  assert.deepEqual(
    runCommand('node', ['-e', ''], {
      output,
      spawn: () => ({ status: 0, stdout: 'ok', stderr: '' }),
    }),
    { ok: true }
  );
});

import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

function workspace(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'changed-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd: root });
  git('init', '-q');
  const put = (name, body = '') => {
    const file = path.join(root, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, body, { mode: 0o755 });
  };
  const run = (...args) => {
    const result = spawnSync(
      process.execPath,
      [
        fileURLToPath(new URL('../verify-changed.mjs', import.meta.url)),
        ...args,
      ],
      {
        cwd: root,
        encoding: 'utf8',
        env: { ...process.env, PATH: root + path.delimiter + process.env.PATH },
      }
    );
    return { status: result.status, text: result.stdout + result.stderr };
  };
  return { git, put, run, root };
}

test('an unsupported file is listed last and exits 2 only when executing', (t) => {
  const { put, run } = workspace(t);
  put('README.md');
  const result = run('--run', 'README.md');
  assert.equal(result.status, 2);
  assert.match(result.text.trim(), /Unchecked: README.md$/);
  const preview = run('README.md');
  assert.equal(preview.status, 0);
  assert.match(preview.text, /Plan/);
});

test('rejects a nonexistent explicit path even when planning', (t) => {
  const { run } = workspace(t);
  const result = run('content/typo.md');
  assert.equal(result.status, 1);
  assert.match(result.text, /does not exist.*content\/typo/);
});

test('includes staged deletions and warns about unstaged edits', (t) => {
  const { git, put, run, root } = workspace(t);
  put('content/gone.md');
  git('add', '.');
  git(
    '-c',
    'user.name=Fixture',
    '-c',
    'user.email=test@example.org',
    'commit',
    '-qm',
    'initial'
  );
  fs.unlinkSync(path.join(root, 'content/gone.md'));
  git('add', '-u');
  assert.equal(run('--run', '--staged').status, 2);
  assert.equal(run('--run', 'content/gone.md').status, 2);
  put('AGENTS.md');
  git('add', '.');
  put('AGENTS.md', 'changed');
  const result = run('--staged');
  assert.match(result.text, /unstaged.*AGENTS.md/);
  assert.match(result.text, /Unchecked: content\/gone.md/);
});

test('agent Markdown is validated without regenerating adapters', () => {
  const result = plan(['content/AGENTS.md']);
  assert.deepEqual(result.agent, ['content/AGENTS.md']);
  assert.deepEqual(result.commands, [
    ['yarn', ['validate:agent-instructions']],
  ]);
});

test('validation detects dirty adapter drift without rewriting work', (t) => {
  const { root, run, put, git } = workspace(t);
  for (const item of [
    '.agents',
    '.claude/rules',
    '.github/instructions',
    'data/products.yml',
    'AGENTS.md',
    'PLATFORM_REFERENCE.md',
    ...['api-docs', 'assets', 'content', 'layouts'].map(
      (x) => x + '/AGENTS.md'
    ),
  ]) {
    fs.cpSync(item, path.join(root, item), { recursive: true });
  }
  fs.symlinkSync('../.agents/skills', path.join(root, '.claude/skills'));
  git('add', '.');
  put('content/AGENTS.md', 'local edits');
  put(
    'yarn',
    '#!/bin/sh\nexec node "' +
      path.resolve('helper-scripts/validate-agent-instructions.js') +
      '"\n'
  );
  const result = run('--run', 'content/AGENTS.md');
  assert.equal(result.status, 1, result.text);
  assert.match(result.text, /out of date/);
  assert.equal(
    fs.readFileSync(path.join(root, 'content/AGENTS.md'), 'utf8'),
    'local edits'
  );
});

test('shared consumer lookup decodes escaped YAML source paths', (t) => {
  const { root, put } = workspace(t);
  put('content/core/a.md', '---\nsource: "/shared/r\\u0069ver.md"\n---\n');
  assert.deepEqual(plan(['content/shared/river.md'], root).consumers, [
    'content/core/a.md',
  ]);
});

test('a failed mapper takes priority over unchecked files', (t) => {
  const { put, run } = workspace(t);
  put('content/a.md', 'Hello');
  put('README.md');
  put('yarn', '#!/bin/sh\nexit 0');
  put(
    'link-checker',
    '#!/bin/sh\nif [ "$1" = map ]; then exit 3; fi\necho checked > checked'
  );
  const result = run('--run', 'content/a.md', 'README.md');
  assert.equal(result.status, 1, result.text);
  assert.match(result.text, /FAIL link-checker map/);
  assert.match(result.text.trim(), /Unchecked: README.md$/);
});

test('a page without a mapping stays unchecked even when another maps', (t) => {
  const { put, run } = workspace(t);
  put('content/a.md');
  put('content/b.md');
  put('yarn', '#!/bin/sh\nexit 0');
  put(
    'link-checker',
    '#!/bin/sh\ncase "$1 $2" in "map content/a.md") echo public/a.html;; "map content/b.md"|"check public/a.html") exit 0;; *) exit 1;; esac'
  );
  const result = run('--run', 'content/a.md', 'content/b.md');
  assert.equal(result.status, 2, result.text);
  assert.match(result.text, /PASS link-checker check public\/a.html/);
  assert.match(result.text.trim(), /Unchecked: content\/b.md$/);
});

test('routes layout and asset changes through a build before scanning', (t) => {
  const { put, run, root } = workspace(t);
  put('layouts/demo.html');
  put('assets/demo.js');
  put('yarn', '#!/bin/sh\necho "$*" >> commands');
  const result = run('--run', 'layouts/demo.html', 'assets/demo.js');
  assert.equal(result.status, 0, result.text);
  assert.equal(
    fs.readFileSync(path.join(root, 'commands'), 'utf8'),
    'hugo --quiet\ntest:render-artifacts\n'
  );
});

test('script edits run the unit job once', () => {
  assert.deepEqual(
    plan(['scripts/build.js', '.github/scripts/check.js']).commands,
    [['yarn', ['test:unit']]]
  );
});

test('the converter requires a source build and cargo tests before JS tests', () => {
  const result = plan(['scripts/rust-markdown-converter/src/lib.rs']);
  assert.deepEqual(result.commands, [
    [
      'env',
      [
        'RUST_MARKDOWN_CONVERTER_SOURCE=true',
        'node',
        'scripts/build-rust-converter.js',
      ],
    ],
    [
      'cargo',
      [
        'test',
        '--locked',
        '--manifest-path',
        'scripts/rust-markdown-converter/Cargo.toml',
      ],
    ],
    ['yarn', ['test:unit']],
  ]);
});
