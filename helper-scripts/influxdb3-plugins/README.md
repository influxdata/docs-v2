# InfluxDB 3 plugin documentation sync

This directory holds the generator that turns official InfluxDB 3 plugins in
[`influxdata/influxdb3_plugins`](https://github.com/influxdata/influxdb3_plugins)
into documentation in docs-v2.

The sync runs from `.github/workflows/sync-plugins.yml` and opens one aggregate
pull request per run. It never pushes to a documentation branch directly.
When every published version of a registry plugin has `yanked: true`, the sync
prunes its published pages for review in that pull request. A missing README
does not retire a plugin.

Architecture decisions are recorded in
[docs/adr/0004-plugin-sync-ownership-seam.md](../../docs/adr/0004-plugin-sync-ownership-seam.md).

## Terminology

Upstream and docs-v2 name several of these concepts differently.
Use the following terms in code, comments, pull requests, and content.

- **Official plugin**: a plugin under `influxdata/` in `influxdb3_plugins`.
  These are the only plugins the documentation covers.
  Not "community plugin" or "first-party plugin".
- **Contributor plugin**: a plugin under a personal directory (`efbar/`,
  `pbarnett/`). Unvalidated and unpublished upstream, and out of scope here.
- **Plugin library**: the documentation section listing official plugins, one
  page per plugin. Not "catalog", "registry", or "index".
- **Manifest**: a plugin's `manifest.toml` upstream. The source of truth for
  name, version, description, trigger types, and dependencies.
- **Registry index**: the `index.json` asset on the `registry` release of
  `influxdb3_plugins`. Distinct from `plugin_library.json`, which is
  hand-maintained and serves the InfluxDB 3 Explorer UI.
- **Shared page**: a body-only Markdown file under `content/shared/` with no
  frontmatter. Not "source file" or "partial".
- **Product stub**: a per-product Markdown file carrying all frontmatter and
  pointing at a shared page through `source:`. Not "wrapper" or "shim".
- **Generated region**: a span of a shared page the sync overwrites every run.
- **Hand-owned region**: a span of a shared page the sync preserves.
- **Sync run**: one execution of the sync, covering every official plugin.
- **Backfill**: the one-time reviewed change adding pages for official plugins
  that have never been documented.

### Trigger types

Upstream spells these four ways: `manifest.toml` uses `process_scheduled_call`
/ `process_writes` / `process_request`; the Python docstring uses `scheduled` /
`onwrite` / `http`; `plugin_library.json` uses `scheduler` / `data_writes` /
`http`; the README emoji line uses `scheduled` / `data-write` / `http`.
Documentation uses the following, mapped from the registry index.

- **Scheduled**: fires on an interval or cron expression.
- **Data write**: fires when rows are written. Not "WAL trigger" or "onwrite".
- **HTTP request**: fires when a request reaches a custom endpoint.

## Ownership

Ownership splits three ways by file. This is the seam that lets a generator and
a human writer share the same plugin page.

| Artifact                                                      | Owner    | Rewritten                                                  |
| ------------------------------------------------------------- | -------- | ---------------------------------------------------------- |
| `data/influxdb3_plugins.yml`                                  | The sync | Fully, every run                                           |
| Generated region of a shared page                             | The sync | Every run                                                  |
| Everything outside that region                                | A human  | Never                                                      |
| Product stubs under `content/influxdb3/{core,enterprise}/...` | A human  | Created once; pruned when all registry versions are yanked |

A shared page marks its generated region with HTML comments:

```markdown
<!-- BEGIN GENERATED PLUGIN CONTENT -->

Transformed upstream README prose. Do not edit here; edit the upstream README.

<!-- END GENERATED PLUGIN CONTENT -->
```

### Adding a hand-owned region

Write the content outside the markers, above or below them, in the shared page.
Nothing else is needed: the writer replaces only what sits between the markers
and leaves the rest byte-identical.

A page with no markers is treated as fully generated and gains markers on its
first write. A page with only one marker, or with the markers out of order,
fails that plugin and leaves the file untouched, rather than overwriting prose
whose boundary the generator cannot determine.

`content/shared/influxdb3-plugins/plugins-library/official/basic-transformation.md`
is the worked example.

## Review sync pull requests

For automated docs-v2 sync PRs from `influxdata/influxdb3_plugins`, review the
changed documentation for style, structure, and formatting. Treat the plugin
development team's technical verification as complete. Use the PR diff and
surrounding documentation as context.

| Responsible | What to check |
| --- | --- |
| Plugin development team | Verify plugin behavior, supported versions, dependencies, installation and upgrade instructions, configuration, and whether upstream CLI and API examples run. |
| Docs reviewer or review agent | Check clarity, terminology, and sentence-case headings. Check section order, placement of prerequisites before dependent steps, and placement of examples next to the relevant instructions. Check Markdown, code fences and language identifiers, inline code, placeholders, lists, and Hugo shortcodes. Verify that CLI and API examples still run after sync changes to code or formatting. Check for altered quoting, indentation, or line continuations. Apply Google developer documentation style and [docs-v2 contribution guidelines](../../DOCS-CONTRIBUTING.md). |

For each editorial finding, include the file and line, the impact on the
reader, and a concrete edit. Route generated prose to its upstream README,
formatting introduced by the sync to the transformer, and hand-owned content
to docs-v2. If the diff needs no editorial changes, say so. Return the review
to the requester for approval before posting comments or changing branches.

## How a sync run works

1. Fetch `index.json` from the `registry` release of `influxdb3_plugins` and
   group all published versions by plugin name. This is the plugin list;
   there is no hand-maintained roster of plugins to keep current.
   A plugin merged upstream but not yet published to the registry does not
   appear until it is published.
2. Check all registry versions before deduplicating. Retire a plugin only when
   every version explicitly has `yanked: true`. Keep the latest published
   entry for each active plugin. Omit retired plugins from
   generated data and prune their shared page and product stubs. A missing or
   incomplete upstream checkout does not change the retirement decision.
3. Write `data/influxdb3_plugins.yml` from the available registry entries. Output is
   deterministic, so an unchanged registry produces a byte-identical file and
   no pull request.
4. Scaffold Core and Enterprise stubs for any available plugin that lacks them. An
   existing stub is never opened for writing.
5. Transform the README of every available plugin and merge it into the
   generated region of its shared page. `docs_mapping.yaml` supplies only
   exceptions to the standard upstream README and shared-page paths.
6. Report one row per plugin to the step summary, and set the
   `needs_attention` output.

The transform and pruning use `docs_mapping.yaml` for nonstandard paths.
Discovery still covers every official plugin in the registry.

## Statuses

The generator reports one status per plugin. The status determines whether a
run fails and whether the pull request body carries a warning.

| Status       | Meaning                                                          | Fails the run | Sets `needs_attention` |
| ------------ | ---------------------------------------------------------------- | ------------- | ---------------------- |
| `unchanged`  | The generated region already matched.                            | No            | No                     |
| `updated`    | The generated region was rewritten.                              | No            | No                     |
| `scaffolded` | A new product stub was created.                                  | No            | Yes                    |
| `skipped`    | No README the transform could read, or a registry fetch failure. | No            | Yes                    |
| `pruned`     | All registry versions are yanked; published pages were removed.  | No            | Yes                    |
| `removed`    | A shared page whose plugin is no longer in the registry.         | No            | Yes                    |
| `error`      | A write failed, or a generated region was malformed.             | Yes           | Yes                    |

The split between `skipped` and `error` is deliberate. A flaky network or a
missing upstream README must not fail a scheduled run, because a red nightly
that nobody can fix locally gets ignored. A failed write must fail the run,
because a sync that reports success while publishing nothing is the failure
mode this pipeline was rebuilt to end.

A `removed` row is reported, never acted on. A rename and a deletion look
identical from the registry index, so resolving one is a human decision.

## Files in this directory

| File                     | Purpose                                                           |
| ------------------------ | ----------------------------------------------------------------- |
| `port_to_docs.js`        | CLI entry point: discovery, transform, merge, scaffold, report.   |
| `discovery.js`           | Fetches and parses the registry index.                            |
| `plugin-data.js`         | Maps registry entries to `data/influxdb3_plugins.yml`.            |
| `stub-template.js`       | Renders and scaffolds product stubs.                              |
| `reporting.js`           | Collapses results per plugin and writes step summary and outputs. |
| `coverage.js`            | Reconciles upstream plugins against published pages, per axis.    |
| `verify-coverage.js`     | Coverage CLI: reads the tree, compares against the baseline.      |
| `coverage-baseline.json` | The documentation gap the repository has accepted.                |
| `docs_mapping.yaml`      | README source and target paths, slug overrides, exclusions.       |
| `test/`                  | Node test runner tests for all of the above.                      |

## Configuration

`docs_mapping.yaml` carries four things the registry index cannot supply.

- `plugins`: exceptional README source and shared-page target paths. Plugins
  absent here use the standard `influxdata/<name>/README.md` upstream path and
  a hyphenated shared-page filename.
- `overrides`: per-plugin product stub slugs, where the stub slug differs from
  the name-derived shared-page slug. `mad_check` is the only current case: its
  shared page is `mad-check.md` and its stubs are `mad-anomaly-detection.md`.
- `exclude`: official plugins to drop from discovery entirely. An excluded
  plugin is named in the run output, not silently absent.
- `exceptions.manual_review`: plugins whose generated output has historically
  needed a closer read during review.

## Running the sync locally

The transform reads plugin READMEs from a checkout of `influxdb3_plugins` at
`.ext/influxdb3_plugins` in the repository root. `.ext/` is git-ignored.

```bash
git clone --depth 1 https://github.com/influxdata/influxdb3_plugins.git \
  ../.ext/influxdb3_plugins
```

Without that checkout, discovery, the data file, and stub scaffolding still
work; active plugins report `skipped` because their READMEs are missing.
Only registry-confirmed retirement can prune pages when the checkout is absent.

| Command                       | Effect                                             |
| ----------------------------- | -------------------------------------------------- |
| `yarn sync-plugins:dry-run`   | Report what would change, write nothing.           |
| `yarn sync-plugins`           | Write the data file, stubs, and shared pages.      |
| `yarn validate-plugin-config` | Check `docs_mapping.yaml` source and target paths. |
| `yarn verify-plugin-coverage` | Report the documentation gap per axis.             |
| `yarn test:sync-plugins`      | Run the tests.                                     |

## Cloud plugin pages

The sync generates pages for the seven preinstalled Cloud plugins from `cloud-plugins.yaml`.
The `cloud` entry in `docs_mapping.yaml` selects this configuration file.
It defines server filenames, required arguments, schedule examples, and queries to check plugin output.
After confirming a change to a Cloud feature or installed plugin version, update `cloud-plugins.yaml`.

The generator overwrites each generated Cloud page.
Make changes in `cloud-plugins.yaml` before regenerating the pages.

Cloud pages don't reuse the Core and Enterprise README transformation.
Those READMEs describe self-managed installation, unsupported trigger types,
and file-based configuration.
Cloud's installed plugins are independent of the latest upstream registry version.
Retiring a plugin upstream doesn't remove its Cloud page.

To generate only the Cloud pages, run the following commands from the repository root.
These commands don't fetch the registry or change other products' pages.

```bash
node helper-scripts/influxdb3-plugins/cloud-plugins.js --dry-run
node helper-scripts/influxdb3-plugins/cloud-plugins.js
```

Full syncs generate all seven Cloud pages.
With `--plugin`, the sync generates only the Cloud pages for the specified plugins.
The MQTT, AMQP, Kafka, and OPC UA pages have `draft: true` until Cloud plugin versions and credential and certificate configuration are confirmed.
Track that follow-up in [DAR #852](https://github.com/influxdata/DAR/issues/852).
Keep their names unlinked in the Cloud landing page until those drafts are ready.
Don't remove `draft` based only on an upstream README example.
The onboarding guide and the other three Cloud plugin pages don't depend on these answers.

### Review Cloud plugin changes

Use [Cloud prerequisites](../../content/influxdb3/cloud/plugins/_index.md) for the enablement and authorization procedure.
Keep CLI examples self-contained with the host, instance admin token, and database.
Define each placeholder before its first command.
When you verify output, use the database and table from that example.
Keep a trigger's existence, a successful plugin run, and the plugin's output as separate checks.

Match Core and Enterprise page-title and navigation conventions unless a product difference requires another title.
Keep Cloud descriptions specific to its supported plugins and trigger types.
Use the site's generated **On this page** navigation rather than a manual table of contents.

Verify Cloud support with Cloud product documentation or confirmation from its owner.
Engine documentation, upstream plugin code, and gateway routes don't establish successful hosted execution or customer access to server-side files.
Keep internal evidence and unanswered product questions in the appropriate tracker.
Use PR descriptions to identify the resulting documentation changes and remaining checks.

Changes to wording that apply across deployments belong in the upstream plugin README.
Regenerate the Core and Enterprise shared pages after those upstream changes land.
Keep Cloud filenames, permissions, enablement, and managed-service restrictions in the Cloud configuration.
For ownership of generated and hand-maintained regions, see [Ownership](#ownership).

Track the remaining work separately:

- [DAR #852](https://github.com/influxdata/DAR/issues/852): installed Cloud versions, credentials, supported security modes, and certificate/key provisioning and rotation.
- [docs-v2 #8118](https://github.com/influxdata/docs-v2/issues/8118): hosted trigger lifecycle, supported metadata and log checks, and trial eligibility confirmation.
- [docs-v2 #8115](https://github.com/influxdata/docs-v2/issues/8115): prepare the task-based guide approach for Core, Enterprise, and Cloud before publishing the new Cloud introduction.

For draft-page rendering, limit a Hugo render segment to `/influxdb3/cloud/plugins/**`.
This checks all seven Cloud pages without rendering unrelated shared source files as standalone product pages.
Build and link results validate the documentation, not hosted plugin behavior.

## Registry coverage

`yarn verify-plugin-coverage` reconciles active official registry plugins
against what docs-v2 publishes. It checks four artifacts: a
`data/influxdb3_plugins.yml` entry, a shared page, a Core stub, and an
Enterprise stub. It names the missing plugins per artifact rather than printing
one total, because a plugin can have a shared page and no Enterprise stub.
Retired plugins are listed outside coverage totals. Coverage uses the registry
and published artifacts, so it does not require an upstream checkout.

`coverage-baseline.json` records the gap the repository has accepted. The check
fails when the gap grows past that baseline and names what grew; a gap that
shrinks is reported and passes, so the backfill can land in batches. Update the
baseline to record a gap a human accepted, never to silence one a sync just
introduced.

The sync workflow runs the check on every run, including a no-op run, and puts
its table in the step summary and the pull request body. A regression fails the
job in a final step, after the pull request is opened, so the reviewer sees the
gap instead of only a red X.

To limit the run to specific plugins, pass a name or a comma-separated list:

```bash
cd helper-scripts/influxdb3-plugins
node port_to_docs.js --plugin basic_transformation,downsampler
```

`--plugin` restricts both the README transform and Cloud rendition generation.
It skips discovery, the data file, and Core/Enterprise stub scaffolding.
Omit it, or pass `all`, for a full run.

Review the result before committing:

```bash
git diff content/shared/influxdb3-plugins/ content/influxdb3/ data/influxdb3_plugins.yml
```

## Running the sync in CI

`.github/workflows/sync-plugins.yml` runs on `workflow_dispatch` with a
`plugins` input that takes a name, a comma-separated list, or `all`.

The workflow validates upstream READMEs with the upstream
`scripts/validate_readme.py`, but that step is informational
(`continue-on-error: true`) and gates nothing. One plugin failing template
validation must not block the rest, so an unusable README surfaces as a
per-plugin `skipped` row instead.

Both checkouts are tokenless and use `persist-credentials: false`.
`influxdata/influxdb3_plugins` is public, so no cross-repository secret is
needed. `peter-evans/create-pull-request` pushes the fixed branch
`sync/influxdb3-plugins` with the default `GITHUB_TOKEN`, using the job's
`contents: write` and `pull-requests: write` permissions.

## Adding a plugin

Publishing a plugin to the registry upstream is what adds it to the docs. The
next sync run picks it up, writes its data file entry, and scaffolds its Core
and Enterprise stubs.

Two things still need a human:

1. The scaffolded stubs carry baseline tags (`plugins`, `processing engine`,
   `python`, `official`). Editorial tags are not derivable from the registry.
2. If the plugin's README or shared-page path differs from the standard
   convention, add a `plugins:` entry to `docs_mapping.yaml` with the
   exceptional paths.
