import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { findProblem, readPins } from '../doctor.mjs';

const read = (path) =>
  readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const pins = readPins(read('mise.toml'));

test('CI and containers use the pinned Node.js', () => {
  const major = pins.node.split('.')[0];
  assert.equal(read('.nvmrc').trim(), major);
  assert.ok(read('.circleci/config.yml').includes(`cimg/node:${pins.node}\n`));
  assert.ok(
    read('.devcontainer/devcontainer.json').includes(
      `/javascript-node:${major}"`
    )
  );
});

test('packages and containers use the pinned Hugo', () => {
  const version = pins['hugo-extended'];
  const { devDependencies } = JSON.parse(read('package.json'));
  assert.equal(devDependencies['hugo-extended'], version);
  assert.ok(
    read('.devcontainer/devcontainer.json').includes(`"version": "${version}"`)
  );
});

for (const script of [
  '.ci/shellcheck/shellcheck.sh',
  '.claude/hooks/session-start.sh',
]) {
  test(`${script} uses the pinned ShellCheck`, () => {
    assert.ok(read(script).includes(`SHELLCHECK_VERSION="${pins.shellcheck}"`));
  });
}

test('doctor reports a missing tool, another version, and standard Hugo', () => {
  assert.equal(findProblem('node', '24.24.0', 'v24.24.0\n'), null);
  assert.match(findProblem('lychee', '0.24.2', null), /not found/);
  assert.match(findProblem('node', '24.24.0', 'v24.24.1'), /found 24\.24\.1/);
  assert.match(
    findProblem('hugo-extended', '0.156.0', 'hugo v0.156.0 linux/amd64'),
    /standard edition/
  );
});
