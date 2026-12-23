<!-- BEGIN GENERATED PLUGIN CONTENT -->
<!-- prose-lint off -->
⚡ scheduled, http
🏷️ forecasting, machine-learning, time-series, deep-learning
🔧 {{% product-name %}}

> [!Note]
> This plugin requires {{% product-name %}} 3.8.2 or later.


The Chronos Forecasting Plugin forecasts time series stored in {{% product-name %}} with Amazon's pre-trained Chronos models from
HuggingFace, with no training.
A scheduled trigger forecasts on every run and writes the forecast back to InfluxDB; an HTTP trigger answers each
request with the forecast.

- **Zero-shot inference**: Chronos-Bolt, Chronos-2, Chronos-3 and original Chronos (T5) models forecast any series
  without training.
- **A field or a query**: forecast a numeric field of a measurement, or the result of any SQL query, such as a chart's
  aggregating query.
- **Per series**: `group_by` splits the data by tags, and every series is forecast in one model call.
- **Prediction intervals**: any interval levels the model can produce, as `lower_<percent>` / `upper_<percent>`.
- **Covariates**: Chronos-2 and Chronos-3 models take extra fields as past covariates.
- **Notes**: Chronos-3 models take notes, facts about the future such as a planned level shift, a limit or a cycle, from
  a table or a request; see [Notes](#notes).
- **Backtest**: on request, the forecast is checked on the latest history in the same model call: the share of points
  inside each interval and the mean absolute error.
- **Shared forecasting interface**: requests, responses, errors and stored rows follow the contract shared by
  forecasting plugins, and [`forecast_interface.json`](https://github.com/influxdata/influxdb3_plugins/blob/main/influxdata/chronos_forecasting/forecast_interface.json) describes what this plugin supports.

## Software requirements

- **{{% product-name %}}**: 3.8.2 or later, with the Processing Engine enabled.
- **Python packages** (the versions [`requirements.txt`](requirements.txt) allows):
  - `chronos-forecasting` 3.x (Amazon Chronos model pipeline)
  - `torch` 2.7 or later, before 3 (PyTorch for model inference)
  - `influxdata-plugin-utils` 0.5 or later, before 1.0 (configuration loading)

### Installation steps

1. Start {{% product-name %}} with the Processing Engine enabled (`--plugin-dir /path/to/plugins`):

   ```bash
   influxdb3 serve \
     --node-id node0 \
     --object-store file \
     --data-dir ~/.influxdb3 \
     --plugin-dir ~/.plugins
   ```
2. Install required Python packages:

   ```bash
   influxdb3 install package "chronos-forecasting>=3.0.0,<4"
   influxdb3 install package "torch>=2.7,<3"
   influxdb3 install package "influxdata-plugin-utils>=0.5.0,<1"
   ```
   A running server keeps the packages it has already loaded, so restart InfluxDB after installing or upgrading them.

When you upgrade from Chronos Forecasting 1.3 to 1.4, the default model changes from
`amazon/chronos-bolt-tiny` to `amazon/chronos-3-mini`. To keep the previous model, set `model`
to `amazon/chronos-bolt-tiny` in the trigger configuration or in the HTTP request.

### Plugin metadata

This plugin includes a JSON metadata schema in its docstring that defines supported trigger types and configuration
parameters.
This metadata enables the [InfluxDB 3 Explorer](https://docs.influxdata.com/influxdb3/explorer/) UI to display and
configure the plugin.

## Scheduled trigger

A scheduled trigger forecasts on every run of its schedule and writes the forecast to `target_measurement`.
It returns nothing; a failure goes to the plugin log.

### Scheduled trigger parameters

Set these with `--trigger-arguments` (CLI) or `trigger_arguments` (HTTP API) when creating the trigger, or in the
[TOML file](#scheduled-trigger-toml-configuration).
In trigger arguments every value is a string; see [Value formats](#value-formats).

| Parameter             | Type            | Default                           | Description                                                                                                                                 |
|-----------------------|-----------------|-----------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------|
| `source_measurement`  | string          | required¹                         | Measurement to read                                                                                                                         |
| `field`               | string          | required¹                         | Numeric field to forecast                                                                                                                   |
| `query`               | string          | required¹                         | SQL whose result is forecast instead of `source_measurement` and `field`; see [Forecasting a query](#forecasting-a-query)                   |
| `source_database`     | string          | the trigger's database            | Database to read from; see [Security](#security)                                                                                            |
| `tag_filter`          | string or table | none                              | Tags the rows must match: `host=a region=eu`, or a TOML table for several values per tag. Not with `query`                                  |
| `sql_filter`          | string          | none                              | SQL condition on tags and fields, without `WHERE`, AND-ed with `tag_filter` and inserted as is; see [Security](#security). Not with `query` |
| `group_by`            | list            | none                              | Tags to split by; each distinct combination is its own series; see [Series](#series). Not with `query`                                      |
| `series_limit`        | integer ≥ 1     | none                              | Forecast only the first N forecasts (series × fields) in the order of [Series](#series) and skip the rest; at most `max_series`             |
| `window`              | duration        | derived                           | History as a time window starting this long before now; see [History](#history)                                                             |
| `point_limit`         | integer ≥ 10    | `512` without `window`            | History as the most recent cells of each series' grid, at most the model's context; see [History](#history)                                 |
| `sampling_interval`   | duration        | none                              | Resample history to the mean per bucket; see [History](#history)                                                                            |
| `history_end`         | string          | `latest`                          | Where history ends: `latest`, `now` or `now+<duration>`; see [History](#history)                                                            |
| `horizon_steps`       | integer ≥ 1     | required²                         | Forecast length in points at the data spacing                                                                                               |
| `horizon_duration`    | duration        | required²                         | Forecast length as a duration, converted to points by the data spacing                                                                      |
| `levels`              | list of numbers | `0.5 0.8`                         | Interval levels, each between 0 and 1; a level the model cannot produce is not written                                                      |
| `model`               | string          | `amazon/chronos-3-mini`           | HuggingFace model ID or a local path; see [Models](#models)                                                                                 |
| `target_measurement`  | string          | `_forecasts.<source_measurement>` | Measurement the forecast is written to; required when `query` reads several measurements                                                    |
| `target_database`     | string          | the trigger's database            | Database the forecast is written to                                                                                                         |
| `forecast_id`         | string          | none                              | Tag `forecast_id` in every row, so forecasts of one series with different settings keep their own rows                                      |
| `covariate_fields`    | list            | none                              | Numeric fields other than `field` passed to a Chronos-2 or Chronos-3 model as past covariates; see [Models](#models). Not with `query`      |
| `notes_table`         | string          | none                              | Table of notes for a Chronos-3 model; unset: no notes, and the notes model is not downloaded; see [Notes](#notes)                           |
| `notes_database`      | string          | the data's database               | Database that holds `notes_table`; requires `source_database`; see [Notes](#notes)                                                          |
| `max_series`          | integer ≥ 1     | `100`                             | Most forecasts one run may produce (series × fields); more is refused unless `series_limit` keeps fewer                                     |
| `max_forecast_points` | integer ≥ 1     | `1024`                            | Most forecast points per series; a longer horizon is refused                                                                                |
| `config_file_path`    | string          | none                              | TOML file with more arguments; see [Scheduled trigger TOML configuration](#scheduled-trigger-toml-configuration)                            |

¹ Either `source_measurement` with `field`, or `query`.
² Exactly one of `horizon_steps` and `horizon_duration`.

A scheduled trigger always writes and returns no response, so it refuses `write_results` and `backtest_points`.
An unknown argument or an invalid value fails every run with `bad_request` in the log.

### Scheduled trigger environment variables

Every parameter can also come from an environment variable of the InfluxDB server named
`INFLUXDB3_CHRONOS_FORECASTING_<PARAMETER>` in upper case, for example `INFLUXDB3_CHRONOS_FORECASTING_MODEL` sets
`model` for every trigger of the plugin.

- The environment is the lowest layer: a trigger argument overrides it, and the TOML file overrides both.
- `INFLUXDB3_CHRONOS_FORECASTING_CONFIG_FILE_PATH` names the TOML file when the trigger has no `config_file_path`
  argument.
- Variables of the HTTP-only keys (`..._WRITE_RESULTS`, `..._BACKTEST_POINTS`) are ignored by a scheduled trigger.

### Scheduled trigger TOML configuration

`config_file_path`, a trigger argument or the environment variable above, names a `.toml` file with more arguments.

- The path is absolute or relative to the plugin directory: the first set of `PLUGIN_DIR`, `INFLUXDB3_PLUGIN_DIR` and
  the parent of the engine's virtual environment.
- The file's keys override the trigger arguments; an argument the file does not set still applies.
- Lists and tables are native: `group_by = ["host"]`, and `[tag_filter]` with several values per tag
  (`host = ["a", "b"]`). Keep the `[tag_filter]` table last: keys after a table header belong to the table.
- A `query` or `sql_filter` with a comma goes here: the CLI splits `--trigger-arguments` at every comma.
- An unknown key, `config_file_path` inside the file, `write_results` or `backtest_points` fails every run with
  `bad_request`.

#### Example scheduled TOML configuration

[chronos_forecasting_scheduler.toml](https://github.com/influxdata/influxdb3_plugins/blob/master/influxdata/chronos_forecasting/chronos_forecasting_scheduler.toml) lists every key a scheduled trigger accepts,
with its default. Every key is commented out, as an active key overrides the trigger arguments: uncomment only the
keys the file sets.
A query, which has commas, set through a file:

```toml
query = "SELECT date_bin(INTERVAL '5 minutes', time) AS time, host, avg(usage) AS usage FROM cpu WHERE time > now() - INTERVAL '6 hours' GROUP BY 1, host"
horizon_steps = 12
series_limit = 5
```
### Create a scheduled trigger

With trigger arguments:

```bash
influxdb3 create trigger \
  --database mydb \
  --path chronos_forecasting.py \
  --trigger-spec "every:5m" \
  --trigger-arguments "source_measurement=cpu,field=usage,group_by=host,window=6h,sampling_interval=1min,horizon_steps=60" \
  chronos_forecast_scheduled
```
With the TOML file:

```bash
influxdb3 create trigger \
  --database mydb \
  --path chronos_forecasting.py \
  --trigger-spec "every:5m" \
  --trigger-arguments config_file_path=chronos_forecasting_scheduler.toml \
  chronos_forecast_scheduled
```
A `cron:` spec takes six fields, seconds first (`cron:20 */15 * * * *`), which spreads the runs of several triggers.
Tune the settings with on-demand requests to an [HTTP trigger](#http-trigger) first: the response shows `points_read`
and `step_ms` for every series.

### Scheduled trigger example

The trigger above writes 60 one-minute points per host to `_forecasts.cpu` on every run.
Read the latest run of each series:

```sql
SELECT time, host, forecast, lower_80, upper_80, step, run_time
FROM (
    SELECT *, max (run_time) OVER (PARTITION BY field, host) AS latest
    FROM "_forecasts.cpu"
    ) AS f
WHERE run_time = latest
ORDER BY host, time
```
Expected output (first rows):

| time                | host | forecast | lower_80 | upper_80 | step | run_time             |
|---------------------|------|----------|----------|----------|------|----------------------|
| 2026-10-29T12:01:00 | a    | 48.92    | 46.50    | 51.37    | 1    | 2026-10-29T12:00:05Z |
| 2026-10-29T12:02:00 | a    | 49.10    | 46.31    | 51.88    | 2    | 2026-10-29T12:00:05Z |

The rows are described in [Output data structure](#output-data-structure).
With `forecast_id`, add `WHERE forecast_id = '<id>'` to the inner query.

### Scheduled trigger errors

A failed run writes nothing and logs `[<task id>] <code>: <message>` at `ERROR`, with the codes of the
[HTTP errors](#http-trigger-errors).
A series with too few points logs `[<task id>] too_few_points for <field> <tags>: <message>` at `WARN`, and the other
series are written.
Read the log:

```sql
SELECT event_time, log_level, log_text
FROM system.processing_engine_logs
WHERE trigger_name = 'chronos_forecast_scheduled'
ORDER BY event_time DESC LIMIT 20
```
## HTTP trigger

An HTTP trigger answers each request with the forecast and writes it only with `write_results`.
Only an admin token can call it.

### HTTP request parameters

Send these as a JSON object in the body of a POST request.
The trigger's arguments and TOML file set defaults for the same keys; see
[HTTP trigger arguments](#http-trigger-arguments).

| Parameter             | Type                            | Default                           | Description                                                                                                                                 |
|-----------------------|---------------------------------|-----------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------|
| `source_measurement`  | string                          | required¹                         | Measurement to read                                                                                                                         |
| `field`               | string                          | required¹                         | Numeric field to forecast                                                                                                                   |
| `query`               | string                          | required¹                         | SQL whose result is forecast instead of `source_measurement` and `field`; see [Forecasting a query](#forecasting-a-query)                   |
| `source_database`     | string                          | the trigger's database            | Database to read from; see [Security](#security)                                                                                            |
| `tag_filter`          | object or string                | none                              | Tags the rows must match: `host=a region=eu`, or `{"host": ["a", "b"]}` in JSON and TOML. Not with `query`                                  |
| `sql_filter`          | string                          | none                              | SQL condition on tags and fields, without `WHERE`, AND-ed with `tag_filter` and inserted as is; see [Security](#security). Not with `query` |
| `group_by`            | list                            | none                              | Tags to split by; each distinct combination is its own series; see [Series](#series). Not with `query`                                      |
| `series_limit`        | integer ≥ 1                     | none                              | Forecast only the first N forecasts (series × fields) in the order of [Series](#series) and skip the rest; at most `max_series`             |
| `window`              | duration                        | derived                           | History as a time window starting this long before now; see [History](#history)                                                             |
| `point_limit`         | integer ≥ 10                    | `512` without `window`            | History as the most recent cells of each series' grid, at most the model's context; see [History](#history)                                 |
| `sampling_interval`   | duration                        | none                              | Resample history to the mean per bucket; see [History](#history)                                                                            |
| `history_end`         | string                          | `latest`                          | Where history ends: `latest`, `now` or `now+<duration>`; see [History](#history)                                                            |
| `horizon_steps`       | integer ≥ 1                     | required²                         | Forecast length in points at the data spacing                                                                                               |
| `horizon_duration`    | duration                        | required²                         | Forecast length as a duration, converted to points by the data spacing                                                                      |
| `levels`              | list of numbers                 | `[0.5, 0.8]`                      | Interval levels, each between 0 and 1; a level the model cannot produce is `null` in the response and not written                           |
| `model`               | string                          | `amazon/chronos-3-mini`           | HuggingFace model ID or a local path; see [Models](#models)                                                                                 |
| `write_results`       | boolean                         | `false`                           | Also write the forecast, as the scheduled trigger does; see [Output data structure](#output-data-structure)                                 |
| `target_measurement`  | string                          | `_forecasts.<source_measurement>` | Measurement the forecast is written to; required when `query` reads several measurements                                                    |
| `target_database`     | string                          | the trigger's database            | Database the forecast is written to                                                                                                         |
| `forecast_id`         | string                          | none                              | Tag `forecast_id` in every written row, so forecasts of one series with different settings keep their own rows                              |
| `covariate_fields`    | list                            | none                              | Numeric fields other than `field` passed to a Chronos-2 or Chronos-3 model as past covariates; see [Models](#models). Not with `query`      |
| `notes_table`         | string                          | none                              | Table of notes for a Chronos-3 model; unset: no notes from a table; see [Notes](#notes)                                                     |
| `notes_database`      | string                          | the data's database               | Database that holds `notes_table`; requires `source_database`; see [Notes](#notes)                                                          |
| `notes`               | list of objects                 | none                              | Notes for this request, at most 100, laid over the table's; request body only; see [Notes](#notes)                                          |
| `max_series`          | integer ≥ 1                     | `100`                             | Most forecasts one request may produce (series × fields); more is refused unless `series_limit` keeps fewer                                 |
| `max_forecast_points` | integer ≥ 1                     | `1024`                            | Most forecast points per series; a longer horizon is refused                                                                                |
| `backtest_points`     | integer 1…`max_forecast_points` | none                              | Hold out the last N points of each series, forecast them from the points before and return `backtest`; see [Backtest](#backtest)            |

¹ Either `source_measurement` with `field`, or `query`.
² Exactly one of `horizon_steps` and `horizon_duration`.

An unknown key, an invalid value, a body that is not a JSON object, or `config_file_path` answers `400 bad_request`.
`notes` is a list of objects, so only the body carries it, not a header, the query string, a trigger argument, the
TOML file or the environment; see [Notes in the request body](#notes-in-the-request-body).

### HTTP headers and query string

Every request parameter except `notes` can also come from a header `X-Influxdb3-Chronos-Forecasting-<parameter>` with
underscores written as hyphens (`X-Influxdb3-Chronos-Forecasting-Horizon-Steps` sets `horizon_steps`), or from the
query string under its own name (`?horizon_steps=12`).
Their values are strings; see [Value formats](#value-formats).

- Header names are matched regardless of case.
- A header with the plugin's prefix that names no parameter answers `bad_request`; other headers, such as the client's
  own, are ignored.
- An unknown query-string parameter answers `bad_request`.
- In the query string a `+` means a space, so write it as `%2B`: `?history_end=now%2B1h`.
- The body, then the headers, then the query string: each overrides the one before.

```bash
curl --request POST "http://localhost:8181/api/v3/engine/forecast?horizon_steps=12" \
  --header "Authorization: Bearer $INFLUXDB3_ADMIN_TOKEN" \
  --header "Content-Type: application/json" \
  --header "X-Influxdb3-Chronos-Forecasting-Levels: 0.5 0.9" \
  --data '{"source_measurement": "cpu", "field": "usage", "tag_filter": {"host": "a"}}'
```
### HTTP trigger arguments

The trigger's arguments hold defaults for every request: the same keys as the request except `notes`, plus
`config_file_path`.
A request overrides an argument it names; an argument it does not name still applies.

Two choices are made as a whole by the highest layer that sets either side:

- `query` against `source_measurement`, `field`, `tag_filter`, `sql_filter`, `group_by` and `covariate_fields`;
- `horizon_steps` against `horizon_duration`.

So a trigger created with `source_measurement=cpu field=usage horizon_steps=12` forecasts a query when the body sends
`query`, and 1 h ahead when it sends `horizon_duration: "1h"`.
Both sides in one layer answer `bad_request`.
An unknown trigger argument fails every request with `bad_request`.

### HTTP trigger environment variables

Every parameter except `notes` can also come from an environment variable of the InfluxDB server named
`INFLUXDB3_CHRONOS_FORECASTING_<PARAMETER>` in upper case, for example `INFLUXDB3_CHRONOS_FORECASTING_MAX_SERIES`.

- The layers, lowest first: the environment, the trigger arguments, the TOML file, then the request's body, headers
  and query string.
- `INFLUXDB3_CHRONOS_FORECASTING_CONFIG_FILE_PATH` names the TOML file when the trigger has no `config_file_path`
  argument.

### HTTP trigger TOML configuration

`config_file_path`, a trigger argument or the environment variable above, names a `.toml` file of defaults; a request
can never name it.

- The path is absolute or relative to the plugin directory: the first set of `PLUGIN_DIR`, `INFLUXDB3_PLUGIN_DIR` and
  the parent of the engine's virtual environment.
- The file's keys override the trigger arguments, and the request overrides the file.
- Every request key except `notes` is accepted, with native lists and tables; keep the `[tag_filter]` table last.
- An unknown key or `config_file_path` inside the file fails every request with `bad_request`.

#### Example HTTP TOML configuration

[chronos_forecasting_http.toml](https://github.com/influxdata/influxdb3_plugins/blob/master/influxdata/chronos_forecasting/chronos_forecasting_http.toml) lists every key an HTTP trigger accepts, with its
default. Every key is commented out, as an active key overrides the trigger arguments: uncomment only the keys the
file sets.

```bash
influxdb3 create trigger \
  --database mydb \
  --path chronos_forecasting.py \
  --trigger-spec "request:forecast" \
  --trigger-arguments config_file_path=chronos_forecasting_http.toml \
  chronos_forecast_http
```
### Create an HTTP trigger

```bash
influxdb3 create trigger \
  --database mydb \
  --path chronos_forecasting.py \
  --trigger-spec "request:forecast" \
  chronos_forecast_http
```
The trigger answers at `/api/v3/engine/forecast`.

### HTTP trigger examples

#### Forecast a field, per host

```bash
curl --request POST "http://localhost:8181/api/v3/engine/forecast" \
  --header "Authorization: Bearer $INFLUXDB3_ADMIN_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{
    "source_measurement": "cpu",
    "field": "usage",
    "tag_filter": {"region": "eu"},
    "group_by": ["host"],
    "window": "6h",
    "sampling_interval": "30s",
    "horizon_duration": "1h",
    "levels": [0.5, 0.8]
  }'
```
Expected output: HTTP `200`, one result per series × field.
A series without enough history carries its own error instead of a forecast.

```json
{
  "status": "ok",
  "model": "amazon/chronos-3-mini",
  "levels": [
    0.5,
    0.8
  ],
  "series_total": 2,
  "results": [
    {
      "field": "usage",
      "tags": {
        "host": "a",
        "region": "eu"
      },
      "points_read": 720,
      "step_ms": 30000,
      "forecast": [
        {
          "timestamp": 1700003630000,
          "forecast": 1.3,
          "lower_50": 1.1,
          "upper_50": 1.5,
          "lower_80": 0.9,
          "upper_80": 1.7
        }
      ]
    },
    {
      "field": "usage",
      "tags": {
        "host": "c",
        "region": "eu"
      },
      "status": "error",
      "code": "too_few_points",
      "message": "need >= 10 points, got 4"
    }
  ]
}
```
| Field                                 | Description                                                                                                                  |
|---------------------------------------|------------------------------------------------------------------------------------------------------------------------------|
| `status`                              | `"ok"`                                                                                                                       |
| `model`                               | The model that ran                                                                                                           |
| `levels`                              | The returned levels: each point carries `lower_<percent>` and `upper_<percent>` for each                                     |
| `series_total`                        | Forecasts (series × fields) the request selects before `series_limit`; equals the number of results without it               |
| `results[].field`, `results[].tags`   | The forecast field and the series tags; see [Series](#series)                                                                |
| `results[].points_read`               | Observed history points the model used: cells of the grid that hold data                                                     |
| `results[].step_ms`                   | Spacing of the history and the forecast, in milliseconds                                                                     |
| `results[].forecast[]`                | Points: `timestamp` (epoch ms), `forecast` (the median) and the interval bounds, `null` for a level the model cannot produce |
| `results[].backtest`                  | With `backtest_points`; see [Backtest](#backtest)                                                                            |
| `results[].notes`                     | With notes enabled: `applied` and `skipped` notes; see [Notes](#notes)                                                       |
| `results[].status`, `code`, `message` | Instead of a forecast, when the series cannot be forecast (`too_few_points`)                                                 |
| `notes_warnings`                      | With notes enabled and something to report: run-level warnings; see [Notes](#notes)                                          |
| `notes_issues`                        | Together with `notes_warnings`: the same warnings with codes; see [Notes result](#result)                                    |

The forecast starts one step after the last history point.

#### Forecast a query

```bash
curl --request POST "http://localhost:8181/api/v3/engine/forecast" \
  --header "Authorization: Bearer $INFLUXDB3_ADMIN_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{
    "query": "SELECT date_bin(INTERVAL '"'"'5 minutes'"'"', time) AS time, host, avg(usage) AS usage FROM cpu WHERE time > now() - INTERVAL '"'"'6 hours'"'"' GROUP BY 1, host",
    "horizon_steps": 12,
    "series_limit": 5
  }'
```
#### Multivariate forecast with Chronos-2

```bash
curl --request POST "http://localhost:8181/api/v3/engine/forecast" \
  --header "Authorization: Bearer $INFLUXDB3_ADMIN_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{"source_measurement": "sensor_data", "field": "temperature", "model": "amazon/chronos-2", "covariate_fields": ["humidity", "pressure"], "horizon_steps": 64}'
```
### Backtest

With `backtest_points: N`, the plugin also checks the forecast on the latest history, in the same model call.
It holds out the last N points of each series, forecasts them from the points before them with the same model, levels
and history length, and compares.
Each successful result then carries `backtest`:

```json
{
  "backtest": {
    "points": 11,
    "coverage": {
      "50": 0.545,
      "80": 0.818
    },
    "mae": 2.21
  }
}
```
- `points`: the measured points compared; an empty bucket is skipped.
- `coverage`: per level, the share of those points inside its interval, `null` for a level the model cannot produce.
  A share close to the level means the intervals are calibrated.
- `mae`: the mean absolute difference between the central forecast and the measured points, in the field's units.

`backtest` is `null` when fewer than 10 points precede the held-out ones, or none of these is measured; the forecast is
still returned.
With N up to the horizon, the check does not change the forecast. With a larger N, the model call covers N steps, and
the forecast of a Chronos-2 or Chronos-3 model can differ slightly from the one without the check.
The check reads N more points per series and takes about one more forecast per series.
With N equal to the horizon, it measures accuracy over the same distance as the forecast; a small N gives a noisy
estimate.
N above `max_forecast_points` answers `bad_request`.

### HTTP trigger errors

A request that fails as a whole answers with an HTTP error status and a JSON body:

```json
{
  "status": "error",
  "code": "bad_request",
  "message": "set exactly one of horizon_steps and horizon_duration"
}
```
| Code                | HTTP  | When                                                                                                                                                                                                                                 |
|---------------------|-------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `bad_request`       | `400` | Unknown or invalid parameter, unknown measurement, field or database, a query that does not plan, too many forecasts or forecast points, a series mixing tag sets without `sampling_interval`, a history outside the years 1 to 9999 |
| `model_unavailable` | `503` | The model failed to download or load, or the notes model failed to load while a body note applies                                                                                                                                    |
| `packages_missing`  | `500` | chronos-forecasting is not installed, or its version is not supported                                                                                                                                                                |
| `restart_needed`    | `500` | The packages do not import: they were installed or upgraded after InfluxDB started, or the plugin cannot tell                                                                                                                        |
| `packages_broken`   | `500` | The packages do not import although InfluxDB started after the last install; told apart on Linux only                                                                                                                                |
| `internal`          | `500` | A query, the inference or the write failed, or a forecast row cannot be built                                                                                                                                                        |
| `too_few_points`    | —     | Per series, in `results`, with the request still `200`                                                                                                                                                                               |

`bad_request` also covers `notes_database` without `source_database`, more than 100 body notes, a body note that is
invalid or contradicts another, and body notes sent with a model or a call length that cannot take them; see
[Notes](#notes).

Packages that do not import answer with the import error and what to do:

```json
{
  "status": "error",
  "code": "restart_needed",
  "message": "ImportError: cannot import name 'Chronos3Pipeline' from 'chronos'; chronos-forecasting 3.0.0 is installed: restart InfluxDB if packages were installed or upgraded while it was running"
}
```
The plugin logs a `bad_request` at `WARN` and the other codes at `ERROR`.

## Notes

A note tells a Chronos-3 model something the history cannot show: a planned level shift, a limit, a promotion spike or
a cycle.
The plugin turns each note into a sentence the model reads together with the history.
Notes come from a table in InfluxDB, or from the `notes` list in the body of an HTTP request, or both.

Notes are off until `notes_table` is set or a request carries `notes`; then the forecast of a series that has applicable
notes runs with them, and the others run as without.
They need a Chronos-3 model and a horizon of at most 1024 points; see
[Notes with other models and long horizons](#notes-with-other-models-and-long-horizons).

The library forecasts a series with notes with `symmetric_averaging`, `trend_differencing` and `context_upsampling`
off, so its forecast can differ from the forecast without notes outside the notes' windows too.

### Notes table

`notes_table` names the table, read from `notes_database`, which defaults to the database the data is read from.
A shared table can serve the triggers of every database: set `notes_database` to the database that holds it, and
`source_database` to the database of the data, as the plugin cannot tell the database of its own trigger.
Write notes like any other data:

| Column               | InfluxDB type  | Meaning                                                                                         |
|----------------------|----------------|-------------------------------------------------------------------------------------------------|
| `time`               | row time       | Start of the event, or its moment                                                               |
| `source_database`    | tag            | Database of the series; empty: any                                                              |
| `source_measurement` | tag            | Table of the series; empty: any                                                                 |
| `field`              | tag            | Field of the series; empty: any                                                                 |
| `kind`               | tag            | Kind of the event; see [Kinds](#kinds)                                                          |
| `direction`          | tag            | `up` or `down`; set in every row                                                                |
| data tags            | tags           | Any other tag, such as `host` or `region`: the series must carry it with this value; empty: any |
| `end_time`           | string         | End of the event, RFC 3339; empty: no end                                                       |
| `value`              | float          | Level in the series' units                                                                      |
| `change_pct`         | float, above 0 | Instead of `value`: change as a percent of the recent level, unsigned                           |
| `exact`              | boolean        | States the level `value` itself (`shift` only); without it, see [Kinds](#kinds)                 |
| `factor`             | float, above 1 | How many times noisier (`up`) or calmer (`down`) the series gets (`noise` only)                 |
| `every`              | string         | Period of a recurrence or a cycle: a whole number and `s`, `min`, `h`, `d` or `w`               |
| `until`              | string         | When a recurrence stops, RFC 3339                                                               |
| `ramp_up`            | string         | Length of the rise to the new level (`shift`), as a duration                                    |
| `ramp_down`          | string         | Length of the return (`shift`) or of the fade (`spike`), as a duration                          |
| `shape`              | string         | Shape; its values depend on the kind                                                            |
| `active`             | boolean        | `false`: the note is cancelled; empty: it applies                                               |
| `comment`            | string         | Text for people; the model never sees it                                                        |

- A time is RFC 3339, up to nanoseconds: `2026-12-15T02:00:00Z`. A time without an offset, or a date alone
  (`2026-12-15`), is read as UTC.
- `value`, `change_pct` and `factor` are unsigned; `direction` gives the sign.
- Every column in the table above is reserved. Any other tag of the table is a data tag.
  Any other field is ignored, as only tags scope a note: a data tag written as a field does not restrict the note, which
  then applies to every series the other columns match. In line protocol a data tag goes before the space, with `kind`
  and `direction`.
  A data tag cannot be named like a field column (`value`, `end_time` and so on): InfluxDB refuses to write it.
  A tag named `kind`, `field`, `direction`, `source_measurement` or `source_database` is read as that column, not as a
  data tag.
- The plugin reads the rows that start no later than the end of the forecast. Past 10,000 such rows, cancelled ones
  included, only the newest 10,000 are read, and `notes_warnings` says so.
- A table that does not exist or cannot be read is reported in `notes_warnings` and the log, and the forecast runs
  without it.

### Kinds

| Kind      | `up`                      | `down`                    | Required                                    | Optional                                                                   |
|-----------|---------------------------|---------------------------|---------------------------------------------|----------------------------------------------------------------------------|
| `shift`   | level rises               | level falls               | `time`; `value` or `change_pct`             | `end_time`, `exact`, `ramp_up`, `ramp_down`, `shape`, `every` with `until` |
| `anomaly` | history was too high      | history was too low       | `time`, `end_time`, both inside the history | none                                                                       |
| `spike`   | shock up                  | shock down                | `time`; `value` or `change_pct`             | `ramp_down`, `shape`, `every` with `until`                                 |
| `limit`   | ceiling                   | floor                     | `value`                                     | `time`, `end_time`, `every` with `until`                                   |
| `trend`   | rising drift              | falling drift             | `time`, `end_time`; `value` or `change_pct` | `shape`                                                                    |
| `target`  | series arrives from below | series arrives from above | `time` (when), `value`                      | none                                                                       |
| `noise`   | noisier                   | calmer                    | `time`, `factor`                            | `end_time`                                                                 |
| `cycle`   | peak of a cycle           | trough of a cycle         | `time` (a peak or trough), `every`          | `end_time`                                                                 |

- A column a kind does not list makes the note invalid. Exactly one of `value` and `change_pct` where a kind takes
  either; `exact` needs `value`.
- `shift`: without `end_time` the shift is lasting. `shape` (`steady` or `curve`) describes the ramps, so it needs
  `ramp_up` or `ramp_down`. A `shift` with `ramp_down` needs `end_time`. With `every`, `end_time` is the length of each
  repeat and is required.
  A lasting shift states `value` as the level the series goes to. A shift with `end_time` states it as a change from
  the series' recent level, so on a series with a daily or weekly cycle the forecast in the window moves by that change
  from its own level there and need not reach `value`. With `exact` the note states the level `value` itself; a model
  follows an exact 0 most closely.
- `anomaly`: marks a stretch of the history that was unusually high or low; the plugin measures its size from the data.
  It has no `value`.
- `spike`: `shape` is the fade, `exponential` or `linear`; without `ramp_down` the spike is a one-step impulse and the
  fade is not stated. With `every` it is the shape of each spike, `bell`, `plateau` or `tent`, and `ramp_down` is not
  allowed.
- `limit`: `time` may be left out, which means the limit has held since before the history; a table row always has a
  time, so this form is for a request body. A `limit` with `every` needs `time` and `end_time`.
- `trend`: `shape` is `steady`, `accelerating` or `easing`.
- `cycle`: a peak (`up`) or a trough (`down`) of a cycle of period `every`. The peak and the trough of one period are
  two notes. A period the history repeats more than about 10 times is skipped, as the model sees such a cycle by
  itself. `end_time` must be less than half of `every` after `time`.
- `every` and `until` repeat a `shift`, `limit` or `spike`; `until` needs `every`, and `every` must be longer than the
  event. Monthly repeats are not supported. The `value` of a repeated note is measured against the series' level
  outside the note's own windows, so `time` can be its first occurrence however long ago.
- `end_time` and `until` must be later than `time`; `change_pct` is above 0; `factor` is above 1.
- Times snap to the grid of the series; a ramp is counted in grid steps (`ramp / step`, rounded). A ramp shorter than
  2 steps is not stated.

### Which series a note applies to

A note applies to a series when all of these hold:

- `source_database` is empty or equals the `source_database` setting. Without that setting the plugin does not know the
  database of the series, so only notes with an empty `source_database` apply, and the others are counted in one
  warning that advises setting `source_database`.
- `source_measurement` is empty or equals the series' table. With `query`, the query's table when it reads only one.
- `field` is empty or equals the series' field. With `query`, the name of the numeric column.
- The series carries every data tag of the note, with the same value. A series without that tag does not match.

Name the table, the field and the tags as they are written in the data.
The tags the plugin adds to forecast rows, `model` and `forecast_id`, are not filters: a note is a fact about the
series, not about a forecast.

A note about an event that has already begun is measured against the level before it.

### Cancelling and correcting rows

- Cancel a note by writing the same row again, with the same tags and `time`, and `active=false`.
- Correct a field (`value`, `end_time`, `comment`, and so on) by writing the same row again, with the same tags and
  `time`: InfluxDB merges it into the existing point.
- A rewrite changes values but cannot remove a field. To drop `end_time`, `exact` or a ramp, write a new row with
  another `time` and cancel the old one.
- A cancelled row applies again only when it is rewritten with `active=true`.
- Correct a tag (`kind`, `direction`, a data tag) or `time` by cancelling the old row and writing a new one.

### Notes in the request body

`notes` is a list of at most 100 flat objects with the names of the table's columns; a key that is not a column is a
data tag.
`time`, `end_time` and `until` are RFC 3339 strings; a time without an offset, or a date alone, is read as UTC.

```json
{
  "time": "2026-12-15T02:00:00Z",
  "end_time": "2026-12-15T06:00:00Z",
  "kind": "shift",
  "direction": "down",
  "value": 0,
  "host": "web-1"
}
```
Body notes are laid over the table's notes, as a new write over an old one.
The key of a note is `source_database`, `source_measurement`, `field`, `kind`, `direction`, the data tags and `time`.

- A key that is not in the table adds a note.
- A key that is in the table replaces the table's note.
- A key that is in the table with `"active": false` cancels the table's note for this request only.
- A note with another `kind`, `direction`, tag or `time` is another key, so the table's note stays. To replace it with
  such a note, send both: the old key with `"active": false` and the new note.

### Skipped and refused notes

A note is **invalid** when it breaks a rule of its kind: an unknown `kind` or `direction`, a missing or misplaced
column, a value that is not a number or lies outside its bounds, an `end_time` that is not later than `time`, or a
`direction` that contradicts the data (a `shift` down to a `value` above the series' recent level, an `anomaly` whose
data in the window moved the other way).
The recent level is the median of the last eighth of the observed history, at least 8 points.

A note is **inapplicable** when it is valid but the series gives it nothing to say, for example:

- its event lies wholly outside the history and the forecast;
- an `anomaly` whose window is not inside the history;
- a `value`, or an `anomaly`'s shift, within 2% of the history's range of the series' level;
- an event that began before the model's history, whose `value` has no level before it to be measured against;
- a recurrence with no occurrence in the forecast;
- a `cycle` that is too short, too frequent or on a flat history, or a fourth cycle period: a series states at most 3,
  the shortest;
- a `target` before the forecast window, or a `limit` that ended before it;
- a `limit` without `end_time` that is a ceiling below the lowest value of the history or a floor above its highest:
  it states a move, so write a `shift` to that level instead;
- a `change_pct` of a series whose recent level is 0;
- a size or limit no sentence can state, such as a ramp longer than the sentence allows.

A recurrence whose window is in force at the forecast start applies.

Two notes **contradict** each other when they share steps of a series and cannot both hold: two `shift` notes with
`exact` and different `value`, a `limit` down above a `limit` up, an `exact` shift beyond a limit, two `noise` notes of
another direction or `factor`, an `anomaly` up and an `anomaly` down, two `target` notes at one moment with different
`value`, or the peak and trough of one cycle on the same steps.
Other overlaps are not contradictions: the model reads all the sentences.

The model reads the notes of a series together, so several notes can weaken each other, also in separate windows, and
their order changes the forecast: the table's notes come first, newest first, then the request's in the order they are
sent.

| Source of the note       | Invalid                                                       | Inapplicable                                                                        | Contradicting                                               |
|--------------------------|---------------------------------------------------------------|-------------------------------------------------------------------------------------|-------------------------------------------------------------|
| Request body             | `400 bad_request` with the reason; nothing is forecast        | In `skipped` with the reason, also when wholly outside the history and the forecast | `400 bad_request` when either note is from the body         |
| Table, HTTP trigger      | In `notes_warnings` or `skipped` with the reason, and the log | In `skipped` with the reason; wholly outside the history and the forecast: ignored  | Both notes in `skipped` with `contradicts ...`, and the log |
| Table, scheduled trigger | In the log with the reason                                    | Not reported                                                                        | Both notes skipped, in the log                              |

Each series is checked against its own horizon.

A request also answers `400 bad_request` when `notes` is not a list of objects or holds more than 100 notes, or when two
body notes have the same key.

A run reports at most 20 invalid table notes one by one; the rest are counted in one line, such as
`and 5 more invalid notes in 'forecast_notes'`. `notes_warnings` counts the rows that break a rule. The log also
counts table notes refused for a series, against its data or for contradicting another note, once per series.
`notes_issues` lists every row that breaks a rule, and the `skipped` list of a series is not capped.

### Notes with other models and long horizons

When the model is not a Chronos-3 model, or the horizon, or the length of the model call with `backtest_points`, is
more than 1024 points:

- notes from the table are not used and the forecast runs without them, with the reason in `notes_warnings` and the
  log;
- notes in the body, a cancelling note included, answer `400 bad_request`.

When the notes model does not load, which is Qwen3 (see [Cost](#cost-and-offline-servers)):

- a body note that applies answers `503 model_unavailable`;
- notes from the table only: the forecast runs without notes, with a warning in `notes_warnings` and the log.

### Result

- The HTTP response of a series has `notes`: `applied`, the notes the model was told about, and `skipped`, the notes
  that were not, each with a `reason` and its `code`.
  A note is shown as its `time`, `kind` and `direction`; a `limit` without `time` shows `null`.
  Its `note` holds the [key](#notes-in-the-request-body) of the note: `time_ns` (the time in nanoseconds, as a string, or
  `null`), `source_database`, `source_measurement`, `field`, `kind`, `direction` and `tags`.
  `notes_warnings` in the response lists the warnings of the run: an unreadable table, table notes that break a rule,
  notes that need `source_database`, the notes model that did not load.
  `notes_issues` lists the same warnings as objects with `code`, `message` and `note`, the key of the note for
  `invalid_note` and `null` for the other codes.
- A scheduled trigger returns no response: it logs the warnings and the notes that break a rule at `WARN`.
- The rows the forecast writes carry the integer field `notes`, the number of applied notes of the series, when notes
  are enabled in the run (`notes_table` set or `notes` in the request); otherwise the field is not written.
  A `group_by` tag or a query key named `notes` is then refused, like the other names of the
  [stored rows](#output-data-structure).
- With `backtest_points` the backtest uses the same notes, with steps counted from the point where the history is cut.
  A note about an event inside the held-out stretch becomes a note about the future for the backtest; a note that does
  not hold at the cut is left out of the backtest.

| `code` in `skipped`  | When                                                                               |
|----------------------|------------------------------------------------------------------------------------|
| `invalid`            | The note contradicts the data of the series                                        |
| `contradiction`      | The note contradicts another note                                                  |
| `too_little_history` | The series has fewer than 8 observed points                                        |
| `notes_model_failed` | The notes model did not load                                                       |
| `outside_window`     | A note of the request lies wholly outside the history and the forecast             |
| `not_applicable`     | Any other [inapplicable](#skipped-and-refused-notes) note                          |

| `code` in `notes_issues`  | When                                                                          |
|---------------------------|-------------------------------------------------------------------------------|
| `table_not_found`         | The notes table does not exist                                                |
| `table_unreadable`        | The notes table could not be read                                             |
| `too_many_notes`          | The table holds more than 10,000 notes; only the newest are read              |
| `invalid_note`            | A row of the table breaks a rule                                              |
| `source_database_missing` | Notes name a `source_database` and the setting is not set                     |
| `model_not_supported`     | The model is not a Chronos-3 model                                            |
| `horizon_too_long`        | The horizon, or the model call with `backtest_points`, is over 1024 points    |
| `notes_model_failed`      | The notes model did not load                                                  |

A response where one table note is skipped and one table row breaks a rule, with the other fields left out:

```json
{
  "status": "ok",
  "results": [
    {
      "field": "usage",
      "tags": {"host": "web-1"},
      "notes": {
        "applied": [],
        "skipped": [
          {
            "time": "2026-01-15T02:00:00+00:00",
            "kind": "shift",
            "direction": "up",
            "reason": "direction: up, but value 50 is below the recent level 103",
            "code": "invalid",
            "note": {
              "time_ns": "1768442400000000000",
              "source_database": null,
              "source_measurement": "cpu",
              "field": "usage",
              "kind": "shift",
              "direction": "up",
              "tags": {"host": "web-1"}
            }
          }
        ]
      }
    }
  ],
  "notes_warnings": [
    "note {'time': '2026-01-15T04:00:00+00:00', 'kind': 'shift', 'direction': 'sideways'} in 'forecast_notes': direction: expected one of up, down, got 'sideways'"
  ],
  "notes_issues": [
    {
      "code": "invalid_note",
      "message": "note {'time': '2026-01-15T04:00:00+00:00', 'kind': 'shift', 'direction': 'sideways'} in 'forecast_notes': direction: expected one of up, down, got 'sideways'",
      "note": {
        "time_ns": "1768449600000000000",
        "source_database": null,
        "source_measurement": null,
        "field": null,
        "kind": "shift",
        "direction": "sideways",
        "tags": {"host": "web-1"}
      }
    }
  ]
}
```
An issue that is not about one note has `"note": null`:

```json
{
  "notes_issues": [
    {
      "code": "model_not_supported",
      "message": "notes need a Chronos-3 model, got 'amazon/chronos-2'; forecasting without notes",
      "note": null
    }
  ]
}
```
### Notes examples

A table row, in line protocol, for a shift down to 0 on host `web-1` from 2026-01-15 02:00 UTC to 06:00 UTC:

```text
forecast_notes,kind=shift,direction=down,host=web-1 end_time="2026-01-15T06:00:00Z",value=0 1768442400000000000
```
A scheduled trigger that reads it:

```bash
influxdb3 create trigger \
  --database mydb \
  --path chronos_forecasting.py \
  --trigger-spec "every:1h" \
  --trigger-arguments "source_measurement=cpu,field=usage,group_by=host,model=amazon/chronos-3-small,horizon_steps=24,notes_table=forecast_notes" \
  chronos_forecast_notes
```
An HTTP request with a note of its own and the cancellation of a table note:

```bash
curl --request POST "http://localhost:8181/api/v3/engine/forecast" \
  --header "Authorization: Bearer $INFLUXDB3_ADMIN_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{
    "source_measurement": "cpu",
    "field": "usage",
    "group_by": ["host"],
    "model": "amazon/chronos-3-small",
    "horizon_steps": 24,
    "notes_table": "forecast_notes",
    "notes": [
      {"time": "2026-01-15T03:00:00Z", "kind": "limit", "direction": "up", "value": 90, "end_time": "2026-01-15T05:00:00Z"},
      {"time": "2026-01-15T02:00:00Z", "kind": "shift", "direction": "down", "host": "web-1", "active": false}
    ]
  }'
```
The example assumes a history that ends shortly before 2026-01-15 03:00 UTC.
Expected output for host `web-1`: the limit applies and the table's shift is cancelled.

```json
{
  "notes": {
    "applied": [
      {
        "time": "2026-01-15T03:00:00+00:00",
        "kind": "limit",
        "direction": "up",
        "note": {
          "time_ns": "1768446000000000000",
          "source_database": null,
          "source_measurement": null,
          "field": null,
          "kind": "limit",
          "direction": "up",
          "tags": {}
        }
      }
    ],
    "skipped": []
  }
}
```
### Cost and offline servers

- The notes model is `Qwen/Qwen3-Embedding-0.6B`.
  It downloads on the first forecast with an applied note, about 1.2 GB, and needs about 3.3 GB of memory at its peak.
  The server keeps one copy, shared by all Chronos-3 models and triggers; a forecast without notes never loads it.
- A server without internet needs the model in the Hugging Face cache beforehand: download
  `Qwen/Qwen3-Embedding-0.6B` into `HF_HOME` and start InfluxDB with `HF_HUB_OFFLINE=1`.

## Forecasting details

### Value formats

- In trigger arguments, headers and the query string every value is a string: lists are space-separated
  (`group_by=host region`, `levels=0.5 0.8`), and `tag_filter` is space-separated `tag=value` pairs with one value per
  tag.
- The JSON body and the TOML file take native lists and objects.
- **Durations** are a whole number and a unit: `s`, `min`, `h`, `d` or `w` (`30s`, `5min`, `6h`, `7d`).
- The CLI splits `--trigger-arguments` at every comma, so a `query` or `sql_filter` with a comma (`host IN ('a', 'b')`)
  goes in the TOML file or the request.

### Models

| Model                                                  | Interval levels | History used | Native horizon |
|--------------------------------------------------------|-----------------|--------------|----------------|
| `amazon/chronos-bolt-tiny`, `-mini`, `-small`, `-base` | up to 0.8       | 2048 points  | 64 steps       |
| `amazon/chronos-2`                                     | up to 0.98      | 8192 points  | 1024 steps     |
| `amazon/chronos-3-tiny`, `-mini`, `-small`             | up to 0.99      | 32768 points | 1024 steps     |
| original Chronos (`amazon/chronos-t5-*`)               | any             | 512 points   | 64 steps       |

- The default is `amazon/chronos-3-mini`. `amazon/chronos-bolt-tiny` is the smallest and fastest model.
- A horizon past the native one is extended autoregressively, at lower quality, and the plugin logs a warning.
- A level whose bounds fall outside the quantiles the model was trained on is left out rather than extrapolated:
  Chronos-Bolt is trained on quantiles 0.1–0.9, Chronos-2 on 0.01–0.99.
- Chronos-T5 builds its intervals from 20 samples, so levels above 0.9 are close to the samples' minimum and maximum.
- `covariate_fields` needs a Chronos-2 or Chronos-3 model, checked once the model loads; a gap in a covariate is passed
  as missing.
- A Chronos-3 model forecasts every series on its own: `cross_learning` is off.
  It keeps Chronos-3's defaults `clip_nonnegative` and `snap_integers`, so a series that never goes below 0 is forecast
  at or above 0, and the forecast of a series of whole numbers is rounded to whole numbers (an interval bound
  interpolated between quantiles may stay fractional).
- A Chronos-3 model with [notes](#notes) takes a horizon of up to 1024 points.
- The model loads on the first forecast that needs it and stays loaded for later runs; a request whose series all have
  too few points loads no model.

### Series

- Without `group_by` all rows matching the filters form one series; with it, each distinct combination of the `group_by`
  tags is its own series.
  With `query`, each distinct combination of the key columns is.
- A series' `tags` hold the `group_by` tags and every other tag that all its rows carry with one value; a tag missing
  from some rows is left out.
  When the data changes which tags a series carries, for example a second host appears, the forecast goes to a new
  series.
- `results` are ordered by the series' `group_by` tags, or the query's key columns, compared as text with a missing
  value last, then by field name.
  `series_limit: N` keeps the first N forecasts in this order and skips the rest without an error; `series_total` in the
  response counts them all, so a chart can say "the first 5 of 12".
  In measurement mode skipped series are neither read nor checked for mixed tag sets; with `query` the result is read
  whole, then cut.
  The scheduled trigger logs how many it kept.
- Without `sampling_interval`, a series whose rows come from several tag sets writing at the same time within its last
  `point_limit` points (all of `window` when only it is set) is refused with `bad_request`, for example several hosts
  without `group_by`, or the per-core rows of Telegraf's `cpu` measurement: interleaved, they would form a saw-tooth.
  Add the tags the message names to `group_by`, pin them with `tag_filter`, or set `sampling_interval` to forecast their
  mean per bucket.
  A tag that changes value over time, such as a version after an upgrade, does not make a series mixed; one that flips
  back and forth, such as a status, does, so set `sampling_interval` for it.
  With `query` the plugin cannot see tag sets, so the query has to keep series apart.
- When the forecast is written, a `group_by` tag or a query key column named like a column of the
  [stored rows](#output-data-structure) is refused with `bad_request`: as a tag it would break the row or merge series.

### History

- The plugin reads at most the model's context per series (the History used column of [Models](#models)); `window`
  and `point_limit` narrow it further.
  With neither, it keeps the last 512 cells.
- Without `window`, a read in measurement mode covers `point_limit` buckets of `sampling_interval` back from now (at
  most 365 days, plus `backtest_points` and the bucket still filling), or the last day of raw points.
  This keeps every read bounded by time: an unbounded read would scan the whole table on each call, and on {{% product-name %}}
  Core it hits `query-file-limit` (432 files).
  Pick `sampling_interval` so that this covers several seasonal cycles: `1h` with the default 512 buckets is 21 days.
  With `query` there is no default window; see [Forecasting a query](#forecasting-a-query).
- `history_end` sets where history ends, in both modes. The window still counts back from now, and `point_limit`,
  `backtest_points` and the series apply to the history this gives.
  - `latest`, the default: at the latest row, so rows with later timestamps are read too, and the forecast continues
    after them.
  - `now`: at the plugin's clock, so a later row is not read until its time comes.
  - `now+<duration>`: rows up to that long after now, such as `now+1h` for a device whose clock runs up to an hour
    fast, or `now+7d` for a plan written a week ahead.

  With `sampling_interval`, `now` and `now+<duration>` end at the last full bucket before that end, and in every case a
  last bucket that ends after now is left out, as it may still be filling: the plugin can't tell a bucket written ahead
  from one a fast clock is filling. Data written ahead usually lies on a grid already and needs no `sampling_interval`.
  The window starts at the first bucket edge inside it, so every bucket read is whole.
- Chronos reads points as equally spaced, so history reaches the model on a grid.
  With `sampling_interval` the cells are its buckets, aligned like `date_bin`.
  Without it, the step is the median spacing of the points, rounded to a round unit about 1% of it (so 10 s, 1 h or 1
  week stay exact), and each point goes to the nearest cell of a grid that keeps the rhythm most points follow.
  Points in one cell are averaged, and an empty cell is passed as a gap, which Chronos treats as missing.
- A series needs at least 10 observed points; fewer answers `too_few_points` for that series, naming the window read,
  and how many whole buckets of `sampling_interval` fit in it when that is fewer than 10.

### Forecasting a query

With `query`, the plugin runs the SQL against `source_database` and forecasts what it returns:

- **time**: the column named `time`, so the query aliases its timestamp `AS time`.
  No `time` column answers `bad_request`.
- **series keys**: the text and boolean columns; each distinct combination is one series.
- **values**: the numeric columns; each is forecast on its own, per series.
  A result without a numeric column answers `bad_request`.
  A timestamp column other than `time` (`max(time) AS last_seen`) reaches the plugin as an integer and is forecast as a
  number, so leave such columns out of the query.
- **column types**: the Processing Engine passes `BIGINT`, `BIGINT UNSIGNED`, `DOUBLE`, `BOOLEAN`, text and timestamp
  columns to plugins.
  A query that returns another type (`INT`, `REAL`, `DECIMAL`, an array or a struct) fails with `internal`, so cast such
  a column, for example `CAST(x AS DOUBLE)`.
- **source measurement**: taken from the query's plan (`EXPLAIN`).
  When the query reads one measurement, it is the `source_measurement` tag and names the default `target_measurement`;
  with several, writing needs `target_measurement`.

`window`, `point_limit`, `sampling_interval` and `history_end` apply to the query's result.
The plugin reads the whole result into memory before `point_limit` cuts it, so the query must bound its own time range
(`WHERE time > now() - INTERVAL '6 hours'`), above all in a scheduled trigger, which runs it on every run.
With `window`, the server filters the result by its `time` column, as
`SELECT * FROM (<query>) WHERE time > now() - <window>`; a query that cannot be wrapped this way, such as one with an
integer `time`, is read whole and filtered by the plugin, which logs a warning.

With the default `history_end` of `latest`, rows with later timestamps stay, and the forecast continues after them, as
with day-ahead prices; `now` leaves them out. See [History](#history).

### Output data structure

The scheduled trigger, and an HTTP request with `write_results`, write one row per forecast point to
`target_measurement`.

Tags:

- `field`: the forecast field
- `model`: the full model ID, as in the response
- `source_measurement`: the source measurement; with `query`, only when it reads one
- `forecast_id`: when set
- the series tags, as in the response `tags`, except one named like a tag or field of the row, which is left out

Fields:

- `forecast` (float): the central forecast, the median
- `lower_<percent>`, `upper_<percent>` (float): interval bounds, for example `lower_80`, `upper_97.5`
- `step` (integer): the forecast step, `1` for the first point after the history
- `points_read` (integer): observed history points the model used, that is cells of the grid that hold data
- `run_time` (string): when the run happened, UTC to the second, for example `2026-10-26T12:00:00Z`
- `notes` (integer): the number of notes applied to the series; written only when notes are enabled in the run

Timestamp: `time`, the forecast point's time in nanoseconds.

A later run overwrites the points it repeats: buckets of `sampling_interval` and the grid of raw points keep their
timestamps from run to run.
A longer horizon from an earlier run remains, so read the latest `run_time`.
Two triggers that forecast one series with different settings, for example different horizons, write to the same rows;
give each its own `forecast_id` and read by it.

### Security

- `sql_filter` is inserted into the query as is.
  It can reference any table of the source database, for example in a subquery.
- The plugin reads `source_database` and writes `target_database` with the Processing Engine's rights, not the caller's.
  Only an admin token can call an HTTP trigger, so whoever calls it can already read every database.

### Forecast interface manifest

[`forecast_interface.json`](https://github.com/influxdata/influxdb3_plugins/blob/main/influxdata/chronos_forecasting/forecast_interface.json) describes this plugin under the
[shared forecasting interface](https://github.com/influxdata/influxdb3_plugins/blob/main/docs/FORECASTING_INTERFACE.md),
contract version 1: the engine's name and description, its modes, filters, history and horizon controls, models with
their labels and limits, and advanced parameters, among them `history_end`, an optional shared key of the interface, and
`notes_table` and `notes_database`.
An app can read it from the plugin's registry package to configure its UI.
The plugin never reads it: it validates every request on its own and runs any model the library can load.

## Code overview

### Key functions

- **`process_request(influxdb3_local, query_parameters, request_headers, request_body, args=None)`**: HTTP entry point;
  returns the response body and its HTTP status.
- **`process_scheduled_call(influxdb3_local, call_time, args=None)`**: scheduled entry point; writes every run and logs
  errors with their code.
- **`_load_settings(args, names, request_layers)`** / **`_resolve(cfg, scheduled)`**: merge every settings source with
  `influxdata-plugin-utils`, resolve the choices between keys by the highest source, validate each value, and check the
  parameters against each other, including the horizon against `max_forecast_points` when its length in points does not
  depend on the data.
- **`_measurement_plan(influxdb3_local, req)`** / **`_read_measurement(influxdb3_local, req, plan, limit)`**: check the
  names against the schema, find the series and their single-valued tags with one aggregate query (which also enforces
  `max_series` and `series_limit`, keeping only the chosen series with `_chosen_series`), and refuse a series mixing tag
  sets that write at the same time, before the model loads; then read the history of every series in one query, at most
  `limit` points each, averaging rows that share a timestamp.
  Every query reads from the window's start up to `history_end`.
- **`_query_measurements(influxdb3_local, req)`** / **`_read_query(influxdb3_local, req)`**: plan the query with
  `EXPLAIN` for its source measurement, run it before the model loads (with `window` as a filter the server applies when
  the query can be wrapped), keep its rows before `history_end`, split the result into series by column type, sort
  them, and apply `series_limit`.
- **`_drop_unfinished_bucket(series, req)`**: leaves out a last `sampling_interval` bucket that ends after now, as it
  may still be filling; the clock is read there, after the model has loaded.
- **`_history_limit(pipeline, req)`** / **`_regularize(series, req, limit)`**: cap the history at `point_limit` and the
  model's context, and lay it on a grid: the `sampling_interval` buckets, or, for raw points, a grid at their median
  spacing that keeps their rhythm (`_grid_anchor`); empty cells are gaps.
- **`_pipeline_for(influxdb3_local, req, task_id)`**: loads the model when a series has enough points, either from the
  row counts or, when rows arrived between two queries, from the history read, and checks it for covariates.
- **`_quantile_plan(pipeline, levels)`** / **`_predict(pipeline, inputs, horizon, quantiles)`**: turn each level `L`
  into the quantiles `(1 − L) / 2` and `(1 + L) / 2`, and forecast every series in one `predict_quantiles` call.
- **`_split_backtest(series, limit, held_out)`** / **`_backtest_result(matrix, actual, level_columns, median)`**: hold
  out the last `backtest_points` cells as the backtest's input of the same length as the forecast's, and score its
  forecast against them: the share inside each level and the MAE.
- **`_parse_note(raw, origin)`** / **`_read_table_notes(influxdb3_local, req, span_end_ns)`**: validate one note and
  read the notes table; a table that cannot be used is reported, never raised.
- **`_series_notes(candidates, series, source, req, ctx)`** / **`_note_statement(note, ctx)`**: match the notes to a
  series, turn each into the sentence Chronos-3 reads, and set aside the invalid, inapplicable and contradicting ones.
- **`_plan_notes(...)`** / **`_predict_noted(pipeline, encoder, items, length, quantiles)`**: collect the run's notes,
  load the notes model when a note applies, and forecast the series with notes through `predict_df`.
- **`_load_model(model_id, influxdb3_local, task_id)`**: loads a model once and keeps the two most recently used ones
  for later runs.
  The module is reloaded on every run, so the loaded models and a load lock live in a module registered in
  `sys.modules`.
  Loads are serialized: transformers' `from_pretrained` swaps process-wide functions while it builds a model, and
  overlapping loads could leave weight tying switched off for good.

### Docker environment notes

The plugin sets environment variables at import time for Docker compatibility:

- `USER=influxdb3` — HuggingFace Hub requires a username
- `HF_HOME=/tmp/hf_cache` — writable cache directory for model downloads
- `HOME=/tmp` — fallback home directory for unmapped UIDs
- `TORCHDYNAMO_DISABLE=1` — disables `torch.compile` to avoid conflicts in embedded Python
- `HF_HUB_DISABLE_PROGRESS_BARS=1`, `TQDM_DISABLE=1` — disable tqdm/HuggingFace progress bars

These are no-ops when running outside Docker with a normal user environment.

## Troubleshooting

### Common issues

**`ModuleNotFoundError` or `ImportError` from `torch` or `chronos`**

- The run stops before reading any data; the plugin log and the HTTP response carry the code and the import error.
- `restart_needed`: restart InfluxDB; the server still runs the packages it loaded before the install or upgrade.
- `packages_missing`: install the packages from [Installation steps](#installation-steps) and restart InfluxDB.
- `packages_broken`: a restart does not help; reinstall the package the import error names, then restart InfluxDB.

**`model_unavailable`**

- The first run downloads the model from HuggingFace, so the InfluxDB host needs internet access and a writable
  `HF_HOME`; in Docker the plugin sets `HF_HOME=/tmp/hf_cache`.
- For air-gapped environments, pre-download the model and set `model` to its local path.
- If the message says the model loaded with weights missing, another plugin loaded a transformers model at the same
  moment; restart InfluxDB.

**`too_few_points`**

- A series needs at least 10 observed points in the window the message names; see [History](#history) for the default
  window.
  Widen `window`, set `sampling_interval` for sparse data, or raise `point_limit`.

**`bad_request: rows of the series ... come from several tag sets writing at the same time`**

- Without `sampling_interval`, rows of several tag sets of one series would interleave.
  Add the tags the message names to `group_by`, pin them with `tag_filter`, or set `sampling_interval` to forecast their
  mean per bucket.

**`bad_request: ... more forecasts than max_series`**

- `group_by` or a query produced more series × fields than `max_series`.
  Set `series_limit` to forecast the first ones, narrow the request with `tag_filter` or `sql_filter`, or raise
  `max_series`.

**`bad_request: ... more than max_forecast_points`**

- The horizon in points is longer than `max_forecast_points`; `horizon_duration` is converted by the data spacing, so a
  fine spacing makes many points.
  Shorten the horizon, set `sampling_interval`, or raise `max_forecast_points`.

**`bad_request: ... clashes with a column of the stored forecast rows`**

- A `group_by` tag or a query key column is named like a column the plugin writes, such as `step` or `model`.
  Forecast with a query that renames it, for example `SELECT time, step AS process_step, usage FROM process`, or
  forecast without writing.

**`internal: the query failed: unsupported Arrow type for Python conversion`**

- The query returns a column type the Processing Engine does not pass to plugins, such as `INT`, `REAL`, `DECIMAL`, an
  array or a struct.
  Cast it to `BIGINT`, `DOUBLE` or `VARCHAR` in the query.

**`bad_request: no time column in query result`**

- Alias the query's timestamp `AS time`, for example `date_bin(INTERVAL '5 minutes', time) AS time`.

**`internal: forecast computed but its rows cannot be built`**

- The engine's `LineBuilder` refuses some names, such as a measurement, tag or column name with a space.
  Rename it in the query with an alias, or forecast without writing.

**`bad_request` for covariates**

- `covariate_fields` needs a Chronos-2 or Chronos-3 model, checked once the model loads, and does not apply to `query`.

**`notes_warnings`: `notes table ... not found`**

- `notes_table` names a table that does not exist in `notes_database`, or in the database the data is read from when
  that is unset. The forecast runs without notes.
  Create the table by writing a note, or fix the name; see [Notes table](#notes-table).

**`notes_warnings`: notes that name a `source_database`**

- Notes with a `source_database` apply only when the `source_database` setting names the database of the data.
  Set it, or leave `source_database` empty in the notes.

**A note is in `skipped`, or missing from `applied`**

- Read its `reason`; see [Skipped and refused notes](#skipped-and-refused-notes).
  Check that the note's `source_measurement`, `field` and data tags equal the series' as written in the data.

**`bad_request` for a body note**

- A body note that breaks a rule, contradicts another note, or is sent with a model that is not Chronos-3 or a horizon
  past 1024 points refuses the request; the message names the note.
  Fix the note, or use `notes_table` for notes that may be dropped.

**`model_unavailable` for notes in the body**

- The notes model, `Qwen/Qwen3-Embedding-0.6B`, did not download or load.
  Give the server internet access, or fill the Hugging Face cache beforehand and set `HF_HUB_OFFLINE=1`; see
  [Cost and offline servers](#cost-and-offline-servers).
  Table notes alone do not fail the forecast: it runs without them and `notes_warnings` says why.

**A scheduled trigger fails at the first comma**

- `--trigger-arguments` splits at every comma, so a `query` or `sql_filter` with one is cut or refused; set it in the
  TOML file.

**Slow inference**

- A larger model takes longer: `amazon/chronos-3-small` several times longer than the default
  `amazon/chronos-3-mini`. `amazon/chronos-bolt-tiny` (~8M parameters) is the fastest on CPU.
- Series with notes are forecast in separate model calls, and the first forecast with an applied note loads the notes
  model.
- Only the first run after a restart loads the model; later runs reuse it.


## Logging

Logs are stored in the `_internal` database (or the database where the trigger is created) in the `system.processing_engine_logs` table. To view logs:

```bash
influxdb3 query --database _internal "SELECT * FROM system.processing_engine_logs WHERE trigger_name = 'your_trigger_name'"
```

Log columns:
- **event_time**: Timestamp of the log event
- **trigger_name**: Name of the trigger that generated the log
- **log_level**: Severity level (INFO, WARN, ERROR)
- **log_text**: Message describing the action or error

## Report an issue

For plugin issues, see the Plugins repository [issues page](https://github.com/influxdata/influxdb3_plugins/issues).

## Find support for {{% product-name %}}

The [InfluxDB Discord server](https://discord.gg/9zaNCW2PRT) is the best place to find support for InfluxDB 3 Core and InfluxDB 3 Enterprise.
For other InfluxDB versions, see the [Support and feedback](#bug-reports-and-feedback) options.
<!-- prose-lint on -->
<!-- END GENERATED PLUGIN CONTENT -->
