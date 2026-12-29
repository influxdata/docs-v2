---
title: influxdb3 create trigger
description: >
  Create a scheduled trigger for a preinstalled plugin in InfluxDB 3 Cloud
  with the influxdb3 CLI.
menu:
  influxdb3_cloud:
    parent: influxdb3 create
    name: influxdb3 create trigger
weight: 400
related:
  - /influxdb3/cloud/plugins/
  - /influxdb3/cloud/get-started/setup/#configure-the-influxdb3-cli
---

The `influxdb3 create trigger` command associates a preinstalled plugin with a database and a schedule.
Complete the [Cloud plugin prerequisites](/influxdb3/cloud/plugins/#prerequisites).
Trigger creation requires an instance admin token.
Database-scoped tokens and the Member role can't manage triggers.
Set the `HOST_URL` environment variable to your Cloud instance URL.
Store the admin token in the `INFLUXDB_ADMIN_TOKEN` environment variable.

## Usage

<!--pytest.mark.skip-->

```bash { placeholders="DATABASE_NAME|PLUGIN_FILENAME|TRIGGER_NAME" }
influxdb3 create trigger \
  --host "$HOST_URL" \
  --token "$INFLUXDB_ADMIN_TOKEN" \
  --database DATABASE_NAME \
  --path PLUGIN_FILENAME \
  --trigger-spec "every:5m" \
  TRIGGER_NAME
```

`TRIGGER_NAME` is the name to give the trigger in the specified database.
The example creates an enabled trigger.

## Cloud trigger options

| Option | Value |
| :----- | :---- |
| `--database` | Name of an existing database. |
| `--path` | Filename, including `.py`, of a plugin preinstalled on the server. |
| `--trigger-spec` | Schedule in `every:DURATION` or `cron:EXPRESSION` format. Quote cron expressions. |
| `--trigger-arguments` | Plugin configuration as comma-separated `key=value` pairs. Use the keys required by the plugin. |
| `--host` | Cloud instance URL; overrides `INFLUXDB3_HOST_URL`. |
| `--token` | Instance admin token. Read it from an environment variable or secret manager. |

Cloud doesn't support `--upload`, `gh:` plugin paths, or the `table:`, `all_tables`, and `request:` trigger specifications.
For a complete workflow, see [Run a plugin](/influxdb3/cloud/plugins/#run-a-plugin).
