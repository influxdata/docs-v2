import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { load } from 'js-yaml';

const workflow = (name) =>
  load(readFileSync(new URL(`../workflows/${name}`, import.meta.url), 'utf8'));
const sync = workflow('sync-link-checker-binary.yml');
const consumer = load(
  readFileSync(
    new URL('../actions/setup-link-checker/action.yml', import.meta.url),
    'utf8'
  )
);
const step = (job, name) => job.steps.find((entry) => entry.name === name);
const binaryName = 'link-checker-linux-x86_64';
const binary = '#!/bin/bash\ntouch executed\n#' + ' fixture'.repeat(200) + '\n';
const digest = createHash('sha256').update(binary).digest('hex');
const checksum = `${digest}  ${binaryName}\n`;

function fixture(
  t,
  {
    manifest = checksum,
    contents = binary,
    missingManifest = false,
    version = 'v1.5.0',
  } = {}
) {
  const dir = mkdtempSync(join(tmpdir(), 'link-checker-integrity-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'bin'));
  mkdirSync(join(dir, '.ci/link-checker'), { recursive: true });
  writeFileSync(join(dir, 'fixture-binary'), contents);
  writeFileSync(join(dir, 'fixture-checksums'), manifest);
  writeFileSync(
    join(dir, '.ci/link-checker', `${binaryName}.sha256`),
    checksum
  );
  writeFileSync(
    join(dir, 'release.json'),
    JSON.stringify({
      assets: [
        { name: binaryName, url: 'https://fixture/binary' },
        ...(missingManifest
          ? []
          : [{ name: 'checksums.txt', url: 'https://fixture/checksums' }]),
      ],
    })
  );
  writeFileSync(
    join(dir, 'bin/curl'),
    `#!/bin/bash
set -eu
touch requested
out=''
while [[ $# -gt 1 ]]; do
  case "$1" in
    -o) out="$2"; shift 2 ;;
    -H) shift 2 ;;
    *) shift ;;
  esac
done
case "$1" in
  https://fixture/binary) cp fixture-binary "$out" ;;
  https://fixture/checksums) cp fixture-checksums "$out" ;;
  *) if [[ -n "$out" ]]; then cp release.json "$out"; else cat release.json; fi ;;
esac
`,
    { mode: 0o755 }
  );
  return {
    dir,
    run(script) {
      return spawnSync(
        'bash',
        ['--noprofile', '--norc', '-eo', 'pipefail', '-c', script],
        {
          cwd: dir,
          env: {
            ...process.env,
            PATH: `${join(dir, 'bin')}:${process.env.PATH}`,
            VERSION: version,
            DOCS_TOOLING_TOKEN: 'fixture-token',
          },
          encoding: 'utf8',
        }
      );
    },
  };
}

const download = step(
  sync.jobs['sync-binary'],
  'Download binary from docs-tooling release'
).run;
const install = step(consumer.runs, 'Download link-checker binary').run;

for (const [name, options, success] of [
  [
    'matching multiplatform manifest',
    { manifest: `${'0'.repeat(64)}  link-checker-darwin-arm64\n${checksum}` },
    true,
  ],
  ['tampered binary', { contents: `${binary}tampered` }, false],
  ['missing manifest', { missingManifest: true }, false],
  [
    'manifest without Linux binary',
    { manifest: `${'0'.repeat(64)}  link-checker-darwin-arm64\n` },
    false,
  ],
  ['duplicate Linux entries', { manifest: checksum + checksum }, false],
  ['malformed checksum', { manifest: `invalid  ${binaryName}\n` }, false],
]) {
  test(`sync: ${name}`, (t) => {
    const f = fixture(t, options);
    const result = f.run(download);
    assert.equal(result.status === 0, success, result.stdout + result.stderr);
    assert.equal(existsSync(join(f.dir, 'executed')), false);
  });
}

for (const version of [
  'v1.5.0; touch injected',
  '$(touch injected)',
  '../v1.5.0',
  'v1.5.0\nv2.0.0',
]) {
  test(`sync rejects invalid version ${JSON.stringify(version)} before network access`, (t) => {
    const f = fixture(t, { version });
    assert.notEqual(f.run(download).status, 0);
    assert.equal(existsSync(join(f.dir, 'requested')), false);
    assert.equal(existsSync(join(f.dir, 'injected')), false);
  });
}

for (const tampered of [false, true]) {
  test(`consumer ${tampered ? 'rejects tampering before execution' : 'executes verified binary'}`, (t) => {
    const f = fixture(t, { contents: tampered ? `${binary}tampered` : binary });
    const result = f.run(install);
    assert.equal(result.status === 0, !tampered, result.stdout + result.stderr);
    assert.equal(existsSync(join(f.dir, 'executed')), !tampered);
  });
}
