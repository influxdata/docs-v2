import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  mkdtemp,
  mkdir,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const action = await readFile(new URL('./action.yml', import.meta.url), 'utf8');
const installer = new URL('./install-hugo.sh', import.meta.url).pathname;

function stepScript(name) {
  const step = action
    .split(`    - name: ${name}\n`)[1]
    ?.split('\n    - name:')[0];
  assert.ok(step, `Missing action step: ${name}`);
  return step
    .split('      run: |\n')[1]
    .split('\n')
    .filter((line) => line.startsWith('        '))
    .map((line) => line.slice(8))
    .join('\n');
}

async function workspace(t) {
  const directory = await mkdtemp(path.join(tmpdir(), 'docs-hugo-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

test('resolve an exact pin and export a cache path outside node_modules', async (t) => {
  const directory = await workspace(t);
  const env = {
    ...process.env,
    HOME: directory,
    RUNNER_OS: 'Linux',
    RUNNER_ARCH: 'X64',
  };
  for (const name of ['GITHUB_OUTPUT', 'GITHUB_ENV', 'GITHUB_PATH']) {
    env[name] = path.join(directory, name);
  }
  await writeFile(
    path.join(directory, 'package.json'),
    JSON.stringify({
      devDependencies: { 'hugo-extended': '0.156.0' },
    })
  );
  const script = stepScript('Resolve pinned Hugo binary');
  await execute('bash', ['-euo', 'pipefail', '-c', script], {
    cwd: directory,
    env,
  });
  const exports = await readFile(env.GITHUB_ENV, 'utf8');
  assert.match(exports, /HUGO_SKIP_DOWNLOAD=1/);
  assert.ok(
    exports.includes(
      `${directory}/.cache/docs-hugo/extended/0.156.0/amd64/hugo`
    )
  );
  assert.match(await readFile(env.GITHUB_OUTPUT, 'utf8'), /arch=amd64/);
  await writeFile(
    path.join(directory, 'package.json'),
    JSON.stringify({
      devDependencies: { 'hugo-extended': '^0.156.0' },
    })
  );
  await assert.rejects(
    execute('bash', ['-euo', 'pipefail', '-c', script], {
      cwd: directory,
      env,
    }),
    /must be pinned/
  );
});

test('reject wrong versions, missing binaries, and non-Extended cache entries', async (t) => {
  const directory = await workspace(t);
  const binary = path.join(directory, 'hugo');
  const script = stepScript('Verify pinned Hugo Extended binary');
  const env = {
    ...process.env,
    HUGO_VERSION: '0.156.0',
    HUGO_BIN_PATH: binary,
  };
  for (const version of [
    'hugo v0.156.0-abc+extended linux/amd64',
    'hugo v0.156.0+extended linux/amd64',
    'hugo v0.156.1-abc+extended linux/amd64',
    'hugo v0.156.00-abc+extended linux/amd64',
    'hugo v0x156x0-abc+extended linux/amd64',
    'hugo v0.156.0 linux/amd64',
  ]) {
    await writeFile(binary, `#!/bin/sh\necho '${version}'\n`, { mode: 0o755 });
    const result = execute('bash', ['-euo', 'pipefail', '-c', script], { env });
    if (version.includes('v0.156.0-') || version.includes('v0.156.0+'))
      await result;
    else await assert.rejects(result, /Expected Hugo Extended/);
  }
  await rm(binary);
  await assert.rejects(
    execute('bash', ['-euo', 'pipefail', '-c', script], { env })
  );
});

test('retry an expired checksum redirect, verify the archive, and reject corrupt downloads', async (t) => {
  const directory = await workspace(t);
  const tools = path.join(directory, 'tools');
  await mkdir(tools);
  if (process.platform === 'darwin') {
    const sha256sum = execFileSync('which', ['gsha256sum'], {
      encoding: 'utf8',
    }).trim();
    await symlink(sha256sum, path.join(tools, 'sha256sum'));
  }
  await writeFile(
    path.join(directory, 'hugo'),
    '#!/bin/sh\necho hugo-fixture\n',
    { mode: 0o755 }
  );
  const archive = 'hugo_extended_0.156.0_linux-amd64.tar.gz';
  await execute('tar', ['-czf', archive, 'hugo'], { cwd: directory });
  const bytes = await readFile(path.join(directory, archive));
  const hash = createHash('sha256').update(bytes).digest('hex');
  let corrupt = false;
  let checksumRequests = 0;
  let redirectRequests = 0;
  const server = createServer((req, res) => {
    if (req.url.endsWith('.tar.gz')) res.end(bytes);
    else if (req.url === '/expired') {
      res.writeHead(618, 'jwt:expired');
      res.end('jwt:expired');
    } else {
      checksumRequests++;
      if (checksumRequests === 1) {
        redirectRequests++;
        res.writeHead(302, { Location: '/expired' });
        res.end();
      } else res.end(`${corrupt ? '0'.repeat(64) : hash}  ${archive}\n`);
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const curl = execFileSync('which', ['curl'], { encoding: 'utf8' }).trim();
  await writeFile(
    path.join(tools, 'curl'),
    `#!/usr/bin/env node
const {spawnSync} = require('node:child_process');
const args = process.argv.slice(2).map(arg => arg.replace(
  'https://github.com/gohugoio/hugo/releases/download/v0.156.0', ${JSON.stringify(base)}));
const result = spawnSync(${JSON.stringify(curl)}, args, {stdio: 'inherit'});
process.exit(result.status ?? 1);
`,
    { mode: 0o755 }
  );
  const destination = path.join(directory, 'cache');
  const env = { ...process.env, PATH: `${tools}:${process.env.PATH}` };
  await execute('bash', [installer, '0.156.0', 'amd64', destination], { env });
  assert.equal(checksumRequests, 2);
  assert.equal(redirectRequests, 1);
  assert.equal(
    await readFile(path.join(destination, 'hugo'), 'utf8'),
    '#!/bin/sh\necho hugo-fixture\n'
  );
  corrupt = true;
  const rejected = path.join(directory, 'rejected');
  await assert.rejects(
    execute('bash', [installer, '0.156.0', 'amd64', rejected], { env })
  );
  await assert.rejects(readFile(path.join(rejected, 'hugo')), {
    code: 'ENOENT',
  });
});
