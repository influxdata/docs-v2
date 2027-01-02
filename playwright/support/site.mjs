import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  createReadStream,
  existsSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

export const SITE_PORT = 1315;
export const SITE_ORIGIN = `http://localhost:${SITE_PORT}`;
export const SITE_DIRECTORY = '.tmp/test-site';
export const PREVIEW_DIRECTORY = '.tmp/test-site-preview';
export const PREVIEW_PATH = '/pr-preview/pr-1/';
export const BUILD_COMMAND = 'yarn build:test-site';

const MANIFEST = '.build-manifest.json';
const SITE_INPUTS = [
  'api-docs',
  'assets',
  'config',
  'content',
  'data',
  'layouts',
  'package.json',
  'scripts',
  'static',
  'yarn.lock',
  ':!scripts/**/__tests__/**',
  ':!**/AGENTS.md',
  ':!**/CLAUDE.md',
];
const CONTENT_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml',
  '.yml': 'application/yaml',
};

/** Hashes the tracked and untracked source files that determine the built site. */
export function digestInputs(root, inputs = SITE_INPUTS) {
  const files = execFileSync(
    'git',
    [
      'ls-files',
      '-z',
      '--cached',
      '--others',
      '--exclude-standard',
      '--deduplicate',
      '--',
      ...inputs,
    ],
    { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
  )
    .split('\0')
    .filter((file) => file && existsSync(join(root, file)))
    .sort();
  const hash = createHash('sha256');
  for (const file of files) {
    if (!statSync(join(root, file)).isFile()) continue;
    hash.update(file).update('\0');
    hash.update(readFileSync(join(root, file))).update('\0');
  }
  return hash.digest('hex');
}

export function writeManifest(site, manifest) {
  writeFileSync(join(site, MANIFEST), JSON.stringify(manifest, null, 2) + '\n');
}

/** Returns the manifest of a current build, or throws with the command to run. */
export function readCurrentManifest(site, root) {
  const file = join(site, MANIFEST);
  if (!existsSync(file)) {
    throw new Error(`No test site at ${site}. Run ${BUILD_COMMAND}.`);
  }
  const manifest = JSON.parse(readFileSync(file, 'utf8'));
  if (manifest.digest !== digestInputs(root)) {
    throw new Error(
      `The test site at ${site} doesn't match the source files. ` +
        `Run ${BUILD_COMMAND}.`
    );
  }
  return manifest;
}

function decodePath(url) {
  try {
    return decodeURIComponent(url.split(/[?#]/, 1)[0]);
  } catch {
    return null;
  }
}

function send(response, status, file) {
  response.writeHead(status, {
    'cache-control': 'no-store',
    'content-type': CONTENT_TYPES[extname(file)] ?? 'application/octet-stream',
  });
  createReadStream(file).pipe(response);
}

/**
 * Serves a built site the way the production host does. With `preview`, also
 * serves that directory at PREVIEW_PATH, the way the preview host does.
 */
export function createSiteServer(site, { markdown = true, preview } = {}) {
  return createServer((request, response) => {
    const requested = decodePath(request.url);
    const isPreview = preview && requested?.startsWith(PREVIEW_PATH);
    const root = resolve(isPreview ? preview : site);
    const path = isPreview
      ? requested.slice(PREVIEW_PATH.length - 1)
      : requested;
    const target = path === null ? null : resolve(root, `.${path}`);
    if (!target || (target !== root && !target.startsWith(root + sep))) {
      response.writeHead(400).end('Bad request');
      return;
    }
    if (!markdown && path.endsWith('.md')) {
      response
        .writeHead(503, { 'content-type': 'text/plain' })
        .end(`This build has no Markdown. Run ${BUILD_COMMAND}.`);
      return;
    }
    const found = statSync(target, { throwIfNoEntry: false });
    if (found?.isDirectory() && !path.endsWith('/')) {
      response.writeHead(301, { location: `${requested}/` }).end();
      return;
    }
    const file = found?.isDirectory() ? join(target, 'index.html') : target;
    if (existsSync(file) && !file.endsWith(MANIFEST)) {
      send(response, 200, file);
      return;
    }
    const notFound = join(root, '404.html');
    if (existsSync(notFound)) send(response, 404, notFound);
    else response.writeHead(404).end('Not found');
  });
}
