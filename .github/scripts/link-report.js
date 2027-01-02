/**
 * Logs every broken link on the site in one GitHub issue.
 *
 * .github/workflows/link-report.yml runs this each week. To print the report
 * locally:
 *
 *   node .github/scripts/link-report.js <results.json>
 */

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { countMissingPages, dropRedirects } from './link-check-classify.js';
import {
  escapeTableCell,
  isOwnPost,
  linksToFix,
  loadResults,
} from './link-check-comment.js';

export const REPORT_MARKER = '<!-- broken-link-report -->';
const TITLE = 'Broken links in the documentation';
const MAX_BODY = 60_000;
const MAX_FILES = 3;

/** Groups links by target, because one change often fixes all of them. */
export function groupByTarget(links) {
  const groups = new Map();
  for (const { file, target, problem } of links) {
    const inPage = target.startsWith('#');
    const key = inPage ? `${file} ${target}` : target;
    const group = groups.get(key) ?? { target, problem, files: [] };
    group.files.push(file);
    groups.set(key, group);
  }
  return [...groups.values()].sort(
    (a, b) =>
      b.files.length - a.files.length || a.target.localeCompare(b.target)
  );
}

export function renderWeeklyReport(links, { runUrl, date }) {
  const files = new Set(links.map(({ file }) => file)).size;
  const head = [
    REPORT_MARKER,
    `On ${date}, ${links.length} links in ${files} files were broken.`,
    `The [workflow run](${runUrl}) has the full list.`,
    '',
    'A weekly check updates this list, so edits to it are lost. To fix a link, edit the file in the **Files** column. The check closes this issue when no broken links remain.',
    '',
    '| Link | Problem | Files |',
    '| --- | --- | --- |',
  ].join('\n');
  let body = head;
  let shown = 0;
  const groups = groupByTarget(links);
  for (const { target, problem, files: sources } of groups) {
    const names = sources.slice(0, MAX_FILES).map((file) => `\`${file}\``);
    const more = sources.length - names.length;
    if (more > 0) names.push(`${more} more`);
    const row = `\n| ${escapeTableCell(target, 200)} | ${escapeTableCell(problem)} | ${names.join('<br>')} |`;
    if (body.length + row.length > MAX_BODY) {
      return `${body}\n\nThis issue has room for ${shown} of ${groups.length} links.`;
    }
    body += row;
    shown += 1;
  }
  return body;
}

/** Updates the open report, or opens one. Closes it if no links are broken. */
export async function publishReport(github, context, links, options) {
  const repo = { owner: context.repo.owner, repo: context.repo.repo };
  const issues = await github.paginate(github.rest.issues.listForRepo, {
    ...repo,
    labels: 'area:links',
    state: 'open',
    per_page: 100,
  });
  const existing = issues.find(
    (issue) =>
      !issue.pull_request &&
      isOwnPost(issue) &&
      issue.body?.includes(REPORT_MARKER)
  );
  if (links.length === 0 && !existing) return;
  const body = renderWeeklyReport(links, options);
  if (!existing) {
    await github.rest.issues.create({
      ...repo,
      title: TITLE,
      labels: ['area:links'],
      body,
    });
    return;
  }
  await github.rest.issues.update({
    ...repo,
    issue_number: existing.number,
    body,
    ...(links.length === 0 && { state: 'closed' }),
  });
}

export async function findBrokenLinks(resultsFile) {
  const results = loadResults(resultsFile);
  if (!results?.summary?.total_checked) {
    throw new Error(`${resultsFile} has no link check results`);
  }
  return linksToFix(await dropRedirects(countMissingPages(results).errors));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [resultsFile, output] = process.argv.slice(2);
  const links = await findBrokenLinks(resultsFile);
  if (output) writeFileSync(output, JSON.stringify(links, null, 2));
  console.log(
    renderWeeklyReport(links, {
      runUrl: process.env.RUN_URL ?? 'https://github.com/influxdata/docs-v2',
      date: new Date().toISOString().slice(0, 10),
    })
  );
}
