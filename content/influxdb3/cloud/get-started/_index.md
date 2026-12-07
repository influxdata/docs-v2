---
title: Get started with {{< product-name >}}
description: >
  {{< product-name >}} is a fully managed, single-tenant service, generally available
  on AWS and Microsoft Azure. Learn how to write and query time series data
  with {{< product-name >}}.
menu:
  influxdb3_cloud:
    name: Get started
weight: 3
related:
  - /influxdb3/cloud/admin/
  - /influxdb3/cloud/write-data/
  - /influxdb3/cloud/query-data/
  - /influxdb3/cloud/plugins/
---

{{% product-name %}} is the fully managed, cloud-hosted version of
[InfluxDB 3 Enterprise](/influxdb3/enterprise/).
InfluxData provisions and operates the underlying infrastructure, so you can
write and query time series data without running or scaling servers yourself.
The service is generally available on Amazon Web Services (AWS) and Microsoft Azure.
See [Supported regions](/influxdb3/cloud/reference/regions/) for deployment locations.

If you already have an instance, [configure the CLI and connect](/influxdb3/cloud/get-started/setup/#configure-the-influxdb3-cli).

This guide walks through the basic steps of getting started with
{{% product-name %}}, including the following:

{{< children type="ordered-list" >}}

> [!Note]
> #### Evaluate with a trial
>
> [Sign up for a trial](https://www.influxdata.com/influxdb3-cloud-signup/), then check your signup email for instructions.
> After you confirm that you want to start your trial, you're redirected to the Admin UI to log in.
> Your instance can take up to one hour to provision after confirmation.
> Once it's ready, follow this guide to create a database and resource token, write data, and run queries.
> See [Set up InfluxDB](/influxdb3/cloud/get-started/setup/) for trial support and expiration details.

## Run a plugin after setup

Once you've created a database and configured the CLI, use
[Plugins and triggers](/influxdb3/cloud/plugins/) to choose a preinstalled plugin,
create a scheduled trigger, check its output, and manage its execution.

## Data model

The {{% product-name %}} server contains logical databases; databases contain
tables; and tables are comprised of columns.

Compared to previous versions of InfluxDB, you can think of a database as an
InfluxDB v2 `bucket` or an InfluxDB v1 `db/retention_policy`.
A `table` is equivalent to an InfluxDB v1 and v2 `measurement`.

Columns in a table represent time, tags, and fields. Columns can be one of the
following types:

- String dictionary (tag)
- `int64` (field)
- `float64` (field)
- `uint64` (field)
- `bool` (field)
- `string` (field)
- `time` (time with nanosecond precision)

In {{% product-name %}}, every table has a primary key--the ordered set of tags
and the time--for its data.
The primary key uniquely identifies each series and determines the sort order
for all Parquet files related to the table. When you create a table, either
through an explicit call or by writing data into a table for the first time, it
sets the primary key to the tags in the order they arrived.
Although InfluxDB is still a _schema-on-write_ database, the tag column
definitions for a table are immutable.

Tags should hold unique identifying information like `sensor_id`, `building_id`,
or `trace_id`. All other data should be stored as fields.

{{< page-nav next="/influxdb3/cloud/get-started/setup/" nextText="Set up InfluxDB" >}}
