<!-- This file is auto-generated from .agents/instructions. Do not edit directly. -->

<!-- Run 'yarn build:agent:instructions' to regenerate it. -->

# Hugo Layouts and Shortcodes Agent Instructions

These instructions apply when working in `layouts/`.

## Hugo layouts and shortcodes

Use the [hugo-template-dev skill](../.agents/skills/hugo-template-dev/SKILL.md) for
implementation and runtime verification. Follow existing shortcode patterns and
document user-facing shortcodes in [DOCS-SHORTCODES.md](../DOCS-SHORTCODES.md).

### Requirements

- Do not encode product names, versions, URL segments, or product-key guesses
  in template branching. Put product facts in `data/products.yml`, resolve page
  context through product partials, and share repeated decisions in a partial.
- The sole exception is an externally mandated path-derived value; explain it
  in a template comment.
- To read a path segment, use `partial "site-path.html" .`, not
  `.RelPermalink`. In a PR preview, `.RelPermalink` starts with
  `/pr-preview/pr-N/`. Use `.RelPermalink` only for links.
- Add behavior coverage in Playwright with Chromium and an example in
  [content/example.md](../content/example.md) when appropriate. A Hugo build
  alone is insufficient for runtime behavior.
- Keep the line-protocol render hook Chroma-compatible and HTML-escape source;
  malformed input renders as escaped plain text.

Run `yarn verify:changed -- <files>` to identify manual checks.
