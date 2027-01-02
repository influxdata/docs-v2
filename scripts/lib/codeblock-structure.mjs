/**
 * Checks for command examples that pass a syntax check but fail when a reader
 * runs them. See "Placeholders or literal values" and "Command examples" in
 * DOCS-SHORTCODES.md.
 */
const PRODUCT_CONDITIONAL = /\{\{[<%]\s*\/?\s*(show-in|hide-in)\b/;
// An odd number of trailing backslashes continues the line.
const CONTINUES = /(?<!\\)(\\\\)*\\$/;
const NODE_ID = /--node-id(-from-env)?\b|INFLUXDB3_NODE_IDENTIFIER/;

/** @returns {Array<{line?: number, fileLine?: number, message: string}>} lines are 1-based. */
export function checkStructure(block) {
  const errors = [];
  for (const [i, lang] of (block.partLanguages ?? [block.rawLang]).entries()) {
    if (lang === 'py')
      errors.push({
        fileLine: block.partLines?.[i] ?? block.startLine,
        message: 'Use python instead of py for Python fences',
      });
  }
  const lines = block.value.split('\n');

  lines.forEach((text, i) => {
    if (PRODUCT_CONDITIONAL.test(text)) {
      // Report the opening tag only, not its closing tag.
      if (/\{\{[<%]\s*(show-in|hide-in)\b/.test(text)) {
        errors.push({
          line: i + 1,
          message:
            "don't use show-in or hide-in inside a code block; " +
            'write a separate, complete block for each product',
        });
      }
      return;
    }
    if (block.lang !== 'bash' || text.trim().startsWith('#')) return;

    if (CONTINUES.test(text.trimEnd())) {
      if (/[ \t]$/.test(text)) {
        errors.push({
          line: i + 1,
          message:
            'the command ends early: remove the space after the trailing ' +
            'backslash',
        });
        return;
      }
      const next = lines[i + 1]?.trim() ?? '';
      if (next === '' || next.startsWith('#')) {
        errors.push({
          line: i + 1,
          message:
            'the command ends early: a blank line, a comment, or nothing ' +
            'follows the trailing backslash',
        });
      }
    }
  });

  if (
    block.lang === 'bash' &&
    /influxdb3 serve\b/.test(block.value) &&
    /--object-store\b/.test(block.value) &&
    !NODE_ID.test(block.value)
  ) {
    const line = lines.findIndex((l) => l.includes('influxdb3 serve')) + 1;
    errors.push({ line, message: 'influxdb3 serve requires --node-id' });
  }

  return errors;
}
