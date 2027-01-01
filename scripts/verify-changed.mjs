#!/usr/bin/env node

import fs from 'fs';
import os from 'os';
import path from 'path';
import process from 'process';
import { execFileSync, spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { isAgentFile } from '../.github/scripts/site-change-scope.mjs';

import { findPagesReferencingSharedContent } from './lib/content-utils.js';

const ROOT = process.cwd();
const CONTENT = /^content\/.+\.md$/;
const SHARED = /^content\/shared\/.+\.md$/;

export function parseArgs(args) {
  let run = false;
  let staged = false;
  const paths = [];
  for (const arg of args) {
    if (arg === '--run') run = true;
    else if (arg === '--staged') staged = true;
    else if (arg.startsWith('--')) throw new Error(`Unknown option: ${arg}`);
    else paths.push(normalize(arg));
  }
  if (staged && paths.length)
    throw new Error('Use paths or --staged, not both.');
  if (!staged && !paths.length)
    throw new Error('Provide one or more paths, or use --staged.');
  return { paths, run, staged };
}

export function normalize(value) {
  return value.replace(/^\.\//, '').split(path.sep).join('/');
}

function diffPaths(root, ...args) {
  return execFileSync(
    'git',
    ['diff', '--name-only', '--no-renames', '-z', ...args],
    { cwd: root, encoding: 'utf8' }
  )
    .split('\0')
    .filter(Boolean);
}

export function stagedPaths(root = ROOT) {
  return diffPaths(root, '--cached');
}

export function sharedConsumers(sharedPath, root = ROOT) {
  return findPagesReferencingSharedContent(sharedPath, {
    searchRoot: path.join(root, 'content'),
  })
    .map((file) => normalize(path.relative(root, file)))
    .sort();
}

export function classify(paths, root = ROOT) {
  const content = paths.filter(
    (file) => !isAgentFile(file) && CONTENT.test(file)
  );
  const shared = content.filter((file) => SHARED.test(file));
  const agent = paths.filter((file) => isAgentFile(file));
  const render = paths.filter(
    (file) => !isAgentFile(file) && /^(layouts|assets)\//.test(file)
  );
  const scripts = paths.filter(
    (file) =>
      !isAgentFile(file) &&
      /^(scripts|helper-scripts|\.github\/scripts)\//.test(file)
  );
  const unsupported = paths.filter(
    (file) =>
      !CONTENT.test(file) &&
      !isAgentFile(file) &&
      !render.includes(file) &&
      !scripts.includes(file)
  );
  const consumers = sharedConsumers(shared, root);
  return { agent, content, consumers, shared, render, scripts, unsupported };
}

export function plan(paths, root = ROOT) {
  const groups = classify(paths, root);
  const commands = [];
  const converter = groups.scripts.filter(
    (file) =>
      file.startsWith('scripts/rust-markdown-converter/') ||
      file === 'scripts/build-rust-converter.js'
  );
  if (converter.length) {
    commands.push(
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
      ]
    );
  }
  if (groups.scripts.length) commands.push(['yarn', ['test:unit']]);
  if (groups.render.length)
    commands.push(
      ['yarn', ['hugo', '--quiet']],
      ['yarn', ['test:render-artifacts']]
    );
  if (groups.content.length) {
    commands.push(['yarn', ['lint-codeblocks', ...groups.content]]);
    for (const file of new Set([...groups.content, ...groups.consumers])) {
      commands.push(['link-checker', ['map', file]]);
    }
  }
  if (groups.agent.length) {
    commands.push(['yarn', ['validate:agent-instructions']]);
  }
  return { ...groups, commands, converter };
}

export function printPlan(result) {
  console.log(`Detected: ${summary(result) || 'no supported files'}.`);
  if (result.shared.length)
    console.log(
      `Shared-content consumers: ${result.consumers.join(', ') || 'none found'}.`
    );
  console.log(
    'Commit hooks cover formatting, prose lint, source-path checks, and instruction linting; CI covers broader link and render checks.'
  );
  if (result.content.length)
    console.log('Mapped pages are passed to link-checker check.');
  if (!result.commands.length)
    console.log('No manual checks are currently selected.');
  for (const [command, args] of result.commands)
    console.log(`Would run: ${[command, ...args].join(' ')}`);
}

export function runCommand(
  command,
  args,
  { root = ROOT, spawn = spawnSync, output = console } = {}
) {
  const log = path.join(
    os.tmpdir(),
    `docs-verify-${Date.now()}-${Math.random().toString(16).slice(2)}.log`
  );
  const result = spawn(command, args, { cwd: root, encoding: 'utf8' });
  fs.writeFileSync(
    log,
    `${result.stdout || ''}${result.stderr || result.error?.message || ''}`
  );
  if (result.status === 0) {
    fs.unlinkSync(log);
    output.log(`PASS ${[command, ...args].join(' ')}`);
    return command === 'link-checker' && args[0] === 'map'
      ? { ok: true, pages: result.stdout.split(/\r?\n/).filter(Boolean) }
      : { ok: true };
  }
  const excerpt = fs
    .readFileSync(log, 'utf8')
    .trim()
    .split('\n')
    .slice(-12)
    .join('\n');
  output.error(`FAIL ${[command, ...args].join(' ')} (log: ${log})`);
  if (excerpt) output.error(excerpt);
  return { ok: false, log };
}

function summary(result) {
  return [
    ['content Markdown', result.content.length],
    ['shared content', result.shared.length],
    ['layouts and assets', result.render.length],
    ['scripts', result.scripts.length],
    ['agent assets', result.agent.length],
  ]
    .filter(([, count]) => count)
    .map(([name, count]) => `${count} ${name}`)
    .join(', ');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const options = parseArgs(process.argv.slice(2));
    const files = options.staged ? stagedPaths() : options.paths;
    if (!files.length) throw new Error('The selected target set is empty.');
    const deleted = new Set([
      ...diffPaths(ROOT, '--cached', '--diff-filter=D'),
      ...diffPaths(ROOT, '--diff-filter=D'),
    ]);
    const unstaged = new Set(diffPaths(ROOT));
    for (const file of files) {
      if (options.staged && unstaged.has(file))
        console.warn('Warning: unstaged changes in ' + file);
      if (!deleted.has(file) && !fs.existsSync(file))
        throw new Error('Path does not exist: ' + file);
    }
    const result = plan(files.filter((file) => !deleted.has(file)));
    result.unsupported.push(...files.filter((file) => deleted.has(file)));
    if (!options.run) console.log('Plan');
    printPlan(result);
    if (options.run) {
      let ok = true;
      let built = false;
      let converterReady = true;
      if (
        result.converter.length &&
        ['cargo', 'rustc'].some(
          (tool) => spawnSync(tool, ['--version']).status !== 0
        )
      ) {
        converterReady = false;
        result.unsupported.push(...result.converter);
        console.error(
          'Rust is unavailable. The converter requires a source build.'
        );
      }
      const pages = new Set();
      for (const [command, args] of result.commands) {
        if (
          !converterReady &&
          (command === 'env' ||
            command === 'cargo' ||
            (args[0] === 'test:unit' &&
              result.scripts.length === result.converter.length))
        )
          continue;
        if (args[0] === 'test:render-artifacts' && !built) continue;
        const check = runCommand(command, args);
        if (args[0] === 'hugo') built = check.ok;
        if (!check.ok) {
          ok = false;
          if (command === 'env') converterReady = false;
        }
        if (check.pages?.length === 0) result.unsupported.push(args[1]);
        for (const page of check.pages ?? []) pages.add(page);
      }
      if (pages.size)
        ok = runCommand('link-checker', ['check', ...pages]).ok && ok;
      process.exitCode = !ok ? 1 : result.unsupported.length ? 2 : 0;
    }
    if (result.unsupported.length)
      console.error('Unchecked: ' + result.unsupported.join(', '));
  } catch (error) {
    console.error(`verify:changed: ${error.message}`);
    process.exitCode = 1;
  }
}
