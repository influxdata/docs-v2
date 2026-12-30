<!--Shortcode-->
{{% product-name %}} stores data related to the database server, queries, and tables in _system tables_.
You can query the system tables for information about your running server, databases, and table schemas.

## Query system tables

- [Use the HTTP query API](#use-the-http-query-api)
  - [Examples](#examples)
    - [Show tables](#show-tables)
    - [View column information for a table](#view-column-information-for-a-table)
    - [Recently executed queries](#recently-executed-queries)
    - [Query plugin files](#query-plugin-files)
    - [Query trigger logs](#query-trigger-logs)
    {{% show-in "enterprise" %}}- [Query storage engine tables](#query-storage-engine-tables){{% /show-in %}}

### Use the HTTP query API 

Use the HTTP API `/api/v3/query_sql` endpoint to retrieve system information about your database server and table schemas in {{% product-name %}}.


To execute a query, send a `GET` or `POST` request to the endpoint:

- `GET`: Pass parameters in the URL query string (for simple queries)
- `POST`: Pass parameters in a JSON object (for complex queries and readability in your code)

Include the following parameters:

- `q`: _({{< req >}})_ The SQL query to execute.
- `db`: _({{< req >}})_ The database to execute the query against.
- `params`: A JSON object containing parameters to be used in a _parameterized query_.
- `format`: The format of the response (`json`, `jsonl`, `csv`, `pretty`, or `parquet`).
  JSONL (`jsonl`) is preferred because it streams results back to the client.
  `pretty` is for human-readable output. Default is `json`.

#### Examples

> [!Note]
> #### system\_ sample data
>
> In examples, tables with `"table_name":"system_` are user-created tables for CPU, memory, disk,
> network, and other resource statistics collected and written
> by the user--for example, using the `psutil` Python library or
> [Telegraf](/telegraf/v1/get-started/) to collect
> and write system metrics to an InfluxDB 3 database.

##### Show tables

The following example sends a `GET` request that executes a `show tables` query
to retrieve all user-created
tables (`"table_schema":"iox"`), system tables, and information schema tables
for a database:

```bash
curl "{{< influxdb/host-url >}}/api/v3/query_sql?db=mydb&format=jsonl&q=show%20tables"
```

The response body contains the following JSONL:

```jsonl
{"table_catalog":"public","table_schema":"iox","table_name":"system_cpu","table_type":"BASE TABLE"}
{"table_catalog":"public","table_schema":"iox","table_name":"system_cpu_cores","table_type":"BASE TABLE"}
{"table_catalog":"public","table_schema":"iox","table_name":"system_memory","table_type":"BASE TABLE"}
{"table_catalog":"public","table_schema":"iox","table_name":"system_swap","table_type":"BASE TABLE"}
{"table_catalog":"public","table_schema":"iox","table_name":"system_memory_faults","table_type":"BASE TABLE"}
{"table_catalog":"public","table_schema":"iox","table_name":"system_disk_usage","table_type":"BASE TABLE"}
{"table_catalog":"public","table_schema":"iox","table_name":"system_disk_io","table_type":"BASE TABLE"}
{"table_catalog":"public","table_schema":"iox","table_name":"system_disk_performance","table_type":"BASE TABLE"}
{"table_catalog":"public","table_schema":"iox","table_name":"system_network","table_type":"BASE TABLE"}
{"table_catalog":"public","table_schema":"system","table_name":"distinct_caches","table_type":"BASE TABLE"}
{"table_catalog":"public","table_schema":"system","table_name":"last_caches","table_type":"BASE TABLE"}
{"table_catalog":"public","table_schema":"system","table_name":"parquet_files","table_type":"BASE TABLE"}
{"table_catalog":"public","table_schema":"system","table_name":"processing_engine_plugins","table_type":"BASE TABLE"}
{"table_catalog":"public","table_schema":"system","table_name":"processing_engine_triggers","table_type":"BASE TABLE"}
{"table_catalog":"public","table_schema":"system","table_name":"queries","table_type":"BASE TABLE"}
{"table_catalog":"public","table_schema":"information_schema","table_name":"tables","table_type":"VIEW"}
{"table_catalog":"public","table_schema":"information_schema","table_name":"views","table_type":"VIEW"}
{"table_catalog":"public","table_schema":"information_schema","table_name":"columns","table_type":"VIEW"}
{"table_catalog":"public","table_schema":"information_schema","table_name":"df_settings","table_type":"VIEW"}
{"table_catalog":"public","table_schema":"information_schema","table_name":"schemata","table_type":"VIEW"}
```

A table has one of the following `table_schema` values:

- `iox`: tables created by the user of the database.
- `system`: tables used by the system to show information about the running database server.
  Some of these tables show stored information such as configurations,
  while others, such as the `queries` table, hold ephemeral state in memory.
- `information_schema`: views that show schema information for tables in the database.

#### View column information for a table

The following query sends a `POST` request that executes an SQL query to
retrieve information about columns in the sample `system_swap` table schema:

_Note: when you send a query in JSON, you must escape single quotes
that surround field names._

```bash
curl "http://localhost:8181/api/v3/query_sql" \
  --header "Authorization: Bearer AUTH_TOKEN" \
  --json '{
    "db": "mydb",
    "q": "SELECT * FROM information_schema.columns WHERE table_schema = '"'iox'"' AND table_name = '"'system_swap'"'",
    "format": "jsonl"
  }'
```

The output is the following:

```jsonl
{"table_catalog":"public","table_schema":"iox","table_name":"system_swap","column_name":"free","ordinal_position":0,"is_nullable":"YES","data_type":"UInt64"}
{"table_catalog":"public","table_schema":"iox","table_name":"system_swap","column_name":"host","ordinal_position":1,"is_nullable":"NO","data_type":"Dictionary(Int32, Utf8)"}
{"table_catalog":"public","table_schema":"iox","table_name":"system_swap","column_name":"percent","ordinal_position":2,"is_nullable":"YES","data_type":"Float64","numeric_precision":24,"numeric_precision_radix":2}
{"table_catalog":"public","table_schema":"iox","table_name":"system_swap","column_name":"sin","ordinal_position":3,"is_nullable":"YES","data_type":"UInt64"}
{"table_catalog":"public","table_schema":"iox","table_name":"system_swap","column_name":"sout","ordinal_position":4,"is_nullable":"YES","data_type":"UInt64"}
{"table_catalog":"public","table_schema":"iox","table_name":"system_swap","column_name":"time","ordinal_position":5,"is_nullable":"NO","data_type":"Timestamp(Nanosecond, None)"}
{"table_catalog":"public","table_schema":"iox","table_name":"system_swap","column_name":"total","ordinal_position":6,"is_nullable":"YES","data_type":"UInt64"}
{"table_catalog":"public","table_schema":"iox","table_name":"system_swap","column_name":"used","ordinal_position":7,"is_nullable":"YES","data_type":"UInt64"}
```

#### Recently executed queries

To view recently executed queries, query the `queries` system table:

```bash
curl "http://localhost:8181/api/v3/query_sql" \
  --header "Authorization: Bearer AUTH_TOKEN" \
  --json '{
    "db": "mydb",
    "q": "SELECT * FROM system.queries LIMIT 2",
    "format": "jsonl"
  }'
```

The output is similar to the following:

```jsonl
{"id":"cdd63409-1822-4e65-8e3a-d274d553dbb3","phase":"success","issue_time":"2025-01-20T17:01:40.690067","query_type":"sql","query_text":"show tables","partitions":0,"parquet_files":0,"plan_duration":"PT0.032689S","permit_duration":"PT0.000202S","execute_duration":"PT0.000223S","end2end_duration":"PT0.033115S","compute_duration":"P0D","max_memory":0,"success":true,"running":false,"cancelled":false}
{"id":"47f8d312-5e75-4db2-837a-6fcf94c09927","phase":"success","issue_time":"2025-01-20T17:02:32.627782","query_type":"sql","query_text":"show tables","partitions":0,"parquet_files":0,"plan_duration":"PT0.000583S","permit_duration":"PT0.000015S","execute_duration":"PT0.000063S","end2end_duration":"PT0.000662S","compute_duration":"P0D","max_memory":0,"success":true,"running":false,"cancelled":false}
```

#### Query plugin files

To view loaded Processing Engine plugins, query the `plugin_files` system table in the `_internal` database.

The `system.plugin_files` table provides information about plugin files loaded by the Processing Engine:

**Columns:**
- `plugin_name` (String): Name of a trigger using this plugin
- `file_name` (String): Plugin filename
- `file_path` (String): Full server path to the plugin file
- `size_bytes` (Int64): File size in bytes
- `last_modified` (Int64): Last modification timestamp (milliseconds since epoch)

```bash
curl "http://localhost:8181/api/v3/query_sql" \
  --header "Authorization: Bearer AUTH_TOKEN" \
  --json '{
    "db": "_internal",
    "q": "SELECT * FROM system.plugin_files",
    "format": "jsonl"
  }'
```

The output is similar to the following:

```jsonl
{"plugin_name":"my_trigger","file_name":"my_plugin.py","file_path":"/path/to/plugins/my_plugin.py","size_bytes":2048,"last_modified":1704067200000}
{"plugin_name":"scheduled_trigger","file_name":"scheduler.py","file_path":"/path/to/plugins/scheduler.py","size_bytes":4096,"last_modified":1704153600000}
```

**Filter plugins by trigger name:**

```bash
curl "http://localhost:8181/api/v3/query_sql" \
  --header "Authorization: Bearer AUTH_TOKEN" \
  --json '{
    "db": "_internal",
    "q": "SELECT * FROM system.plugin_files WHERE plugin_name = '"'my_trigger'"'",
    "format": "jsonl"
  }'
```

**Find plugins by file pattern:**

```bash
curl "http://localhost:8181/api/v3/query_sql" \
  --header "Authorization: Bearer AUTH_TOKEN" \
  --json '{
    "db": "_internal",
    "q": "SELECT * FROM system.plugin_files WHERE file_name LIKE '"'%scheduler%'"'",
    "format": "jsonl"
  }'
```

#### Query trigger logs

The `system.processing_engine_logs` table stores log entries from Processing Engine triggers.

Logs are stored in **two locations**:

- The trigger's database (primary)--query here for trigger-specific debugging
- The `_internal` database--contains logs from all triggers across all databases

**Columns:**

- `event_time` (Timestamp): When the log entry was recorded
- `trigger_name` (String): Name of the trigger that generated the log
- `log_level` (String): Log level (INFO, WARN, ERROR)
- `log_text` (String): Log message content

**Query logs for a specific trigger:**

```bash { placeholders="DATABASE|TRIGGER" }
influxdb3 query \
  --database DATABASE \
  "SELECT event_time, log_level, log_text
   FROM system.processing_engine_logs
   WHERE trigger_name = 'TRIGGER'
   ORDER BY event_time DESC
   LIMIT 20"
```

Replace the following:

- {{% code-placeholder-key %}}`DATABASE`{{% /code-placeholder-key %}}: The database where you created the trigger
- {{% code-placeholder-key %}}`TRIGGER`{{% /code-placeholder-key %}}: The name of your trigger

**Query all trigger logs (from _internal):**

```bash
influxdb3 query \
  --database _internal \
  "SELECT event_time, trigger_name, log_level, log_text
   FROM system.processing_engine_logs
   ORDER BY event_time DESC
   LIMIT 50"
```

{{% show-in "enterprise" %}}
#### Query storage engine tables {#query-storage-engine-tables}

The [upgraded storage engine](/influxdb3/enterprise/reference/internals/storage-engine/)
(the default for new clusters in 3.11+) exposes internal state through
system tables.

**`system.pt_ingest_wal`** — WAL files and their shards:

```sql
SELECT * FROM system.pt_ingest_wal;
```

Columns: `wal_file_id`, `node_id`, `node_name`, `shard_start_time`,
`shard_duration_seconds`, `min_time`, `max_time`, `row_count`,
`size_bytes`, `is_merged`.
Use this table to monitor WAL accumulation, shard distribution, time
coverage, and merge status (`is_merged = false` rows are unmerged).

**`system.pt_ingest_files`** — Gen0 files with metadata:

```sql
SELECT * FROM system.pt_ingest_files;
```

Columns: `file_id`, `node_id`, `node_name`, `generation`, `min_time`,
`max_time`, `row_count`, `size_bytes`, `has_bloom_filter`.

Starting in v3.12.1, after a restart this table lists the files from the
node's newest snapshot manifest plus the snapshots taken since the node
started.
Files from older manifests aren't listed.
Use this table to monitor file counts per generation, file sizes, and time
ranges.

**Compaction tables** — expose the compaction subsystem's state:

- `system.pt_compaction_active_jobs`: currently running compaction jobs
  (`plan_id`, `plan_type`, `state`, `shard_id`, `total_slices`,
  `completed_slices`).
- `system.pt_compaction_ingest_nodes`: per-ingest-node compaction lag
  (`node_id`, `compaction_lag`, `seen_lag`,
  `deferred_snapshot_count`—a non-zero value means snapshots are failing
  to compact and accumulating; check `system.pt_compaction_deferred_snapshots`).
- `system.pt_compaction_nodes`: compaction node state.
- `system.pt_compaction_run_sets`: pending compaction work grouped by time
  window and shard.
- `system.pt_compaction_deferred_snapshots`: snapshots that failed to
  compact; a growing list indicates a persistent compaction failure—check
  `error_message`.
- `system.pt_shards`: identifies each time-window shard and whether it's
  currently active; check `is_active`.
- `system.pt_compaction_files`: per-file compaction metadata, one row per
  compacted file; check `level` for compaction depth and
  `size_bytes`/`row_count` for file growth.
- `system.pt_storage_snapshots`: one row per snapshot taken from the WAL;
  check `gen0_file_count` and `total_size_bytes` to monitor snapshot growth.
- `system.pt_storage_checkpoints`: durable checkpoint metadata; check
  `is_latest` to find the current checkpoint and `window_count` for its
  coverage.
- `system.pt_storage_run_set_indexes`: per-run-set index files; check
  `size_bytes` and `last_modified` to spot stale or oversized indexes.

**Parquet upgrade status** — if you
[upgraded from Parquet](/influxdb3/enterprise/reference/internals/storage-engine/#upgrade-from-parquet):

```bash
# Per-node upgrade status
influxdb3 query \
  --database _internal \
  "SELECT * FROM system.upgrade_parquet_node"

# Per-file migration progress
influxdb3 query \
  --database _internal \
  "SELECT * FROM system.upgrade_parquet"
```

`system.upgrade_parquet_node` returns an `ingest` row for each node that runs
in `ingest` mode and a `compactor` row for each node that runs in `compact`
mode.
Nodes that run only in `query` mode don't report upgrade status.
A node finishes upgrading only when every row for that node reads `completed`.
The upgrade coordinator checks progress periodically.
After migration work completes, a row can remain `upgrading` until the
coordinator detects completion.
The `completed` status reports when the coordinator detects that the migration
has finished.

Starting in v3.11.5, `compactor` rows also report upgrade health.
A `stalled` value of `true` means the upgrade has stopped making progress;
`stalled_since` reports when it stopped.
Check `last_progress_at` for the last time the upgrade advanced and `restarts`
for how many times the compactor restarted during the upgrade.
Except for `conversion_table_dropped`, the `conversion_*` and `import_*` columns
report conversion and import progress.
These columns are null on `ingest` rows.

Starting in v3.11.8 and v3.12.2, if a Parquet file fails every conversion attempt,
the `status` column of the node's `ingest` row is `failed`.
The `last_message` column identifies the file and its error.
To resume the upgrade, follow the
[retry procedure](/influxdb3/enterprise/reference/cli/influxdb3/manage/retry-upgrade-to-pacha-tree/#retry-after-an-ingest-conversion-failure).

Starting in v3.11.12 and v3.12.5, the `conversion_table_dropped` column of an
`ingest` row counts the Parquet files that the upgrade skipped because their
table or database was hard-deleted.
Skipped files don't block the upgrade.
The column is null on `compactor` rows, and on `ingest` rows if an earlier
release last saved the node's upgrade progress.

**Query telemetry** — the query telemetry endpoint provides detailed
execution statistics for analyzing query performance:

```bash
curl --request GET "http://localhost:8181/api/v3/query_sql_telemetry" \
  --header "Authorization: Bearer AUTH_TOKEN"
```

Replace `AUTH_TOKEN` with your authentication token.
The response includes `query_id`, `execution_time_us`, per-chunk
statistics (`chunks`), cache hit rates by type (`cache_stats`), and
file-level read statistics (`file_stats`).
{{% /show-in %}}
