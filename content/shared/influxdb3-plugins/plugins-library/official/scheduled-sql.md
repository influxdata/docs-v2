<!-- BEGIN GENERATED PLUGIN CONTENT -->
<!-- prose-lint off -->
> [!Note]
> This plugin requires {{% product-name %}} 3.8.2 or later. The `source_database` setting requires {{% product-name %}} 3.10.0 or
> later, and so does a backfill without `force` into `target_database`.


The Scheduled SQL plugin runs a SQL query of your own over consecutive time windows and writes the result rows to a
target table. Use it for any recurring job that reads data, reshapes it with SQL and writes the result back: rollups
and aggregates, joins of several tables, ratios, percentiles, derived metrics. Earlier InfluxDB versions ran such jobs
as continuous queries (1.x), tasks (2.x) or Kapacitor batch tasks.

Each run reads the time since its checkpoint, the end of the last successful window, in chunks: bounded time ranges
passed to your query as `$start` and `$end`. The checkpoint comes from a run history table in the database, so the
plugin keeps no state of its own: after a server restart, a time when the trigger did not run or a failed window, the
next run starts from the last successful window. A scheduled trigger runs the windows that have closed; an HTTP trigger
runs them on demand, backfills any period and can do a dry run.

Key features:

- Any SQL that reads time-bounded data and returns a `time` column
- Windows on a fixed grid, in UTC or in local days of a time zone, with an offset for late data
- Checkpoint kept in a history table, one row per chunk, so a gap after downtime is filled without gaps or repeats
- Safe to repeat: a repeated chunk writes the same points again, so it adds no rows
- HTTP run now, chunked backfill with a guard against overwriting written windows, and a dry run with a sample
- Scheduled and HTTP triggers are independent: use either alone or both for one task

## Configuration

Plugin parameters may be specified as key-value pairs in the `--trigger-arguments` flag (CLI) or in the
`trigger_arguments` field (API) when creating a trigger, in a TOML file named by `config_file_path`, in environment
variables named `INFLUXDB3_SCHEDULED_SQL_<SETTING>` (for example `INFLUXDB3_SCHEDULED_SQL_OFFSET`), and, for the HTTP
trigger, in the request body, in request headers named `X-Influxdb3-Scheduled-Sql-<Setting>` (for example
`X-Influxdb3-Scheduled-Sql-Max-Rows`) and in the query string. A key that is not a plugin parameter is refused and
named in the error when it comes from trigger arguments, the TOML file, the JSON body or the query string. A header
with the plugin's prefix that names no setting a request may set is refused too; other headers are ignored.

Priority, lowest first: environment variables, trigger arguments, the TOML file, the JSON body, headers, the query
string. A configuration error refuses the whole run before any write; an error in the settings themselves is found
before any query.

Each trigger type reads only its own settings. `raise_on_failure` belongs to the scheduled trigger; the call
parameters `action`, `start`, `end`, `force`, `dry_run` and `sample` belong to the HTTP trigger and are sent only in
the request body.

A request may set `task_name`, `interval`, `timezone`, `query`, `source_database`, `target_database`, `target_table`
and `tag_columns` only when no trigger argument, TOML file or environment variable sets them; a request that sends one
that is set is refused, even with the same value. Leave them out of the trigger to let a request supply them, which
also lets any caller of the endpoint run SQL with the plugin's rights. `source_database` and `target_database` default
to the trigger's database, yet a request may still set them: set both in the trigger arguments, the TOML file or the
environment to keep a request from reading or writing another database. On a server before 3.10.0 set only
`target_database`: `source_database` cannot be used there, and a request that sets it is refused. An empty value in
trigger arguments, the TOML file or the environment sets nothing, so a request may still set that key; to keep
`tag_columns` empty, write `tag_columns = []` in the TOML file. `config_file_path` is never accepted from a request.

Every other setting (`offset`, `chunk_size`, `max_chunks_per_run`, `max_rows`, `checkpoint_lookback` and
`on_stale_checkpoint`) may be set by a request whatever the trigger sets, so a caller of the endpoint can raise the
limits up to their maximum values.

### Plugin metadata

This plugin includes a JSON metadata schema in its docstring that defines supported trigger types and configuration
parameters. This metadata enables the [InfluxDB 3 Explorer](https://docs.influxdata.com/influxdb3/explorer/) UI to
display and configure the plugin.

### Value formats

- **Duration:** a whole number and a unit: `us`, `ms`, `s`, `min`, `h`, `d` or `w`, for example `90s`, `1min`, `2d`.
  `1m` is not accepted; write `1min`. In TOML, write the value as a string. `0` has no unit and is refused. At most
  `213503d`, the span of time InfluxDB stores (1677-09-21T00:12:44Z to 2262-04-11T23:47:16Z); a run whose windows
  reach outside that time is refused.
- **List** (`tag_columns`): a space-separated string in trigger arguments, environment variables, headers and the query
  string (`host region`); a real list in the TOML file and the JSON body. Do not put a comma in a trigger argument
  set with the CLI: it splits the arguments at commas.
- **Boolean:** `true` or `false`.
- **Timestamp** (`start`, `end`): RFC 3339, for example `2026-11-01T00:00:00Z`. A value without an offset, or a date
  without a time, is read as UTC, whatever `timezone` is.

### Scheduled trigger parameters

#### Required parameters

| Parameter | Type | Default | Description |
| ----------- | ------ | --------- | ------------- |
| `task_name` | string | required | Identifier of the task: the `task` tag of every history row and the key of the checkpoint. A non-empty string of at most 128 characters without line breaks or tabs that does not end with a backslash. |
| `query` | string | required | SQL run once per window. It must contain the placeholders `$start` and `$end`, bound to the window bounds as RFC 3339 UTC strings; the query itself restricts `time` to `[$start, $end)`. The result needs a column named `time` that holds nanosecond timestamps. |
| `interval` | duration | required | Window step. Boundaries are multiples of it counted from 1970-01-01 UTC; with a `timezone` other than UTC they start at local midnight, counted in days from 1970-01-01. Greater than 0, at most `213503d` and a whole number of seconds. With a `timezone` other than UTC, a whole number of days. |
| `target_table` | string | required | Table the result rows are written to. Not `scheduled_sql_runs`; no line breaks, no leading `#`, no backslash. The query must not read it when the source and target databases are the same. |

#### Optional parameters

| Parameter | Type | Default | Description |
| ----------- | ------ | --------- | ------------- |
| `target_database` | string | trigger's database | Database the result rows are written to. A database that does not exist is created by the first write. |
| `source_database` | string | trigger's database | Database the query reads from. Requires {{% product-name %}} 3.10.0 or later. |
| `tag_columns` | string/list | none | Result columns written as tags; every other column except `time` is a field. A column named here that the result lacks fails the chunk; `time` cannot be named. Tag values are written as strings, and an empty tag value is left out like NULL. |
| `offset` | duration | `1min` | How long to wait for late data: the last window ends at the newest boundary not later than now minus `offset`. At least `2s`, at most `213503d`. |
| `chunk_size` | duration | `interval` | Longest span processed by one query: a multiple of `interval`, at least `interval`, at most `213503d`. |
| `max_chunks_per_run` | integer | `24` | Most chunks processed by one run, from 1 to 1000. The next run continues from the checkpoint. |
| `max_rows` | integer | `100000` | Most result rows per chunk, from 1 to 1000000. A chunk with more rows fails and writes nothing. |
| `checkpoint_lookback` | duration | the larger of `2d` and twice `interval` | How far back the history is searched for the checkpoint, by the time the chunk ran. At least twice `interval`, at most `213503d`. |
| `on_stale_checkpoint` | string | `last_interval` | What to do when no chunk succeeded within `checkpoint_lookback`: `last_interval` processes the last complete interval and logs a warning; `fail` refuses the run, unless no chunk of a scheduled run or a `run` request has ever succeeded (the first run), which still processes the last complete interval. |
| `timezone` | string | `UTC` | IANA time zone (for example `Europe/Berlin`) whose local midnight starts a window. A zone other than UTC needs an `interval` of whole days. |
| `raise_on_failure` | boolean | `false` | `true` raises an error after a failed chunk is recorded, or when a history row cannot be written, so the trigger's `error_behavior` applies. `false` logs the failure and ends the run. |
| `config_file_path` | string | none | Path of a `.toml` file, absolute or relative to the plugin directory, read on every run. Set it only in trigger arguments or in the `INFLUXDB3_SCHEDULED_SQL_CONFIG_FILE_PATH` environment variable. |

### HTTP trigger parameters

The request is a `POST` with a JSON body. The settings below, except `config_file_path`, may also be sent in headers
and the query string.

#### Call parameters (request body only)

| Parameter | Type | Default | Description |
| ----------- | ------ | --------- | ------------- |
| `action` | string | required | `run` continues from the checkpoint to the newest window boundary and moves the checkpoint. `backfill` processes `[start, end)` and leaves the checkpoint where it is. |
| `start` | RFC 3339 timestamp | none | Start of the range of a backfill, read as UTC when it has no offset and rounded down to a window boundary. Between 1677-09-21T00:12:44Z and 2262-04-11T23:47:16Z. Required with `backfill`, not allowed with `run`. |
| `end` | RFC 3339 timestamp | none | End (exclusive) of the range of a backfill, read as UTC when it has no offset, rounded down to a window boundary and capped at the newest boundary. Between 1677-09-21T00:12:44Z and 2262-04-11T23:47:16Z. A range that is empty after rounding is refused. Required with `backfill`, not allowed with `run`. |
| `force` | boolean | `false` | `true` lets a backfill process chunks whose window already has rows in the target table. Only with `backfill`. |
| `dry_run` | boolean | `false` | `true` runs everything except the writes of result rows and history rows and moves no checkpoint; the response describes every chunk. |
| `sample` | integer | `0` | With `dry_run`, how many rows of each chunk the response returns as they would be written: the first rows by time, then by tag values. From 0 to 100. Only with `dry_run`. The rows contain values from the tables. |

#### Required once all layers are merged

| Parameter | Type | Default | Description |
| ----------- | ------ | --------- | ------------- |
| `task_name` | string | required | Identifier of the task: the `task` tag of every history row and the key of the checkpoint. A non-empty string of at most 128 characters without line breaks or tabs that does not end with a backslash. Use the same name for both triggers of one task. A request may set it only if no lower layer does. |
| `query` | string | required | SQL run once per window. It must contain `$start` and `$end`, bound to the window bounds as RFC 3339 UTC strings; the query itself restricts `time` to `[$start, $end)`. The result needs a column named `time` that holds nanosecond timestamps. A request may set it only if no lower layer does; with it any caller of the endpoint can run SQL with the plugin's rights. |
| `interval` | duration | required | Window step. Boundaries are multiples of it counted from 1970-01-01 UTC; with a `timezone` other than UTC they start at local midnight, counted in days from 1970-01-01. Greater than 0, at most `213503d` and a whole number of seconds. With a `timezone` other than UTC, a whole number of days. A request may set it only if no lower layer does. |
| `target_table` | string | required | Table the result rows are written to. Not `scheduled_sql_runs`; no line breaks, no leading `#`, no backslash. The query must not read it when the source and target databases are the same. A request may set it only if no lower layer does. |

#### Optional HTTP parameters

| Parameter | Type | Default | Description |
| ----------- | ------ | --------- | ------------- |
| `target_database` | string | trigger's database | Database the result rows are written to. A database that does not exist is created by the first write. A backfill into it without `force` requires {{% product-name %}} 3.10.0 or later. A request may set it only if no lower layer does. |
| `source_database` | string | trigger's database | Database the query reads from. Requires {{% product-name %}} 3.10.0 or later. A request may set it only if no lower layer does. |
| `tag_columns` | string/list | none | Result columns written as tags; every other column except `time` is a field. A column named here that the result lacks fails the chunk; `time` cannot be named. Tag values are written as strings, and an empty tag value is left out like NULL. A list in the TOML file and the JSON body, a space-separated string elsewhere. A request may set it only if no lower layer does. |
| `offset` | duration | `1min` | How long to wait for late data: the last window ends at the newest boundary not later than now minus `offset`. At least `2s`, at most `213503d`. |
| `chunk_size` | duration | `interval` | Longest span processed by one query: a multiple of `interval`, at least `interval`, at most `213503d`. |
| `max_chunks_per_run` | integer | `24` | Most chunks processed by one request, from 1 to 1000. A request that stops at the limit returns `next_start`. |
| `max_rows` | integer | `100000` | Most result rows per chunk, from 1 to 1000000. A chunk with more rows fails and writes nothing. |
| `checkpoint_lookback` | duration | the larger of `2d` and twice `interval` | How far back the history is searched for the checkpoint, by the time the chunk ran. At least twice `interval`, at most `213503d`. |
| `on_stale_checkpoint` | string | `last_interval` | What to do when no chunk succeeded within `checkpoint_lookback`: `last_interval` processes the last complete interval and logs a warning; `fail` refuses the run, unless no chunk of a scheduled run or a `run` request has ever succeeded (the first run), which still processes the last complete interval. |
| `timezone` | string | `UTC` | IANA time zone (for example `Europe/Berlin`) whose local midnight starts a window. A zone other than UTC needs an `interval` of whole days. A request may set it only if no lower layer does. |
| `config_file_path` | string | none | Path of a `.toml` file, absolute or relative to the plugin directory, read on every request. Set it only in trigger arguments or in the `INFLUXDB3_SCHEDULED_SQL_CONFIG_FILE_PATH` environment variable. |

### TOML configuration

*To use a TOML configuration file, set the `PLUGIN_DIR` environment variable and specify `config_file_path` in the
trigger arguments.* This is in addition to the `--plugin-dir` flag when starting InfluxDB 3.

#### Example TOML configurations

- [scheduled_sql_scheduled_config.toml](https://github.com/influxdata/influxdb3_plugins/blob/master/influxdata/scheduled_sql/scheduled_sql_scheduled_config.toml) - for the scheduled trigger
- [scheduled_sql_http_config.toml](https://github.com/influxdata/influxdb3_plugins/blob/master/influxdata/scheduled_sql/scheduled_sql_http_config.toml) - for the HTTP trigger

Every key in the examples is commented out, because a key set in the TOML file overrides the same key from trigger
arguments and environment variables. Copy the file and uncomment only the keys you want to set in it. The examples
below use `task_name`, `query`, `interval`, `target_table` and `tag_columns` from the TOML file, so uncomment those
five keys.

For more information on using TOML configuration files, see the Using TOML Configuration Files section in the
[influxdb3_plugins/README.md](https://github.com/influxdata/influxdb3_plugins/blob/master/README.md).

## Output tables

### Target table

One point per result row, in `target_table`:

- the `time` column is the timestamp;
- columns named in `tag_columns` are tags, written as strings; NULL, empty, `NaN` and infinite values are left out;
- every other column is a field, typed by its value (integer, float, boolean or string); NULL, `NaN` and infinity are
  left out;
- a row left without a field is skipped and counted in the log.

A column keeps the type of its first write. Cast values in the query to keep a field's type the same in every chunk.
A tag value that is `NaN` or infinite is left out like NULL.

### History table `scheduled_sql_runs`

One row per chunk, written to the database of the trigger after the chunk's rows are written:

| Column | Kind | Type | Description |
| -------- | ------ | ------ | ------------- |
| `time` | timestamp | ns | When the chunk ran |
| `task` | tag | string | `task_name` |
| `mode` | tag | string | `scheduled`, `run_now` or `backfill` |
| `status` | tag | string | `success` or `failed` |
| `window_start` | field | integer | `$start` of the chunk in nanoseconds |
| `window_end` | field | integer | `$end` of the chunk in nanoseconds |
| `rows` | field | integer | Rows written |
| `duration_ms` | field | integer | Time the chunk took |
| `error` | field | string | The error on one line, at most 500 characters; empty on success |

The checkpoint of a task is the largest `window_end` of its `success` rows with mode `scheduled` or `run_now` within
`checkpoint_lookback`. A backfill does not move it. The `error` field can hold a fragment of the query or a value from a
table, so give the history table the same access as the source data.

History rows expire with the retention period of the trigger's database. Keep that period longer than
`checkpoint_lookback`: a task whose history rows have all expired starts again as on its first run, also when
`on_stale_checkpoint` is `fail`.

## How it works

### Windows and chunks

Window boundaries lie on a grid: multiples of `interval` counted from 1970-01-01 UTC, or, with a `timezone`, the
local midnights of every Nth day. A run covers the windows from the checkpoint to the newest boundary not later than
now minus `offset`, in chunks of at most `chunk_size`, oldest first, at most `max_chunks_per_run` chunks, and stops at
the first failure. A trigger that fires more often than `interval` simply finds nothing new on most ticks.

Before the first chunk of a run the plugin asks the engine, without reading rows, for the type of the result's `time`
column and, when the source and target databases are the same, for the tables the query reads in the chunks of the
run. The engine plans the query at that moment: a query whose plan changes while the run goes on, such as one with a
condition on `now()`, is not covered by the check of the tables.

For each chunk the plugin runs your query wrapped as
`SELECT * FROM (<query>) AS q WHERE time >= $start AND time < $end LIMIT <max_rows + 1>`, converts the rows, writes them, and
then records the chunk in the history table. Rows whose `time` is outside the window are dropped without notice, which
removes the incomplete bucket of a neighboring window.

### First run and a stale checkpoint

A task is on its first run until a chunk of a scheduled run or a `run` request succeeds; failed chunks and backfills
in its history do not count. A first run processes the last complete interval and logs a warning. When a chunk did
succeed, but none within `checkpoint_lookback`, `on_stale_checkpoint` decides: `last_interval` does the same and the gap
is skipped (fill it with a backfill); `fail` refuses the run with an error.

Until a chunk succeeds there is no checkpoint, so a failed window is not repeated: each run takes the last complete
interval at that moment. Fill the windows missed this way with a backfill.

### Run and backfill

A scheduled run and `{"action": "run"}` do the same work. A `run` request moves the checkpoint, like a scheduled run,
so both triggers of one task share it when they are created in one database. A request that sets `offset`, `query` or
another setting differently from the scheduled trigger still moves that shared checkpoint.

A backfill takes its range from the request and does not move the checkpoint. Before it writes anything it counts the
rows of the target table in every chunk it will process; if any chunk already has rows, the request is refused unless
`force` is `true`. A backfill that stops at `max_chunks_per_run` returns `next_start`, where to continue; after a failed
chunk, `next_start` is the start of that chunk, and if rows of that chunk were already written, for example when its
history row could not be written, the retry needs `force`.

### Repeated runs

A chunk that runs twice (two triggers at once, a restart, a retry after a failure) writes the same points again: a
point with the same table, tags and time is updated in place, and a field missing from the new write keeps its old
value. This keeps a repeat from adding rows only when the query is deterministic: do not use `now()`, and keep the
pair of time and tags unique in the result of a chunk (a result with two rows for the same time and tags fails the
chunk). Once the task has a checkpoint, no chunk is skipped: every run starts at the checkpoint and stops at the first
failure.

### Failures

A chunk that fails (a query error, a result over `max_rows`, no `time` column or one that does not hold nanosecond
timestamps, a missing tag column, a value that cannot be written, a type conflict) is recorded as `failed` with its
error, nothing of it is written to the target table, and the run stops. The next run repeats that chunk; before the
task's first successful chunk it takes the last complete interval instead (see "First run and a stale checkpoint").
Fix the query, or wait until `checkpoint_lookback` has passed: then `last_interval` moves on to the last interval and
the older gap is skipped with a warning. A query that does not contain `$start` and `$end`, or that reads its own
target table in any chunk of the run as the engine plans it at the start of the run, is refused before any chunk runs.

### Choosing settings

- Keep the trigger synchronous (`run_async` false, the default): the runs of one trigger then follow each other, and a
  repeated chunk is harmless anyway.
- `offset` is how long a window waits for late data. Written rows become visible about a second later, so the minimum
  is `2s`; set it to the usual delay of your writers. A row that arrives after its window was processed is not picked
  up again.
- `chunk_size` equal to `interval` gives one window per query. A larger value catches up on missed windows in fewer
  queries, but changes the result of queries without time buckets. A query result of `max_rows` rows is held in memory
  several times over (rows, points and lines), so keep `max_rows` in proportion to the memory of the server.
- Each chunk waits for two flushes of the write-ahead log (its rows, then its history row): about 2 s with the default
  `--wal-flush-interval` of 1 s. A run of 24 chunks takes about 50 s, and a synchronous trigger starts its next run only
  after that. When many windows were missed, a larger `chunk_size` or a backfill catches up in fewer chunks.
- `raise_on_failure` hands a failure to the trigger's `error_behavior`: with `retry` the engine repeats the run up to
  four more times, a second apart; with `disable` the first failure disables the trigger on the whole cluster. Leave it
  `false` unless you want exactly that.

### Time zones

By default windows lie on the UTC grid. With `timezone` and an `interval` of whole days, a window starts at local
midnight, so a day with a daylight saving change lasts 23 or 25 hours. If a local midnight does not exist or happens
twice, the day starts at the first such instant. Any `timezone` other than UTC with a shorter `interval` is refused.
UTC may also be named `Etc/UTC`, `GMT` or `Zulu`; a zone whose offset is zero today, such as `Africa/Abidjan`, is still
a zone of its own.
An interval of `7d` counts days from 1970-01-01, which was a Thursday, so weeks do not start on Monday; months are not
supported. Cron triggers run in UTC; use an `every:` trigger spec and let the plugin work out the windows.

## Query rules

- The query must contain `$start` and `$end` and restrict `time` to `[$start, $end)` itself; aggregates over the window
  need that bound to read only the window. The plugin binds both as RFC 3339 UTC strings through query parameters. It
  only looks for the two names in the text: a placeholder inside a comment or a string passes the check and binds
  nothing.
- The query may end with a `;` or with a comment, but not with a comment after the `;` (`...; -- note`): that fails
  every chunk.
- Return a column named `time` with nanosecond timestamps; a `time` of another type, such as an integer or a timestamp
  in seconds, fails the first chunk of the run (the table below shows the cast). A query with time buckets
  (`date_bin`) must use buckets that divide `interval`.
- A query without time buckets, such as a percentile over the whole window, depends on `chunk_size`: with a
  `chunk_size` larger than `interval` it returns one point per chunk instead of one per window.
- Plugin queries return only a few types: integers, floats, booleans, strings and nanosecond timestamps. Cast the rest:

  | Result type | Typical SQL | Cast |
  | ------------- | ------------- | ------ |
  | Utf8View | `concat()`, `md5()`, `substr()` | `arrow_cast(x, 'Utf8')` |
  | Int32 | `CAST(.. AS INT)`, `extract`, `length` | `CAST(.. AS BIGINT)` |
  | Int8/16, UInt32, Float32, Decimal | small integers, `REAL` | `CAST(.. AS BIGINT)` or `CAST(.. AS DOUBLE)` |
  | List, Struct, Map | `array_agg`, `make_array` | `unnest`, `array_to_string` |
  | Binary | `sha256` | `encode(.., 'hex')` |
  | Date32, Time64 | `current_date`, `to_date` | `CAST(.. AS TIMESTAMP)` |
  | Timestamp in seconds, ms or us | `to_timestamp_seconds`, `from_unixtime` | `arrow_cast(x, 'Timestamp(Nanosecond, None)')` |
  | Duration, Interval | `now() - time` | `arrow_cast(x, 'Int64')` |

- Names and types: the line protocol builder refuses a space in the target table name and a space, comma or `=` in
  the name of a result column. An expression such as `date_bin(INTERVAL '1 minute', time)` is not a usable name:
  alias every result column (`AS time`, `AS n`). Such a refusal fails the chunk with the builder's error. An integer
  outside the signed 64-bit range (for example a `UInt64` above 9223372036854775807) fails the chunk with
  `int field '<name>' out of int64 range`; cast it to `DOUBLE` or a string. A `NaN` or infinite value is left out like
  NULL, in a field and in a tag.
- A SQL that contains commas cannot be set with `--trigger-arguments`: the CLI splits at commas. Put it in the TOML
  file, or create the trigger through the HTTP API, which keeps commas and line breaks in a value. Trigger arguments are
  readable in `system.processing_engine_trigger_arguments`, so keep secrets out of the query.

## Requirements

### Software requirements

- **{{% product-name %}}**: version 3.8.2 or later, with the Processing Engine enabled
- **Python packages**:
  - `influxdata-plugin-utils` (version 0.6.0 or later)
  - `tzdata` (time zone database for `timezone`)

### Installation steps

1. Start {{% product-name %}} with the Processing Engine enabled (`--plugin-dir /path/to/plugins`):

   ```bash
   influxdb3 serve \
     --node-id node0 \
     --object-store file \
     --data-dir ~/.influxdb3 \
     --plugin-dir ~/.plugins
   ```
2. Install the required Python packages:

   ```bash
   influxdb3 install package influxdata-plugin-utils
   influxdb3 install package tzdata
   ```
## Trigger setup

Create the scheduled trigger and the HTTP trigger of one task in the same database: they share the history table and
with it the checkpoint. Either trigger works alone. On a cluster, set `node_spec` to exactly one node: the HTTP path
exists only on the node that owns the trigger.

### Scheduled trigger

Use an `every:` trigger spec at most as long as `interval`. Put the SQL in a TOML file referenced by
`config_file_path`, because it usually contains commas:

```bash
influxdb3 create trigger \
  --database metrics \
  --path "gh:influxdata/scheduled_sql/scheduled_sql.py" \
  --trigger-spec "every:1m" \
  --trigger-arguments config_file_path=scheduled_sql_scheduled_config.toml \
  requests_per_minute
```
### HTTP trigger

```bash
influxdb3 create trigger \
  --database metrics \
  --path "gh:influxdata/scheduled_sql/scheduled_sql.py" \
  --trigger-spec "request:scheduled_sql" \
  --trigger-arguments config_file_path=scheduled_sql_http_config.toml \
  requests_per_minute_http
```
Triggers can also be created through the HTTP API, which keeps commas in a value, so the SQL can go in the trigger
arguments:

```bash
curl --request POST "http://localhost:8181/api/v3/configure/processing_engine_trigger" \
  --header "Authorization: Bearer $INFLUXDB3_AUTH_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{
    "db": "metrics",
    "plugin_filename": "gh:influxdata/scheduled_sql/scheduled_sql.py",
    "trigger_name": "requests_per_minute",
    "trigger_specification": "every:1m",
    "trigger_arguments": {
      "task_name": "requests_per_minute",
      "interval": "1min",
      "target_table": "requests_per_minute",
      "tag_columns": "host",
      "query": "SELECT date_bin(INTERVAL '"'"'1 minute'"'"', time) AS time, host, count(*) AS n FROM requests WHERE time >= $start AND time < $end GROUP BY 1, host"
    },
    "trigger_settings": {"run_async": false, "error_behavior": "log"}
  }'
```
## Example usage

### Example 1: Per-minute request counts on a schedule

Count the rows of `requests` per host and minute and keep the result in `requests_per_minute`:

```bash
# Write some data
influxdb3 write --database metrics "requests,host=web1 bytes=512i"

# Create the trigger: the TOML file holds task_name, query, interval = "1min", target_table and tag_columns
influxdb3 create trigger \
  --database metrics \
  --path "gh:influxdata/scheduled_sql/scheduled_sql.py" \
  --trigger-spec "every:1m" \
  --trigger-arguments config_file_path=scheduled_sql_scheduled_config.toml \
  requests_per_minute

# After a few minutes, read the result and the history
influxdb3 query --database metrics "SELECT time, host, n FROM requests_per_minute ORDER BY time"
influxdb3 query --database metrics "SELECT time, status, window_start, window_end, rows FROM scheduled_sql_runs ORDER BY time"
```
#### Expected output of the scheduled trigger

```text
+---------------------+------+---+
| time                | host | n |
+---------------------+------+---+
| 2026-11-30T10:04:00 | web1 | 3 |
| 2026-11-30T10:05:00 | web1 | 1 |
+---------------------+------+---+

+---------------------+---------+---------------------+---------------------+------+
| time                | status  | window_start        | window_end          | rows |
+---------------------+---------+---------------------+---------------------+------+
| 2026-11-30T10:06:01 | success | 1796033040000000000 | 1796033100000000000 | 1    |
| 2026-11-30T10:07:01 | success | 1796033100000000000 | 1796033160000000000 | 1    |
+---------------------+---------+---------------------+---------------------+------+
```
If runs were missed (the server or the trigger was down), the next run fills every missed minute, up to
`max_chunks_per_run` chunks per run.

### Example 2: Only an HTTP trigger, driven by cron

Without a scheduled trigger, an external scheduler calls `run`. The trigger carries `config_file_path`; the request
carries only the action:

```bash
influxdb3 create trigger \
  --database metrics \
  --path "gh:influxdata/scheduled_sql/scheduled_sql.py" \
  --trigger-spec "request:scheduled_sql" \
  --trigger-arguments config_file_path=scheduled_sql_http_config.toml \
  requests_per_minute_http

# crontab: every minute
# * * * * * curl -s -X POST http://localhost:8181/api/v3/engine/scheduled_sql -H "Authorization: Bearer $TOKEN" -d '{"action": "run"}'
curl -s --request POST "http://localhost:8181/api/v3/engine/scheduled_sql" \
  --header "Authorization: Bearer $INFLUXDB3_AUTH_TOKEN" \
  --data '{"action": "run"}'
```
#### Expected output of the run request

```json
{
  "task": "requests_per_minute",
  "mode": "run_now",
  "dry_run": false,
  "chunks": [
    {
      "window_start": "2026-11-30T10:05:00Z",
      "window_end": "2026-11-30T10:06:00Z",
      "status": "success",
      "rows": 1,
      "error": null,
      "sample": []
    }
  ],
  "next_start": null
}
```
The status is `200`; a failed chunk gives `500` with the error in its entry (a history row that cannot be written gives
`500` with a top-level `error`), an unusable or refused request `400` with `{"error": "..."}`, and an unexpected error
`500` with a message that points to the log of the run. A call to `run` with nothing new to process returns an empty
`chunks` list. An error text can hold the query, the name of a database or the path of the TOML file, so give access
to the endpoint only to callers who may see them.

### Example 3: Backfill a week and check it first with a dry run

```bash
curl -s --request POST "http://localhost:8181/api/v3/engine/scheduled_sql" \
  --header "Authorization: Bearer $INFLUXDB3_AUTH_TOKEN" \
  --data '{"action": "backfill", "start": "2026-11-23T00:00:00Z", "end": "2026-11-30T00:00:00Z",
       "chunk_size": "1d", "max_chunks_per_run": 4, "dry_run": true, "sample": 2}'
```
#### Expected output of the dry run

```json
{
  "task": "requests_per_minute",
  "mode": "backfill",
  "dry_run": true,
  "chunks": [
    {
      "window_start": "2026-11-23T00:00:00Z",
      "window_end": "2026-11-24T00:00:00Z",
      "status": "success",
      "rows": 2880,
      "error": null,
      "sample": [
        {"time": "2026-11-23T00:00:00Z", "tags": {"host": "web1"}, "fields": {"n": 3}},
        {"time": "2026-11-23T00:00:00Z", "tags": {"host": "web2"}, "fields": {"n": 1}}
      ]
    }
  ],
  "next_start": "2026-11-27T00:00:00Z"
}
```
The list shows the first of four chunks. A dry run writes nothing and records nothing; it returns the first rows each
chunk would write by time, two per chunk here. Run it again without `dry_run` and `sample`. The first four days are
processed and `next_start` is `2026-11-27T00:00:00Z`; send the request again with `"start": "2026-11-27T00:00:00Z"` to
continue. A backfill over windows that already have rows is refused until `"force": true` is sent.

## Code overview

### Files

- `scheduled_sql.py`: the plugin: settings, window grid, history, chunk execution and the two entry points
- `scheduled_sql_scheduled_config.toml`: configuration example for the scheduled trigger
- `scheduled_sql_http_config.toml`: configuration example for the HTTP trigger

### Logging

Every log line starts with the run's ID in brackets. Information lines report processed windows, warnings report
skipped rows, a missing checkpoint and a checkpoint in the future, and errors report refused runs and failed chunks.

### Main functions

#### `process_scheduled_call(influxdb3_local, call_time, args)`

Loads the settings and processes the windows that have closed since the checkpoint. It never raises, except the error
of `raise_on_failure` after a failed chunk is recorded or when a history row cannot be written.

#### `process_request(influxdb3_local, query_parameters, request_headers, request_body, args)`

Loads the settings and the call parameters and runs `run` or `backfill`. It returns the answer as `(body, status)`.

#### `run_task(...)`

Cuts the range into chunks, checks the target table of a backfill and the query (the type of its `time` column, the
tables it reads), runs the chunks in order and records each one.

#### `process_chunk(...)`

Runs the wrapped query for one window, converts the rows, writes them in one batch and returns the outcome without
raising.

## Troubleshooting

### Common issues

- **`query: must contain the placeholders $start and $end`:** the query has to name both; see "Query rules".
- **`interval: Unknown duration unit 'm'`:** a minute is `min`, as in `1min`.
- **`timezone other than UTC needs an interval that is a whole number of days`:** a time zone works with `1d`, `2d`
  and so on. Remove `timezone` for shorter intervals.
- **`unknown time zone`:** install the `tzdata` package and check the name.
- **A chunk keeps failing:** the history has `failed` rows with the error, the log has the same text with the run's
  task ID. Fix the query; the next run repeats the chunk. If an old gap can be left behind, wait for
  `checkpoint_lookback`.
- **`The checkpoint is older than checkpoint_lookback`:** `on_stale_checkpoint` is `fail` and the last successful chunk
  is older than the lookback. Raise `checkpoint_lookback`, or fill the gap with a backfill and then run once with
  `on_stale_checkpoint` set to `last_interval` (a request may set it), which moves the checkpoint forward.
- **`The checkpoint ... is in the future`:** the history holds a successful chunk whose window ends later than now: the
  server clock moved back, or something other than this plugin wrote the row. The task continues when that time comes.
- **`The history table scheduled_sql_runs holds a window_end of type ...`:** something other than this plugin wrote
  the history table first, so its `window_end` column is not an integer, and every run of the task is refused. A column
  type cannot change: delete the table. It holds the checkpoints of every task in the database, so each task then
  starts again from the last complete interval.
- **`The target table already has rows`:** a backfill over written windows needs `"force": true`. Rewriting a point
  keeps the fields the new write lacks.
- **`start must be between ...` or `The windows ... reach outside the time InfluxDB stores`:** InfluxDB stores time
  from 1677-09-21T00:12:44Z to 2262-04-11T23:47:16Z. Move the backfill range inside it, or lower `interval` or
  `offset` so that the windows stay inside it.
- **`The query reads the target table`:** the query reads the table it writes to in the same database; read another
  table or write to another one. The check runs only when the source and target databases are both set to the same
  name or both left at the trigger's database.
- **`Cannot count the rows of the target table`:** the check of a backfill for written windows failed, and the text
  names the cause. Fix the cause, or skip the check with `"force": true`.
- **`the time column must hold nanosecond timestamps, got Int64`:** return `time` as a nanosecond timestamp, not as an
  integer, a string or a timestamp of another unit; the table under "Query rules" shows the cast.
- **`the column 'x' from tag_columns is missing from the result`:** name a column the query returns.
- **`more than max_rows`:** narrow the window with a smaller `interval` or `chunk_size`, aggregate, or raise `max_rows`.
- **`two rows share the time`:** group the query so that each time and tag combination appears once, or move a column to
  `tag_columns`.
- **A field type conflict:** the engine keeps the type of a column's first write; cast the value in the query.
- **Two triggers of one task do not share progress:** create them in the same database and give them the same
  `task_name`.
- **A query with commas fails to load from trigger arguments:** the CLI splits at commas; use the TOML file or the HTTP
  API.
- **`Reading the database ... needs {{% product-name %}} 3.10.0 or later`:** the server is older. Leave `source_database` unset.
  Leave `target_database` unset too when it names the trigger's database; a backfill into another database needs
  `"force": true`.
- **The history table grows:** a chunk that keeps failing adds a `failed` row on every tick until the cause is fixed.
- **A result column or table name is refused by the line protocol builder:** see "Names and types" under "Query rules".

### Debugging tips

1. Run a dry run with `sample` to see what a window would write.
2. Query the history for failures: `SELECT time, window_start, error FROM scheduled_sql_runs WHERE status = 'failed'`.
3. Log lines carry the run's ID in brackets, for example `[3f9a1c7e]`.

## Report an issue

For plugin issues, see the Plugins repository [issues page](https://github.com/influxdata/influxdb3_plugins/issues).

## Find support for {{% product-name %}}

The [InfluxDB Discord server](https://discord.gg/9zaNCW2PRT) is the best place to find support for InfluxDB 3 Core and InfluxDB 3 Enterprise.
For other InfluxDB versions, see the [Support and feedback](#bug-reports-and-feedback) options.
<!-- prose-lint on -->
<!-- END GENERATED PLUGIN CONTENT -->
