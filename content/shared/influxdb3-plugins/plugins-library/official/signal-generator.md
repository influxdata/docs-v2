<!-- BEGIN GENERATED PLUGIN CONTENT -->
<!-- prose-lint off -->
The Signal Generator Plugin lets new users produce realistic time-series data for testing {{% product-name %}} functionality and downstream plugins without needing an external data source. Generate configurable waveform signals on a schedule to test alerts, anomaly detection, threshold checks, and dashboards from the moment you start.

- **Composable waveforms**: Mix sine, square, triangle, sawtooth, noise, and spike signals by stacking them
- **Realistic signals**: Default preset produces a signal centered at 30 with a slow sine trend, Gaussian noise, and occasional large spikes — immediately useful for alert testing
- **Timestamp jitter**: Offsets point timestamps by default to simulate sensors that do not sample at perfectly uniform intervals
- **Simulated gaps**: Simulates temporary data-source outages by default — bounded windows with no written points, useful for testing deadman alerts and gap handling. Set `gap_enabled=false` for continuous output
- **Catch-up generation**: Generates data for the full span between executions regardless of trigger schedule, in chunks of 10 000 points and at most `max_points_per_run` points per run — while the trigger keeps running, the only missing spans are the simulated gaps
- **Flexible output**: Configure measurement name, field name, and custom tags per trigger
- **Layered configuration**: Every parameter can come from environment variables, trigger arguments or a TOML file. `waveforms` and `tags` also have a compact form that works in the `influxdb3` CLI

## Configuration

Plugin parameters may be specified as key-value pairs in the `--trigger-arguments` flag (CLI) or in the `trigger_arguments` field (API) when creating a trigger, in environment variables of the {{% product-name %}} server, and in a TOML file named by `config_file_path`.

### Plugin metadata

This plugin includes a JSON metadata schema in its docstring that defines supported trigger types and configuration parameters. This metadata enables the [InfluxDB 3 Explorer](https://docs.influxdata.com/influxdb3/explorer/) UI to display and configure the plugin.

### Sources and precedence

Each parameter is read from these sources, a later one overriding an earlier one:

1. Environment variable `INFLUXDB3_SIGNAL_GENERATOR_<PARAMETER>` in upper case, for example `INFLUXDB3_SIGNAL_GENERATOR_POINTS_PER_SECOND`
2. Trigger arguments
3. TOML file (`config_file_path`)

- `config_file_path` comes from the trigger argument or, when the argument is absent, from the environment variable `INFLUXDB3_SIGNAL_GENERATOR_CONFIG_FILE_PATH`. It is not a TOML key.
- A key in trigger arguments or in the TOML file that is not a plugin parameter refuses the run and the error lists the accepted keys. Environment variables outside the parameter list are ignored.
- A blank value (an empty string or blanks only) counts as not set, so the default applies. `0` and `false` are kept. The text `null` is a value, not a blank: `measurement=null` writes a measurement named `null` and `points_per_second=null` is an error.
- Trigger argument values are strings. Do not use commas inside a value: the CLI splits `--trigger-arguments` on every comma. Separate list items with spaces, as the compact forms below do.
- Any invalid setting refuses the whole run before any query or write and nothing is written. A bad value is logged as `Configuration error: <parameter>: <reason>`. An unknown key and a bad config file extension carry no parameter prefix, for example `Trigger arguments may not set 'bogus'; accepted keys: ...`, `Config file may not set 'bogus'; ...` and `Invalid config file format: expected a .toml file, ...`.

### Optional parameters

This plugin has no required parameters.

| Parameter                  | Type          | Default               | Description                                                                                                                                                                                                                                             |
|----------------------------|---------------|-----------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `waveforms`                | string/list   | default preset        | Waveforms that are summed into the value. Accepts the compact form, a JSON array, or in TOML an array of tables (see [Value formats](#value-formats)). At least one waveform; types and parameter bounds are in [Waveform types](#waveform-types).      |
| `measurement`              | string        | `signal`              | Measurement to write to. A non-empty string without line breaks, not starting with `#`, not ending with a backslash. A space is currently rejected when the lines are built (see [Names](#names)).                                                      |
| `field`                    | string        | `value`               | Name of the float field that holds the generated value. A non-empty string other than `time`, without line breaks, not ending with a backslash, different from every tag key. A space, a comma and `=` are currently rejected when the lines are built. |
| `tags`                     | string/object | none                  | Tags written with every point. Accepts the compact form, a JSON object, or a TOML table (see [Value formats](#value-formats)). Keys follow the `field` rules; values are non-empty, without line breaks; a `null` value skips that tag.                 |
| `points_per_second`        | float         | `1.0`                 | Point rate. A number above 0 and up to `1000000`. Nominal point `k` lies at `k / points_per_second` seconds of Unix time for every trigger. Above `800000` set `jitter_amplitude_seconds` explicitly (see [Timestamp jitter](#timestamp-jitter)).       |
| `max_points_per_run`       | integer       | `1000000`             | Upper bound of grid points processed per run. An integer from `1` to `10000000`. A larger window is caught up over the next runs and the run logs a backlog warning (see [Catch-up and limits](#catch-up-and-limits)).                                  |
| `jitter_amplitude_seconds` | float         | 10% of point interval | Maximum timestamp offset in seconds. A number of `0` or more; `0` turns jitter off. Must leave at least 1 microsecond between neighbouring points: `1 / points_per_second - 2 * amplitude >= 0.000001`. Unset: 0.1 / `points_per_second`.               |
| `jitter_seed`              | integer       | none                  | Makes the per-timestamp jitter reproducible. An integer from `-9223372036854775808` to `18446744073709551615`. Unset: random.                                                                                                                           |
| `gap_enabled`              | boolean       | `true`                | Enables simulated outage gaps. Accepts `true`/`false`, `1`/`0`, `yes`/`no`, `on`/`off`, `t`/`f` (any case). The gap bounds below are validated even when this is `false`.                                                                               |
| `gap_min_duration_seconds` | float         | `10.0`                | Shortest outage in seconds. A number of `0` or more, at most `gap_max_duration_seconds`. Each gap length is drawn from `[min, max]`.                                                                                                                    |
| `gap_max_duration_seconds` | float         | `30.0`                | Longest outage in seconds. A number at least `gap_min_duration_seconds` and at most `gap_min_interval_seconds`.                                                                                                                                         |
| `gap_min_interval_seconds` | float         | `120.0`               | Shortest time between consecutive outage starts in seconds. A number above 0, at least `gap_max_duration_seconds` and at most `gap_max_interval_seconds`.                                                                                               |
| `gap_max_interval_seconds` | float         | `240.0`               | Longest time between consecutive outage starts in seconds. A number at least `gap_min_interval_seconds`.                                                                                                                                                |
| `gap_seed`                 | integer       | none                  | Makes the gap schedule reproducible. An integer from `-9223372036854775808` to `18446744073709551615`. Unset: a random seed is generated on the first run and kept in the trigger cache.                                                                |
| `target_database`          | string        | trigger's database    | Database to write to. A non-empty string. The database is created automatically when it does not exist, so a mistyped name creates a new database.                                                                                                      |

All numbers must be finite. Floats accept integers and decimals, such as `10` or `0.5`.

### Value formats

`waveforms` and `tags` accept three forms. The form is chosen by the value: a string that starts with `{` or `[` (after trimming) is JSON, any other string is the compact form, and a TOML table or array is used as is.

**Compact form** (works in the CLI, trigger arguments and environment variables): tokens separated by spaces, with no commas.

- `tags`: `key:value` tokens, split at the first `:`. Key and value must be non-empty, a key must not repeat, and the value cannot contain spaces (use JSON for those).

  ```text
  tags=host:server01 region:us-west
  ```
- `waveforms`: `type` or `type:param=value:param=value` tokens. Values are finite numbers (`seed` is an integer). An unknown type or parameter, a repeated parameter or a non-number value is an error.

  ```text
  waveforms=constant:value=30 sine:frequency=0.005:amplitude=10 noise:stddev=0.5
  ```
**JSON form**: a JSON array of objects for `waveforms` and a JSON object for `tags`. Use it for tag values with spaces or from the API:

```text
waveforms=[{"type":"sine","frequency":0.1,"amplitude":5.0},{"type":"noise","stddev":0.3}]
tags={"host":"server01","region":"us-west"}
```
**TOML form**: native `[[waveforms]]` tables with a `type` key and a `[tags]` table. See [signal_generator_scheduled_config.toml](https://github.com/influxdata/influxdb3_plugins/blob/master/influxdata/signal_generator/signal_generator_scheduled_config.toml).

### TOML configuration

| Parameter          | Type   | Default | Description                                                                                                                                           |
|--------------------|--------|---------|-------------------------------------------------------------------------------------------------------------------------------------------------------|
| `config_file_path` | string | none    | Path to a `.toml` file. A relative path resolves against the plugin directory. Trigger argument or `INFLUXDB3_SIGNAL_GENERATOR_CONFIG_FILE_PATH` only |

*The plugin directory is `PLUGIN_DIR`, then `INFLUXDB3_PLUGIN_DIR`, then the parent of the Processing Engine virtual environment (`VIRTUAL_ENV`).*

Values in the TOML file override trigger arguments and environment variables, and the file is read again on every run. A file that cannot be read, is not named `.toml`, or holds an unknown key or an invalid value refuses the run with a configuration error.

#### Example TOML configuration

[signal_generator_scheduled_config.toml](https://github.com/influxdata/influxdb3_plugins/blob/master/influxdata/signal_generator/signal_generator_scheduled_config.toml)

Every setting in the example file is commented out and shows its default or an example value, so the file changes nothing until you uncomment a line. Uncomment only the settings the file must control: each uncommented setting overrides the same setting from trigger arguments and environment variables. An uncommented `[tags]` table replaces the tags from the other sources even when it is empty.

For more information on using TOML configuration files, see the Using TOML Configuration Files section in the [influxdb3_plugins/README.md](https://github.com/influxdata/influxdb3_plugins/blob/master/README.md).

### Timestamp jitter

Timestamp jitter is enabled by default. If `jitter_amplitude_seconds` is omitted, the plugin uses 10% of the point interval:

```text
point_interval_seconds = 1 / points_per_second
default_jitter_amplitude_seconds = 0.10 * point_interval_seconds
```
Each generated timestamp receives an independent random offset from `[-jitter_amplitude_seconds, +jitter_amplitude_seconds]`. When `jitter_seed` is set, the offset is derived from the seed and the nominal timestamp, so each timestamp still gets its own offset even if scheduled executions generate one point at a time. Waveforms are still evaluated at the nominal grid timestamps, then jitter is applied only to the timestamp that is written. With the same waveform seeds, jittered and non-jittered runs produce the same field values.

Set `jitter_amplitude_seconds=0` to preserve perfectly regular timestamps. The plugin rejects jitter settings that could produce duplicate or reordered timestamps: the distance between neighbouring points minus twice the amplitude must be at least 1 microsecond.

With the default amplitude this rule holds up to `points_per_second=800000`. Above that, set `jitter_amplitude_seconds` explicitly (for example `0`). Timestamps are computed in `float64` seconds and written in nanoseconds, so a written timestamp can be up to about 256 nanoseconds away from the exact grid time. The number of points is exact.

### Simulated gaps

Simulated gaps are enabled by default. The plugin periodically simulates a data-source outage: points whose final (jittered) timestamps fall inside an outage window are not written, leaving realistic missing spans in the output.

With the default configuration, each outage lasts 10–30 seconds, consecutive outages start 2–4 minutes apart, and about 11% of generated points are removed. The min/max bounds are hard guarantees:

- Every outage duration lies in `[gap_min_duration_seconds, gap_max_duration_seconds]`.
- The time between consecutive outage starts lies in `[gap_min_interval_seconds, gap_max_interval_seconds]`.
- At least `gap_min_interval_seconds - gap_max_duration_seconds` seconds of continuous data separate consecutive outages (90 seconds at defaults).

Gap windows are anchored to absolute time, so the same outage pattern is produced whether each scheduled execution writes one point or thousands, and catch-up after downtime contains the same gaps an uninterrupted run would have. When `gap_seed` is set, gap timing is fully reproducible. When omitted, the plugin generates a seed during first-run initialization and keeps it in the trigger cache, so the schedule stays coherent across executions. After the cache is cleared (see [Cache and state](#cache-and-state)) a new seed, and so a new schedule, is generated.

Missing spans are never backfilled: the generation boundary advances even when every point in a chunk was removed. Runs that removed points log a summary, for example:

```text
Wrote 585 points to signal.value (600 generated, 15 removed by 1 gap windows)
```
Set `gap_enabled=false` to disable simulated gaps entirely. Simulated gaps trigger deadman and no-data alerts, which is useful for exercising them.

### Catch-up and limits

Nominal point times lie on a fixed grid: grid point `k` is at `k / points_per_second` seconds of Unix time (whole seconds at `points_per_second=1`), and jitter then offsets each written timestamp. The grid does not depend on when the trigger started, on its schedule or on restarts.

The generator keeps the nominal time of the last generated grid point in the trigger cache (`last_time`). Each run generates the grid points in `(last_time, now]`, where `now` is the server clock (`time.time()`), so the data covers the whole span between runs whatever the trigger schedule.

- **Chunks**: points are generated, turned into lines and written in chunks of 10 000 grid points, so memory use does not grow with the window. After a chunk is written, `last_time` moves to its last grid point.
- **`max_points_per_run`**: a run processes at most this many grid points (counted before gap removal). When the window holds more, the run writes the first `max_points_per_run` points, logs `Backlog: <M> points behind, writing <max_points_per_run> per run` as a warning, and the following runs catch up. A rate that produces more points per trigger period than `max_points_per_run` falls further behind with every run.
- **Run time**: generating and writing about 1 000 000 points takes a few seconds without seeds. Seeded `jitter_seed` and seeded `noise` or `spike` draw a new random generator for every point, so such runs take several times longer (the order of ten seconds per 1 000 000 points). A synchronous trigger blocks its next run until the current one finishes: lower `max_points_per_run` when a run must stay short.
- **Permanent write error**: when building or writing a chunk fails (for example a column type conflict), the run stops and `last_time` stays on the last written chunk. Every following run repeats the failing chunk and logs the error, and the window grows up to `max_points_per_run`. Once the cause is fixed, the generator catches up in slices.
- **No points**: when no grid point falls in the window (for example `1 / points_per_second` is longer than the trigger period), no point is generated, `last_time` does not move and the run logs `No points to generate (interval too short)`. When the clock is behind `last_time` by more than one grid interval, the run logs a `Clock is ... s behind the last generated point` warning instead.

Chunks are written one by one, so a window is not written atomically: if chunk 3 fails, chunks 1 and 2 stay written and are not written again.

Writes use `no_sync=True`: a chunk is acknowledged before the WAL flush (about 1 s), so it can be lost if the server stops in that moment. After an ambiguous write error, a retry without `jitter_seed` can duplicate points, because the jitter offsets differ. Waiting for the flush after every chunk would take about a second per 10 000 points, so the plugin does not.

### Cache and state

The generator keeps `last_time` and the auto-generated gap seed in the trigger cache, which belongs to one trigger on one node.

- The cache is cleared on a server restart, on trigger `disable` followed by `enable`, and when the trigger is deleted and created again. The next run then initializes the generator again: it stores the current time, writes nothing, and generates a new gap seed unless `gap_seed` is set. Points between the last written point and that run are not generated; the points after it continue on the same grid.
- The cache is kept when the plugin file is overwritten.

### Cluster and concurrency

- **One process node**: every process node of an Enterprise cluster has its own cache. The trigger runs are spread over all process nodes, and each node keeps its own `last_time`, so the same grid points can be generated more than once. With the default random jitter they are stored as extra rows; with jitter off or seeded they get the same timestamps and overwrite each other, which replaces the value of an unseeded `noise` or `spike`. Unless `gap_seed` is set, each node also has its own gap schedule, so a point cut by one node can still be written by another and the simulated gaps mostly disappear. Run the plugin with exactly one process node.
- **Two triggers into one series**: two triggers with the same `points_per_second` that write the same measurement and tags generate the same grid points, with the same effect as two process nodes. Their points overwrite each other when jitter is off or both use the same `jitter_seed` and amplitude; otherwise they are stored as extra rows. Give each trigger its own measurement or tag value to keep two series.
- **Synchronous trigger**: a synchronous trigger (the default) never overlaps its runs. With `--run-asynchronous` the runs can overlap when one run lasts longer than the trigger period, which happens at high `points_per_second` or after a long pause; overlapping runs read the same `last_time` and generate the same window again, once per overlapping run; they also share the interpreter and slow each other down, so the series falls behind the clock. At a low rate and a long period, such as 1 point per second every 15 minutes, a run takes milliseconds and cannot overlap.

### Names

Database rules for names (checked before any query or write):

| Element       | Rejected                                                                                 |
|---------------|------------------------------------------------------------------------------------------|
| `measurement` | empty, line break or carriage return, starts with `#`, ends with a backslash             |
| `field`       | empty, `time`, line break or carriage return, ends with a backslash                      |
| tag key       | the same as `field`; empty, `time`, line break or carriage return, ends with a backslash |
| tag value     | empty, line break or carriage return (a `null` value skips the tag)                      |

A space in the measurement, and a space, a comma or `=` in the field and tag keys, are valid for the database but are currently rejected by the `LineBuilder` of the engine (a comma and `=` in the measurement pass). A configuration that uses them passes validation, and the run logs `Cannot build lines: <engine error>`, writes nothing and leaves `last_time` unchanged. Use names without these characters. The plugin validates names by the database's rules and does not work around the engine's limits, so the run reports the engine's refusal.

### Waveform types

Each waveform has a `type` key; all other parameters are optional and fall back to defaults. Multiple waveforms are summed together to produce the final signal value. Every number must be finite and a parameter that is not listed for the type is an error.

#### Deterministic waveforms

| Type       | Parameters                                                | Defaults                              | Bounds                                                  | Notes                                                  |
|------------|-----------------------------------------------------------|---------------------------------------|---------------------------------------------------------|--------------------------------------------------------|
| `constant` | `value`                                                   | `0.0`                                 | any finite number                                       | Fixed y-offset; shifts the entire combined signal.     |
| `sine`     | `frequency`, `amplitude`, `offset`, `phase`               | `0.05 Hz`, `1.0`, `0.0`, `0.0`        | `frequency` >= 0, `amplitude` >= 0                      | 0.05 Hz = ~20 s period. Anchored to absolute time.     |
| `square`   | `frequency`, `amplitude`, `offset`, `phase`, `duty_cycle` | `0.05 Hz`, `1.0`, `0.0`, `0.0`, `0.5` | `frequency` >= 0, `amplitude` >= 0, `duty_cycle` 0 to 1 | `duty_cycle` is the fraction of the period spent high. |
| `triangle` | `frequency`, `amplitude`, `offset`, `phase`               | `0.05 Hz`, `1.0`, `0.0`, `0.0`        | `frequency` >= 0, `amplitude` >= 0                      | Linear ramp up then down.                              |
| `sawtooth` | `frequency`, `amplitude`, `offset`, `phase`               | `0.05 Hz`, `1.0`, `0.0`, `0.0`        | `frequency` >= 0, `amplitude` >= 0                      | Linear ramp up, instant drop.                          |

On every run, during settings validation, the plugin evaluates the deterministic waveforms once at a fixed time. A waveform that cannot be evaluated or gives a non-finite value refuses the run with a configuration error naming that waveform. A non-finite sum of these probe values (for example two `constant` waveforms of `1e308`) refuses the run with `waveforms: the sum of the waveforms is not finite`, without a waveform name.

The plugin also checks the worst case. For each waveform it takes the largest absolute value it can produce, with the defaults of omitted parameters:

| Type                                     | Largest absolute value                                                                        |
|------------------------------------------|-----------------------------------------------------------------------------------------------|
| `constant`                               | `abs(value)`                                                                                  |
| `sine`, `square`, `triangle`, `sawtooth` | `abs(offset) + abs(amplitude)`                                                                |
| `noise`                                  | `abs(mean) + 40 * stddev` (40 standard deviations)                                            |
| `spike`                                  | the largest of `abs(min_amplitude)`, `abs(max_amplitude)` and `max_amplitude - min_amplitude` |

If the sum of these values over all waveforms is not finite, the run is refused with `waveforms: the largest possible sum of the waveforms is not finite; lower the amplitudes, offsets and stddev values`. An amplitude of `1e300` stays valid.

#### Stochastic waveforms

| Type    | Parameters                                              | Defaults                    | Bounds                                                                                                                                               | Notes                                                                                                                                                                                                    |
|---------|---------------------------------------------------------|-----------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `noise` | `stddev`, `mean`, `seed`                                | `0.1`, `0.0`, none          | `stddev` >= 0; `seed` an integer from -2^63 to 2^64-1                                                                                                | Gaussian noise. With `seed`, the value depends only on the seed, the waveform's position in the list and the point's time.                                                                               |
| `spike` | `probability`, `min_amplitude`, `max_amplitude`, `seed` | `0.01`, `5.0`, `10.0`, none | `probability` 0 to 1; `min_amplitude` >= 0; `max_amplitude` >= 0, at least `min_amplitude` when both are set; `seed` an integer from -2^63 to 2^64-1 | 1% chance of a spike per point. Magnitude drawn uniformly from `[min, max]` with random sign. With `seed`, the value depends only on the seed, the waveform's position in the list and the point's time. |

`seed` must be an integer (not a string, a decimal number or a boolean). With a `seed`, a point at the same nominal time gets the same value however the window is split across runs and whichever trigger generates it. Without a `seed`, every point is drawn independently.

The 0-based position of a waveform in the list is part of its seeded key. Two `noise` waveforms with the same `seed` therefore give independent values, and moving a waveform within the list changes its seeded values. A key `_index` in a waveform is rejected as an unknown parameter.

### Default preset

When no `waveforms` parameter is provided, the plugin uses this preset:

```json
[
  {"type": "constant", "value": 30.0},
  {"type": "sine", "frequency": 0.005, "amplitude": 10.0},
  {"type": "noise", "stddev": 0.5},
  {"type": "spike", "probability": 0.005, "min_amplitude": 8.0, "max_amplitude": 15.0}
]
```
This produces a signal centered around 30 with a slow-moving sine wave (period ~200 s / ~3.3 minutes), light Gaussian noise (stddev 0.5), and occasional large spikes (0.5% chance per point, magnitude 8–15). Designed to be immediately useful for testing alerts and anomaly detection without any configuration.

## Software requirements

- **{{% product-name %}}**: with the Processing Engine enabled
- **Python packages**: `influxdata-plugin-utils` version 0.5.0 or later

### Installation steps

1. Start {{% product-name %}} with the Processing Engine enabled (`--plugin-dir /path/to/plugins`):

   ```bash
   influxdb3 serve \
     --node-id node0 \
     --object-store file \
     --data-dir ~/.influxdb3 \
     --plugin-dir ~/.plugins
   ```
2. Install the required Python package on every process node, before you create the trigger or replace the plugin file of an existing one:

   ```bash
   influxdb3 install package influxdata-plugin-utils
   ```
   Without the package every run fails with an `ImportError`. The traceback appears only in the standard output of the server, not in `system.processing_engine_logs`.

## Trigger setup

The first execution initializes the plugin (stores the current time in the cache) and does not write any data. Data begins flowing on the second execution. For high rates create the trigger without `--run-asynchronous`.

### Default scheduled trigger

```bash
influxdb3 create trigger \
  --database signals \
  --path "gh:influxdata/signal_generator/signal_generator.py" \
  --trigger-spec "every:10s" \
  signal_generator_default
```
### Scheduled trigger with arguments (CLI)

Separate arguments with commas and list items with spaces:

```bash
influxdb3 create trigger \
  --database signals \
  --path "gh:influxdata/signal_generator/signal_generator.py" \
  --trigger-spec "every:10s" \
  --trigger-arguments 'waveforms=constant:value=30 sine:frequency=0.005:amplitude=10 noise:stddev=0.5,measurement=signal,field=value,tags=host:server01 region:us-west,jitter_amplitude_seconds=0.2' \
  signal_generator_trigger
```
### Scheduled trigger with a TOML file

Copy `signal_generator_scheduled_config.toml` to the plugin directory, uncomment the settings to change, and reference it:

```bash
influxdb3 create trigger \
  --database signals \
  --path "gh:influxdata/signal_generator/signal_generator.py" \
  --trigger-spec "every:10s" \
  --trigger-arguments 'config_file_path=signal_generator_scheduled_config.toml' \
  signal_generator_toml
```
### Scheduled trigger with the API

Use JSON values for `waveforms` and `tags` when you need tag values with spaces:

```bash
curl --request POST "http://localhost:8181/api/v3/configure/processing_engine_trigger" \
  --header "Authorization: Bearer $INFLUXDB3_AUTH_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{
    "db": "signals",
    "plugin_filename": "gh:influxdata/signal_generator/signal_generator.py",
    "trigger_name": "signal_generator_trigger",
    "trigger_specification": "every:10s",
    "trigger_arguments": {
      "waveforms": "[{\"type\":\"constant\",\"value\":30.0},{\"type\":\"sine\",\"frequency\":0.005,\"amplitude\":10.0},{\"type\":\"noise\",\"stddev\":0.5}]",
      "measurement": "signal",
      "field": "value",
      "jitter_amplitude_seconds": "0.2"
    },
    "trigger_settings": {
      "run_async": false,
      "error_behavior": "log"
    },
    "disabled": false
  }'
```
## Example usage

### Example 1: Basic (defaults)

Use the default preset with no configuration. Creates a signal centered around 30 with sine trend, noise, and spikes:

```bash
# Create the trigger (created enabled)
influxdb3 create trigger \
  --database signals \
  --path "gh:influxdata/signal_generator/signal_generator.py" \
  --trigger-spec "every:10s" \
  signal_basic

# Query signal data (after the second execution)
influxdb3 query \
  --database signals \
  "SELECT time, value FROM signal ORDER BY time DESC LIMIT 10"
```
### Example 2: Custom waveforms (square + noise)

Generate a square wave with added noise — useful for simulating on/off processes with sensor jitter:

```bash
influxdb3 create trigger \
  --database signals \
  --path "gh:influxdata/signal_generator/signal_generator.py" \
  --trigger-spec "every:10s" \
  --trigger-arguments 'waveforms=square:frequency=0.02:amplitude=5:duty_cycle=0.3 noise:stddev=0.2' \
  signal_square_noise
```
### Example 3: Custom output (measurement, field, tags)

Write signal data to a specific measurement with custom field name and tags for multi-series dashboards:

```bash
influxdb3 create trigger \
  --database signals \
  --path "gh:influxdata/signal_generator/signal_generator.py" \
  --trigger-spec "every:10s" \
  --trigger-arguments 'measurement=cpu_temperature,field=temperature,tags=host:server01 region:us-west' \
  signal_custom_output
```
### Example 4: Multiple independent signals

Run two triggers to generate multiple independent signals in the same database. Each trigger has its own cache and waveform configuration:

```bash
# Signal A: slow sine wave (temperature-like)
influxdb3 create trigger \
  --database signals \
  --path "gh:influxdata/signal_generator/signal_generator.py" \
  --trigger-spec "every:10s" \
  --trigger-arguments 'waveforms=constant:value=22 sine:frequency=0.002:amplitude=3 noise:stddev=0.1,measurement=environment,field=temperature,tags=sensor:A' \
  signal_temperature

# Signal B: faster oscillation with spikes (pressure-like)
influxdb3 create trigger \
  --database signals \
  --path "gh:influxdata/signal_generator/signal_generator.py" \
  --trigger-spec "every:10s" \
  --trigger-arguments 'waveforms=constant:value=101.3 sine:frequency=0.01:amplitude=0.8 spike:probability=0.01:min_amplitude=2:max_amplitude=5,measurement=environment,field=pressure,tags=sensor:B' \
  signal_pressure
```
### Example 5: Reproducible signal for tests

Fix every seed so that the value and the jitter offset of a point depend only on its nominal time:

```bash
influxdb3 create trigger \
  --database signals \
  --path "gh:influxdata/signal_generator/signal_generator.py" \
  --trigger-spec "every:10s" \
  --trigger-arguments 'waveforms=constant:value=50 noise:stddev=1:seed=7 spike:probability=0.02:min_amplitude=10:max_amplitude=20:seed=8,jitter_seed=42,gap_seed=42' \
  signal_reproducible
```
Expected output: after the second execution the log shows a line such as `Wrote 10 points to signal.value`, or a summary with `removed by N gap windows` when a gap cut points, and `SELECT time, value FROM signal` returns about one point per second.

Triggers with these settings write the same points whenever they are created and whatever their schedule: two such triggers, for example in two databases, hold identical rows over the time range they share. Each trigger writes up to its own run time, so at a given moment one of them can hold a few newer points than the other.

### Waveform examples

Each example is shown in the compact form and in JSON.

#### Single sine wave (all defaults)

```text
sine
```
```json
[{"type": "sine"}]
```
Produces a sine at 0.05 Hz (20 s period), amplitude 1.0, centered at 0.

#### Combined sine and noise

```text
constant:value=50 sine:frequency=0.01:amplitude=15 noise:stddev=1
```
```json
[
  {"type": "constant", "value": 50.0},
  {"type": "sine", "frequency": 0.01, "amplitude": 15.0},
  {"type": "noise", "stddev": 1.0}
]
```
Produces a signal centered at 50 with a 100 s period sine (±15) and moderate noise.

#### Square wave with custom duty cycle

```text
square:frequency=0.05:amplitude=10:duty_cycle=0.25
```
```json
[
  {"type": "square", "frequency": 0.05, "amplitude": 10.0, "duty_cycle": 0.25}
]
```
Produces a square wave spending 25% of each period at +10 and 75% at -10.

#### Full custom signal

```text
constant:value=100 triangle:frequency=0.005:amplitude=20 noise:stddev=2 spike:probability=0.02:min_amplitude=30:max_amplitude=60
```
```json
[
  {"type": "constant", "value": 100.0},
  {"type": "triangle", "frequency": 0.005, "amplitude": 20.0},
  {"type": "noise", "stddev": 2.0},
  {"type": "spike", "probability": 0.02, "min_amplitude": 30.0, "max_amplitude": 60.0}
]
```
Produces a triangle wave centered at 100, with 2% spike probability and magnitude 30–60.

## Output schema

### Measurement: `signal` (default, configurable)

**Tags:**

Tags are optional and have no defaults. Tags are only present when specified via the `tags` parameter.

Example with `tags=host:server01 region:us-west`:

- `host`: `server01`
- `region`: `us-west`

**Fields:**

- `value` (float64): The computed signal value at each timestamp. Field name is configurable via the `field` parameter.

**Timestamp:**

- Nanosecond precision Unix epoch timestamps. Each point's timestamp reflects simulated sample time, not the wall-clock time of the write.
- Timestamp jitter is enabled by default, so adjacent timestamps are usually close to, but not exactly on, the nominal cadence grid. Set `jitter_amplitude_seconds=0` for regular intervals.
- Simulated gaps are enabled by default, so output contains periodic missing spans of 10–30 seconds. Set `gap_enabled=false` for continuous data.

### Line protocol examples

Without tags (default):

```text
signal value=32.47 1712678399918245021
signal value=31.89 1712678401084217139
signal value=33.21 1712678401962364102
```
With custom measurement, field, and tags:

```text
cpu_temperature,host=server01,region=us-west temperature=72.3 1712678400000000000
cpu_temperature,host=server01,region=us-west temperature=71.8 1712678401000000000
```
## Example queries

### View the most recent signal values

```sql
SELECT time, value
FROM signal
WHERE time > now() - INTERVAL '5 minutes'
ORDER BY time DESC
LIMIT 20;
```
### Compute rolling statistics

```sql
SELECT
  time_bucket(time, INTERVAL '1 minute') AS minute,
  AVG(value) AS avg_value,
  MIN(value) AS min_value,
  MAX(value) AS max_value
FROM signal
WHERE time > now() - INTERVAL '1 hour'
GROUP BY minute
ORDER BY minute DESC;
```
### Find spikes (values far from the mean)

```sql
SELECT time, value
FROM signal
WHERE time > now() - INTERVAL '1 hour'
  AND ABS(value - 30.0) > 10.0
ORDER BY time DESC;
```
### Compare multiple signals

```sql
SELECT time, temperature, pressure
FROM environment
WHERE time > now() - INTERVAL '30 minutes'
ORDER BY time DESC
LIMIT 50;
```
## Code overview

### Files

- `signal_generator.py`: The plugin code: waveform factories, settings validation, grid and gap generation, chunked writing and the scheduled trigger entry point.
- `manifest.toml`: Plugin manifest. `requirements.txt`: runtime dependency `influxdata-plugin-utils`.
- `signal_generator_scheduled_config.toml`: Example TOML configuration.

The plugin depends on `influxdata-plugin-utils` for layered settings (`load_config`, `Validator`, `parse_env`, `parse_trigger_args`, `parse_toml`) and for line building and writing (`build_line_typed`, `write_data`).

### Main functions

#### `process_scheduled_call(influxdb3_local, call_time, args)`

Entry point for scheduled triggers. It never raises: any failure is logged with a task id prefix.

Key operations:

1. Loads and validates the settings (`load_settings`). A `ConfigError` is logged as `Configuration error: ...` and the run returns
2. Reads `now` from the server clock (`current_time()`, `time.time()`); `call_time` is not used
3. Reads `last_time` from the trigger-local cache. On the first run it stores `now` (and the auto-generated gap seed when gaps are enabled and unseeded), logs the initialization and returns without writing
4. Calls `run_generation` for the window `(last_time, now]`

#### `load_settings(args)` and `check_relations(config)`

`load_settings` merges the environment, the trigger arguments and the TOML file (`load_config` with `SETTING_VALIDATORS`, which hold names, defaults and casts). `check_relations` validates waveforms, names, tags, the jitter rule and the gap bounds, and returns a `Settings` dataclass. Compact forms are parsed by `parse_compact_waveforms` and `parse_compact_tags`; `validate_waveforms`, `validate_measurement_name`, `validate_field_name` and `validate_tags` hold the content rules.

#### `run_generation(influxdb3_local, settings, last_time, now, task_id)`

Generates and writes the window in chunks:

1. `iter_grid` yields the grid points in `(last_time, now]`, limited to `max_points_per_run`; `grid_index` and `grid_time` map between a time and the grid point `k / points_per_second`
2. For each chunk of 10 000 points: evaluate the combined waveform at the nominal times, apply jitter (`apply_timestamp_jitter`), remove points inside simulated gap windows (`apply_gaps`), build lines with `build_line_typed` and write them with `write_data` (`no_sync=True`, no retries)
3. After each written chunk, store its last nominal time as `last_time`
4. Log the backlog warning and the summary, or the error that stopped the run

#### Waveform factories

`make_constant`, `make_sine`, `make_square`, `make_triangle`, `make_sawtooth`, `make_noise`, `make_spike` — each returns a function `f(t: float) -> float` where `t` is Unix epoch seconds. Deterministic waveforms are anchored to absolute time. A seeded `noise` or `spike` draws from a generator seeded by the seed, the waveform type, the waveform's position in the list and the point's time. `build_waveform` builds the sum with `combine`.

#### `gap_window(gap_config, n)` / `in_gap(gap_config, t)` / `apply_gaps(points, gap_config)`

Implements the simulated gap schedule: absolute time is divided into fixed strata, and stratum `n` contains one gap whose start offset and duration are derived from a `blake2b` hash of `(seed, n)`. Every window is a pure function of seed, configuration, and gap index, so results are identical regardless of how many points each scheduled call generates. `apply_gaps` filters final (jittered) timestamps and reports how many points were removed.

## Troubleshooting

### Common issues

#### Issue: No data appearing after enabling the trigger

**Cause**: The first execution initializes the plugin (stores the current time) and does not write any data. This is by design.

**Solution**: Wait for the second execution. Check the logs to confirm initialization succeeded:

```bash
influxdb3 query \
  --database signals \
  "SELECT * FROM system.processing_engine_logs WHERE trigger_name = 'signal_basic' ORDER BY event_time DESC LIMIT 5"
```
Look for a log entry containing `Signal generator initializing` — this confirms the first run completed successfully and data will appear on the next execution. Log rows appear with a delay of a few seconds up to about a minute; read them by `trigger_name` and order them by `event_time`.

#### Issue: `Configuration error: ...` in logs

**Cause**: A parameter has an invalid value, an unknown key was passed in trigger arguments or the TOML file, or `waveforms` or `tags` could not be parsed. A bad value is reported as the parameter and the reason, for example `points_per_second: must be at most 1000000, got '2000000'`; an unknown key and a bad config file extension have no parameter prefix (for example `Trigger arguments may not set 'bogus'; accepted keys: ...`). The run writes nothing until the configuration is fixed.

**Solution**: Fix the named parameter using the bounds in [Optional parameters](#optional-parameters). Supported waveform types are `constant`, `sine`, `square`, `triangle`, `sawtooth`, `noise`, `spike`. To check a JSON value locally:

```bash
echo '[{"type": "sine"}, {"type": "noise"}]' | python3 -m json.tool
```
#### Issue: `Cannot build lines: ...` in logs

**Cause**: The engine's `LineBuilder` rejected a name, usually a measurement with a space, or a field or tag key with a space, comma or `=`. Nothing is written and `last_time` does not move. A non-finite value is not a cause: a configuration whose waveforms could sum to infinity is refused at validation.

**Solution**: Use a measurement without spaces and field and tag keys without spaces, commas and `=`.

#### Issue: `Clock is ... s behind the last generated point` warning

**Cause**: The stored `last_time` is more than one grid interval ahead of the server clock, for example after the clock was stepped back or the cache was restored, and the window has no points.

**Solution**: No action is needed. The plugin writes no points until the clock catches up with `last_time`, then continues. If it recurs, check the time synchronization of the server.

#### Issue: `Cannot generate points: ...` in logs

**Cause**: A waveform raised an error while a chunk was evaluated. Nothing from that chunk is written.

**Solution**: Check the waveform parameters. The message has the error text.

#### Issue: `Batch write failed: ...` in logs

**Cause**: The write of a chunk failed, for example because the target column already has another type or the database is unreachable. The chunks before it stay written.

**Solution**: Fix the cause named in the message. The next runs repeat the chunk and catch up. Check the logs:

```bash
influxdb3 query \
  --database signals \
  "SELECT * FROM system.processing_engine_logs WHERE trigger_name = 'signal_basic' AND log_text LIKE '%Batch write failed%' ORDER BY event_time DESC LIMIT 10"
```
#### Issue: `Backlog: ... points behind` warning

**Cause**: The window holds more points than `max_points_per_run`, for example after a long pause or with a high `points_per_second`. Each run writes `max_points_per_run` points and the remainder is left for later runs.

**Solution**: Raise `max_points_per_run` (up to 10 000 000), lower `points_per_second`, or run the trigger more often. If the rate exceeds what a run can write per trigger period, the backlog keeps growing.

#### Issue: No points generated (interval too short)

**Cause**: The trigger fires more often than every `1 / points_per_second` seconds, so some windows contain no grid point. The log shows `No points to generate (interval too short)`.

**Solution**: This is harmless: the next run covers the longer window. To get points on every run, increase `points_per_second` or reduce trigger frequency.

#### Issue: `Unexpected error: ...` in logs

**Cause**: An error outside the checked paths, for example a cache failure. The run is skipped.

**Solution**: Check the error text and the server logs. A missing `influxdata-plugin-utils` package is not reported here: it fails every run with an `ImportError` visible only in the server standard output (see [Installation steps](#installation-steps)).

#### Issue: Missing spans in query results

**Cause**: Simulated gaps are enabled by default. The plugin periodically simulates a data-source outage and writes no points inside the outage window.

**Solution**: This is expected behavior. To confirm a missing span is a simulated gap rather than a real failure, check the logs — runs that removed points report `... (N generated, M removed by K gap windows)`. Log rows appear with a delay of a few seconds up to about a minute; read them by `trigger_name` and order them by `event_time`. Set `gap_enabled=false` for continuous output.

#### Issue: Points are duplicated or overwritten

**Cause**: The same grid points were generated more than once: the trigger was created with `--run-asynchronous` and its runs overlap (a run lasts longer than the trigger period), the plugin runs on more than one process node, or two triggers write the same measurement and tags. Repeated points with the same timestamps (jitter off, or the same `jitter_seed` and amplitude) overwrite each other; with random jitter they are stored as extra rows. Unless `gap_seed` is set, each writer cuts its own gaps, so the simulated gaps mostly disappear.

**Solution**: Recreate the trigger without `--run-asynchronous` (or lower `points_per_second` or `max_points_per_run` so that a run is shorter than the period), keep exactly one process node, and give each trigger its own measurement or tag value (see [Cluster and concurrency](#cluster-and-concurrency)).

#### Issue: Signal restarts or a span is missing after a restart

**Cause**: Deterministic waveforms (sine, square, triangle, sawtooth) are anchored to absolute Unix time, so they stay at the correct phase for any wall-clock time. The cache, however, is cleared on a server restart, trigger `disable` and `enable`, and trigger re-creation. The next run initializes the generator again, writes nothing, and the span since the last written point is not generated; the following points continue on the same grid. A new gap schedule starts unless `gap_seed` is set (see [Cache and state](#cache-and-state)).

**Solution**: Set `gap_seed` for a stable gap schedule. Overwriting the plugin file keeps the cache.

### Viewing logs

```bash
influxdb3 query \
  --database YOUR_DATABASE \
  "SELECT * FROM system.processing_engine_logs WHERE trigger_name = 'signal_basic' ORDER BY event_time DESC LIMIT 20"
```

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
