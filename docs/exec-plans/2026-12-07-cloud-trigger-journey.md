# Connect Cloud onboarding to CLI trigger management

**Status:** Local proposal. No commit, push, or PR update.
**Review owner:** The documentation author incorporating Cloud product-owner confirmation and hosted test results.
**Related:** [PR #8112](https://github.com/influxdata/docs-v2/pull/8112).
**Deferred connection work:** [DAR #852](https://github.com/influxdata/DAR/issues/852).
**Deferred guide structure:** [docs-v2 #8115](https://github.com/influxdata/docs-v2/issues/8115).

## Goal

Help customers who have completed Cloud setup choose a plugin, create a trigger with the CLI, check the output, and manage the trigger.
Link to instructions for enabling the processing engine and creating the required admin token.

## Recovered context

PR #8112 was fetched and its head rechecked as `095875f321354660dea97cd80fdedf2189d58c3c`.
Its changes add `content/influxdb3/cloud/plugins.md` and links from the CLI restrictions table.
The PR's source page and contribution history are available locally through the fetched commit.
This proposal uses that page's content as its starting point.
It moves the page to `plugins/_index.md` to support child pages at the same URL.
When applying this proposal on the PR branch, remove the old `plugins.md` leaf to avoid duplicate routes.
The original PR commits have not been merged into this branch or rewritten.
The earlier local draft's onboarding links remain part of this proposal.

The original cloud filesystem, complete agent conversation, review transcript, and test artifacts weren't recovered.
The user's handoff supplies review context, not publication approval.

## Evidence and decisions

- **Match Core and Enterprise title conventions.**
  Use `Processing engine and Python plugins` for the Cloud page title and navigation label.
  Omit the separate `seotitle` override, as Core and Enterprise do.
  Keep the Cloud-specific description because Cloud runs preinstalled plugins on schedules, while the other products also support custom code and other trigger types.
- **Defer the new introduction until all three guides are ready.**
  [docs-v2 #8115](https://github.com/influxdata/docs-v2/issues/8115) records the task-based guide approach and proposed trigger-focused introduction.
  Keep the current Cloud introduction until corresponding Core and Enterprise changes are prepared.
  Keep feature and command details in reference pages.
- **Use instance-wide enablement and an instance admin token.**
  [Ritwika's confirmation](https://influxdata.slack.com/archives/C0AKWUYDN1X/p1796660305849889), read through Slack,
  confirms that Support needs the account and instance IDs.
  Enabling the processing engine makes all preinstalled plugins available.
  Database-scoped tokens and the Member role can't manage triggers.
  This replaces the earlier draft's assumption that an interactive OAuth session was sufficient.
- **Keep lifecycle routing separate from hosted execution evidence.**
  The [Starfleet gateway at the supplied commit](https://github.com/influxdata/starfleet/blob/f0540bcd348aa79e093901b1f2e613af36c50773/manifests/release/gateway.yaml#L345-L363), read through GitHub,
  routes the configuration path and its enable and disable subpaths without restricting HTTP methods.
  The [Enterprise API specification](../../api-docs/influxdb3/enterprise/influxdb3-enterprise-openapi.yaml)
  defines POST for creation, DELETE for deletion, and POST for enabling and disabling triggers on those paths.
  This supports documenting which CLI commands manage triggers.
  It doesn't prove that the commands run successfully in Cloud.
  No live Cloud operation was performed.
- **Verify output instead of inventing an immediate trigger check.**
  The downsampler example queries `cpu_hourly` after its first hourly run.
  The guide omits immediate trigger listing and queries for processing engine logs and system tables pending Cloud confirmation.
  There is no corroborated `influxdb3 list triggers` command.
- **Generate Cloud pages from a configuration maintained in this repository.**
  `helper-scripts/influxdb3-plugins/cloud-plugins.yaml` defines Cloud filenames, selected parameters, schedule examples, and output checks.
  The sync job renders those definitions through `cloud-plugins.js`.
  Core and Enterprise shared README regions and stubs are unchanged.
  Cloud's managed versions aren't assumed to match the latest upstream registry release.
- **Keep the four broker and device plugin pages as drafts.**
  The current shared MQTT, AMQP, Kafka, and OPC UA references describe credentials and server-side certificate files.
  The Cloud provisioning path for those files and the installed versions remain unconfirmed.
  DAR #852 tracks that follow-up.
  The user explicitly directed the remaining work to continue without its answers.
  Their names remain plain text in the landing-page table.
  Downsampler, Basic transformation, and NWS weather have linked Cloud pages.
  The contributor-facing sync README records how to update the definitions and regenerate.

## Remaining confirmation

- Run the documented create, enable, disable, delete, and output-query journey on an enabled Cloud instance with an admin token.
- Confirm the deployed versions and secure connection setup for MQTT, AMQP, Kafka, and OPC UA in [DAR #852](https://github.com/influxdata/DAR/issues/852).
  Update those four definitions, verify the examples, then remove their draft flags and link their pages.
  This follow-up doesn't block the main guide, CLI reference, or three linked plugin pages.
- Confirm immediate trigger metadata and log-query access before adding either to the customer instructions.
- Resolve trial eligibility with the internal onboarding owner.
  This proposal makes no trial eligibility claim.
- Reconcile with the originating cloud conversation and patch if those become available.

## Verification

The source examples retain automated-execution skip markers.
Code-block parsing, local generation tests, builds, and link checks don't establish hosted behavior.
Fresh local check results are recorded in the session report.

- `yarn test:sync-plugins` passed all 88 tests, including Cloud selection, dry-run behavior, deterministic regeneration, write-error reporting, and sync-job integration.
- Code-block lint passed for all changed content, including the four draft plugin pages.
- Prose lint passed for the plugin pages and CLI references.
- The normal `npx hugo --quiet` build passed.
- A local rendered HTML check resolved 1,507 Cloud links and fragments without errors.
- The repository link checker reported ten errors for unpublished production canonical and Markdown URLs on the five new published-page candidates.
  It also reported 130 fragment warnings.
  Locally checked Cloud fragments resolved.
- A whole-repository `--buildDrafts` build failed while rendering the unchanged shared InfluxDB v2 CLI index through `latest-patch`.
- A segmented Cloud-plugin build with drafts enabled passed and rendered all seven plugin pages with required arguments and result checks.
- ESLint passed for the new generator and tests with no warnings after the final cleanup.
- A second Cloud-only generator run reported all seven pages unchanged.
