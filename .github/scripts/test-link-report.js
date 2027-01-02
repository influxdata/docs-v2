import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  REPORT_MARKER,
  groupByTarget,
  publishReport,
  renderWeeklyReport,
} from './link-report.js';

const options = { runUrl: 'https://run.example', date: '2027-01-04' };
const context = { repo: { owner: 'o', repo: 'r' } };
const bot = { login: 'github-actions[bot]' };
const link = (file, target) => ({
  file,
  target,
  problem: 'The page is missing',
});
const links = [
  link('content/a.md', '/rare/'),
  link('content/a.md', '/common/'),
  link('content/b.md', '/common/'),
];

function fakeGitHub(issues) {
  const calls = [];
  const record = (name) => async (body) => calls.push([name, body]);
  return {
    calls,
    paginate: async () => issues,
    rest: { issues: { create: record('create'), update: record('update') } },
  };
}

test('targets with the most files come first', () => {
  assert.deepEqual(
    groupByTarget(links).map(({ target, files }) => [target, files.length]),
    [
      ['/common/', 2],
      ['/rare/', 1],
    ]
  );
});

test('the same heading link on two pages is two problems', () => {
  const groups = groupByTarget([
    link('content/a.md', '#setup'),
    link('content/b.md', '#setup'),
  ]);
  assert.equal(groups.length, 2);
});

test('the report fits in an issue and says what it leaves out', () => {
  const many = Array.from({ length: 2000 }, (_, i) =>
    link(`content/${'x'.repeat(60)}-${i}.md`, `/page-${i}/`)
  );
  const body = renderWeeklyReport(many, options);
  assert.ok(body.length < 65_536);
  assert.match(body, /2000 links in 2000 files/);
  assert.match(body, /room for \d+ of 2000 links/);
});

test('the first report opens an issue', async () => {
  const github = fakeGitHub([{ number: 1, body: null }]);
  await publishReport(github, context, links, options);
  const [name, issue] = github.calls[0];
  assert.equal(name, 'create');
  assert.deepEqual(issue.labels, ['area:links']);
  assert.match(issue.body, /3 links in 2 files/);
});

test('later reports update the same issue, and close it when all links work', async () => {
  const issues = [
    { number: 1, body: 'Another link issue' },
    { number: 3, user: { login: 'someone' }, body: REPORT_MARKER },
    { number: 4, user: bot, body: REPORT_MARKER, pull_request: {} },
    { number: 2, user: bot, body: `${REPORT_MARKER}\n` },
  ];
  const broken = fakeGitHub(issues);
  await publishReport(broken, context, links, options);
  assert.deepEqual(
    broken.calls.map(([name, { issue_number, state }]) => [
      name,
      issue_number,
      state,
    ]),
    [['update', 2, undefined]]
  );
  const fixed = fakeGitHub(issues);
  await publishReport(fixed, context, [], options);
  assert.equal(fixed.calls[0][1].state, 'closed');
});

test('a site without broken links or a report opens nothing', async () => {
  const github = fakeGitHub([]);
  await publishReport(github, context, [], options);
  assert.deepEqual(github.calls, []);
});
