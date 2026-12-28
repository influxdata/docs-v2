# Processing Engine wording

Say that process nodes *run* triggers.
The Processing Engine's scheduler schedules triggers, and its workers run them,
so *schedule* belongs to the scheduler.

- Describe `--node-spec` as selecting the process nodes that run a trigger.
- Keep the trigger-type terms: *schedule trigger* (`every:` or `cron:`) and
  *scheduled call*.
- The `ProcessingEngineScheduling` prose-lint rule in
  `scripts/ci/prose-lint/rules.yml` flags phrasings such as "process nodes that
  schedule the trigger" in prose.

This wording is interim. Revisit it, and the lint rule, when the docs describe
separate scheduler and worker roles.

## Cloud plugin changes

Before changing Cloud plugin pages, generation, or support claims, read the
[Cloud plugin contributor instructions](../../../../helper-scripts/influxdb3-plugins/README.md#cloud-plugin-pages).
They define the Cloud source files, review evidence, draft publication gates, and follow-up trackers.

Use Cloud product documentation or owner confirmation for managed-service behavior.
Treat engine documentation and gateway routes as investigation leads.
Record hosted test results separately from source evidence.
For each verification step, use a command supported by the product's CLI reference and the same database as the example.
When only output verification is supported, query the plugin's output after its scheduled run.
