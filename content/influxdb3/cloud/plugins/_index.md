---
title: Processing engine and Python plugins
description: >
  Run preinstalled Python plugins on a schedule to ingest, transform, and
  downsample data in your {{< product-name >}} instance.
menu:
  influxdb3_cloud:
    name: Processing engine and Python plugins
weight: 5
influxdb3/cloud/tags: [processing engine, plugins, python]
related:
  - /influxdb3/cloud/reference/cli/influxdb3/
  - /influxdb3/cloud/get-started/setup/
  - /influxdb3/cloud/admin/tokens/#create-an-admin-token
---

The processing engine runs Python plugins inside your {{% product-name %}}
instance.
{{% product-name %}} includes a set of preinstalled plugins that you run with
schedule triggers.
Custom plugins aren't supported in {{% product-name %}} yet.

## Prerequisites

- The processing engine must be enabled on your {{% product-name %}} instance.
  If it wasn't enabled when your instance was created,
  [contact InfluxData Support](https://support.influxdata.com/s/contactsupport).
  Include your account ID and instance ID.
  Enabling the processing engine makes all preinstalled plugins available.
- [Create an instance admin token in the Cloud console](/influxdb3/cloud/admin/tokens/#create-an-admin-token).
  Use this token to create and manage triggers.
  Database-scoped tokens and the Member role can't manage triggers.
- [Install and configure the influxdb3 CLI](/influxdb3/cloud/get-started/setup/#configure-the-influxdb3-cli).
  You need your instance host URL and an [existing database](/influxdb3/cloud/admin/databases/create/).

Use an instance admin token in the trigger commands below.
Your interactive CLI login or application token from onboarding doesn't replace the required admin token.

> [!Important]
> Admin tokens have full access to your instance.
> When you enter a CLI command in a terminal, your shell can save the command and any token it contains.
> Store your token in an environment variable or a secret manager.
> The following CLI examples read the token from the `INFLUXDB_ADMIN_TOKEN` environment variable.

## Available plugins

{{% product-name %}} includes the following plugins.
To run a plugin, pass its filename to `--path` when you create a trigger.
For the linked plugins, see the Cloud page for required arguments and an example.

| Plugin | Filename | Description |
| :----- | :------- | :---------- |
| [Downsampler](/influxdb3/cloud/plugins/downsampler/) | `downsampler.py` | Downsample and aggregate time series data at a set interval. |
| [Basic transformation](/influxdb3/cloud/plugins/basic-transformation/) | `basic_transformation.py` | Transform and enrich time series data, such as renaming fields or converting units. |
| MQTT subscriber | `mqtt_subscriber.py` | Ingest messages from MQTT topics. |
| AMQP subscriber | `amqp_subscriber.py` | Ingest messages from AMQP queues. |
| Kafka subscriber | `kafka_subscriber.py` | Ingest messages from Kafka topics. |
| OPC UA | `opcua.py` | Read node values from OPC UA servers. |
| [NWS weather](/influxdb3/cloud/plugins/nws-weather/) | `nws_weather_sampler.py` | Write live National Weather Service observations for demos and sample data. |

Choose Downsampler or Basic transformation to process data already in your database.
Choose a subscriber or OPC UA to collect data from a reachable external source.
For sample data without a broker or device, use NWS weather.
The linked Cloud plugin pages provide schedule examples with preinstalled filenames.
For a broker or device, confirm network reachability and its authentication and certificate requirements before creating a trigger.
File paths on your computer aren't available to a plugin running in Cloud.

> [!Note]
> In {{% product-name %}}, set these trigger arguments:
>
> - **Basic transformation**: Set `target_database` to the trigger's database.
> - **MQTT subscriber**: Set `client_id` to a value that's unique on your
>   broker.

## Run a plugin

Use [`influxdb3 create trigger`](/influxdb3/cloud/reference/cli/influxdb3/create/trigger/)
with the plugin filename and a schedule trigger.
The following example creates a trigger that runs the Downsampler plugin every hour.
The plugin writes hourly averages of `cpu_metrics` data to `cpu_hourly` in the same database.

The example requires a `cpu_metrics` table with numeric CPU fields and data from the last six hours.
If you don't have this table, [write data with the CLI](/influxdb3/cloud/write-data/influxdb3-cli/) before creating the trigger,
or adapt `source_measurement` and `target_measurement` to your tables.

Before running the commands, supply these values:

- `HOST_URL`: your Cloud instance URL, such as `https://instance-id.enterprise.influxdb.io`.
  Store it in the `HOST_URL` environment variable.
- `INFLUXDB_ADMIN_TOKEN`: the instance admin token from [Prerequisites](#prerequisites), stored in an environment variable.
- `DATABASE_NAME`: the existing database containing `cpu_metrics`.

<!--pytest.mark.skip-->

```bash
influxdb3 create trigger \
  --host "$HOST_URL" \
  --token "$INFLUXDB_ADMIN_TOKEN" \
  --database DATABASE_NAME \
  --path downsampler.py \
  --trigger-spec "every:1h" \
  --trigger-arguments 'source_measurement=cpu_metrics,target_measurement=cpu_hourly,interval=1h,window=6h,calculations=avg' \
  cpu_hourly_downsample
```

`cpu_hourly_downsample` is the trigger name used in the management commands below.
To use a different schedule, specify `every:DURATION` or a quoted `cron:EXPRESSION`.

## Verify the trigger

After the first scheduled run, query `cpu_hourly` in the database you used in [Run a plugin](#run-a-plugin):

<!--pytest.mark.skip-->

```bash { placeholders="DATABASE_NAME" }
influxdb3 query \
  --host "$HOST_URL" \
  --token "$INFLUXDB_ADMIN_TOKEN" \
  --database DATABASE_NAME \
  'SELECT * FROM cpu_hourly ORDER BY time DESC LIMIT 10'
```

Rows in `cpu_hourly` show the plugin's output.
If the table doesn't exist or the query returns no rows, check that `cpu_metrics` contains numeric data within the six-hour window.
Wait for the first hourly run before checking again.
An empty result alone doesn't tell you whether the trigger ran.

## Manage triggers

Use the same host, admin token, and database as [Run a plugin](#run-a-plugin).
For other plugins, replace `cpu_hourly_downsample` with your trigger's name.

### Disable a trigger

Disable a trigger to pause scheduled execution while retaining its definition:

<!--pytest.mark.skip-->

```bash { placeholders="DATABASE_NAME" }
influxdb3 disable trigger \
  --host "$HOST_URL" \
  --token "$INFLUXDB_ADMIN_TOKEN" \
  --database DATABASE_NAME \
  cpu_hourly_downsample
```

### Enable a trigger

Enable a disabled trigger to resume its schedule:

<!--pytest.mark.skip-->

```bash { placeholders="DATABASE_NAME" }
influxdb3 enable trigger \
  --host "$HOST_URL" \
  --token "$INFLUXDB_ADMIN_TOKEN" \
  --database DATABASE_NAME \
  cpu_hourly_downsample
```

### Delete a trigger

[Disable the trigger](#disable-a-trigger) before deleting its definition:

<!--pytest.mark.skip-->

```bash { placeholders="DATABASE_NAME" }
influxdb3 delete trigger \
  --host "$HOST_URL" \
  --token "$INFLUXDB_ADMIN_TOKEN" \
  --database DATABASE_NAME \
  cpu_hourly_downsample
```

Before deleting a trigger you plan to replace, save its filename, schedule, and arguments.
To change those settings, create a replacement with the new configuration.
Deleting a trigger doesn't uninstall the preinstalled plugin.
It doesn't remove the plugin's output tables.

## Limitations

- **Schedule triggers only**: Use `every:<DURATION>` or `cron:<EXPRESSION>`.
  `table:`, `all_tables`, and `request:` triggers aren't available.
- **Preinstalled plugins only**: Custom plugins aren't supported yet, so
  `--upload` and `gh:` plugin paths don't work.
- **No extra Python packages**: `influxdb3 install package` is disabled.
  Each preinstalled plugin already has its dependencies.
- **No configuration files**: Pass plugin settings with `--trigger-arguments`.
  Plugins that accept a TOML file through `config_file_path` can't read one in
  {{% product-name %}}.
- **Managed versions**: InfluxData installs and updates the plugins.
  An instance can start running a newer version of a plugin after it restarts.

For all `influxdb3` CLI restrictions in {{% product-name %}}, see
[Not available in {{% product-name %}}](/influxdb3/cloud/reference/cli/influxdb3/#not-available-in-influxdb-3-cloud).
