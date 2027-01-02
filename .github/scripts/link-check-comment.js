/**
 * Reports the broken links that a pull request must fix.
 *
 * .github/workflows/pr-link-check.yml uses the same text for the job summary
 * and the pull request comment. To print it locally:
 *
 *   node .github/scripts/link-check-comment.js <results.json>
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { linkTarget, sitePath } from './link-check-classify.js';

export const COMMENT_MARKER = '<!-- link-check-comment -->';
const MAX_ROWS = 50;

let trackedFiles;
/** The build generates API pages from the specs in api-docs. */
function isGenerated(source) {
  trackedFiles ??= new Set(
    execFileSync('git', ['ls-files', '-z', 'content'], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    }).split('\0')
  );
  return !trackedFiles.has(source);
}

/** The file to edit to change a built page, including shared content. */
export function contentPath(file, root = '.', generated = isGenerated) {
  const page = sitePath(file).replace(/\/?index\.html$/, '');
  const source = [`content/${page}/_index.md`, `content/${page}.md`].find(
    (path) => existsSync(join(root, path))
  );
  if (!source) return `/${page}/`;
  if (generated(source)) return `api-docs for /${page}/`;
  const [, frontmatter = ''] =
    readFileSync(join(root, source), 'utf8').match(/^---\n([\s\S]*?)\n---/) ??
    [];
  const shared = yaml.load(frontmatter)?.source;
  return shared ? join('content', shared) : source;
}

export function escapeTableCell(text, maxLength = 100) {
  const line = String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  const cut = line.length > maxLength ? `${line.slice(0, maxLength)}…` : line;
  return cut.replaceAll('|', '\\|');
}

export function describeProblem({ url, error }) {
  if (/^Fragment not found/.test(error)) return 'The heading ID is missing';
  if (String(url).startsWith('file:')) return 'The page is missing';
  return error;
}

/** Counts one link once, even if several pages use the same shared content. */
export function linksToFix(errors, locate = contentPath) {
  const links = new Map();
  for (const entry of errors) {
    const file = locate(entry.file);
    const target = linkTarget(entry.url);
    links.set(`${file} ${target}`, {
      file,
      target,
      problem: describeProblem(entry),
    });
  }
  return [...links.values()];
}

export function renderReport(results, { runUrl, locate } = {}) {
  const run = runUrl ? `[workflow run](${runUrl})` : 'workflow run';
  if (!results) {
    return `⚠️ **The link check didn't finish.** See the ${run}.`;
  }
  const links = linksToFix(results.errors, locate);
  if (links.length === 0)
    return '✅ **This pull request adds no broken links.**';
  const rows = links
    .slice(0, MAX_ROWS)
    .map(
      ({ file, target, problem }) =>
        `| \`${file}\` | ${escapeTableCell(target)} | ${escapeTableCell(problem)} |`
    );
  return [
    `❌ **This pull request adds ${links.length} broken link(s).** Fix them before you merge.`,
    '',
    '| File | Link | Problem |',
    '| --- | --- | --- |',
    ...rows,
    '',
    ...(links.length > MAX_ROWS
      ? [`This table shows ${MAX_ROWS} links. For all of them, see the ${run}.`]
      : []),
    'This check ignores links that were already broken.',
  ].join('\n');
}

/** Anyone can copy the marker, so check who posted it. */
export function isOwnPost({ user }) {
  return user?.login === 'github-actions[bot]';
}

/** Comments only if the author has something to fix, then keeps it current. */
export async function updateComment(github, context, results, runUrl) {
  const issue = {
    owner: context.repo.owner,
    repo: context.repo.repo,
    issue_number: context.issue.number,
  };
  const comments = await github.paginate(github.rest.issues.listComments, {
    ...issue,
    per_page: 100,
  });
  const existing = comments.find(
    (comment) => isOwnPost(comment) && comment.body?.includes(COMMENT_MARKER)
  );
  if (!existing && results?.errors.length === 0) return;
  const body = `${COMMENT_MARKER}\n## 🔗 Link check\n\n${renderReport(results, { runUrl })}`;
  if (existing) {
    await github.rest.issues.updateComment({
      owner: issue.owner,
      repo: issue.repo,
      comment_id: existing.id,
      body,
    });
  } else {
    await github.rest.issues.createComment({ ...issue, body });
  }
}

export function loadResults(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const results = loadResults(process.argv[2]);
  const { GITHUB_ACTIONS, RUN_URL: runUrl } = process.env;
  if (GITHUB_ACTIONS && results) {
    for (const { file, target, problem } of linksToFix(results.errors)) {
      console.error(
        `::error file=${file}::Broken link: ${target} (${problem})`
      );
    }
  }
  console.log(renderReport(results, { runUrl }));
  process.exitCode = results?.errors.length === 0 ? 0 : 1;
}
