# Testing Guide for InfluxData Documentation

This guide covers testing procedures for documentation contributors.
For agent-specific guidance, see the [docs-testing skill](.agents/skills/docs-testing/SKILL.md).

## Quick Reference

| Test Type                | Local command                         | When to run                    |
| ------------------------ | ------------------------------------- | ------------------------------ |
| **Codeblock lint**       | `yarn lint-codeblocks <files>`        | Any content change             |
| **Code block execution** | `yarn test:codeblocks:<product>`      | After adding runnable examples |
| **Link validation**      | `yarn verify:changed --run <file.md>` | After adding/changing links    |
| **Prose linting**        | `yarn lint:prose <files>`             | Any content change             |
| **Browser tests**        | `yarn test:e2e`                       | Template or UI changes         |
| **Shortcode examples**   | `yarn test:shortcode-examples`        | Shortcode changes              |

## Check a change

Run `yarn verify:changed <files>` to print the plan.
Use `--staged` instead of file names to select the staged diff.
The checks read the working tree.
The command warns when a staged file also has unstaged changes.

Add `--run` to execute the plan.
An exit code of `0` means the selected checks passed.
A failed check returns `1`, even when other files remain unchecked.
An exit code of `2` means at least one file remains unchecked.
Review the final list for deletions, unmapped pages, unsupported paths, and missing Rust tools.

Run `yarn test:unit` to reproduce the pull request unit job.
For product-specific reader tasks, see [Review reader tasks](evals/README.md).

## What Runs Automatically

### Pre-commit hooks (Lefthook)

When you run `git commit`, these checks run against staged files:

| Hook                           | Trigger                                                        | What it checks                              |
| ------------------------------ | -------------------------------------------------------------- | ------------------------------------------- |
| `deprecated-markdown-patterns` | `content/**/*.md`                                              | Banned shortcodes                           |
| `check-support-links`          | `content/**/*.md`                                              | Non-standard support.influxdata.com links   |
| `check-source-paths`           | `content/**/*.md`                                              | `source:` values must start with `/shared/` |
| `lint-prose`                   | `content/**/*.md`, instruction files                           | Prose style findings (never blocks)         |
| `lint-markdown-instructions`   | `README.md`, `[A-Z]*.md`, `.github/**/*.md`, `.claude/**/*.md` | Remark formatting (auto-fixed)              |
| `check-render-hook-whitespace` | `layouts/_default/_markup/render-*.html`                       | Whitespace leaks in render hooks            |
| `check-feedback-links`         | `data/products.yml`, feedback template                         | Product feedback URL config                 |
| `build-typescript`             | `assets/js/*.ts`                                               | Compiles TypeScript (auto-staged)           |
| `prettier`                     | `*.{css,js,ts,jsx,tsx}`                                        | Code formatting (auto-fixed)                |
| `lint-js`                      | `assets/js/*.{js,ts}`                                          | ESLint                                      |
| `shellcheck`                   | `*.sh`                                                         | Shell script lint                           |

### Pre-push hooks

| Hook                     | Trigger                                           | What it checks                            |
| ------------------------ | ------------------------------------------------- | ----------------------------------------- |
| `packages-audit`         | Always                                            | `yarn audit` for security vulnerabilities |
| `e2e-shortcode-examples` | `assets/`, `layouts/*.html`, `content/example.md` | Chromium shortcode rendering              |

To skip hooks when needed:

```sh
git commit -m "..." --no-verify
LEFTHOOK=0 git push
```

### CI checks on every PR

- **Prose lint** (`.github/workflows/pr-prose-lint.yml`) — annotates style findings; never blocks merge
- **Link checker** (`.github/workflows/pr-link-check.yml`) — fails for links that the pull request breaks on changed pages
- **Codeblock lint** (`.github/workflows/test.yml`) — parse/compile check; JSON/YAML/TOML failures block merge
- **Render regression** (`.github/workflows/pr-render-check.yml`) — checks for whitespace-escaped code blocks
- **AI artifacts** (`.github/workflows/pr-ai-artifacts-check.yml`) — builds and verifies Markdown twins and JSON-LD `@id` references
- **Remark** (`.github/workflows/pr-remark-check.yml`) — runs on repo docs (DOCS-\*.md, .github/, .claude/)
- **Render artifacts** — site-wide grep for forbidden HTML patterns

Code block **execution** runs on demand via `workflow_dispatch`, not automatically on PRs.

For shared-source changes, CI resolves affected consumers from their `source:` values without requiring a stub diff.
Prose lint checks the shared source; link checks map changed sources to rendered pages with `link-checker map --existing-only`.
CI uses fresh Hugo builds when rendering is needed, so checks don't depend on local timestamps or stub edits.
The touch-or-restart workaround applies to a running development server; see [local previews of shared content](DOCS-FRONTMATTER.md#local-previews-of-shared-content).

## Code Block Testing

Code block testing runs shell and Python examples using [pytest-codeblocks](https://github.com/nschloe/pytest-codeblocks/tree/main).

### Setup

1. Install [Docker](https://docs.docker.com/get-docker/).
2. Build the test image:
   ```sh
   docker build -t influxdata/docs-pytest:latest -f Dockerfile.pytest .
   ```
3. Copy `./test/env.test.example` to each product directory as `.env.test` and fill in credentials.
   > \[!Warning]
   > Never commit `.env.test` files. Git ignores `.env*` by default.

### Running tests

```bash
# Run all code block tests
yarn test:codeblocks:all

# Run for a specific product
yarn test:codeblocks:influxdb3_core
yarn test:codeblocks:telegraf
yarn test:codeblocks:v2
```

For InfluxDB 3 Core and Enterprise local setup, see the [influxdb3-test-setup skill](.agents/skills/influxdb3-test-setup/SKILL.md).

### Writing testable code blocks

Use `python` (not `py`) for Python fences — pytest-codeblocks ignores `py`:

```python
print("Hello, world!")
```

To hide a test block from users, wrap it in an HTML comment. pytest-codeblocks still runs it.

For commands requiring TTY interaction (like `influxctl`), wrap in a subshell and redirect output:

```sh
script -c "influxctl user list" /dev/null > /shared/urls.txt
```

See the [pytest-codeblocks README](https://github.com/nschloe/pytest-codeblocks/tree/main) for skip markers and expected-output syntax.

### CI behavior

- **On PRs**: Detection only. The CI workflow identifies which products are affected and posts a summary. It does not block the PR.
- **Manual runs**: Trigger from the Actions UI or:
  ```bash
  gh workflow run "Test Code Blocks" \
    --repo influxdata/docs-v2 \
    -f products=core,telegraf
  ```
- **Live server in CI**: Only `influxdb3_core` runs against a real server. Enterprise requires `INFLUXDB3_ENTERPRISE_LICENSE_BLOB` repo secret. All other products use mock credentials.

## Codeblock Lint (Parse/Compile Check)

Runs on every PR that changes content. No credentials or network access required.

```sh
# Lint specific files
yarn lint-codeblocks content/influxdb3/core/admin/tokens/admin/*.md

# Pretty summary (counts by severity, top files with errors)
yarn lint-codeblocks:pretty content/**/*.md

# Run the linter's own tests
yarn test:lint-codeblocks
```

**Blocking policy:**

| Language                 | Policy on parse failure                    |
| ------------------------ | ------------------------------------------ |
| JSON, YAML, TOML, LP     | `::error::` — fails the PR check           |
| bash, python, javascript | `::warning::` — does not fail the PR check |

SQL, InfluxQL, Go, and other languages are not yet checked.

`lp` fences validate InfluxDB line protocol, including qualified field keys such
as `family::field`.
The validator accepts a single family delimiter and treats later `::` sequences
as part of the field name.
Use `{lint="false"}` for intentionally invalid line protocol examples.

**Normalization**: The linter handles common docs patterns:

- `{ placeholders="TOKEN_NAME|DURATION" }` fence attributes — tokens get language-safe substitutions before parsing
- Hugo shortcodes inside fences — stripped with a safe replacement

**Skipping a block**: For examples that are *intentionally* invalid (for
example, demonstrating a syntax error), add the `lint="false"` fence
attribute:

````markdown
```toml {lint="false"}
path = "C:\Program Files\"  # invalid TOML
```
````

Skipped blocks still appear in the linter output with the skip reason, so
exemptions stay visible in review.

## Link Validation

### Local setup (macOS)

```bash
git clone https://github.com/influxdata/docs-tooling.git
cd docs-tooling/link-checker
cargo build --release
cp target/release/link-checker /usr/local/bin/
```

> \[!Note]
> Pre-built binaries (Linux x86\_64 only) are available from docs-v2 releases. macOS requires building from source.

### Basic usage

```bash
# Map changed markdown to HTML, then check links
link-checker map content/influxdb3/core/get-started/ | xargs link-checker check

# Check only files changed in the last commit
git diff --name-only HEAD~1 HEAD | grep '\.md$' | \
  xargs link-checker map | \
  xargs link-checker check

# Use production config (same as CI)
link-checker check \
  --config .ci/link-checker/production.lycherc.toml \
  public/influxdb3/core/get-started/
```

### Links that were already broken

A pull request fails only for the links that it breaks on the pages that it changes:

- It adds a link that doesn't work.
- It removes or renames the page or heading that a link points to.

CI ignores links that are also broken on the base branch.
Each week, `.github/workflows/link-report.yml` checks the whole site and lists the broken links in an open issue that has the `area:links` label.
To update the list sooner, run the **Weekly link report** workflow from the Actions page.

## Prose Linting

`scripts/ci/lint-prose.mjs` checks Markdown prose against the rules in
`scripts/ci/prose-lint/rules.yml`: InfluxData terms, product names,
Google developer documentation style rules, repeated words, and clichés.
It parses Markdown, so it never checks code, front matter, URLs, paths,
or shortcodes.
Findings are warnings or notices and never block a commit or merge.

```sh
yarn lint:prose content/influxdb3/core/get-started/_index.md
```

The linter checks patterns only.
For checks that need judgment, such as sentence-case headings, voice, and
word choice, use the `gdd-style` skill from
[influxdata/docs-skills](https://github.com/influxdata/docs-skills).
`.claude/settings.json` enables it in Claude Code as `docs-skills:gdd-style`;
other agents can install it with `npx skills add influxdata/docs-skills`.

To skip prose that is wrong on purpose or copied from upstream, wrap it
in comments on their own lines.
Name rules to skip only those rules:

```markdown
<!-- prose-lint off -->
<!-- prose-lint off Ordinal, RepeatedWords -->
<!-- prose-lint on -->
```

To add a rule, add an entry with `flag` and `pass` examples to
`rules.yml`, then run `yarn test:lint-prose`.
The test fails if an example isn't flagged or passed as expected.

## Browser tests

Playwright checks the built site in Chromium. Build the site, then run the tests:

```bash
yarn build:test-site
yarn test:e2e
```

To run some of the tests, add part of a spec's file name:

```bash
yarn test:e2e code-controls
```

If you change a source file after a build, Playwright stops and asks you to build again.
If another process uses port 1315, Playwright stops before running tests.

To test without rebuilding, start a development server and set its address.
Hugo's server doesn't generate Markdown files or a preview copy of the site, so the
Markdown and PR preview tests fail there.

```bash
npx hugo server --environment testing --port 1315
PLAYWRIGHT_BASE_URL=http://localhost:1315 yarn test:e2e code-controls
```

To inspect a page, open a browser or take a screenshot:

```bash
npx playwright open http://localhost:1313/influxdb3/core/
npx playwright screenshot --full-page http://localhost:1313/influxdb3/core/ page.png
```

| Directory           | What its specs check                                                  |
| ------------------- | --------------------------------------------------------------------- |
| `playwright/static` | HTML, metadata, and Markdown, with JavaScript off                     |
| `playwright/e2e`    | Interaction and layout                                                |
| `playwright/live`   | The real Kapa service. Run these with `yarn test:e2e:kapa-live` only. |

Tests block requests to other sites.

## Structured Data (JSON-LD) Validation

Playwright tests in `playwright/static/jsonld-*.spec.ts` verify JSON-LD is emitted on the right pages. They confirm *presence*, not schema correctness.

For schema correctness, validate against [validator.schema.org](https://validator.schema.org) — **not** the Google Rich Results Test. Most JSON-LD types this repo emits (`Organization`, `TechArticle`, `SoftwareApplication`) never appear in the Rich Results Test even when valid.

## PR Preview Pages

Every pull request that touches `content/`, `layouts/`, `assets/`, `data/`, `api-docs/`, or `openapi/` gets a hosted preview of the *entire site*, deployed to `https://test2.docs.influxdata.com/pr-preview/pr-<N>/`. Use it when a reviewer would need a local Hugo build to verify a visual or structural change — no PR description setup required.

The preview builds with `--environment production`, so it matches what production will serve.

**Optional:** add page URLs to the PR description to get direct deep links in the sticky preview comment, instead of a reviewer navigating the site manually.

**URL formats the extractor recognizes:**

- `https://docs.influxdata.com/<path>`
- `http://localhost:1313/<path>`
- Bare paths starting with a product namespace (`/influxdb3/...`, `/telegraf/...`)

URLs inside fenced code blocks are ignored. List URLs as bare paths or markdown links.

**Convention:** pair each URL with an "Expected" column describing what the reviewer should verify.

Related files:

- `.github/workflows/pr-preview.yml` — the workflow
- `.github/workflows/pr-render-check.yml` — fails if a page renders differently in a preview than in production
- `.github/scripts/parse-pr-urls.js` — URL extractor
- `.github/scripts/detect-preview-pages.js` — generates the comment's deep links (deployment itself is unconditional)

## Related Files

| File                       | Purpose                                      |
| -------------------------- | -------------------------------------------- |
| `lefthook.yml`             | Pre-commit and pre-push hook configuration   |
| `test/pytest/pytest.ini`   | pytest-codeblocks discovery options          |
| `playwright.config.ts`     | Playwright configuration                     |
| `compose.yaml`             | Docker Compose services for code block tests |
| `Dockerfile.pytest`        | pytest image definition                      |
| `scripts/ci/prose-lint/`   | Prose lint rules                             |
| `.ci/link-checker/`        | Link checker configuration                   |
| `test/`                    | Test scripts and shared test utilities       |
| `scripts/README.md`        | LLM markdown generation documentation        |
| `test/TEST-PERFORMANCE.md` | Code block test performance optimization     |

## Getting Help

- [docs-v2 issues](https://github.com/influxdata/docs-v2/issues)
- [Good first issues](https://github.com/influxdata/docs-v2/issues?q=is%3Aissue+is%3Aopen+label%3Agood-first-issue)
- [InfluxData CLA](https://www.influxdata.com/legal/cla/) (required for substantial contributions)
