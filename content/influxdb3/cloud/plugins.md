---
title: Processing engine plugins
seotitle: Processing engine plugins in {{< product-name >}}
description: >
  Run preinstalled Python plugins on a schedule to ingest, transform, and
  downsample data in your {{< product-name >}} instance.
menu:
  influxdb3_cloud:
    name: Processing engine plugins
weight: 5
influxdb3/cloud/tags: [processing engine, plugins, python]
related:
  - /influxdb3/cloud/reference/cli/influxdb3/
  - /influxdb3/enterprise/plugins/
  - /influxdb3/enterprise/reference/cli/influxdb3/create/trigger/
---

The processing engine runs Python plugins inside your {{% product-name %}}
instance.
{{% product-name %}} includes a set of preinstalled plugins that you run with
schedule triggers.
Custom plugin support isn't available in {{% product-name %}} yet.

- [Requirements](#requirements)
- [Available plugins](#available-plugins)
- [Run a plugin](#run-a-plugin)
- [Limitations](#limitations)

## Requirements

To run one of the preinstalled plugins on your instance, let your support
engineer know.

## Available plugins

{{% product-name %}} includes the following plugins.
To run a plugin, pass its filename to `--path` when you create a trigger.
For each plugin's trigger arguments, see its plugin page.

| Plugin | Filename | Description |
| :----- | :------- | :---------- |
| [Downsampler](/influxdb3/enterprise/plugins/library/official/downsampler/) | `downsampler.py` | Downsample and aggregate time series data at a set interval. |
| [Basic transformation](/influxdb3/enterprise/plugins/library/official/basic-transformation/) | `basic_transformation.py` | Transform and enrich time series data, such as renaming fields or converting units. |
| [MQTT subscriber](/influxdb3/enterprise/plugins/library/official/mqtt-subscriber/) | `mqtt_subscriber.py` | Ingest messages from MQTT topics. |
| [AMQP subscriber](/influxdb3/enterprise/plugins/library/official/amqp-subscriber/) | `amqp_subscriber.py` | Ingest messages from AMQP queues. |
| [Kafka subscriber](/influxdb3/enterprise/plugins/library/official/kafka-subscriber/) | `kafka_subscriber.py` | Ingest messages from Kafka topics, with Avro, JSON Schema, and Protobuf decoding. |
| [OPC UA](/influxdb3/enterprise/plugins/library/official/opcua/) | `opcua.py` | Read node values from OPC UA servers. |
| [NWS weather](/influxdb3/enterprise/plugins/library/official/nws-weather/) | `nws_weather_sampler.py` | Write live National Weather Service observations, for demos and sample data. |

The plugin pages document {{% product-name %}}'s parent product,
InfluxDB 3 Enterprise.
Their examples use `gh:` plugin paths and other trigger types that
{{% product-name %}} doesn't support.
When you follow them, replace the `gh:` path with the filename from the table, and use an
`every:` or `cron:` trigger specification.

> [!Note]
> Set these trigger arguments even though the plugin pages list them as
> optional:
>
> - **Basic transformation**: Set `target_database`.
>   If you don't, the plugin writes to a database named `default` instead of
>   the trigger's database.
> - **MQTT subscriber**: Set `client_id` to a value that's unique on your
>   broker.
>   If you don't, the plugin uses `influxdb3_mqtt_subscriber`, and subscribers
>   that share a client ID can take each other's messages.

## Run a plugin

Use [`influxdb3 create trigger`](/influxdb3/enterprise/reference/cli/influxdb3/create/trigger/)
with the plugin filename and a schedule trigger.
The following example downsamples the `cpu_metrics` table to hourly averages
every hour:

<!--pytest.mark.skip-->

```bash
influxdb3 create trigger \
  --database DATABASE_NAME \
  --path downsampler.py \
  --trigger-spec "every:1h" \
  --trigger-arguments 'source_measurement=cpu_metrics,target_measurement=cpu_hourly,interval=1h,window=6h,calculations=avg' \
  cpu_hourly_downsample
```

Replace `DATABASE_NAME` with the name of the database to run the plugin
against.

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
