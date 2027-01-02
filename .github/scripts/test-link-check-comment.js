import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import {
  COMMENT_MARKER,
  contentPath,
  escapeTableCell,
  renderReport,
  updateComment,
} from './link-check-comment.js';

const locate = (file) => `content/${file}`;
const broken = {
  url: '/influxdb/v2/#old',
  error: 'Fragment not found: #old',
  file: 'a.md',
};
const context = { repo: { owner: 'o', repo: 'r' }, issue: { number: 7 } };

function fakeGitHub(comments) {
  const calls = [];
  const record = (name) => async (options) => calls.push([name, options]);
  return {
    calls,
    paginate: async () => comments,
    rest: {
      issues: {
        createComment: record('create'),
        updateComment: record('update'),
      },
    },
  };
}

test('a page resolves to the file that an author edits', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'content-path-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const files = {
    'content/a/_index.md': '---\ntitle: A\n---\nsource: /shared/no.md\n',
    'content/b.md': '---\ntitle: B\nsource: "/shared/b\\u002dc.md"\n---\n',
    'content/api/tasks.md': '---\ntitle: Tasks\n---\n',
  };
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  const path = (page) =>
    contentPath(`/work/public/${page}/index.html`, root, (source) =>
      source.startsWith('content/api/')
    );
  assert.equal(path('a'), 'content/a/_index.md');
  assert.equal(path('b'), 'content/shared/b-c.md');
  assert.equal(path('api/tasks'), 'api-docs for /api/tasks/');
  assert.equal(path('unknown'), '/unknown/');
});

test('the report lists each link once', () => {
  const report = renderReport({ errors: [broken, broken] }, { locate });
  assert.match(report, /adds 1 broken link/);
  assert.match(
    report,
    /\| `content\/a\.md` \| \/influxdb\/v2\/#old \| The heading ID is missing \|/
  );
});

test('the report shows a limited number of links and the total', () => {
  const errors = Array.from({ length: 80 }, (_, i) => ({
    ...broken,
    url: `/page-${i}/#old`,
  }));
  const report = renderReport(
    { errors },
    { locate, runUrl: 'https://run.example' }
  );
  assert.match(report, /adds 80 broken link/);
  assert.match(report, /shows 50 links.*https:\/\/run\.example/);
  assert.doesNotMatch(report, /\/page-50\//);
});

test('a check without results is not reported as a pass', () => {
  assert.match(renderReport(null), /didn't finish/);
});

test('table cells stay on one line and in one column', () => {
  assert.equal(escapeTableCell('a |\n b'), 'a \\| b');
  assert.equal(escapeTableCell('x'.repeat(20), 5), 'xxxxx…');
});

test('a pull request without new broken links gets no comment', async () => {
  const github = fakeGitHub([{ id: 1, body: 'Unrelated' }]);
  const results = { errors: [], warnings: [{}], preexisting: [broken] };
  await updateComment(github, context, results);
  assert.deepEqual(github.calls, []);
});

test('a new broken link adds a comment, and a fix updates it', async () => {
  const errors = [{ ...broken, file: 'public/missing/index.html' }];
  const first = fakeGitHub([]);
  await updateComment(first, context, { errors });
  assert.equal(first.calls[0][0], 'create');
  assert.equal(first.calls[0][1].issue_number, 7);

  const second = fakeGitHub([
    { id: 2, user: { login: 'someone' }, body: COMMENT_MARKER },
    {
      id: 3,
      user: { login: 'github-actions[bot]' },
      body: first.calls[0][1].body,
    },
  ]);
  await updateComment(second, context, { errors: [] });
  const [name, { comment_id, body }] = second.calls[0];
  assert.deepEqual([name, comment_id], ['update', 3]);
  assert.ok(body.startsWith(COMMENT_MARKER));
  assert.match(body, /adds no broken links/);
});
