# Contributing to InfluxData Documentation

<!-- agent:instruct: essential -->

## Quick Start

Ready to contribute?

1. [Sign the InfluxData CLA](#sign-the-influxdata-cla) (for substantial changes)
2. [Fork and clone](#fork-and-clone-influxdata-documentation-repository) this repository
3. [Install dependencies](#development-environment-setup) (Node.js, Yarn; Docker for code block tests)
4. Make your changes following [style guidelines](#making-changes)
5. [Test your changes](DOCS-TESTING.md) (pre-commit and pre-push hooks run automatically)
6. [Submit a pull request](#submission-process)

For detailed setup and reference information, see the sections below.

***

## Legal & Getting Started

### Sign the InfluxData CLA

The InfluxData Contributor License Agreement (CLA) is part of the legal framework
for the open source ecosystem that protects both you and InfluxData.
To make substantial contributions to InfluxData documentation, first sign the InfluxData CLA.
What constitutes a "substantial" change is at the discretion of InfluxData documentation maintainers.

[Sign the InfluxData CLA](https://www.influxdata.com/legal/cla/)

***Note:** Typo and broken link fixes are greatly appreciated and do not require signing the CLA.*

*If you're new to contributing or you're looking for an easy update, see [`docs-v2` good-first-issues](https://github.com/influxdata/docs-v2/issues?q=is%3Aissue+is%3Aopen+label%3Agood-first-issue).*

### Fork and clone InfluxData Documentation Repository

[Fork this repository](https://help.github.com/articles/fork-a-repo/) and
[clone it](https://help.github.com/articles/cloning-a-repository/) to your local machine.

***

<!-- agent:instruct: condense -->

## Development Environment Setup

### Prerequisites

docs-v2 automatically runs format (Markdown, JS, and CSS) linting and code block tests for staged files that you try to commit.

For the linting and tests to run, you need to install:

- **[mise](https://mise.jdx.dev/getting-started.html)**: For installing the pinned versions of Node.js, Hugo, and the lint tools
- **[Yarn](https://classic.yarnpkg.com/en/docs/install/)**: For managing dependencies and running build scripts
- **Docker**: For running code block tests
- **VS Code extensions** (optional): For enhanced editing experience

\_**Note:**
The git pre-commit and pre-push hooks are configured to run linting and tests automatically
when you commit or push changes.
We strongly recommend letting them run, but you can skip them
(and avoid installing related dependencies)
by including the `--no-verify` flag with your commit--for example:

```sh
git commit -m "<COMMIT_MESSAGE>" --no-verify
```

### Install tools and dependencies

1. [Activate mise](https://mise.jdx.dev/getting-started.html) in your shell.

2. In the `docs-v2` directory, install the pinned tools and the packages:

   ```sh
   mise trust
   mise run setup
   ```

3. To check your tool versions later, run `mise run doctor`.

`mise.toml` contains the tool versions.
To change one on a computer without network restrictions, edit `mise.toml`, and then run:

```sh
mise lock --platform linux-x64,linux-arm64,macos-arm64
```

`package.json` contains dependencies used in `/assets/js` JavaScript code and
dev dependencies used in pre-commit hooks for linting, syntax-checking, and testing.

Dev dependencies include:

- [Lefthook](https://github.com/evilmartians/lefthook): configures and
  manages git pre-commit and pre-push hooks for linting and testing Markdown content.
- [prettier](https://prettier.io/docs/en/): formats code, including Markdown, according to style rules for consistency
- [Playwright](https://playwright.dev/): browser tests for the rendered site

### Install Docker (code block testing)

Docker is required for code block tests (`compose.yaml` and `Dockerfile.pytest`).

1. Install [Docker](https://docs.docker.com/get-docker/) for your system.
2. Build the test dependency image:

```bash
docker build -t influxdata/docs-pytest:latest -f Dockerfile.pytest .
```

### Run the documentation locally (optional)

To run the documentation locally, follow the instructions provided in the README.

#### Deployed commit metadata

Deployment builds add `<meta name="deployed-commit" content="<full commit SHA>">`
to rendered content pages and the 404 page's HTML head.
CircleCI sets `HUGO_PARAMS_DEPLOYEDCOMMIT` from `CIRCLE_SHA1` before building Hugo.
The shared GitHub Actions build and the manual deployment scripts
set it from `git rev-parse HEAD`.
The value identifies the build's source checkout, rather than a page's last edit.
Deploying existing output without rebuilding preserves that output's commit.

Local builds omit the tag unless you supply the commit:

```bash
HUGO_PARAMS_DEPLOYEDCOMMIT="$(git rev-parse HEAD)" npx hugo server
```

### Install Visual Studio Code extensions

If you use Microsoft Visual Studio (VS) Code, you can install extensions
to help you navigate, check, and edit files.

docs-v2 contains a `./.vscode/settings.json` that configures the following extensions:

- Comment Anchors: recognizes tags (for example, `//SOURCE`) and makes links and filepaths clickable in comments.
- YAML Schemas: validates frontmatter attributes.

***

<!-- agent:instruct: condense -->

## Making Changes

### Style Guidelines

#### Content Guidelines

Content follows Google Developer Documentation Style Guide and YouTube API documentation patterns with a few InfluxData-specific adaptations.

#### InfluxDB cloud product names

Use the full product name on first mention and wherever you compare products or
describe product-specific behavior. Match the product to its documentation
path before reusing instructions.

Write **InfluxDB Cloud Serverless**, **InfluxDB Cloud Dedicated**, and
**InfluxDB Clustered** without a generation number in their names.
Use **InfluxDB 3** separately to describe their generation.

| Product name                  | Meaning and documentation                                                                                                                                                                                                             |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **InfluxDB 1 Cloud**          | The managed service based on InfluxDB 1 Enterprise. The [original help site](https://help.influxcloud.net/getting_started/) calls it **InfluxCloud**. **Cloud 1** also refers to this service. Use **InfluxDB 1 Cloud** in new prose. |
| **InfluxDB Cloud (TSM)**      | The managed service based on InfluxDB 2. Its docs are under `/influxdb/cloud/`. InfluxDB 1 Cloud also uses the TSM storage engine.                                                                                                    |
| **InfluxDB 3 Cloud**          | The managed, single-tenant service based on InfluxDB 3 Enterprise. Its docs are under `/influxdb3/cloud/`.                                                                                                                            |
| **InfluxDB Cloud Serverless** | The multi-tenant, self-service InfluxDB 3 offering. Its docs are under `/influxdb3/cloud-serverless/`. Use this spelling in new prose.                                                                                                |
| **InfluxDB Cloud Dedicated**  | A separate single-tenant InfluxDB 3 offering documented under `/influxdb3/cloud-dedicated/`.                                                                                                                                          |

In older material, use the linked docs, service hostname, or surrounding
context to identify what a bare “Cloud” or “InfluxDB Cloud” refers to.
If the context is inconclusive, confirm the product before editing or
recommending product-specific steps.

InfluxDB Cloud (TSM) and InfluxDB Cloud Serverless share the
`cloud2.influxdata.com` domain. For identification guidance, use the full
regional hostname as a clue and direct readers to the **InfluxDB Cloud powered
by** label on their organization homepage to confirm the engine.

#### Capability and lifecycle claims

Check claims against the exact offering, deployment, and release they describe.
For managed services, verify availability, default settings, and the customer
support path with current product documentation or the service owner.
Treat historical rollout records and self-managed feature documentation as
leads to verify. Scope lifecycle and migration advice to the named product and
the customer's needs.

#### Stable section links

Keep the existing fragment when renaming a heading that has inbound links.
For FAQ questions, use the optional `anchor` field and check that the visible
question matches FAQPage structured data. See [FAQ shortcode](DOCS-SHORTCODES.md#faq).

#### Markdown

Most docs-v2 documentation content uses [Markdown](https://en.wikipedia.org/wiki/Markdown).

*Some parts of the documentation, such as `./api-docs`, contain Markdown within YAML and rely on additional tooling.*

#### Semantic line feeds

Use [semantic line feeds](http://rhodesmill.org/brandon/2012/one-sentence-per-line/).
Separating each sentence with a new line makes it easy to parse diffs with the human eye.

**Diff without semantic line feeds:**

```diff
-Data is taking off. This data is time series. You need a database that specializes in time series. You should check out InfluxDB.
+Data is taking off. This data is time series. You need a database that specializes in time series. You need InfluxDB.
```

**Diff with semantic line feeds:**

```diff
Data is taking off.
This data is time series.
You need a database that specializes in time series.
-You should check out InfluxDB.
+You need InfluxDB.
```

#### Article headings

Use only h2-h6 headings in markdown content.
h1 headings act as the page title and are populated automatically from the `title` frontmatter.
h2-h6 headings act as section headings.

#### Image naming conventions

Save images using the following naming format: `project/version-context-description.png`.
For example, `influxdb/2-0-visualizations-line-graph.png` or `influxdb/2-0-tasks-add-new.png`.
Specify a version other than 2.0 only if the image is specific to that version.

#### Links to procedures and prerequisites

Link to the page that contains the steps, not to the parent landing page.
"See the Enterprise documentation" makes the reader hunt for the procedure.
Name the procedure and link to it directly.

Prerequisites often differ by deployment mode.
When a product ships in more than one mode, for example a Docker container and an
integrated build, don't send every reader to mode-specific instructions.
Condition the guidance on the mode: "If you run the Docker container, ...".
If the other mode has no documented equivalent, say nothing about it rather than
inventing a parallel claim.

Verify a version requirement against the shipped documentation for that feature.
An execution plan states the requirement as of the day someone wrote it.
Search for the feature's own page and restate what it says.

#### InfluxData Support links

When you tell readers to contact InfluxData Support, use exactly this link.
It opens the support request form, which prompts for login.
Capitalize `Contact` at the start of a sentence.

```markdown
[contact InfluxData Support](https://support.influxdata.com/s/contactsupport)
```

Put the verb inside the link, and reword the sentence to fit:

```markdown
<!-- Do -->
To enable autoscaling, [contact InfluxData Support](https://support.influxdata.com/s/contactsupport).
[Contact InfluxData Support](https://support.influxdata.com/s/contactsupport) with your updated certificate.

<!-- Don't -->
To enable autoscaling, contact [InfluxData Support](https://support.influxdata.com/s/contactsupport).
Provide your updated certificate to [InfluxData support](https://support.influxdata.com/s/).
```

Only when the text names InfluxData Support without asking the reader to
contact it, link to the support portal home:

```markdown
[InfluxData Support](https://support.influxdata.com/s/)
```

**Do not use**:

- `https://support.influxdata.com` or `https://support.influxdata.com/` (redirects to `/s/`)
- `https://support.influxdata.com/s/login/?ec=302&startURL=%2Fs%2Fcontactsupport` (login redirect)
- Any other `support.influxdata.com` path

The pre-commit hook will check for and reject non-standard support link formats.

### Essential Frontmatter Reference

Every documentation page includes frontmatter which specifies information about the page.
Frontmatter populates variables in page templates and the site's navigation menu.

**Essential fields:**

```yaml
title: # Title of the page used in the page's h1
description: # Page description displayed in search engine results
menu:
  influxdb_2_0:
    name: # Article name that only appears in the left nav
    parent: # Specifies a parent group and nests navigation items
weight: # Determines sort order in both the nav tree and in article lists
```

For the complete frontmatter reference with all available fields and detailed usage, see **[DOCS-FRONTMATTER.md](DOCS-FRONTMATTER.md)**.

### Shared Content

This repository uses shared content extensively to avoid duplication across InfluxDB editions and versions.

Use the `source` frontmatter to specify a shared file for page content:

```yaml
source: /shared/path/to/content.md
```

For complete details including examples and best practices, see the [Source section in DOCS-FRONTMATTER.md](DOCS-FRONTMATTER.md#source).

### Excluding Internal Flags from Documentation Audits

When documenting CLI commands, you may encounter internal flags or variable names from the source code that aren't intended for end-user documentation.
Use structured HTML comments to mark these flags as excluded from documentation audits.

#### Standard exclude comment format

Place the comment immediately before the **Options** section in CLI reference documentation:

```markdown
## Options

<!--docs:exclude
--internal-flag-name: reason for exclusion
--another-internal-flag: reason for exclusion
-->

| Option | Description |
```

#### When to exclude flags

Exclude flags and options that are:

- **Internal variable names**: Source code argument names that aren't exposed as CLI flags
- **Hidden test flags**: Development or testing flags not meant for production use
- **Deprecated aliases**: Old flag names that are maintained for backward compatibility but shouldn't be documented
- **Implementation details**: Flags that expose internal implementation details

#### Examples

**Example 1: Internal variable name**

```markdown
## Options

<!--docs:exclude
--database-name: internal variable, use positional <DATABASE_NAME>
-->
```

**Example 2: Multiple exclusions**

```markdown
## Options

<!--docs:exclude
--table-name: internal variable, use positional <TABLE_NAME>
--trigger-name: internal variable, use positional <TRIGGER_NAME>
-->
```

**Example 3: Hidden test flags**

```markdown
## Options

<!--docs:exclude
--test-mode: hidden test flag, not for production use
--serve-invocation-method: internal implementation detail
-->
```

#### Audit tool behavior

Documentation audit tools should:

1. Parse HTML comments with the `docs:exclude` identifier
2. Extract flag names and exclusion reasons using the pattern: `--flag-name: reason`
3. Skip reporting "missing documentation" for excluded flags
4. Support both single-line and multi-line exclusion lists

<!-- agent:instruct: essential -->

### Common Shortcodes Reference

#### Callouts (notes and warnings)

```md
> [!Note]
> Insert note markdown content here.

> [!Warning]
> Insert warning markdown content here.

> [!Caution]
> Insert caution markdown content here.

> [!Important]
> Insert important markdown content here.

> [!Tip]
> Insert tip markdown content here.
```

#### Tabbed content

```md
{{< tabs-wrapper >}}

{{% tabs %}}
[Button text for tab 1](#)
[Button text for tab 2](#)
{{% /tabs %}}

{{% tab-content %}}
Markdown content for tab 1.
{{% /tab-content %}}

{{% tab-content %}}
Markdown content for tab 2.
{{% /tab-content %}}

{{< /tabs-wrapper >}}
```

#### Required elements

```md
{{< req >}}
{{< req type="key" >}}

- {{< req "\*" >}} **This element is required**
- {{< req "\*" >}} **This element is also required**
- **This element is NOT required**
```

For the complete shortcodes reference with all available shortcodes and usage examples, see **[SHORTCODES.md](SHORTCODES.md)**.

Test shortcodes with working examples in **[content/example.md](content/example.md)**.

***

### InfluxDB API documentation

docs-v2 includes the InfluxDB API reference documentation in the `/api-docs` directory. The files are written in YAML and use [OpenAPI 3.0](https://swagger.io/specification/) standard.

InfluxData uses Hugo-native templates to render API reference pages from OpenAPI specs.
For more information about editing and generating InfluxDB API documentation, see the
[API Documentation README](https://github.com/influxdata/docs-v2/tree/master/api-docs#readme).

***

## Testing & Quality Assurance

Pre-commit hooks run automatically when you commit changes, testing your staged files with the prose linter, Prettier, and ESLint. To skip hooks if needed:

```sh
git commit -m "<COMMIT_MESSAGE>" --no-verify
```

### Quick Testing Reference

```bash
# Test code blocks
yarn test:codeblocks:all

# Test links (build first; see DOCS-TESTING.md)
link-checker map content/influxdb3/core/**/*.md | xargs link-checker check

# Run the prose linter
yarn lint:prose content/influxdb3/core/get-started/_index.md
```

For comprehensive testing information, including code block testing, link validation, style linting, and advanced testing procedures, see **[DOCS-TESTING.md](DOCS-TESTING.md)**.

***

<!-- agent:instruct: condense -->

## Submission Process

<!-- agent:instruct: essential -->

### Commit Guidelines

When creating commits, follow these guidelines:

- Use a clear, descriptive commit message that explains the change
- Start with a type prefix: `fix()`, `feat()`, `style()`, `refactor()`, `test()`, `chore()`
- For product-specific changes, include the product in parentheses: `fix(enterprise)`, `fix(influxdb3)`, `fix(core)`
- Keep the first line under 72 characters
- Reference issues with "closes" or "fixes": `closes #123` or `closes influxdata/DAR#123`
- For multiple issues, use comma separation: `closes influxdata/DAR#517, closes influxdata/DAR#518`

**Examples:**

```
fix(enterprise): correct Docker environment variable name for license email
fix(influxdb3): correct Docker environment variable and compose examples for monolith
feat(telegraf): add new plugin documentation
chore(ci): update prose lint rules
```

#### Commit message body

A one-line message is enough for a trivial fix.
For anything larger, use the same sections as the
[pull request template](.github/pull_request_template.md), so the commit and the
pull request describe the change the same way:

```
type(scope): short description

What changed:
The change itself, in the order a reader meets it.

Why:
The reason the change was needed. Include evidence for any claim a reader would
otherwise have to take on trust.

Impact:
What this changes for readers of the docs or consumers of the repo. Omit this
section when the change has no external effect.

Verification:
The commands you ran and what they reported.
```

Write the body to inform, not to impress, as described under
[Documentation style](AGENTS.md#documentation-style).
State each finding directly rather than building up to it.

### Submit a pull request

Push your changes up to your forked repository, then [create a new pull request](https://help.github.com/articles/creating-a-pull-request/).

When updating a stacked PR, check where each PR merged and which open PR now
contains the changes. Verify the updated head on GitHub before reporting that
the PR includes your commits.

Use `Closes` or `Fixes` when the PR satisfies the issue's requested outcome.
Link partial work and follow-ups as related. If the default branch already
satisfies an issue, verify that separately before closing it.

***

## Reference Documentation

For detailed reference documentation, see:

- **[DOCS-FRONTMATTER.md](DOCS-FRONTMATTER.md)** - Complete frontmatter field reference with all available options
- **[DOCS-SHORTCODES.md](DOCS-SHORTCODES.md)** - Complete shortcodes reference with usage examples for all available shortcodes

<!-- agent:instruct: condense -->

### Advanced Configuration

#### Prose lint rules

`scripts/ci/prose-lint/rules.yml` defines the prose lint rules.
Each rule has examples that `yarn test:lint-prose` checks.
For details, see "Prose Linting" in [DOCS-TESTING.md](DOCS-TESTING.md).

<!-- agent:instruct: condense -->

#### JavaScript in the documentation UI

The InfluxData documentation UI uses TypeScript and JavaScript with ES6+ syntax and
`assets/js/main.js` as the entry point to import modules from
`assets/js`.
Only `assets/js/main.js` should be imported in HTML files.

`assets/js/main.js` registers components and initializes them on page load.

If you're adding UI functionality that requires JavaScript, follow these steps:

1. In your HTML file, add a `data-component` attribute to the element that
   should be initialized by your JavaScript code. For example:

   ```html
   <div data-component="my-component"></div>
   ```

2. Following the component pattern, create a single-purpose JavaScript module
   (`assets/js/components/my-component.js`)
   that exports a single function that receives the component element and initializes it.

3. In `assets/js/main.js`, import the module and register the component to ensure
   the component is initialized on page load.

##### Debugging JavaScript

To debug JavaScript code used in the InfluxData documentation UI, choose one of the following methods:

- Use source maps and the Chrome DevTools debugger.
- Use debug helpers that provide breakpoints and console logging as a workaround or alternative for using source maps and the Chrome DevTools debugger.

###### Using source maps and Chrome DevTools debugger

1. In VS Code, select Run > Start Debugging.
2. Select the "Debug Docs (source maps)" configuration.
3. Click the play button to start the debugger.
4. Set breakpoints in the JavaScript source files--files in the
   `assets/js/ns-hugo-imp:` namespace-- in the
   VS Code editor or in the Chrome Developer Tools Sources panel:

   - In the VS Code Debugger panel > "Loaded Scripts" section, find the
     `assets/js/ns-hugo-imp:` namespace.
   - In the Chrome Developer Tools Sources panel, expand
     `js/ns-hugo-imp:/<YOUR_WORKSPACE_ROOT>/assets/js/`.

###### Using debug helpers

1. In your JavaScript module, import debug helpers from `assets/js/utils/debug-helpers.js`.
   These helpers provide breakpoints and console logging as a workaround or alternative for
   using source maps and the Chrome DevTools debugger.

2. Insert debug statements by calling the helper functions in your code--for example:

   ```js
   import { debugLog, debugBreak, debugInspect } from './utils/debug-helpers.js';

   const data = debugInspect(someData, 'Data');
   debugLog('Processing data', 'myFunction');

   function processData() {
     // Add a breakpoint that works with DevTools
     debugBreak();
     
     // Your existing code...
   }
   ```

3. Start Hugo in development mode--for example:

   ```bash
   yarn hugo server
   ```

4. In VS Code, go to Run > Start Debugging, and select the "Debug JS (debug-helpers)" configuration.

Your system uses the configuration in `launch.json` to launch the site in Chrome
and attach the debugger to the Developer Tools console.

Make sure to remove the debug statements before merging your changes.
The debug helpers are designed to be used in development and should not be used in production.
