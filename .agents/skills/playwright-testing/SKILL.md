---
name: playwright-testing
description: "Write, run, and debug Playwright tests for the InfluxData documentation site. Covers the test site build, where each kind of spec belongs, external requests, and failure analysis. Use when writing or running browser tests, verifying rendered pages or generated Markdown, checking JSON-LD and structured data, or debugging test failures after template, layout, or content changes."
---

# Playwright testing

Use this skill after you select browser coverage in
[docs-testing](../docs-testing/SKILL.md).
Add a failing test before you change a template or interactive UI.

## Choose where a spec belongs

| Behavior                                    | Directory           | Load                                                           |
| ------------------------------------------- | ------------------- | -------------------------------------------------------------- |
| HTML, metadata, JSON-LD, generated Markdown | `playwright/static` | [references/writing-specs.md](references/writing-specs.md)     |
| Interaction, layout, browser state          | `playwright/e2e`    | [references/writing-specs.md](references/writing-specs.md)     |
| Real Kapa service                           | `playwright/live`   | [references/live-checks.md](references/live-checks.md)         |
| Visual changes                              | `playwright/e2e`    | [references/ui-verification.md](references/ui-verification.md) |

## Run tests

Tests read a built site. Build it once, and again after you change a source file:

```sh
yarn build:test-site
yarn test:e2e <spec-name>
```

To iterate without rebuilding, start a development server and point the tests
at it. Hugo's server doesn't generate Markdown files.

```sh
npx hugo server --environment testing --port 1315
PLAYWRIGHT_BASE_URL=http://localhost:1315 yarn test:e2e <spec-name>
```

For failures, load [references/failures.md](references/failures.md).
