---
paths:
  - "content/**/*.md"
---

<!-- This file is auto-generated from .agents/instructions. Do not edit directly. -->

<!-- Run 'yarn build:agent:instructions' to regenerate it. -->

# Content files

Use [DOCS-FRONTMATTER.md](../../DOCS-FRONTMATTER.md) and
[DOCS-SHORTCODES.md](../../DOCS-SHORTCODES.md) as the syntax authority.
Use the [content-editing skill](../../.agents/skills/content-editing/SKILL.md) for workflow
and the [docs-cli-workflow skill](../../.agents/skills/docs-cli-workflow/SKILL.md) to select
the `docs` CLI or direct editing.

## Requirements

- Page frontmatter supplies `title`, `description`, appropriate `menu`, and
  page-level `weight` when it appears in navigation.
- Do not add a body h1. Use semantic line feeds, active present-tense second
  person, long CLI options, and `python` rather than `py` fences.
- Use `lp` for line protocol. Add `{lint="false"}` only to intentional invalid
  examples.
- In commands, use placeholders for values that identify the reader's
  resources, and include every required argument. Don't put `# ...` inside a
  multi-line command. Don't use `show-in` or `hide-in` inside a code block;
  write a separate, complete block for each product. See
  [placeholders or literal values](../../DOCS-SHORTCODES.md#placeholders-or-literal-values).
- Do not hardcode production docs URLs when a relative link or `relref` works.
- Shared files have no frontmatter. A stub's `source:` must begin `/shared/`.
  Identify every consumer before editing shared content. When previewing changes
  with a running `hugo server`, touch each consuming stub or restart the server
  because the watcher doesn't rebuild consumers automatically after shared-source
  changes. Fresh builds, including CI builds and checks, don't require touching
  consumer stubs. Edit stub content only when its frontmatter needs to change.
- Use resource-ownership language for import/write/load guidance and write
  recommendations in InfluxData's first-person plural voice.
- For capability or lifecycle claims, check the exact offering with
  [feature evidence](../../.agents/skills/content-editing/references/fact-checking.md).
- Preserve existing inbound fragments when changing headings. For FAQ titles
  backed by YAML, set the existing `anchor` and verify the visible title and
  FAQPage question agree. See [FAQ shortcode](../../DOCS-SHORTCODES.md#faq).

Run `yarn verify:changed -- <files>` to select manual checks. See
[content/example.md](../../content/example.md) for working shortcode examples.
