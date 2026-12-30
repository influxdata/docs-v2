import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { getSourceFromFrontmatter } from '../lib/content-utils.js';

function writePage(t, content) {
  const directory = mkdtempSync(join(tmpdir(), 'docs-cli-content-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const page = join(directory, 'page.md');
  writeFileSync(page, content);
  return page;
}

test('ignores a source field in a fenced example below frontmatter', (t) => {
  const page = writePage(
    t,
    [
      '---',
      'title: Example',
      '---',
      '',
      '```yaml',
      'source: /shared/x.md',
      '```',
      '',
    ].join('\n')
  );

  assert.equal(getSourceFromFrontmatter(page), null);
});

for (const source of ['/shared/x.md', 'shared/x.md', 'content/shared/x.md']) {
  test(`resolves ${source} to the repo-relative shared path`, (t) => {
    const page = writePage(t, `---\nsource: ${source}\n---\n`);

    assert.equal(getSourceFromFrontmatter(page), 'content/shared/x.md');
  });
}

test('ignores a URL in the frontmatter source field', (t) => {
  const page = writePage(t, '---\nsource: https://example.com/x.md\n---\n');

  assert.equal(getSourceFromFrontmatter(page), null);
});

test('ignores a source field in a page without frontmatter', (t) => {
  const page = writePage(t, '# Example\n\nsource: /shared/x.md\n');

  assert.equal(getSourceFromFrontmatter(page), null);
});
