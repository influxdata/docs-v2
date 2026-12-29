The InfluxDB 3 processing engine provides a Python API that plugins use at runtime.
The runtime injects the API objects, so plugins don't need to import them.
InfluxDB passes `influxdb3_local` (an `InfluxDB3Local` instance) as the first argument to every trigger entry point and installs `LineBuilder` into Python builtins before the plugin runs, so both single-file and multi-file plugins can use them without an import.

- [Trigger entry points](#trigger-entry-points)
- [Log messages](#log-messages)
- [Query data](#query-data)
- [Write data](#write-data)
- [Cache data](#cache-data)
{{% show-in "enterprise" %}}- [Store objects](#store-objects){{% /show-in %}}
- [Plugin cancellation](#plugin-cancellation)
- [LineBuilder](#linebuilder)
- [TableBatch](#tablebatch)
- [Exceptions](#exceptions)

For usage patterns and examples, see [Extend plugins](/influxdb3/version/extend-plugin/).

## Trigger entry points

A plugin defines one entry point that matches the trigger type it is attached to.
You define the function; InfluxDB calls it when the trigger fires.
Multi-file plugins must define the entry point in the plugin directory's `__init__.py`.

| Trigger type | Trigger specification | Entry point function |
| :----------- | :-------------------- | :---------- |
| Data write (WAL) | `table:TABLE_NAME` or `all_tables` | [`process_writes()`](#process_writes) |
| Scheduled | `every:DURATION` or `cron:EXPRESSION` | [`process_scheduled_call()`](#process_scheduled_call) |
| HTTP request | `request:REQUEST_PATH` | [`process_request()`](#process_request) |

### `process_writes()`

```python
def process_writes(
    influxdb3_local,
    table_batches: Sequence[TableBatch],
    args: Mapping[str, str] | None = None,
) -> None
```

Entry point for data write (WAL) triggers.
InfluxDB calls the function with the rows that were just written to the database, grouped by table.

- `table_batches`: the written rows as a sequence of [`TableBatch`](#tablebatch) dictionaries.
- `args`: trigger arguments as a string-to-string mapping.

### `process_scheduled_call()`

```python
def process_scheduled_call(
    influxdb3_local,
    schedule_time: datetime,
    args: Mapping[str, str] | None = None,
) -> None
```

Entry point for scheduled triggers.

- `schedule_time`: the trigger's fire time as a naive `datetime`.
  The engine builds the value with `datetime.fromtimestamp()`, so it is expressed in the server's local timezone and truncated to whole seconds.
- `args`: trigger arguments as a string-to-string mapping.

### `process_request()`

```python
def process_request(
    influxdb3_local,
    query_params: Mapping[str, str],
    request_headers: Mapping[str, str],
    request_body: bytes,
    args: Mapping[str, str] | None = None,
)
```

Entry point for HTTP request triggers.

- `query_params`: URL query parameters as a string-to-string mapping.
- `request_headers`: request headers as a string-to-string mapping.
  Header names are lowercased, and the client's `Authorization` header is stripped before the plugin sees it.
- `request_body`: the raw request bytes.
- `args`: trigger arguments as a string-to-string mapping.

#### Return value

`process_request` returns an HTTP-style response in one of the following forms:

- **A Flask-style response object**—duck-typed, not an actual `flask.Response`.
  The object must define a `__flask_response__()` method that returns `True`, a `status_code` attribute, a `headers` mapping, and a `get_data()` method that returns `str`.
  A genuine `flask.Response` is rejected: it does not define `__flask_response__`, and its `get_data()` returns bytes.
- **A tuple** of `(body, status, headers)` following Flask conventions.
  `status` and `headers` are optional; `headers` may be the second element only when `status` is omitted.
- **A bare string, dictionary, list, or iterator**, rendered with defaults:
  dictionaries and lists are JSON-encoded with `Content-Type: application/json`; strings and other iterables are concatenated with a `text/html` default content type.

The status code defaults to `200` when not provided.
Any other return value—`None`, or an object that is not a string, dictionary, list, or iterable—fails the request with status `500` and the error `Unsupported return type from Python function`.
Returning `bytes` is accepted as an iterable but yields an empty body, because its items are integers; encode to `str` instead.

## Log messages

```python
influxdb3_local.info(*args: object) -> None
influxdb3_local.warn(*args: object) -> None
influxdb3_local.error(*args: object) -> None
```

Each method converts its arguments to strings, joins them with spaces, and logs the result at the named level (`INFO`, `WARN`, or `ERROR`).

All three levels are stored in the `system.processing_engine_logs` table, where you can [query them using SQL](/influxdb3/version/admin/query-system-data/#query-trigger-logs), and appear in `influxdb3 test` output.

## Query data

```python
influxdb3_local.query(
    query: str,
    args: Mapping[str, str] | None = None,
    database: str | None = None,
) -> list[dict[str, Any]]
```

Executes a SQL query and returns a list of row dictionaries.

`args` supplies values for named SQL parameters, referenced in the query with a leading `$`:

```python
influxdb3_local.query(
    "SELECT host, usage FROM cpu WHERE host = $host",
    {"host": "host1"},
)
```

Parameter values must be strings; passing an `int` or `float` raises `TypeError`.

`database` selects which database to query and defaults to the database the trigger is attached to.
{{% show-in "enterprise" %}}
In a cluster, a node that serves queries runs the query itself; a node that does not forwards it to a querier node over Arrow Flight.
{{% /show-in %}}

Each row dictionary contains every column in the result schema:

- Column values are native Python `int`, `float`, `bool`, or `str` values.
- Timestamp columns are nanosecond timestamps represented as integers.
- Dictionary-encoded columns (tags) are materialized as their string labels.
- SQL `NULL` values are returned as `None`.

Columns of any other Arrow type raise `ValueError`.
Supported types are `Int64`, `UInt64`, `Float64`, `Boolean`, `Utf8`, `LargeUtf8`, `Timestamp` (nanosecond), and `Dictionary` of `Utf8`.

Raises [`QueryError`](#exceptions) on execution failures, invalid SQL, or an invalid database name.

## Write data

All write methods take a [`LineBuilder`](#linebuilder) line and raise an exception when the target database is `_internal`.

`write` and `write_to_db` queue writes; queued writes are flushed once the plugin returns, so they land after any `write_sync` or `write_sync_to_db` calls the plugin made.
`write_sync` and `write_sync_to_db` write synchronously through the write buffer while the plugin is still running.

### `write`

```python
influxdb3_local.write(line: LineBuilder) -> None
```

Queues a line protocol write to the current database.

### `write_to_db`

```python
influxdb3_local.write_to_db(db_name: str, line: LineBuilder) -> None
```

Queues a line protocol write to the named database.

### `write_sync`

```python
influxdb3_local.write_sync(line: LineBuilder, no_sync: bool) -> None
```

Writes line protocol to the current database synchronously.
`no_sync` is required; pass `no_sync=True` to skip waiting for WAL synchronization.
Use [`write_sync_to_db`](#write_sync_to_db) to target a different database.

### `write_sync_to_db`

```python
influxdb3_local.write_sync_to_db(
    db_name: str,
    line: LineBuilder,
    no_sync: bool,
) -> None
```

Writes line protocol to the named database synchronously.
`no_sync` is required; pass `no_sync=True` to skip waiting for WAL synchronization.
Use [`write_sync`](#write_sync) to write to the trigger's database.

{{% show-in "enterprise" %}}
### Writes to explicit schema databases

In a database that uses [`explicit` schema mode](/influxdb3/enterprise/admin/databases/enforce-schema/), the server rejects a plugin write to an undeclared table or column with the same explicit-schema error message it returns to HTTP writes.

- `write_sync` and `write_sync_to_db` raise an exception when the write is rejected.
- `write` and `write_to_db` queue the write, so the failure surfaces after the plugin run.
  The server logs an `ERROR` entry in `system.processing_engine_logs`, for example:

  ```text
  error running schedule plugin: error writing back lines
  ```

  For a schedule trigger, the trigger keeps running and the next run executes.

If your plugin needs to know that a write failed, use `write_sync` and check `system.processing_engine_logs`.

<!-- VERIFIED against live Enterprise 3.12.0-0.rc.2 (2026-09-30), schedule trigger on one node: a write_sync to an undeclared column raised an exception in the plugin; a write to an undeclared column failed after the run, logged an ERROR in system.processing_engine_logs, and the next scheduled run still executed. Not tested: a try/except around write_sync, and WAL or request triggers. -->
{{% /show-in %}}

## Cache data

```python
influxdb3_local.cache: Cache
```

The `influxdb3_local.cache` property provides an in-memory cache that persists values between plugin executions.

The trigger-local cache (the default) is scoped to the database and trigger pair; the global cache is shared by every trigger in the process.
Set `use_global=True` in cache calls to use the global cache.
The server clears both caches on restart.

{{% show-in "enterprise" %}}
In a cluster, each node has its own caches, including the global cache.
Use the cache only for data that the plugin can rebuild.
For state that every node must share, see [Store objects](#store-objects).
{{% /show-in %}}

Reading the `cache` property runs an expiry sweep, though the sweep only does work once per cleanup interval.
Individual expired entries are dropped on read regardless.

### `cache.put()`

```python
influxdb3_local.cache.put(
    key: str,
    value: Any,
    ttl: float | None = None,
    use_global: bool | None = None,
) -> None
```

Stores a Python object in the trigger-local cache or the global shared cache.

`ttl` controls expiry in seconds.
Values in test caches (`influxdb3 test`) default to a 30-minute TTL when not provided; production caches persist values indefinitely unless a `ttl` is set.

Raises `ValueError` when `ttl` is negative, `NaN`, or too large to represent as a duration.

### `cache.get()`

```python
influxdb3_local.cache.get(
    key: str,
    default: Any | None = None,
    use_global: bool | None = None,
) -> Any | None
```

Fetches a value from the trigger-local or global cache.
Expired entries are evicted on read.
Returns the stored value, the provided default, or `None` when the key is absent.

### `cache.delete()`

```python
influxdb3_local.cache.delete(
    key: str,
    use_global: bool | None = None,
) -> bool
```

Removes a cached value.
Returns `True` when the key existed in the selected cache.

{{% show-in "enterprise" %}}
## Store objects {#store-objects metadata="v3.13+"}

```python
influxdb3_local.object_store: ObjectStore
```

The `influxdb3_local.object_store` property reads and writes objects in the cluster's object store.

Unlike the [cache](#cache-data), filesystem, and Python globals, every node that runs the trigger shares the stored objects.
Objects remain after a server restart, unless the server uses an in-memory object store.
Each trigger has its own set of objects and can't access objects that belong to other triggers or to the server.
If you delete and recreate a trigger, the new trigger starts with no objects.
`influxdb3 test` runs use a separate set of objects, not the trigger's, and the objects that a test writes remain in the object store afterward.

InfluxDB 3 Core doesn't have the `object_store` property.
To write a plugin that runs on both Core and Enterprise, check for the property before you use it:

```python
if hasattr(influxdb3_local, "object_store"):
    ...  # Enterprise
else:
    # Core fallback, e.g. influxdb3_local.cache (in memory, lost on restart)
    ...
```

A key is a relative path, such as `state/counter`.
The following keys raise `ValueError`:

- Empty keys
- Keys that start or end with `/`, or contain `//`
- Keys with a `.` or `..` segment, such as `state/../counter`
- Keys that contain a control character
- Keys that end in `.lock`, `.staging`, or `#` followed by digits

For the errors that these methods raise, see [Object store exceptions](#object-store-exceptions).

### `object_store.put()`

```python
influxdb3_local.object_store.put(
    path: str,
    body: bytes,
    *,
    mode: str | ObjectMeta | UpdateVersion | None = None,
) -> ObjectMeta
```

Writes `body` to the key and returns the object's metadata.
`body` can be up to 128 MiB.

`mode` sets the condition for the write:

| `mode` | Behavior |
| :----- | :------- |
| `None` or `"overwrite"` | Always writes; the last write wins |
| `"create"` | Writes only if the key has no object; otherwise raises `AlreadyExistsError` |
| `ObjectMeta` or `UpdateVersion` | Writes only if the object still has the same version; otherwise raises `PreconditionError` |

The following function increments a counter safely, even if runs overlap on different nodes:

```python
def increment(store, path):
    while True:
        try:
            current = store.get(path)
            count, mode = int(current.bytes()), current.meta
        except FileNotFoundError:
            count, mode = 0, "create"
        try:
            store.put(path, str(count + 1).encode(), mode=mode)
            return count + 1
        except (AlreadyExistsError, PreconditionError):
            continue
```

### `object_store.get()`

```python
influxdb3_local.object_store.get(path: str) -> GetResult
```

Reads an object and its metadata.
Raises `FileNotFoundError` when the key has no object.

### `object_store.get_range()`

```python
influxdb3_local.object_store.get_range(
    path: str,
    start: int,
    end: int,
) -> bytes
```

Reads the bytes from `start` up to, but not including, `end`.
Raises `ValueError` when `end` is not greater than `start`.
Raises `FileNotFoundError` when the key has no object.

### `object_store.head()`

```python
influxdb3_local.object_store.head(path: str) -> ObjectMeta
```

Reads an object's metadata without its body.
Raises `FileNotFoundError` when the key has no object.

### `object_store.list()`

```python
influxdb3_local.object_store.list(prefix: str | None = None) -> ListResult
```

Returns metadata for every object under `prefix`, or for all of the trigger's objects when you omit `prefix`.
`prefix` matches whole path segments: `state` matches `state/counter`, but `stat` does not.

### `object_store.delete()`

```python
influxdb3_local.object_store.delete(paths: str | Iterable[str]) -> None
```

Deletes one key or several keys.
Ignores keys that have no object.

### Object store types

| Type | Members |
| :--- | :------ |
| `ObjectMeta` | `path: str`, `last_modified: datetime` (UTC), `size: int` (bytes), `e_tag: str \| None`, `version: str \| None` |
| `GetResult` | `meta: ObjectMeta`, `bytes() -> bytes` |
| `ListResult` | A sequence of `ObjectMeta`; `collect()` returns a `list` |
| `UpdateVersion` | `e_tag: str \| None`, `version: str \| None`; create with `UpdateVersion(e_tag=..., version=...)` |
{{% /show-in %}}

## Plugin cancellation

Once the current plugin run has been cancelled—the server is shutting down, or the trigger was disabled or deleted—the logging, write, and query methods raise `KeyboardInterrupt`.
{{% show-in "enterprise" %}}
The [object store methods](#store-objects) also raise `KeyboardInterrupt`.
{{% /show-in %}}

`KeyboardInterrupt` subclasses `BaseException` rather than `Exception`, so a plugin's `except Exception` handler does not swallow it, and a long-running loop unwinds instead of hanging the shutdown or the disable.
The message reads `influxdb3 is shutting down; aborting plugin execution` for every cancellation cause, including a plain trigger disable.

The `cache` property and the cache methods do not check for cancellation and keep working.

## LineBuilder

`LineBuilder` constructs InfluxDB line protocol in plugins.
It handles line protocol escaping and nanosecond timestamps, and plugins can use it without an import.

Construct a builder with `LineBuilder(measurement)`, then call the tag, field, and timestamp methods on the resulting instance.
In this section, `line` is a `LineBuilder` instance.
Tag and field methods return the same `LineBuilder` instance, so you can chain calls:

```python
line = LineBuilder("weather")
line.tag("location", "us-midwest").float64_field("temperature", 82.5)
influxdb3_local.write(line)
```

Raises `InvalidMeasurementError` when the measurement name contains spaces.
Tag and field keys that are empty or contain spaces, commas, or equals signs raise `InvalidKeyError`.

| Method | Adds |
| :----- | :--- |
| `tag(key, value)` | A tag; the value is stringified |
| `int64_field(key, value)` | A signed integer field |
| `uint64_field(key, value)` | An unsigned integer field; negative values raise `ValueError` |
| `float64_field(key, value)` | A float field; integral values are rendered with a trailing `.0` |
| `string_field(key, value)` | A string field with quotes and backslashes escaped |
| `bool_field(key, value)` | A boolean field, rendered as `t` or `f` |
| `time_ns(timestamp_ns)` | The nanosecond timestamp for the line |
| `build()` | Renders the line as line protocol |

### `line.build()`

```python
line.build() -> str
```

When you call `build()` on a `LineBuilder` instance, it renders the accumulated measurement, tags, fields, and optional timestamp as a line protocol string.
`build()` raises `InvalidLineError` when called without any fields.
For format details, see the [line protocol reference](/influxdb3/version/reference/line-protocol/).

## TableBatch

A batch of WAL rows for a single table, delivered to [`process_writes`](#process_writes).

A `TableBatch` is a plain dictionary—read it with `table_batch["table_name"]` and `table_batch["rows"]`, not attribute access.

| Key | Type | Description |
| :-- | :--- | :---------- |
| `table_name` | `str` | The table the batch belongs to |
| `rows` | `Sequence[MutableMapping[str, Any]]` | The written rows |

Each row is itself a dictionary that holds every column in the table schema (tags, fields, and time) keyed by column name.
Columns with no value for that row are `None`.
Time columns are nanosecond integers.

## Exceptions

| Exception | Raised |
| :-------- | :----- |
| `InfluxDBError` | Base exception for `LineBuilder` errors |
| `InvalidMeasurementError` | When the measurement name contains spaces |
| `InvalidKeyError` | When a tag or field key is empty or contains spaces, commas, or equals signs |
| `InvalidLineError` | When building line protocol fails—for example, no fields were added |
| `QueryError` | By [`query`](#query-data) when a query fails or names an invalid database |

### Catching QueryError

The `QueryError` class is defined by the engine's native extension module, which does not export it, and the name is not injected into plugin globals or builtins.
`except QueryError` therefore raises `NameError`.
Catch `Exception` instead and inspect `type(err).__name__` to distinguish it:

```python
try:
    results = influxdb3_local.query("SELECT * FROM cpu")
except Exception as err:
    if type(err).__name__ == "QueryError":
        influxdb3_local.error("query failed:", err)
```

{{% show-in "enterprise" %}}
### Object store exceptions {#object-store-exceptions metadata="v3.13+"}

The [object store methods](#store-objects) raise the following exceptions:

| Exception | Raised |
| :-------- | :----- |
| `FileNotFoundError` | When `get`, `get_range`, or `head` finds no object at the key |
| `AlreadyExistsError` | When `put` with `mode="create"` finds an object at the key; subclass of `FileExistsError` |
| `PreconditionError` | When a conditional `put` finds that the object changed or no longer exists; subclass of `ObjectStoreError` |
| `ObjectStoreError` | When the object store can't complete the operation; the server log has the details |
| `ValueError` | When a key or `mode` value is invalid, a range is empty, or a body is too large |
| `TypeError` | When an argument has the wrong type |
{{% /show-in %}}
