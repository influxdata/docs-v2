#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import process from 'node:process';
import { parseArgs } from 'node:util';
import {
  digestInputs,
  PREVIEW_DIRECTORY,
  PREVIEW_PATH,
  SITE_DIRECTORY,
  SITE_ORIGIN,
  writeManifest,
} from '../playwright/support/site.mjs';

const { values } = parseArgs({
  options: {
    'skip-markdown': { type: 'boolean', default: false },
  },
});
const env = { ...process.env, BASE_URL: SITE_ORIGIN };
const hugo = process.env.HUGO_BIN_PATH || 'hugo';

function run(command, ...args) {
  execFileSync(command, args, { env, stdio: 'inherit' });
}

const digest = digestInputs(process.cwd());
rmSync(SITE_DIRECTORY, { recursive: true, force: true });
rmSync(PREVIEW_DIRECTORY, { recursive: true, force: true });
run('bash', '-c', 'cd api-docs && bash generate-api-docs.sh');
run(
  hugo,
  '--environment',
  'testing',
  '--baseURL',
  `${SITE_ORIGIN}/`,
  '--destination',
  SITE_DIRECTORY
);
run(
  hugo,
  '--environment',
  'testing',
  '--baseURL',
  `${SITE_ORIGIN}${PREVIEW_PATH}`,
  '--renderSegments',
  'landing',
  '--destination',
  PREVIEW_DIRECTORY
);
run(
  'node',
  '.ci/scripts/check-preview-links.mjs',
  PREVIEW_DIRECTORY,
  `${SITE_ORIGIN}${PREVIEW_PATH}`,
  '--rewrite'
);
if (!values['skip-markdown']) {
  run('node', 'scripts/build-llm-markdown.js', '--public-dir', SITE_DIRECTORY);
}
run('node', 'scripts/build-ai-artifacts.js', '--public-dir', SITE_DIRECTORY);
if (digest !== digestInputs(process.cwd())) {
  throw new Error('Source files changed during the build. Run it again.');
}
writeManifest(SITE_DIRECTORY, {
  digest,
  hugo: execFileSync(hugo, ['version'], { encoding: 'utf8' }).trim(),
  markdown: !values['skip-markdown'],
});
