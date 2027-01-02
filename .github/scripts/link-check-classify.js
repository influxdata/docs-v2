/**
 * Decides which broken links a pull request must fix.
 *
 * Usage:
 *   node link-check-classify.js <results.json>
 *   node link-check-classify.js <results.json> <base-results.json> <base-public>
 *
 * Rewrites <results.json>. The first form counts links to missing pages as
 * errors. The second form also moves the links that were already broken on the
 * base branch from `errors` to `preexisting`.
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PRODUCTION = 'https://docs.influxdata.com';
const MISSING_FILE = /^(File not found|Cannot find file)/;

/** The path of a built file in its site, such as influxdb/v2/index.html. */
export function sitePath(file) {
  return String(file || '').replace(/^(.*\/)?public\//, '');
}

/** The link as a reader sees it. The checker reports local pages as file URLs. */
export function linkTarget(url) {
  return String(url || '').replace(/^file:\/\/(.*?\/public(?=\/|$))?/, '');
}

export function isMissingPage({ url, error }) {
  return String(url).startsWith('file:') && MISSING_FILE.test(error || '');
}

function summarize(results) {
  return {
    ...results,
    summary: {
      ...results.summary,
      error_count: results.errors.length,
      warning_count: results.warnings.length,
      preexisting_count: results.preexisting?.length ?? 0,
    },
  };
}

/** The checker reports a missing page as a warning, because it has no status. */
export function countMissingPages(results) {
  const warnings = results.warnings ?? [];
  return summarize({
    ...results,
    errors: [
      ...(results.errors ?? []),
      ...warnings
        .filter(isMissingPage)
        .map((entry) => ({ ...entry, severity: 'error' })),
    ],
    warnings: warnings.filter((entry) => !isMissingPage(entry)),
  });
}

/** Production redirects some paths that the build doesn't contain. */
export async function worksInProduction(path, request = fetch) {
  try {
    const response = await request(new URL(path, PRODUCTION), {
      signal: AbortSignal.timeout(20_000),
    });
    await response.body?.cancel();
    return response.ok;
  } catch {
    return false;
  }
}

/** Removes missing pages that production serves. Checks each path once. */
export async function dropRedirects(errors, works = worksInProduction) {
  const paths = [
    ...new Set(
      errors.filter(isMissingPage).map((entry) => linkTarget(entry.url))
    ),
  ];
  const served = new Set();
  const workers = Array.from({ length: 8 }, async () => {
    while (paths.length) {
      const path = paths.pop();
      if (await works(path)) served.add(path);
    }
  });
  await Promise.all(workers);
  return errors.filter(
    (entry) => !(isMissingPage(entry) && served.has(linkTarget(entry.url)))
  );
}

/**
 * Separates links that were already broken on the base branch.
 *
 * An internal link is new if the pull request adds it or breaks its target. An
 * external site can fail at any time, so an external link is new only if the
 * pull request adds it to the page.
 */
export function separatePreexisting(results, base, readBasePage) {
  const key = (entry) => `${sitePath(entry.file)} ${linkTarget(entry.url)}`;
  const brokenOnBase = new Set(countMissingPages(base).errors.map(key));
  const isPreexisting = (entry) => {
    if (!/^https?:/.test(entry.url)) return brokenOnBase.has(key(entry));
    const html = readBasePage(sitePath(entry.file));
    return [entry.url, entry.url.replaceAll('&', '&amp;')].some((url) =>
      html.includes(url)
    );
  };
  return summarize({
    ...results,
    errors: results.errors.filter((entry) => !isPreexisting(entry)),
    preexisting: results.errors.filter(isPreexisting),
  });
}

async function main([resultsFile, baseFile, basePublic]) {
  const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
  let results = read(resultsFile);
  if (!baseFile) {
    results = countMissingPages(results);
  } else {
    const inBase = (path) => join(basePublic, path);
    results = separatePreexisting(results, read(baseFile), (path) =>
      existsSync(inBase(path)) ? readFileSync(inBase(path), 'utf8') : ''
    );
    const deleted = (entry) =>
      isMissingPage(entry) && existsSync(inBase(linkTarget(entry.url)));
    results = summarize({
      ...results,
      errors: [
        ...results.errors.filter(deleted),
        ...(await dropRedirects(
          results.errors.filter((entry) => !deleted(entry))
        )),
      ],
    });
  }
  writeFileSync(resultsFile, JSON.stringify(results, null, 2));
  const { error_count, preexisting_count } = results.summary;
  console.log(
    `${error_count} broken link(s), ${preexisting_count} already broken on the base branch`
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main(process.argv.slice(2));
}
