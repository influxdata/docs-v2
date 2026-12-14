import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractCodeBlocks } from '../../lib/codeblock-extractor.mjs';
import { checkStructure } from '../../lib/codeblock-structure.mjs';

const check = (lang, ...lines) =>
  checkStructure(
    extractCodeBlocks(['```' + lang, ...lines, '```', ''].join('\n'))[0]
  );

test('rejects show-in and hide-in inside any code block', () => {
  for (const name of ['show-in', 'hide-in']) {
    for (const [open, close] of [['<', '>'], ['%', '%']]) {
      const errors = check(
        'http',
        `x-build: {{${open} ${name} "core" ${close}}}Core{{${open} /${name} ${close}}}`
      );
      assert.equal(errors.length, 1);
      assert.match(errors[0].message, /separate, complete/);
      assert.equal(errors[0].line, 1);
    }
  }
});

test('allows escaped shortcodes and value shortcodes', () => {
  assert.deepEqual(check('md', '{{</* show-in "core" */>}}'), []);
  assert.deepEqual(check('bash', 'echo {{< latest-patch >}}'), []);
});

test('rejects a backslash that continues onto nothing', () => {
  for (const next of [['', '  --b'], ['# ...', '  --b'], []]) {
    const errors = check('bash', 'cmd \\', ...next);
    assert.equal(errors.length, 1, JSON.stringify(next));
    assert.equal(errors[0].line, 1);
  }
});

test('allows complete continuations, escaped backslashes, and comments', () => {
  assert.deepEqual(check('bash', 'cmd \\', '  --b'), []);
  assert.deepEqual(check('bash', "printf 'a\\\\'", '', 'ls \\\\', ''), []);
  assert.deepEqual(check('sh', '# a comment ends with \\', '', 'ls'), []);
});

test('rejects whitespace after a continuation backslash', () => {
  for (const space of [' ', '  ', '\t']) {
    const errors = check('bash', `cmd \\${space}`, '  --b');
    assert.equal(errors.length, 1, JSON.stringify(space));
    assert.match(errors[0].message, /space after/);
  }
  assert.deepEqual(check('bash', "printf 'a\\\\' ", 'ls'), []);
});

test('requires a node ID on a full influxdb3 serve command', () => {
  const errors = check('bash', 'influxdb3 serve \\', '  --object-store file');
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /--node-id/);
  assert.deepEqual(
    check('bash', 'influxdb3 serve --node-id n --object-store file'),
    []
  );
  assert.deepEqual(
    check(
      'bash',
      'export INFLUXDB3_NODE_IDENTIFIER_PREFIX=n',
      'influxdb3 serve --object-store file'
    ),
    []
  );
});
