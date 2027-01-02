import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const scanner = fileURLToPath(
  new URL('../check-render-artifacts.sh', import.meta.url)
);

function scan(t, html) {
  const site = mkdtempSync(join(tmpdir(), 'render-artifacts-'));
  t.after(() => rmSync(site, { recursive: true, force: true }));
  writeFileSync(join(site, 'index.html'), html);
  return spawnSync('bash', [scanner, site], { encoding: 'utf8' });
}

const forbidden = {
  'a child list that Markdown rendered as indented code':
    '<h2>Packages</h2>\n<pre><code>\t\t\n\t&lt;h3 id=&quot;storage&quot;&gt;&lt;a href=&quot;/influxdb/v2/&quot;&gt;Storage&lt;/a&gt;&lt;/h3&gt;\n</code></pre>',
  'an element on the first line of the code block':
    '<pre><code>&lt;div class=&quot;children-links&quot;&gt;\n</code></pre>',
  'an element without attributes':
    '<pre><code>\n    &lt;p&gt;Text\n</code></pre>',
  'highlighted code that Markdown escaped':
    '<pre><code>&lt;div class=&quot;highlight&quot;&gt;</code></pre>',
  'an ordered list flattened into a paragraph':
    '<p>Steps: 1. Stop 2. Copy 3. Start</p>',
  'a code fence in a paragraph': '<p>Run ```influx```</p>',
};
for (const [name, html] of Object.entries(forbidden)) {
  test(`rejects ${name}`, (t) => {
    const { status, stdout } = scan(t, html);
    assert.equal(status, 1, stdout);
    assert.match(stdout, /Found forbidden render artifact in 1 file/);
  });
}

const allowed = {
  'highlighted HTML':
    '<pre><code class="language-html"><span class="line">&lt;div class=&quot;card&quot;&gt;</span></code></pre>',
  'placeholders and comparisons in code':
    '<pre><code>influx --token &lt;token&gt;\n&lt;database&gt;\na &lt; b</code></pre>',
  'an element name in a sentence': '<p>Use the &lt;p&gt; element.</p>',
};
for (const [name, html] of Object.entries(allowed)) {
  test(`accepts ${name}`, (t) => {
    const { status, stdout } = scan(t, html);
    assert.equal(status, 0, stdout);
  });
}

test('fails for a missing site', () => {
  assert.equal(spawnSync('bash', [scanner, '/nonexistent']).status, 2);
});
