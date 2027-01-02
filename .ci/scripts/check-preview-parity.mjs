#!/usr/bin/env node
/**
 * Compares a site built for production with the same site built for a PR
 * preview, which adds a path to baseURL. Templates that read a product from
 * .RelPermalink instead of partials/site-path.html render a different page.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const GROUPS_SHOWN = 20;
const TAG_LENGTH_SHOWN = 200;
// Hugo picks the capitalization of a tag's title at random when pages disagree.
const TAG_PAGE = /(^|[\\/])tags[\\/]/;
const GENERATED_ID = /hahahugoshortcode\d+s\d+hbhb/g;
const FINGERPRINT = /\.[0-9a-f]{64}(?=\.(?:js|css))/g;
const INTEGRITY = /\sintegrity=(?:"[^"]*"|[^\s>]+)/g;

/** Removes the base URLs and the values that differ between any two builds. */
export function normalize(html, baseUrls) {
  let text = html;
  for (const { origin } of baseUrls) text = text.replaceAll(origin, '');
  for (const { pathname } of baseUrls) {
    const path = pathname.replace(/\/$/, '');
    if (path) text = text.replaceAll(path, '');
  }
  return text
    .replace(GENERATED_ID, 'generated-id')
    .replace(FINGERPRINT, '')
    .replace(INTEGRITY, '')
    .split(/(?=<)/);
}

/** Returns the first tag that differs, or null if the pages match. */
export function firstDifference(production, preview) {
  const length = Math.max(production.length, preview.length);
  for (let index = 0; index < length; index++) {
    if (production[index] !== preview[index]) {
      return {
        production: production[index] ?? '(end of page)',
        preview: preview[index] ?? '(end of page)',
      };
    }
  }
  return null;
}

/** Groups the pages that differ by the first tag that differs. */
export function comparePages(production, preview) {
  const baseUrls = [new URL(production.baseUrl), new URL(preview.baseUrl)];
  const pages = readdirSync(production.directory, { recursive: true })
    .filter((file) => file.endsWith('.html') && !TAG_PAGE.test(file))
    .sort();
  const read = (directory, file) =>
    normalize(readFileSync(join(directory, file), 'utf8'), baseUrls);
  const groups = new Map();
  for (const file of pages) {
    const difference = existsSync(join(preview.directory, file))
      ? firstDifference(
          read(production.directory, file),
          read(preview.directory, file)
        )
      : { production: 'page exists', preview: 'page is missing' };
    if (!difference) continue;
    const key = JSON.stringify(difference);
    if (!groups.has(key)) groups.set(key, { ...difference, files: [] });
    groups.get(key).files.push(file);
  }
  return {
    pages: pages.length,
    groups: [...groups.values()].sort(
      (a, b) => b.files.length - a.files.length
    ),
  };
}

function main([
  productionDirectory,
  productionUrl,
  previewDirectory,
  previewUrl,
]) {
  if (!previewUrl) {
    console.error(
      'Usage: node .ci/scripts/check-preview-parity.mjs <production-directory> <production-url> <preview-directory> <preview-url>'
    );
    return 2;
  }
  const { pages, groups } = comparePages(
    { directory: productionDirectory, baseUrl: productionUrl },
    { directory: previewDirectory, baseUrl: previewUrl }
  );
  if (!pages) {
    console.error(`No HTML pages found in ${productionDirectory}.`);
    return 1;
  }
  if (!groups.length) {
    console.log(`The preview matches production on ${pages} pages.`);
    return 0;
  }
  const differing = groups.reduce((sum, { files }) => sum + files.length, 0);
  console.error(
    `::error::${differing} of ${pages} pages render differently in a PR preview. ` +
      'To choose a product or version, use partials/site-path.html instead of .RelPermalink.'
  );
  const show = (tag) => tag.replace(/\s+/g, ' ').slice(0, TAG_LENGTH_SHOWN);
  for (const group of groups.slice(0, GROUPS_SHOWN)) {
    console.error(
      `${group.files.length} pages, such as ${group.files[0]}\n` +
        `  production: ${show(group.production)}\n` +
        `  preview:    ${show(group.preview)}`
    );
  }
  return 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = main(process.argv.slice(2));
}
