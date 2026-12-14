<!-- BEGIN GENERATED PLUGIN CONTENT -->
<!-- prose-lint off -->
The Downsampler Plugin enables time-based data aggregation and downsampling in InfluxDB 3. Reduce data volume by aggregating measurements over specified time intervals using functions like avg, sum, min, max, median, count, stddev, first_value, last_value, var, or approx_median. The plugin supports both scheduled batch processing of historical data and on-demand downsampling through HTTP requests. Each downsampled record includes metadata about the original data points compressed.

## Configuration

When you create a trigger with the CLI, pass plugin settings as comma-separated `key=value` pairs to `--trigger-arguments`.
The CLI splits the list at every comma, so a value can't contain one.
For the HTTP API, use the `trigger_arguments` field.
Some plugins support TOML configuration files, which can be specified using the plugin's `config_file_path` parameter.

If a plugin supports multiple trigger specifications, some parameters may depend on the trigger specification that you use.

### Plugin metadata

This plugin includes a JSON metadata schema in its docstring that defines supported trigger types and configuration parameters. This metadata enables the [InfluxDB 3 Explorer](https://docs.influxdata.com/influxdb3/explorer/) UI to display and configure the plugin.

### Scheduled trigger parameters

| Parameter            | Type    | Default    | Description                                                                                                                                                                               |
|----------------------|---------|------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `source_measurement` | string  | required   | Source measurement containing data to downsample                                                                                                                                          |
| `target_measurement` | string  | required   | Destination measurement for downsampled data                                                                                                                                              |
| `window`             | string  | required   | Time window for each downsampling job. Format: `<number><unit>` (for example, "1h", "1d")                                                                                               |
| `interval`           | string  | "10min"    | Time interval for downsampling. Format: `<number><unit>` (for example, "10min", "2h", "1d")                                                                                             |
| `calculations`       | string  | "avg"      | Aggregation functions. Single function or dot-separated field:aggregation pairs                                                                                                           |
| `specific_fields`    | string  | all fields | Dot-separated list of fields to downsample (for example, "co.temperature")                                                                                                               |
| `excluded_fields`    | string  | none       | Dot-separated list of fields and tags to exclude from downsampling results                                                                                                                |
| `tag_values`         | string  | none       | Tag filters. Format: `tag:value1@value2@value3` for multiple values                                                                                                                       |
| `offset`             | string  | "0"        | Time offset to apply to the window                                                                                                                                                        |
| `target_database`    | string  | none       | Database for storing downsampled data. If not set, the plugin writes to the trigger's database.                                                                                           |
| `max_retries`        | integer | 5          | Maximum number of retries for write operations                                                                                                                                            |
| `enable_full_logging` | boolean | false      | When `true`, full exception messages are written to logs. When `false` (default), only the exception type is logged, to avoid leaking sensitive values. Enable temporarily for debugging. |

### HTTP request parameters

Send these parameters as JSON in the HTTP POST request body:

| Parameter             | Type    | Default      | Description                                                                                                                                                                               |
|-----------------------|---------|--------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `source_measurement`  | string  | required     | Source measurement containing data to downsample                                                                                                                                          |
| `target_measurement`  | string  | required     | Destination measurement for downsampled data                                                                                                                                              |
| `interval`            | string  | "10min"      | Time interval for downsampling. Format: `<number><unit>` (for example, "10min", "2h", "1d")                                                                                             |
| `batch_size`          | string  | "30d"        | Time interval for each HTTP backfill batch                                                                                                                                                |
| `calculations`        | string/array | "avg"    | Aggregation functions. Use `"avg"` for all fields, or an array of `[field, aggregation]` pairs                                                                                            |
| `specific_fields`     | array   | all fields   | List of fields to downsample                                                                                                                                                              |
| `excluded_fields`     | array   | none         | List of fields and tags to exclude from downsampling results                                                                                                                              |
| `tag_values`          | object  | none         | Tag filters as an object mapping tag names to lists of values                                                                                                                             |
| `target_database`     | string  | none         | Database for storing downsampled data. If not set, the plugin writes to the trigger's database.                                                                                           |
| `max_retries`         | integer | 5            | Maximum number of retries for write operations                                                                                                                                            |
| `backfill_start`      | string  | oldest point | ISO 8601 datetime with timezone for the start of the HTTP backfill window                                                                                                                 |
| `backfill_end`        | string  | current time | ISO 8601 datetime with timezone for the end of the HTTP backfill window                                                                                                                   |
| `enable_full_logging` | boolean | false        | When `true`, full exception messages are written to logs. When `false` (default), only the exception type is logged, to avoid leaking sensitive values. Enable temporarily for debugging. |

### TOML configuration

| Parameter          | Type   | Default | Description                                                                                           |
|--------------------|--------|---------|-------------------------------------------------------------------------------------------------------|
| `config_file_path` | string | none    | TOML config file path, absolute or relative to the plugin directory (required for TOML configuration) |

*To use a TOML configuration file, specify `config_file_path` in the trigger arguments.* The plugin resolves a relative path against `PLUGIN_DIR` if it's set in the server environment; otherwise it looks for the file in `INFLUXDB3_PLUGIN_DIR` and in the parent of `VIRTUAL_ENV`.

#### Example TOML configuration

[downsampling_config_scheduler.toml](https://github.com/influxdata/influxdb3_plugins/blob/master/influxdata/downsampler/downsampling_config_scheduler.toml)

For more information on using TOML configuration files, see the Using TOML Configuration Files section in the [influxdb3_plugins/README.md](https://github.com/influxdata/influxdb3_plugins/blob/master/README.md).

## Schema management

Each downsampled record includes three additional metadata columns:

- `record_count`: the number of original points compressed into this single downsampled row
- `time_from`: the minimum timestamp among the original points in the interval
- `time_to`: the maximum timestamp among the original points in the interval

## Installation steps

1. Start {{% product-name %}} with the Processing Engine enabled (`--plugin-dir /path/to/plugins`):

   ```bash
   influxdb3 serve \
     --node-id node0 \
     --object-store file \
     --data-dir ~/.influxdb3 \
     --plugin-dir ~/.plugins
   ```
2. No additional Python packages required for this plugin.

## Trigger setup

### Scheduled downsampling

Run downsampling periodically on historical data.
Before using this example, ensure that `mydb` contains a `cpu_metrics` table with numeric `usage_user` and `usage_system` fields and data from the last six hours.
The plugin writes hourly averages to `cpu_hourly` in the same database.
`interval=1h` sets the aggregation interval.
`every:1h` sets how often the plugin runs.

```bash
influxdb3 create trigger \
  --database mydb \
  --path "gh:influxdata/downsampler/downsampler.py" \
  --trigger-spec "every:1h" \
  --trigger-arguments 'source_measurement=cpu_metrics,target_measurement=cpu_hourly,interval=1h,window=6h,calculations=avg,specific_fields=usage_user.usage_system' \
  cpu_hourly_downsample
```
After the first hourly run, query the output in the same `mydb` database:

```bash
influxdb3 query --database mydb \
  'SELECT * FROM cpu_hourly ORDER BY time DESC LIMIT 10'
```
If the output table doesn't exist or the query returns no rows, check the source fields and six-hour data window.
An empty result alone doesn't tell you whether the trigger ran.
To check whether the trigger ran, query its logs (see [Logging](#logging)).

### On-demand downsampling

Trigger downsampling via HTTP requests:

```bash
influxdb3 create trigger \
  --database mydb \
  --path "gh:influxdata/downsampler/downsampler.py" \
  --trigger-spec "request:downsample" \
  downsample_api
```
## Example usage

### Example 1: CPU metrics hourly aggregation

Downsample CPU usage data from 1-minute intervals to hourly averages:

```bash
# Create the trigger
influxdb3 create trigger \
  --database system_metrics \
  --path "gh:influxdata/downsampler/downsampler.py" \
  --trigger-spec "every:1h" \
  --trigger-arguments 'source_measurement=cpu,target_measurement=cpu_hourly,interval=1h,window=6h,calculations=avg,specific_fields=usage_user.usage_system.usage_idle' \
  cpu_hourly_downsample

# Write test data
influxdb3 write \
  --database system_metrics \
  "cpu,host=server1 usage_user=45.2,usage_system=12.1,usage_idle=42.7"

# Query downsampled data (after trigger runs)
influxdb3 query \
  --database system_metrics \
  "SELECT * FROM cpu_hourly WHERE time >= now() - 1d"
```
### Expected output

 host    | usage_user | usage_system | usage_idle | record_count | time_from           | time_to             | time
 --------|------------|--------------|------------|--------------|---------------------|---------------------|-----
 server1 | 44.8       | 11.9         | 43.3       | 60           | 2024-01-01T00:00:00Z| 2024-01-01T00:59:59Z| 2024-01-01T01:00:00Z

**Aggregation details:**

- Before: 60 individual CPU measurements over 1 hour
- After: 1 aggregated measurement with averages and metadata
- Metadata shows original record count and time range

### Example 2: Multi-field aggregation with different functions

Apply different aggregation functions to different fields:

```bash
# Create trigger with field-specific aggregations
influxdb3 create trigger \
  --database sensors \
  --path "gh:influxdata/downsampler/downsampler.py" \
  --trigger-spec "every:10min" \
  --trigger-arguments 'source_measurement=environment,target_measurement=environment_10min,interval=10min,window=30min,calculations=temperature:avg.humidity:avg.pressure:max' \
  env_multi_agg

# Write data with various sensor readings
influxdb3 write \
  --database sensors \
  "environment,location=office temperature=22.5,humidity=45.2,pressure=1013.25"

# Query aggregated data
influxdb3 query \
  --database sensors \
  "SELECT * FROM environment_10min WHERE time >= now() - 1h"
```
### Expected output

 location | temperature | humidity | pressure | record_count | time
 ---------|-------------|----------|----------|--------------|-----
 office   | 22.3        | 44.8     | 1015.1   | 10           | 2024-01-01T00:10:00Z

### Example 3: HTTP API downsampling with backfill

Use HTTP API for on-demand downsampling with historical data:

```bash
# Send HTTP request for backfill downsampling
curl --request POST http://localhost:8181/api/v3/engine/downsample \
  --header "Authorization: Bearer YOUR_TOKEN" \
  --data '{
    "source_measurement": "metrics",
    "target_measurement": "metrics_daily",
    "target_database": "analytics",
    "interval": "1d",
    "batch_size": "7d",
    "calculations": [["cpu_usage", "avg"], ["memory_usage", "max"], ["disk_usage", "avg"]],
    "backfill_start": "2024-01-01T00:00:00Z",
    "backfill_end": "2024-01-31T00:00:00Z",
    "max_retries": 3
  }'
```

## Code overview

### Files

- `downsampler.py`: The main plugin code containing handlers for scheduled and HTTP-triggered downsampling
- `downsampling_config_scheduler.toml`: Example TOML configuration file for scheduled triggers

### Logging

Logs are stored in the trigger's database in the `system.processing_engine_logs` table. To view logs:

```bash
influxdb3 query --database YOUR_DATABASE "SELECT * FROM system.processing_engine_logs WHERE trigger_name = 'your_trigger_name'"
```
Log columns:

- **event_time**: Timestamp of the log event (with nanosecond precision)
- **trigger_name**: Name of the trigger that generated the log
- **log_level**: Severity level (INFO, WARN, ERROR)
- **log_text**: Message describing the action or error with unique task_id for traceability

### Main functions

#### `process_scheduled_call(influxdb3_local, call_time, args)`

Handles scheduled downsampling tasks. Queries historical data within the specified window and applies aggregation functions.

Key operations:

1. Parses configuration from arguments or TOML file
2. Queries source measurement with optional tag filters
3. Applies time-based aggregation with specified functions
4. Writes downsampled data with metadata columns

#### `process_request(influxdb3_local, query_parameters, request_headers, request_body, args)`

Handles HTTP-triggered on-demand downsampling. Processes batch downsampling with configurable time ranges for backfill scenarios.

Key operations:

1. Parses JSON request body parameters
2. Processes data in configurable time batches
3. Applies aggregation functions to historical data
4. Returns processing statistics and results

#### `build_downsample_query(fields_list, measurement, tags_list, interval, tag_values, start_time, end_time)`

Builds the SQL query that applies time bucketing, tag filters, grouping, and aggregation functions to source data.

Supported aggregation functions:

- `avg`: Average value
- `sum`: Sum of values
- `min`: Minimum value
- `max`: Maximum value
- `median`: Median value
- `count`: Count of values
- `stddev`: Standard deviation
- `first_value`: First value in time interval
- `last_value`: Last value in time interval
- `var`: Variance of values
- `approx_median`: Approximate median (faster than exact median)

## Troubleshooting

### Common issues

#### Issue: No data in target measurement

**Solution**: Check that source measurement exists and contains data in the specified time window:

```bash
influxdb3 query --database mydb "SELECT COUNT(*) FROM source_measurement WHERE time >= now() - 1h"
```
#### Issue: Aggregation function not working

**Solution**: Verify field names and aggregation syntax. Use SHOW FIELD KEYS to check available fields:

```bash
influxdb3 query --database mydb "SHOW FIELD KEYS FROM source_measurement"
```
#### Issue: Tag filters not applied

**Solution**: Check tag value format. Use @ separator for multiple values:

```bash
--trigger-arguments 'tag_values=host:server1@server2@server3'
```
#### Issue: HTTP endpoint not accessible

**Solution**: Verify the trigger was created with correct request specification:

```bash
influxdb3 list triggers --database mydb
```
### Debugging tips

1. **Check execution logs** with task ID filtering:

   ```bash
   influxdb3 query --database YOUR_DATABASE \
     "SELECT * FROM system.processing_engine_logs WHERE log_text LIKE '%task_id%' ORDER BY event_time DESC LIMIT 10"
   ```
2. **Test with smaller time windows** for debugging:

   ```bash
   --trigger-arguments 'window=5min,interval=1min'
   ```
3. **Verify field types** before aggregation:

   ```bash
   influxdb3 query --database mydb "SELECT * FROM source_measurement LIMIT 1"
   ```
### Performance considerations

#### Consolidate calculations in fewer triggers

For best performance, define a single trigger per measurement that performs all necessary field calculations.
Avoid creating multiple separate triggers that each handle only one field or calculation.

Internal testing showed significant performance differences based on trigger design:

- **Many triggers** (one calculation each): When 134 triggers were created, each handling a single calculation for a measurement, the cluster showed degraded performance with high CPU and memory usage.
- **Consolidated triggers** (all calculations per measurement): When triggers were restructured so each one performed all necessary field calculations for a measurement, CPU usage dropped to approximately 4% and memory remained stable.

#### Recommended {.green}
Combine all field calculations for a measurement in one trigger:

```bash
influxdb3 create trigger \
  --database mydb \
  --path "gh:influxdata/downsampler/downsampler.py" \
  --trigger-spec "every:1h" \
  --trigger-arguments 'source_measurement=temperature,target_measurement=temperature_hourly,interval=1h,window=6h,calculations=temp:avg.temp:max.temp:min,specific_fields=temp' \
  temperature_hourly_downsample
```
#### Not recommended {.orange}
Multiple triggers for the same measurement creates unnecessary overhead:

```bash
# Avoid creating multiple triggers for calculations on the same measurement
influxdb3 create trigger ... --trigger-arguments 'calculations=temp:avg' avg_trigger
influxdb3 create trigger ... --trigger-arguments 'calculations=temp:max' max_trigger
influxdb3 create trigger ... --trigger-arguments 'calculations=temp:min' min_trigger
```
#### Use specific_fields to limit processing

If your measurement contains fields that you don't need to downsample, use the `specific_fields` parameter to specify only the relevant ones.
Without this parameter, the downsampler processes all fields and applies the default aggregation (such as `avg`) to fields not listed in your calculations, which can lead to unnecessary processing and storage.

```bash
# Only downsample the 'temp' field, ignore other fields in the measurement
--trigger-arguments 'specific_fields=temp'

# Downsample multiple specific fields
--trigger-arguments 'specific_fields=temp.humidity.pressure'
```
#### Additional performance tips

- **Batch processing**: Use appropriate `batch_size` for HTTP requests to balance memory usage and performance
- **Retry logic**: Configure `max_retries` based on network reliability
- **Metadata overhead**: Metadata columns add approximately 20% storage overhead but provide valuable debugging information
- **Index optimization**: Tag filters are more efficient than field filters for large datasets

## Report an issue

For plugin issues, see the Plugins repository [issues page](https://github.com/influxdata/influxdb3_plugins/issues).

## Find support for {{% product-name %}}

The [InfluxDB Discord server](https://discord.gg/9zaNCW2PRT) is the best place to find support for InfluxDB 3 Core and InfluxDB 3 Enterprise.
For other InfluxDB versions, see the [Support and feedback](#bug-reports-and-feedback) options.
<!-- prose-lint on -->
<!-- END GENERATED PLUGIN CONTENT -->
