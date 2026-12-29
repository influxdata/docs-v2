---
title: InfluxDB configuration options
description: >
  Customize your InfluxDB configuration by using [`influxd`](/influxdb/v2/reference/cli/influxd/)
  configuration flags, setting environment variables, or defining configuration
  options in a configuration file.
menu:
  influxdb_v2:
    name: Configuration options
    parent: Reference
weight: 3
toc_depth: 3
products: [oss]
related:
  - /influxdb/v2/reference/cli/influxd
---

Customize your InfluxDB configuration by using [`influxd`](/influxdb/v2/reference/cli/influxd/)
configuration flags, setting environment variables, or defining configuration
options in a configuration file.

- [View your runtime server configuration](#view-your-runtime-server-configuration)
- [Configuration precedence](#configuration-precedence)
- [InfluxDB configuration file](#influxdb-configuration-file)
- [Configuration options](#configuration-options)

### View your runtime server configuration

Use the `influx` CLI or the InfluxDB API to get the runtime server configuration of your InfluxDB instance.

Server configuration commands require an [Operator token](/influxdb/v2/admin/tokens/#operator-token).

#### View your server configuration with the CLI

Use the [`influx server-config` command](/influxdb/v2/reference/cli/influx/server-config/)
to retrieve your runtime server configuration.

<!--test:setup
```sh
service influxdb start && \
influx setup \
  --username USERNAME \
  --token API_TOKEN \
  --org ORG_NAME \
  --bucket BUCKET_NAME \
  --force || true
```
-->

```sh
influx server-config
```

### View your server configuration with the API

Use the `/api/v2/config` InfluxDB API endpoint to retrieve your runtime server configuration.

{{< api-endpoint method="GET" endpoint="http://localhost:8086/api/v2/config" api-ref="/influxdb/v2/api/config/" >}}

### Configuration precedence
InfluxDB honors configuration settings using the following precedence:

1. `influxd` flags
2. Environment variables
3. Configuration file settings

### InfluxDB configuration file

When `influxd` starts, it checks for a file named `config.*` **in the current working directory**.
The file extension depends on the syntax of the configuration file.
InfluxDB configuration files support the following syntaxes:

- **YAML** (`.yaml`, `.yml`)
- **TOML** (`.toml`)
- **JSON** (`.json`)

To customize the directory path of the configuration file, set the `INFLUXD_CONFIG_PATH`
environment variable to your custom path.

```sh
export INFLUXD_CONFIG_PATH=/path/to/custom/config/directory
```

On startup, `influxd` will check for a `config.*` in the `INFLUXD_CONFIG_PATH` directory.

##### Example configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yaml
query-concurrency: 20
query-queue-size: 15
secret-store: vault
session-length: 120
tls-cert: /path/to/influxdb.crt
tls-key: /path/to/influxdb.key
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
query-concurrency = 20
query-queue-size = 15
secret-store = "vault"
session-length = 120
tls-cert = "/path/to/influxdb.crt"
tls-key = "/path/to/influxdb.key"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "query-concurrency": 20,
  "query-queue-size": 15,
  "secret-store": "vault",
  "session-length": 120,
  "tls-cert": "/path/to/influxdb.crt",
  "tls-key": "/path/to/influxdb.key"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

{{% note %}}
Only non-default settings need to be defined in the configuration file.
{{% /note %}}

## Configuration options

To configure InfluxDB, use the following configuration options when starting the
[`influxd` service](/influxdb/v2/reference/cli/influxd):

- [assets-path](#assets-path)
- [bolt-path](#bolt-path)
- [e2e-testing](#e2e-testing)
- [engine-path](#engine-path)
- [feature-flags](#feature-flags)
- [flux-log-enabled](#flux-log-enabled)
- [hardening-enabled](#hardening-enabled)
- [health-auth-mode](#health-auth-mode)
- [http-bind-address](#http-bind-address)
- [http-idle-timeout](#http-idle-timeout)
- [http-read-header-timeout](#http-read-header-timeout)
- [http-read-timeout](#http-read-timeout)
- [http-user-query-bytes-enabled](#http-user-query-bytes-enabled)
- [http-user-write-bytes-enabled](#http-user-write-bytes-enabled)
- [http-write-timeout](#http-write-timeout)
- [influxql-max-select-buckets](#influxql-max-select-buckets)
- [influxql-max-select-point](#influxql-max-select-point)
- [influxql-max-select-series](#influxql-max-select-series)
- [influxql-max-time-range](#influxql-max-time-range)
- [instance-id](#instance-id)
- [log-level](#log-level)
- [metrics-disabled](#metrics-disabled)
- [nats-max-payload-bytes](#nats-max-payload-bytes) <em style="opacity:.65">- (deprecated)</em>
- [nats-port](#nats-port) <em style="opacity:.65">- (deprecated)</em>
- [no-tasks](#no-tasks)
- [overwrite-pid-file](#overwrite-pid-file)
- [pid-file](#pid-file)
- [pprof-disabled](#pprof-disabled)
- [query-concurrency](#query-concurrency)
- [query-initial-memory-bytes](#query-initial-memory-bytes)
- [query-max-memory-bytes](#query-max-memory-bytes)
- [query-memory-bytes](#query-memory-bytes)
- [query-queue-size](#query-queue-size)
- [reporting-disabled](#reporting-disabled)
- [secret-store](#secret-store)
- [session-length](#session-length)
- [session-renew-disabled](#session-renew-disabled)
- [sqlite-path](#sqlite-path)
- [startup-error-linger](#startup-error-linger)
- [storage-cache-max-memory-size](#storage-cache-max-memory-size)
- [storage-cache-snapshot-memory-size](#storage-cache-snapshot-memory-size)
- [storage-cache-snapshot-write-cold-duration](#storage-cache-snapshot-write-cold-duration)
- [storage-compact-full-write-cold-duration](#storage-compact-full-write-cold-duration)
- [storage-compact-throughput](#storage-compact-throughput)
- [storage-compact-throughput-burst](#storage-compact-throughput-burst)
- [storage-max-concurrent-compactions](#storage-max-concurrent-compactions)
- [storage-max-index-log-file-size](#storage-max-index-log-file-size)
- [storage-no-validate-field-size](#storage-no-validate-field-size)
- [storage-retention-check-interval](#storage-retention-check-interval)
- [storage-series-file-max-concurrent-snapshot-compactions](#storage-series-file-max-concurrent-snapshot-compactions)
- [storage-series-id-set-cache-max-size](#storage-series-id-set-cache-max-size)
- [storage-series-id-set-cache-shrink-conservatism](#storage-series-id-set-cache-shrink-conservatism)
- [storage-series-id-set-cache-size](#storage-series-id-set-cache-size)
- [storage-series-id-set-cache-target-hit-rate](#storage-series-id-set-cache-target-hit-rate)
- [storage-shard-precreator-advance-period](#storage-shard-precreator-advance-period)
- [storage-shard-precreator-check-interval](#storage-shard-precreator-check-interval)
- [storage-tsm-use-madv-willneed](#storage-tsm-use-madv-willneed)
- [storage-validate-keys](#storage-validate-keys)
- [storage-wal-fsync-delay](#storage-wal-fsync-delay)
- [storage-wal-max-concurrent-writes](#storage-wal-max-concurrent-writes)
- [storage-wal-max-write-delay](#storage-wal-max-write-delay)
- [storage-write-timeout](#storage-write-timeout)
- [store](#store)
- [strong-passwords](#strong-passwords)
- [testing-always-allow-setup](#testing-always-allow-setup)
- [tls-cert](#tls-cert)
- [tls-key](#tls-key)
- [tls-min-version](#tls-min-version)
- [tls-strict-ciphers](#tls-strict-ciphers)
- [tracing-type](#tracing-type)
- [ui-disabled](#ui-disabled)
- [use-hashed-tokens](#use-hashed-tokens)
- [vault-addr](#vault-addr)
- [vault-cacert](#vault-cacert)
- [vault-capath](#vault-capath)
- [vault-client-cert](#vault-client-cert)
- [vault-client-key](#vault-client-key)
- [vault-client-timeout](#vault-client-timeout)
- [vault-max-retries](#vault-max-retries)
- [vault-skip-verify](#vault-skip-verify)
- [vault-tls-server-name](#vault-tls-server-name)
- [vault-token](#vault-token)

---

### assets-path
Override the default InfluxDB user interface (UI) assets by serving assets from the specified directory.
_Typically, InfluxData internal use only._

| influxd flag    | Environment variable  | Configuration key |
| :-------------- | :-------------------- | :---------------- |
| `--assets-path` | `INFLUXD_ASSETS_PATH` | `assets-path`     |

###### influxd flag

<!--pytest.mark.skip-->

```sh
influxd --assets-path=/path/to/custom/assets-dir
```

<!--test:previousblock

```sh
service influxdb stop && \
touch /app/log/test.influxd.log && \
influxd --assets-path=/app/assets \
> /app/log/test.influxd.log 2>&1 &
```

-->

###### Environment variable
```sh
export INFLUXD_ASSETS_PATH=/path/to/custom/assets-dir
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
assets-path: /path/to/custom/assets-dir
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
assets-path = "/path/to/custom/assets-dir"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "assets-path": "/path/to/custom/assets-dir"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### bolt-path
Path to the [BoltDB](https://github.com/boltdb/bolt) database.
BoltDB is a key value store written in Go.
InfluxDB uses BoltDB to store data including organization and
user information, UI data, REST resources, and other key value data.

**Default:** `~/.influxdbv2/influxd.bolt`  

| influxd flag  | Environment variable | Configuration key |
| :------------ | :------------------- | :---------------- |
| `--bolt-path` | `INFLUXD_BOLT_PATH`  | `bolt-path`       |

###### influxd flag

<!--pytest.mark.skip-->

```sh
influxd --bolt-path=~/.influxdbv2/influxd.bolt
```

###### Environment variable
```sh
export INFLUXD_BOLT_PATH=~/.influxdbv2/influxd.bolt
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
bolt-path: ~/.influxdbv2/influxd.bolt
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
bolt-path = "~/.influxdbv2/influxd.bolt"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "bolt-path": "~/.influxdbv2/influxd.bolt"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### e2e-testing
Add a `/debug/flush` endpoint to the InfluxDB HTTP API to clear stores.
InfluxData uses this endpoint in end-to-end testing.

| influxd flag    | Environment variable  | Configuration key |
| :-------------- | :-------------------- | :---------------- |
| `--e2e-testing` | `INFLUXD_E2E_TESTING` | `e2e-testing`     |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --e2e-testing
```

###### Environment variable
```sh
export INFLUXD_E2E_TESTING=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
e2e-testing: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
e2e-testing = true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "e2e-testing": true
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### engine-path
Path to persistent storage engine files where InfluxDB stores all
Time-Structure Merge Tree (TSM) data on disk.

**Default:** `~/.influxdbv2/engine`  

| influxd flag    | Environment variable  | Configuration key |
| :-------------- | :-------------------- | :---------------- |
| `--engine-path` | `INFLUXD_ENGINE_PATH` | `engine-path`     |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --engine-path=~/.influxdbv2/engine
```

###### Environment variable
```sh
export INFLUXD_ENGINE_PATH=~/.influxdbv2/engine
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
engine-path: ~/.influxdbv2/engine
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
engine-path = "~/.influxdbv2/engine"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "engine-path": "~/.influxdbv2/engine"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### feature-flags
Enable, disable, or override default values for feature flags.

{{% note %}}
Feature flags are used to develop and test experimental features and are
intended for internal use only.
{{% /note %}}

| influxd flag      | Environment variable    | Configuration key |
| :---------------- | :---------------------- | :---------------- |
| `--feature-flags` | `INFLUXD_FEATURE_FLAGS` | `feature-flags`   |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --feature-flags flag1=value2,flag2=value2
```

###### Environment variable
```sh
export INFLUXD_FEATURE_FLAGS="{\"flag1\":\value1\",\"flag2\":\"value2\"}"
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
feature-flags:
  flag1: "value1"
  flag2: "value2"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
[feature-flags]
  flag1 = "value1"
  glag2 = "value2"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "feature-flags": {
    "flag1": "value1",
    "flag2": "value2"
  }
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### flux-log-enabled

Include option to show detailed logs for Flux queries, including the following log fields:

- `compiler_type`: Compiler used for processing the query (will always be Flux).
- `response_size`: Size of the response, in bytes.
- `query`: The textual representation of the query.
- `err`: Errors encountered while processing the query.
- `stat_total_duration`: Total duration to process the query.
- `stat_compile_duration`: Duration to compile the query.
- `stat_execute_duration`: Duration to execute the query.
- `stat_max_allocated`: Maximum amount of memory allocated while processing the query, in - bytes.
- `stat_total_allocated`: Total amount of memory allocated while processing the query, in bytes. This includes memory that was freed and then used again.

**Default:** `false`  

| influxd flag         | Environment variable       | Configuration key  |
| :------------------- | :------------------------- | :----------------- |
| `--flux-log-enabled` | `INFLUXD_FLUX_LOG_ENABLED` | `flux-log-enabled` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --flux-log-enabled
```

###### Environment variable
```sh
export INFLUXD_FLUX_LOG_ENABLED=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
flux-log-enabled: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
flux-log-enabled = "true"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "flux-log-enabled": "true"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### hardening-enabled

Enable [additional security features](/influxdb/v2/admin/security/enable-hardening/)
in InfluxDB.

In InfluxDB OSS v2.10 and later, hardening also restricts the detail that the
`/health` and `/ready` endpoints return to callers without operator permissions.
To keep full `/health` and `/ready` responses with hardening enabled,
set [`health-auth-mode`](#health-auth-mode) to `disabled`.

**Default:** `false`

| influxd flag          | Environment variable        | Configuration key   |
| :-------------------- | :-------------------------- | :------------------ |
| `--hardening-enabled` | `INFLUXD_HARDENING_ENABLED` | `hardening-enabled` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --hardening-enabled
```

###### Environment variable
```sh
export INFLUXD_HARDENING_ENABLED=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
hardening-enabled: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
hardening-enabled = true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "hardening-enabled": true
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### health-auth-mode
_Available in InfluxDB OSS v2.10 and later._

Controls whether the `/health` and `/ready` endpoints require operator permissions
to return check details.

By default, `/health` and `/ready` don't require authentication and return full check details.
After a failed startup, check messages contain the raw error text,
which can include file system paths and other configuration details.
To hide these details from callers without operator permissions, set this option to `required`.

This option never changes the HTTP status code,
so liveness and readiness probes without credentials keep working.
A caller without operator permissions receives a reduced response body:
check names and statuses, without messages or build information.
If startup fails before InfluxDB can verify tokens,
every caller receives the reduced response body.

Valid values:

- `auto`: Restrict details only when [`hardening-enabled`](#hardening-enabled) is `true`.
- `required`: Always restrict details.
- `disabled`: Never restrict details, even when `hardening-enabled` is `true`.

Write the value explicitly, for example `--health-auth-mode=required`.
`true` and `false` aren't valid values.

**Default:** `auto`

| influxd flag | Environment variable | Configuration key |
| :----------- | :------------------- | :---------------- |
| `--health-auth-mode` | `INFLUXD_HEALTH_AUTH_MODE` | `health-auth-mode` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --health-auth-mode=required
```

###### Environment variable
```sh
export INFLUXD_HEALTH_AUTH_MODE=required
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
health-auth-mode: required
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
health-auth-mode = "required"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "health-auth-mode": "required"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### http-bind-address
Bind address for the InfluxDB HTTP API.
Customize the URL and port for the InfluxDB API and UI.

**Default:** `:8086`  

| influxd flag          | Environment variable        | Configuration key   |
| :-------------------- | :-------------------------- | :------------------ |
| `--http-bind-address` | `INFLUXD_HTTP_BIND_ADDRESS` | `http-bind-address` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --http-bind-address=:8086
```

###### Environment variable
```sh
export INFLUXD_HTTP_BIND_ADDRESS=:8086
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
http-bind-address: ":8086"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
http-bind-address = ":8086"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "http-bind-address": ":8086"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### http-idle-timeout
Maximum duration the server should keep established connections alive while waiting for new requests.
Set to `0` for no timeout.

**Default:** `3m0s`

| influxd flag          | Environment variable        | Configuration key   |
| :-------------------- | :-------------------------- | :------------------ |
| `--http-idle-timeout` | `INFLUXD_HTTP_IDLE_TIMEOUT` | `http-idle-timeout` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --http-idle-timeout=3m0s
```

###### Environment variable
```sh
export INFLUXD_HTTP_IDLE_TIMEOUT=3m0s
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
http-idle-timeout: 3m0s
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
http-idle-timeout = "3m0s"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "http-idle-timeout": "3m0s"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### http-read-header-timeout
Maximum duration the server should try to read HTTP headers for new requests.
Set to `0` for no timeout.

**Default:** `10s`

| influxd flag                 | Environment variable               | Configuration key          |
| :--------------------------- | :--------------------------------- | :------------------------- |
| `--http-read-header-timeout` | `INFLUXD_HTTP_READ_HEADER_TIMEOUT` | `http-read-header-timeout` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --http-read-header-timeout=10s
```

###### Environment variable
```sh
export INFLUXD_HTTP_READ_HEADER_TIMEOUT=10s
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
http-read-header-timeout: 10s
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
http-read-header-timeout = "10s"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "http-read-header-timeout": "10s"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### http-read-timeout
Maximum duration the server should try to read the entirety of new requests.
Set to `0` for no timeout.

**Default:** `0`

{{% note %}}
#### Set timeouts specific to your workload
Although no `http-read-timeout` is set by default, we **strongly recommend**
setting a timeout specific to your workload.
HTTP timeouts protect against large amounts of open connections that could
potentially hurt performance.
{{% /note %}}

| influxd flag          | Environment variable        | Configuration key   |
| :-------------------- | :-------------------------- | :------------------ |
| `--http-read-timeout` | `INFLUXD_HTTP_READ_TIMEOUT` | `http-read-timeout` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --http-read-timeout=10s
```

###### Environment variable
```sh
export INFLUXD_HTTP_READ_TIMEOUT=10s
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
http-read-timeout: 10s
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
http-read-timeout = "10s"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "http-read-timeout": "10s"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### http-user-query-bytes-enabled
_Available in InfluxDB OSS v2.10 and later._

Enable per-user query response byte counting.
When enabled, the `/metrics` endpoint exposes the `http_query_user_response_bytes` counter with the `user_id` and `endpoint` labels.
For more information, see [HTTP API statistics](/influxdb/v2/reference/internals/metrics/#http-api-statistics).

**Default:** `false`

| influxd flag | Environment variable | Configuration key |
| :----------- | :------------------- | :---------------- |
| `--http-user-query-bytes-enabled` | `INFLUXD_HTTP_USER_QUERY_BYTES_ENABLED` | `http-user-query-bytes-enabled` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --http-user-query-bytes-enabled=true
```

###### Environment variable
```sh
export INFLUXD_HTTP_USER_QUERY_BYTES_ENABLED=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
http-user-query-bytes-enabled: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
http-user-query-bytes-enabled = true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "http-user-query-bytes-enabled": true
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### http-user-write-bytes-enabled
_Available in InfluxDB OSS v2.10 and later._

Enable per-user write request byte counting.
When enabled, the `/metrics` endpoint exposes the `http_write_user_request_bytes` counter with the `user_id` and `endpoint` labels.
For more information, see [HTTP API statistics](/influxdb/v2/reference/internals/metrics/#http-api-statistics).

InfluxDB doesn't count requests that don't have a valid user ID.
In InfluxDB 1.x, these requests are counted as `(anonymous)`.

**Default:** `false`

| influxd flag | Environment variable | Configuration key |
| :----------- | :------------------- | :---------------- |
| `--http-user-write-bytes-enabled` | `INFLUXD_HTTP_USER_WRITE_BYTES_ENABLED` | `http-user-write-bytes-enabled` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --http-user-write-bytes-enabled=true
```

###### Environment variable
```sh
export INFLUXD_HTTP_USER_WRITE_BYTES_ENABLED=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
http-user-write-bytes-enabled: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
http-user-write-bytes-enabled = true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "http-user-write-bytes-enabled": true
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### http-write-timeout
Maximum duration to wait before timing out writes of the response.
It doesn't let Handlers decide the duration on a per-request basis.

The timeout is reset when a new request's header is read.

Set to `0` for no timeout.

**Default:** `0`

{{% note %}}
#### Set timeouts specific to your workload
Although no `http-write-timeout` is set by default, we **strongly recommend**
setting a timeout specific to your workload.
HTTP timeouts protect against large amounts of open connections that could
potentially hurt performance.
{{% /note %}}

| influxd flag           | Environment variable         | Configuration key    |
| :--------------------- | :--------------------------- | :------------------- |
| `--http-write-timeout` | `INFLUXD_HTTP_WRITE_TIMEOUT` | `http-write-timeout` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --http-write-timeout=10s
```

<!--test:previousblock

```sh
service influxdb stop && \
touch /app/log/test.influxd.log && \
influxd --http-write-timeout=10s \
> /app/log/test.influxd.log 2>&1 &
```

-->

###### Environment variable
```sh
export INFLUXD_HTTP_WRITE_TIMEOUT=10s
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
http-write-timeout: 10s
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
http-write-timeout = "10s"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "http-write-timeout": "10s"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### influxql-max-select-buckets
Maximum number of group by time buckets a `SELECT` statement can create.
`0` allows an unlimited number of buckets.

**Default:** `0`

| influxd flag                    | Environment variable                  | Configuration key             |
| :------------------------------ | :------------------------------------ | :---------------------------- |
| `--influxql-max-select-buckets` | `INFLUXD_INFLUXQL_MAX_SELECT_BUCKETS` | `influxql-max-select-buckets` |

###### influxd flag
<!--pytest.mark.skip-->

<!--pytest.mark.skip-->

```sh
influxd --influxql-max-select-buckets=0
```

###### Environment variable
```sh
export INFLUXD_INFLUXQL_MAX_SELECT_BUCKETS=0
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
influxql-max-select-buckets: 0
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
influxql-max-select-buckets = 0
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "influxql-max-select-buckets": 0
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### influxql-max-select-point
Maximum number of points a `SELECT` statement can process.
`0` allows an unlimited number of points.
InfluxDB checks the point count every second (so queries exceeding the maximum aren’t immediately aborted).

**Default:** `0`

| influxd flag                  | Environment variable                | Configuration key           |
| :---------------------------- | :---------------------------------- | :-------------------------- |
| `--influxql-max-select-point` | `INFLUXD_INFLUXQL_MAX_SELECT_POINT` | `influxql-max-select-point` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --influxql-max-select-point=0
```

###### Environment variable
```sh
export INFLUXD_INFLUXQL_MAX_SELECT_POINT=0
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
influxql-max-select-point: 0
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
influxql-max-select-point = 0
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "influxql-max-select-point": 0
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### influxql-max-select-series
Maximum number of series a `SELECT` statement can return.
`0` allows an unlimited number of series.

**Default:** `0`

| influxd flag                   | Environment variable                 | Configuration key            |
| :----------------------------- | :----------------------------------- | :--------------------------- |
| `--influxql-max-select-series` | `INFLUXD_INFLUXQL_MAX_SELECT_SERIES` | `influxql-max-select-series` |

###### influxd flag
<!--pytest.mark.skip-->

<!--pytest.mark.skip-->

```sh
influxd --influxql-max-select-series=0
```

###### Environment variable
```sh
export INFLUXD_INFLUXQL_MAX_SELECT_SERIES=0
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
influxql-max-select-series: 0
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
influxql-max-select-series = 0
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "influxql-max-select-series": 0
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### influxql-max-time-range
_Available in InfluxDB OSS v2.10 and later._

Maximum time range, as a duration, that an InfluxQL `SELECT` or `EXPLAIN` statement can query.
`0` disables the limit.
This option doesn't apply to Flux queries.

A query with no upper time bound is measured up to `now()`.
A query with no lower time bound covers all time, so it exceeds any non-zero limit.

If a statement exceeds the limit, InfluxDB returns an HTTP `200` response
and reports the error for that statement in `results[].error`:

```json
{"results":[{"statement_id":0,"error":"max-time-range limit exceeded: (1h59m59.999999999s/1h0m0s)"}]}
```

The error has the format `max-time-range limit exceeded: (<range>/<limit>)`.
Check `results[].error` in your client--the HTTP status code doesn't indicate the error.

The `influxd upgrade` command maps the InfluxDB 1.x `coordinator.max-time-range` option to this option.

**Default:** `0`

| influxd flag | Environment variable | Configuration key |
| :----------- | :------------------- | :---------------- |
| `--influxql-max-time-range` | `INFLUXD_INFLUXQL_MAX_TIME_RANGE` | `influxql-max-time-range` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --influxql-max-time-range=72h
```

###### Environment variable
```sh
export INFLUXD_INFLUXQL_MAX_TIME_RANGE=72h
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
influxql-max-time-range: 72h
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
influxql-max-time-range = "72h"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "influxql-max-time-range": "72h"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### instance-id

Identifies edge nodes during replication, and prevents collisions if two edge nodes write the same `measurement,tagset`.

| influxd flag    | Environment variable  | Configuration key |
| :-------------- | :-------------------- | :---------------- |
| `--instance-id` | `INFLUXD_INSTANCE_ID` | `instance-id`     |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --instance-id=:8086
```

###### Environment variable
<!--pytest.mark.skip-->

```sh
export INFLUXD_INSTANCE_ID=:8086
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
instance-id: ":8086"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
instance-id = ":8086"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "instance-id": ":8086"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### log-level
Log output level.
InfluxDB outputs log entries with severity levels greater than or equal to the level specified.

**Options:** `debug`, `info`, `error`  
**Default:** `info`  

| influxd flag  | Environment variable | Configuration key |
| :------------ | :------------------- | :---------------- |
| `--log-level` | `INFLUXD_LOG_LEVEL`  | `log-level`       |

###### influxd flag
<!--pytest.mark.skip-->

<!--pytest.mark.skip-->

```sh
influxd --log-level=info
```

###### Environment variable
```sh
export INFLUXD_LOG_LEVEL=info
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
log-level: info
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
log-level = "info"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "log-level": "info"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### metrics-disabled
Disable the HTTP `/metrics` endpoint which exposes [internal InfluxDB metrics](/influxdb/v2/reference/internals/metrics/).

**Default:** `false`  

| influxd flag         | Environment variable       | Configuration key  |
| :------------------- | :------------------------- | :----------------- |
| `--metrics-disabled` | `INFLUXD_METRICS_DISABLED` | `metrics-disabled` |

###### influxd flag
<!--pytest.mark.skip-->

<!--pytest.mark.skip-->

```sh
influxd --metrics-disabled
```

###### Environment variable
```sh
export INFLUXD_METRICS_DISABLED=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
metrics-disabled: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
metrics-disabled = true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "metrics-disabled": true
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### nats-max-payload-bytes

{{% warn %}}
`nats-max-payload-bytes` was **deprecated in InfluxDB 2.2** and no longer has any effect.
{{% /warn %}}

Maximum number of bytes allowed in a NATS message payload.

**Default:** `1048576`

| influxd flag               | Environment variable             | Configuration key        |
| :------------------------- | :------------------------------- | :----------------------- |
| `--nats-max-payload-bytes` | `INFLUXD_NATS_MAX_PAYLOAD_BYTES` | `nats-max-payload-bytes` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --nats-max-payload-bytes=1048576
```

###### Environment variable
```sh
export INFLUXD_NATS_MAX_PAYLOAD_BYTES=1048576
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
nats-max-payload-bytes: 1048576
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
nats-max-payload-bytes = 1048576
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "nats-max-payload-bytes": 1048576
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### nats-port

{{% warn %}}
`nats-port` was **deprecated in InfluxDB 2.2** and no longer has any effect.
{{% /warn %}}

Port for the NATS streaming server. `-1` selects a random port.

**Default:** `-1`

| influxd flag  | Environment variable | Configuration key |
| :------------ | :------------------- | :---------------- |
| `--nats-port` | `INFLUXD_NATS_PORT`  | `nats-port`       |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --nats-port=-1
```

###### Environment variable
```sh
export INFLUXD_NATS_PORT=-1
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
nats-port: -1
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
nats-port = -1
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "nats-port": -1
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### no-tasks
Disable the task scheduler.
If problematic tasks prevent InfluxDB from starting, use this option to start
InfluxDB without scheduling or executing tasks.

**Default:** `false`

| influxd flag | Environment variable | Configuration key |
| :----------- | :------------------- | :---------------- |
| `--no-tasks` | `INFLUXD_NO_TASKS`   | `no-tasks`        |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --no-tasks
```

###### Environment variable
```sh
export INFLUXD_NO_TASKS=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
no-tasks: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
no-tasks = true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "no-tasks": true
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### overwrite-pid-file
Overwrite the PID file specified by [pid-file](#pid-file) if it exists, instead of exiting with an error.

**Default:** `false`

| influxd flag           | Environment variable         | Configuration key    |
| :--------------------- | :--------------------------- | :------------------- |
| `--overwrite-pid-file` | `INFLUXD_OVERWRITE_PID_FILE` | `overwrite-pid-file` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --overwrite-pid-file
```

###### Environment variable
```sh
export INFLUXD_OVERWRITE_PID_FILE=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
overwrite-pid-file: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
overwrite-pid-file = true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "overwrite-pid-file": true
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### pid-file
Write the PID file to the specified path and remove it when InfluxDB stops.

**Default:** ``

| influxd flag | Environment variable | Configuration key |
|------------- | :------------------- | :---------------- |
| `--pid-file` | `INFLUXD_PID_FILE`   | `pid-file`        |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --pid-file /path/to/pid-file
```

###### Environment variable
```sh
export INFLUXD_PID_FILE=/path/to/pid-file
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
pid-file: /path/to/pid-file
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
pid-file = "/path/to/pid-file"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "pid-file": "/path/to/pid-file"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### pprof-disabled
Disable the `/debug/pprof` HTTP endpoint.
This endpoint provides runtime profiling data and can be helpful when debugging.

**Default:** `false`

| influxd flag       | Environment variable     | Configuration key |
| :----------------- | :----------------------- | :---------------- |
| `--pprof-disabled` | `INFLUXD_PPROF_DISABLED` | `pprof-disabled`  |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --pprof-disabled
```

###### Environment variable
```sh
export INFLUXD_PPROF_DISABLED=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
pprof-disabled: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
pprof-disabled = true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "pprof-disabled": true
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### query-concurrency
Number of queries allowed to execute concurrently.
Setting to `0` allows an unlimited number of concurrent queries.

**Default:** `0`

| influxd flag          | Environment variable        | Configuration key   |
| :-------------------- | :-------------------------- | :------------------ |
| `--query-concurrency` | `INFLUXD_QUERY_CONCURRENCY` | `query-concurrency` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --query-concurrency=10
```

###### Environment variable
```sh
export INFLUXD_QUERY_CONCURRENCY=10
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
query-concurrency: 10
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
query-concurrency = 10
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "query-concurrency": 10
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### query-initial-memory-bytes
Initial bytes of memory allocated for a query.

**Default:** _equal to_ [query-memory-bytes](#query-memory-bytes)

| influxd flag                   | Environment variable                 | Configuration key            |
| :----------------------------- | :----------------------------------- | :--------------------------- |
| `--query-initial-memory-bytes` | `INFLUXD_QUERY_INITIAL_MEMORY_BYTES` | `query-initial-memory-bytes` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --query-initial-memory-bytes=10485760
```

###### Environment variable
```sh
export INFLUXD_QUERY_INITIAL_MEMORY_BYTES=10485760
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
query-initial-memory-bytes: 10485760
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
query-initial-memory-bytes = 10485760
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "query-initial-memory-bytes": 10485760
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### query-max-memory-bytes
Maximum total bytes of memory allowed for queries.

**Default:** _equal to_ [query-concurrency](#query-concurrency) × [query-memory-bytes](#query-memory-bytes)

| influxd flag               | Environment variable             | Configuration key        |
| :------------------------- | :------------------------------- | :----------------------- |
| `--query-max-memory-bytes` | `INFLUXD_QUERY_MAX_MEMORY_BYTES` | `query-max-memory-bytes` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --query-max-memory-bytes=104857600
```

###### Environment variable
```sh
export INFLUXD_QUERY_MAX_MEMORY_BYTES=104857600
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
query-max-memory-bytes: 104857600
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
query-max-memory-bytes = 104857600
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "query-max-memory-bytes": 104857600
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### query-memory-bytes
Maximum bytes of memory allowed for a single query.

**Default:** _unlimited_

{{% note %}}
Must be greater than or equal to [query-initial-memory-bytes](#query-initial-memory-bytes).
{{% /note %}}

| influxd flag           | Environment variable         | Configuration key    |
| :--------------------- | :--------------------------- | :------------------- |
| `--query-memory-bytes` | `INFLUXD_QUERY_MEMORY_BYTES` | `query-memory-bytes` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --query-memory-bytes=10485760
```

###### Environment variable
```sh
export INFLUXD_QUERY_MEMORY_BYTES=10485760
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
query-memory-bytes: 10485760
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
query-memory-bytes = 10485760
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "query-memory-bytes": 10485760
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### query-queue-size
Maximum number of queries allowed in execution queue.
When queue limit is reached, new queries are rejected.
Setting to `0` allows an unlimited number of queries in the queue.

**Default:** `0`

| influxd flag         | Environment variable       | Configuration key  |
| :------------------- | :------------------------- | :----------------- |
| `--query-queue-size` | `INFLUXD_QUERY_QUEUE_SIZE` | `query-queue-size` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --query-queue-size=10
```

###### Environment variable
```sh
export INFLUXD_QUERY_QUEUE_SIZE=10
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
query-queue-size: 10
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
query-queue-size = 10
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "query-queue-size": 10
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### reporting-disabled
Disables sending telemetry data to InfluxData.
The [InfluxData telemetry](https://www.influxdata.com/telemetry) page provides
information about what data is collected and how InfluxData uses it.

**Default:** `false`

| influxd flag           | Environment variable         | Configuration key    |
| :--------------------- | :--------------------------- | :------------------- |
| `--reporting-disabled` | `INFLUXD_REPORTING_DISABLED` | `reporting-disabled` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --reporting-disabled
```

###### Environment variable
```sh
export INFLUXD_REPORTING_DISABLED=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
reporting-disabled: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
reporting-disabled = true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "reporting-disabled": true
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### secret-store
Specifies the data store for secrets such as passwords and tokens.
Store secrets in either the InfluxDB [internal BoltDB](#bolt-path)
or in [Vault](https://www.vaultproject.io/).

**Options:** `bolt`, `vault`  
**Default:** `bolt`  

| influxd flag     | Environment variable   | Configuration key |
| :--------------- | :--------------------- | :---------------- |
| `--secret-store` | `INFLUXD_SECRET_STORE` | `secret-store`    |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --secret-store=bolt
```

###### Environment variable
```sh
export INFLUXD_SECRET_STORE=bolt
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
secret-store: bolt
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
secret-store = "bolt"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "secret-store": "bolt"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### session-length
Specifies the Time to Live (TTL) **in minutes** for newly created user sessions.

**Default:** `60`

| influxd flag       | Environment variable     | Configuration key |
| :----------------- | :----------------------- | :---------------- |
| `--session-length` | `INFLUXD_SESSION_LENGTH` | `session-length`  |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --session-length=60
```

###### Environment variable
```sh
export INFLUXD_SESSION_LENGTH=60
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
session-length: 60
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
session-length = 60
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "session-length": 60
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### session-renew-disabled
Disables automatically extending a user's session TTL on each request.
By default, every request sets the session's expiration time to five minutes from now.
When disabled, sessions expire after the specified [session length](#session-length)
and the user is redirected to the login page, even if recently active.

**Default:** `false`

| influxd flag               | Environment variable             | Configuration key        |
| :------------------------- | :------------------------------- | :----------------------- |
| `--session-renew-disabled` | `INFLUXD_SESSION_RENEW_DISABLED` | `session-renew-disabled` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --session-renew-disabled
```

###### Environment variable
```sh
export INFLUXD_SESSION_RENEW_DISABLED=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
session-renew-disabled: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
session-renew-disabled = true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "session-renew-disabled": true
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### sqlite-path

Path to the SQLite database file.
The SQLite database is used to store metadata for notebooks and annotations.

**Default:** _`influxd.sqlite` in the same directory as the [bolt-path](#bolt-path)._

| influxd flag    | Environment variable  | Configuration key |
| :-------------- | :-------------------- | :---------------- |
| `--sqlite-path` | `INFLUXD_SQLITE_PATH` | `sqlite-path`     |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --sqlite-path ~/.influxdbv2/influxd.sqlite
```

###### Environment variable
```sh
export INFLUXD_SQLITE_PATH=~/.influxdbv2/influxd.sqlite
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
sqlite-path: ~/.influxdbv2/influxd.sqlite
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
sqlite-path = "~/.influxdbv2/influxd.sqlite"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "sqlite-path": "~/.influxdbv2/influxd.sqlite"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### startup-error-linger
_Available in InfluxDB OSS v2.10 and later._

Duration to keep the `/health` and `/ready` endpoints serving after a failed startup
before `influxd` exits.
Use this window to retrieve the startup error from `/health` or `/ready`,
for example, when a container orchestrator restarts `influxd` before you can read its logs.

During the window, `/health` and `/ready` return `503` with the failing checks,
and every other path returns `503` with `{"status":"starting"}`.
After the window, `influxd` exits with the [exit code](/influxdb/v2/reference/cli/influxd/#exit-codes)
for the failure.

`0` exits immediately.
The maximum is `30m`.

Check messages can include file system paths and other configuration details.
To restrict them to callers with operator permissions, see [`health-auth-mode`](#health-auth-mode).

**Default:** `0`

| influxd flag | Environment variable | Configuration key |
| :----------- | :------------------- | :---------------- |
| `--startup-error-linger` | `INFLUXD_STARTUP_ERROR_LINGER` | `startup-error-linger` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --startup-error-linger=5m
```

###### Environment variable
```sh
export INFLUXD_STARTUP_ERROR_LINGER=5m
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
startup-error-linger: 5m
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
startup-error-linger = "5m"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "startup-error-linger": "5m"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-cache-max-memory-size
Maximum size (in bytes) a shard's cache can reach before it starts rejecting writes.

**Default:** `1073741824`

| influxd flag                      | Environment variable                    | Configuration key               |
| :-------------------------------- | :-------------------------------------- | :------------------------------ |
| `--storage-cache-max-memory-size` | `INFLUXD_STORAGE_CACHE_MAX_MEMORY_SIZE` | `storage-cache-max-memory-size` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-cache-max-memory-size=1073741824
```

###### Environment variable
```sh
export INFLUXD_STORAGE_CACHE_MAX_MEMORY_SIZE=1073741824
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-cache-max-memory-size: 1073741824
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-cache-max-memory-size = 1073741824
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-cache-max-memory-size": 1073741824
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-cache-snapshot-memory-size
Size (in bytes) at which the storage engine will snapshot the cache
and write it to a TSM file to make more memory available.

**Default:** `26214400`)

| influxd flag                           | Environment variable                         | Configuration key                    |
| :------------------------------------- | :------------------------------------------- | :----------------------------------- |
| `--storage-cache-snapshot-memory-size` | `INFLUXD_STORAGE_CACHE_SNAPSHOT_MEMORY_SIZE` | `storage-cache-snapshot-memory-size` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-cache-snapshot-memory-size=26214400
```

###### Environment variable
```sh
export INFLUXD_STORAGE_CACHE_SNAPSHOT_MEMORY_SIZE=26214400
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-cache-snapshot-memory-size: 26214400
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-cache-snapshot-memory-size = 26214400
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-cache-snapshot-memory-size": 26214400
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-cache-snapshot-write-cold-duration
Duration at which the storage engine will snapshot the cache and
write it to a new TSM file if the shard hasn't received writes or deletes.

**Default:** `10m0s`

| influxd flag                                   | Environment variable                                 | Configuration key                            |
| :--------------------------------------------- | :--------------------------------------------------- | :------------------------------------------- |
| `--storage-cache-snapshot-write-cold-duration` | `INFLUXD_STORAGE_CACHE_SNAPSHOT_WRITE_COLD_DURATION` | `storage-cache-snapshot-write-cold-duration` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-cache-snapshot-write-cold-duration=10m0s
```

###### Environment variable
```sh
export INFLUXD_STORAGE_CACHE_SNAPSHOT_WRITE_COLD_DURATION=10m0s
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-cache-snapshot-write-cold-duration: 10m0s
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-cache-snapshot-write-cold-duration = "10m0s"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-cache-snapshot-write-cold-duration": "10m0s"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-compact-full-write-cold-duration
Duration at which the storage engine will compact all TSM files in a
shard if it hasn't received writes or deletes.

**Default:** `4h0m0s`

| influxd flag                                 | Environment variable                               | Configuration key                          |
| :------------------------------------------- | :------------------------------------------------- | :----------------------------------------- |
| `--storage-compact-full-write-cold-duration` | `INFLUXD_STORAGE_COMPACT_FULL_WRITE_COLD_DURATION` | `storage-compact-full-write-cold-duration` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-compact-full-write-cold-duration=4h0m0s
```

###### Environment variable
```sh
export INFLUXD_STORAGE_COMPACT_FULL_WRITE_COLD_DURATION=4h0m0s
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-compact-full-write-cold-duration: 4h0m0s
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-compact-full-write-cold-duration = "4h0m0s"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-compact-full-write-cold-duration": "4h0m0s"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-compact-throughput
Sustained rate limit (in bytes per second) that TSM compactions can write to disk.

In InfluxDB OSS v2.10 and later, this setting is independent of the burst limit ([`storage-compact-throughput-burst`](#storage-compact-throughput-burst)).
If the burst limit is lower than the sustained limit, InfluxDB raises the burst limit to match the sustained limit.
To verify the effective values, check the `Compaction settings` log entry at startup.

In earlier versions, you can't set this option with a flag, and the sustained and burst limits use the same value.
To tune compaction write throughput in earlier versions, set `storage-compact-throughput-burst`.

**Default:** `50331648`

| influxd flag | Environment variable | Configuration key |
| :----------- | :------------------- | :---------------- |
| `--storage-compact-throughput` | `INFLUXD_STORAGE_COMPACT_THROUGHPUT` | `storage-compact-throughput` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-compact-throughput=50331648
```

###### Environment variable
```sh
export INFLUXD_STORAGE_COMPACT_THROUGHPUT=50331648
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-compact-throughput: 50331648
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-compact-throughput = 50331648
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-compact-throughput": 50331648
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-compact-throughput-burst
Maximum rate limit (in bytes per second) that TSM compactions can write to disk.

In InfluxDB OSS v2.10 and later, this setting is independent of the sustained limit ([`storage-compact-throughput`](#storage-compact-throughput)).
In earlier versions, this setting also controls the sustained compaction throughput.

#### Scale compaction throughput

If you scale to larger machines and faster storage, increase this value to let compactions keep up with ingest.
If you set this too high, compactions can compete with writes and queries for disk I/O and hurt performance.

To identify a compaction bottleneck, monitor the following:

- `storage_compactions_queued` and `storage_compactions_active` from the `/metrics` endpoint
- Disk I/O utilization and throughput from your OS or infrastructure metrics

Example values:

- `50331648` (default, about 48 MiB/s)
- `100663296` (about 96 MiB/s)
- `201326592` (about 192 MiB/s)

**Default:** `50331648`

| influxd flag                         | Environment variable                       | Configuration key                  |
| :----------------------------------- | :----------------------------------------- | :--------------------------------- |
| `--storage-compact-throughput-burst` | `INFLUXD_STORAGE_COMPACT_THROUGHPUT_BURST` | `storage-compact-throughput-burst` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-compact-throughput-burst=50331648
```

###### Environment variable
```sh
export INFLUXD_STORAGE_COMPACT_THROUGHPUT_BURST=50331648
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-compact-throughput-burst: 50331648
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-compact-throughput-burst = 50331648
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-compact-throughput-burst": 50331648
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-max-concurrent-compactions
Maximum number of full and level compactions that can run concurrently.
A value of `0` results in 50% of `runtime.GOMAXPROCS(0)` used at runtime.
Any number greater than zero limits compactions to that value.
_This setting does not apply to cache snapshotting._

**Default:** `0`

| influxd flag                           | Environment variable                         | Configuration key                    |
| :------------------------------------- | :------------------------------------------- | :----------------------------------- |
| `--storage-max-concurrent-compactions` | `INFLUXD_STORAGE_MAX_CONCURRENT_COMPACTIONS` | `storage-max-concurrent-compactions` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-max-concurrent-compactions=0
```

###### Environment variable
```sh
export INFLUXD_STORAGE_MAX_CONCURRENT_COMPACTIONS=0
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-max-concurrent-compactions: 0
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-max-concurrent-compactions = 0
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-max-concurrent-compactions": 0
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-max-index-log-file-size
Size (in bytes) at which an index write-ahead log (WAL) file will compact into an index file.
Lower sizes will cause log files to be compacted more quickly and result in lower
heap usage at the expense of write throughput.

**Default:** `1048576`

| influxd flag                        | Environment variable                      | Configuration key                 |
| :---------------------------------- | :---------------------------------------- | :-------------------------------- |
| `--storage-max-index-log-file-size` | `INFLUXD_STORAGE_MAX_INDEX_LOG_FILE_SIZE` | `storage-max-index-log-file-size` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-max-index-log-file-size=1048576
```

###### Environment variable
```sh
export INFLUXD_STORAGE_MAX_INDEX_LOG_FILE_SIZE=1048576
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-max-index-log-file-size: 1048576
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-max-index-log-file-size = 1048576
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-max-index-log-file-size": 1048576
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-no-validate-field-size
Skip field size validation on incoming write requests.

**Default:** `false`

| influxd flag                       | Environment variable                     | Configuration key                |
| :--------------------------------- | :--------------------------------------- | :------------------------------- |
| `--storage-no-validate-field-size` | `INFLUXD_STORAGE_NO_VALIDATE_FIELD_SIZE` | `storage-no-validate-field-size` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-no-validate-field-size
```

###### Environment variable
```sh
export INFLUXD_STORAGE_NO_VALIDATE_FIELD_SIZE=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-no-validate-field-size: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-no-validate-field-size = true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-no-validate-field-size": true
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-retention-check-interval
Interval of retention policy enforcement checks.

**Default:** `30m0s`

| influxd flag                         | Environment variable                       | Configuration key                  |
| :----------------------------------- | :----------------------------------------- | :--------------------------------- |
| `--storage-retention-check-interval` | `INFLUXD_STORAGE_RETENTION_CHECK_INTERVAL` | `storage-retention-check-interval` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-retention-check-interval=30m0s
```

###### Environment variable
```sh
export INFLUXD_STORAGE_RETENTION_CHECK_INTERVAL=30m0s
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-retention-check-interval: 30m0s
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-retention-check-interval = "30m0s"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-retention-check-interval": "30m0s"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-series-file-max-concurrent-snapshot-compactions
Maximum number of snapshot compactions that can run concurrently across
all series partitions in a database.

**Default:** `0`

| influxd flag                                                | Environment variable                                              | Configuration key                                         |
| :---------------------------------------------------------- | :---------------------------------------------------------------- | :-------------------------------------------------------- |
| `--storage-series-file-max-concurrent-snapshot-compactions` | `INFLUXD_STORAGE_SERIES_FILE_MAX_CONCURRENT_SNAPSHOT_COMPACTIONS` | `storage-series-file-max-concurrent-snapshot-compactions` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-series-file-max-concurrent-snapshot-compactions=0
```

###### Environment variable
```sh
export INFLUXD_STORAGE_SERIES_FILE_MAX_CONCURRENT_SNAPSHOT_COMPACTIONS=0
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-series-file-max-concurrent-snapshot-compactions: 0
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-series-file-max-concurrent-snapshot-compactions = 0
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-series-file-max-concurrent-snapshot-compactions": 0
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-series-id-set-cache-max-size

_Available in InfluxDB OSS v2.10.3 and later._

Maximum size that the TSI series ID set cache can grow to when its hit rate is below
[`storage-series-id-set-cache-target-hit-rate`](#storage-series-id-set-cache-target-hit-rate).
Setting this value to `0` disables adaptive sizing.

**Default:** `0`

{{% note %}}
Adaptive sizing requires both `storage-series-id-set-cache-max-size` and
`storage-series-id-set-cache-target-hit-rate`.
Set both to positive values to enable adaptive sizing, or both to `0` to disable it.
Setting only one prevents InfluxDB from starting.
[`storage-series-id-set-cache-size`](#storage-series-id-set-cache-size) must be greater than `0`
and less than `storage-series-id-set-cache-max-size`.
{{% /note %}}

For example, this YAML configuration starts with `100` entries, allows growth to
`1000` entries, and targets a `90%` hit rate:

```yaml
storage-series-id-set-cache-size: 100
storage-series-id-set-cache-max-size: 1000
storage-series-id-set-cache-target-hit-rate: 0.9
storage-series-id-set-cache-shrink-conservatism: 2.5
```

| influxd flag                             | Environment variable                           | Configuration key                      |
| :--------------------------------------- | :--------------------------------------------- | :------------------------------------- |
| `--storage-series-id-set-cache-max-size` | `INFLUXD_STORAGE_SERIES_ID_SET_CACHE_MAX_SIZE` | `storage-series-id-set-cache-max-size` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-series-id-set-cache-max-size=1000
```

###### Environment variable
```sh
export INFLUXD_STORAGE_SERIES_ID_SET_CACHE_MAX_SIZE=1000
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-series-id-set-cache-max-size: 1000
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-series-id-set-cache-max-size = 1000
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-series-id-set-cache-max-size": 1000
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-series-id-set-cache-shrink-conservatism

_Available in InfluxDB OSS v2.10.3 and later._

Number of standard deviations that cache evictions must fall below the count expected
at the target hit rate before an adaptively sized TSI series ID set cache shrinks.
Higher values retain more memory.
Must be finite and `0.0` or greater.
Has no effect unless adaptive sizing is enabled.

**Default:** `2.5`

| influxd flag                                        | Environment variable                                      | Configuration key                                 |
| :-------------------------------------------------- | :-------------------------------------------------------- | :------------------------------------------------ |
| `--storage-series-id-set-cache-shrink-conservatism` | `INFLUXD_STORAGE_SERIES_ID_SET_CACHE_SHRINK_CONSERVATISM` | `storage-series-id-set-cache-shrink-conservatism` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-series-id-set-cache-shrink-conservatism=2.5
```

###### Environment variable
```sh
export INFLUXD_STORAGE_SERIES_ID_SET_CACHE_SHRINK_CONSERVATISM=2.5
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-series-id-set-cache-shrink-conservatism: 2.5
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-series-id-set-cache-shrink-conservatism = 2.5
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-series-id-set-cache-shrink-conservatism": 2.5
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-series-id-set-cache-size
Size of the internal cache used in the TSI index to store
previously calculated series results.
Cached results are returned quickly rather than needing to be recalculated when
a subsequent query with the same tag key/value predicate is executed.
Setting this value to `0` will disable the cache and may decrease query performance.
To let the cache grow when its hit rate is low, see
[`storage-series-id-set-cache-max-size`](#storage-series-id-set-cache-max-size).

**Default:** `100`

In InfluxDB OSS v2.10.3 and later, an unset option uses this default.
In v2.10.1, an unset option used `0`, disabling the cache.
With adaptive sizing enabled, this value is the initial cache size and must be greater than `0`.

{{% note %}}
This value should only be increased if the set of regularly used tag key/value
predicates across all measurements for a database is larger than 100.
An increase in cache size may lead to an increase in heap usage.
{{% /note %}}

| influxd flag                         | Environment variable                       | Configuration key                  |
| :----------------------------------- | :----------------------------------------- | :--------------------------------- |
| `--storage-series-id-set-cache-size` | `INFLUXD_STORAGE_SERIES_ID_SET_CACHE_SIZE` | `storage-series-id-set-cache-size` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-series-id-set-cache-size=100
```

###### Environment variable
```sh
export INFLUXD_STORAGE_SERIES_ID_SET_CACHE_SIZE=100
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-series-id-set-cache-size: 100
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-series-id-set-cache-size = 100
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-series-id-set-cache-size": 100
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-series-id-set-cache-target-hit-rate

_Available in InfluxDB OSS v2.10.3 and later._

Hit rate that an adaptively sized TSI series ID set cache grows toward,
as a fraction greater than `0.0` and less than `1.0`.
Setting this value to `0` disables adaptive sizing.

**Default:** `0`

{{% note %}}
Adaptive sizing requires both `storage-series-id-set-cache-max-size` and
`storage-series-id-set-cache-target-hit-rate`.
[`storage-series-id-set-cache-size`](#storage-series-id-set-cache-size) must be greater than `0`
and less than `storage-series-id-set-cache-max-size`.
{{% /note %}}

| influxd flag                                    | Environment variable                                  | Configuration key                             |
| :---------------------------------------------- | :---------------------------------------------------- | :-------------------------------------------- |
| `--storage-series-id-set-cache-target-hit-rate` | `INFLUXD_STORAGE_SERIES_ID_SET_CACHE_TARGET_HIT_RATE` | `storage-series-id-set-cache-target-hit-rate` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-series-id-set-cache-target-hit-rate=0.9
```

###### Environment variable
```sh
export INFLUXD_STORAGE_SERIES_ID_SET_CACHE_TARGET_HIT_RATE=0.9
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-series-id-set-cache-target-hit-rate: 0.9
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-series-id-set-cache-target-hit-rate = 0.9
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-series-id-set-cache-target-hit-rate": 0.9
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-shard-precreator-advance-period
The time before a shard group's end-time that the successor shard group is created.

**Default:** `30m0s`

| influxd flag                                | Environment variable                              | Configuration key                         |
| :------------------------------------------ | :------------------------------------------------ | :---------------------------------------- |
| `--storage-shard-precreator-advance-period` | `INFLUXD_STORAGE_SHARD_PRECREATOR_ADVANCE_PERIOD` | `storage-shard-precreator-advance-period` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-shard-precreator-advance-period=30m0s
```

###### Environment variable
```sh
export INFLUXD_STORAGE_SHARD_PRECREATOR_ADVANCE_PERIOD=30m0s
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-shard-precreator-advance-period: 30m0s
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-shard-precreator-advance-period = "30m0s"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-shard-precreator-advance-period": "30m0s"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-shard-precreator-check-interval
Interval of pre-create new shards check.

**Default:** `10m0s`

| influxd flag                                | Environment variable                              | Configuration key                         |
| :------------------------------------------ | :------------------------------------------------ | :---------------------------------------- |
| `--storage-shard-precreator-check-interval` | `INFLUXD_STORAGE_SHARD_PRECREATOR_CHECK_INTERVAL` | `storage-shard-precreator-check-interval` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-shard-precreator-check-interval=10m0s
```

###### Environment variable
```sh
export INFLUXD_STORAGE_SHARD_PRECREATOR_CHECK_INTERVAL=10m0s
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-shard-precreator-check-interval: 10m0s
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-shard-precreator-check-interval = "10m0s"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-shard-precreator-check-interval": "10m0s"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-tsm-use-madv-willneed
Inform the kernel that InfluxDB intends to page in mmap'd sections of TSM files.

**Default:** `false`

| influxd flag                      | Environment variable                    | Configuration key               |
| :-------------------------------- | :-------------------------------------- | :------------------------------ |
| `--storage-tsm-use-madv-willneed` | `INFLUXD_STORAGE_TSM_USE_MADV_WILLNEED` | `storage-tsm-use-madv-willneed` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-tsm-use-madv-willneed
```

###### Environment variable
```sh
export INFLUXD_STORAGE_TSM_USE_MADV_WILLNEED=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-tsm-use-madv-willneed: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-tsm-use-madv-willneed = true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-tsm-use-madv-willneed": true
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-validate-keys
Validate incoming writes to ensure keys have only valid unicode characters.

**Default:** `false`

| influxd flag              | Environment variable            | Configuration key       |
| :------------------------ | :------------------------------ | :---------------------- |
| `--storage-validate-keys` | `INFLUXD_STORAGE_VALIDATE_KEYS` | `storage-validate-keys` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-validate-keys
```

###### Environment variable
```sh
export INFLUXD_STORAGE_VALIDATE_KEYS=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-validate-keys: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-validate-keys = true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-validate-keys": true
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-wal-flush-on-shutdown
Flush the WAL on shutdown.

**Default:** `false`

| influxd flag                    | Environment variable                  | Configuration key             |
| :------------------------------ | :------------------------------------ | :---------------------------- |
| `--storage-wal-flush-on-shutdown` | `INFLUXD_STORAGE_WAL_FLUSH_ON_SHUTDOWN` | `storage-wal-flush-on-shutdown` |

If set, `influxd` flushes or snapshots all WALs prior to completing shutdown--`influxd` performs cache snapshots on shutdown, which
results in the WAL files being written to TSM files and then deleted.

This is useful in upgrade and downgrade scenarios to prevent WAL format
compatibility issues.

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-wal-flush-on-shutdown
```

###### Environment variable
```sh
export INFLUXD_STORAGE_WAL_FLUSH_ON_SHUTDOWN=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-wal-flush-on-shutdown: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-wal-flush-on-shutdown = true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-wal-flush-on-shutdown": true
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-wal-fsync-delay
Duration a write will wait before fsyncing.
A duration greater than `0` batches multiple fsync calls.
This is useful for slower disks or when WAL write contention is present.

**Default:** `0s`

| influxd flag                | Environment variable              | Configuration key         |
| :-------------------------- | :-------------------------------- | :------------------------ |
| `--storage-wal-fsync-delay` | `INFLUXD_STORAGE_WAL_FSYNC_DELAY` | `storage-wal-fsync-delay` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-wal-fsync-delay=0s
```

###### Environment variable
```sh
export INFLUXD_STORAGE_WAL_FSYNC_DELAY=0s
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-wal-fsync-delay: 0s
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-wal-fsync-delay = "0s"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-wal-fsync-delay": "0s"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-wal-max-concurrent-writes
Maximum number writes to the WAL directory to attempt at the same time.

**Default:** `0` _(number of processing units available × 2)_

| influxd flag                          | Environment variable                        | Configuration key                   |
| :------------------------------------ | :------------------------------------------ | :---------------------------------- |
| `--storage-wal-max-concurrent-writes` | `INFLUXD_STORAGE_WAL_MAX_CONCURRENT_WRITES` | `storage-wal-max-concurrent-writes` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-wal-max-concurrent-writes=0
```

###### Environment variable
```sh
export INFLUXD_STORAGE_WAL_MAX_CONCURRENT_WRITES=0
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-wal-max-concurrent-writes: 0
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-wal-max-concurrent-writes = 0
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-wal-max-concurrent-writes": 0
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-wal-max-write-delay
Maximum amount of time a write request to the WAL directory will wait when the
[maximum number of concurrent active writes to the WAL directory](#storage-wal-max-concurrent-writes)
has been met. Set to `0` to disable the timeout.

**Default:** `1h`

| influxd flag                    | Environment variable                  | Configuration key             |
| :------------------------------ | :------------------------------------ | :---------------------------- |
| `--storage-wal-max-write-delay` | `INFLUXD_STORAGE_WAL_MAX_WRITE_DELAY` | `storage-wal-max-write-delay` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-wal-max-write-delay=1h
```

###### Environment variable
```sh
export INFLUXD_STORAGE_WAL_MAX_WRITE_DELAY=1h
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-wal-max-write-delay: 1h
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-wal-max-write-delay = "1h"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-wal-max-write-delay": "1h"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### storage-write-timeout
Maximum amount of time the storage engine will process a write request before timing out.

**Default:** `10s`

| influxd flag              | Environment variable            | Configuration key       |
| :------------------------ | :------------------------------ | :---------------------- |
| `--storage-write-timeout` | `INFLUXD_STORAGE_WRITE_TIMEOUT` | `storage-write-timeout` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --storage-write-timeout=10s
```

###### Environment variable
```sh
export INFLUXD_STORAGE_WRITE_TIMEOUT=10s
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
storage-write-timeout: 10s
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
storage-write-timeout = "10s"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "storage-write-timeout": "10s"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### store
Specifies the data store for REST resources.

**Options:** `disk`, `memory`  
**Default:** `disk`  

{{% note %}}
For backwards compatibility, this flag also acceptss `bolt` as a value.
When using `disk`, REST resources are stored on disk using the [bolt-path](#bolt-path) and [sqlite-path](#sqlite-path).
{{% /note %}}

{{% note %}}
`memory` is meant for transient environments, such as testing environments, where
data persistence does not matter.
InfluxData does not recommend using `memory` in production.
{{% /note %}}

| influxd flag | Environment variable | Configuration key |
| :----------- | :------------------- | :---------------- |
| `--store`    | `INFLUXD_STORE`      | `store`           |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --store=bolt
```

###### Environment variable
```sh
export INFLUXD_STORE=bolt
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
store: bolt
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
store = "bolt"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "store": "bolt"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### strong-passwords

Require passwords to have at least eight characters and include characters from
at least three of the following four character classes:

- uppercase (`A-Z`)
- lowercase (`a-z`)
- numbers (`0-9`)
- special characters (`!@#$%^&*()_+`)

| influxd flag         | Environment variable       | Configuration key  |
| :------------------- | :------------------------- | :----------------- |
| `--strong-passwords` | `INFLUXD_STRONG_PASSWORDS` | `strong-passwords` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --strong-passwords
```

###### Environment variable
```sh
export INFLUXD_STRONG_PASSWORDS=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
strong-passwords: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
strong-passwords = true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "strong-passwords": true
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### testing-always-allow-setup
Ensures the `/api/v2/setup` endpoint always returns `true` to allow onboarding.
This configuration option is primarily used in continuous integration tests.

**Default:** `false`

| influxd flag                   | Environment variable                 | Configuration key            |
| :----------------------------- | :----------------------------------- | :--------------------------- |
| `--testing-always-allow-setup` | `INFLUXD_TESTING_ALWAYS_ALLOW_SETUP` | `testing-always-allow-setup` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --testing-always-allow-setup
```

###### Environment variable
```sh
export INFLUXD_TESTING_ALWAYS_ALLOW_SETUP=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
testing-always-allow-setup: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
testing-always-allow-setup = true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "testing-always-allow-setup": true
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### tls-cert
Path to TLS certificate file.
Requires the [`tls-key`](#tls-key) to be set.

_For more information, see [Enable TLS encryption](/influxdb/v2/admin/security/enable-tls/)._

| influxd flag | Environment variable | Configuration key |
| :----------- | :------------------- | :---------------- |
| `--tls-cert` | `INFLUXD_TLS_CERT`   | `tls-cert`        |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --tls-cert=/path/to/influxdb.crt
```

###### Environment variable
```sh
export INFLUXD_TLS_CERT=/path/to/influxdb.crt
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
tls-cert: /path/to/influxdb.crt
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
tls-cert = "/path/to/influxdb.crt"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "tls-cert": "/path/to/influxdb.crt"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### tls-key
Path to TLS key file.
Requires the [`tls-cert`](#tls-cert) to be set.

_For more information, see [Enable TLS encryption](/influxdb/v2/admin/security/enable-tls/)._

| influxd flag | Environment variable | Configuration key |
| :----------- | :------------------- | :---------------- |
| `--tls-key`  | `INFLUXD_TLS_KEY`    | `tls-key`         |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --tls-key=/path/to/influxdb.key
```

###### Environment variable
```sh
export INFLUXD_TLS_KEY=/path/to/influxdb.key
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
tls-key: /path/to/influxdb.key
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
tls-key = "/path/to/influxdb.key"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "tls-key": "/path/to/influxdb.key"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### tls-min-version
Minimum accepted TLS version.
Valid values are `1.0`, `1.1`, `1.2`, and `1.3`.
TLS 1.0 and TLS 1.1 are deprecated and insecure. Use `1.2` or `1.3`.

**Default:** `1.2`

| influxd flag        | Environment variable      | Configuration key |
| :------------------ | :------------------------ | :---------------- |
| `--tls-min-version` | `INFLUXD_TLS_MIN_VERSION` | `tls-min-version` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --tls-min-version=1.3
```

###### Environment variable
```sh
export INFLUXD_TLS_MIN_VERSION=1.3
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
tls-min-version: "1.3"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
tls-min-version = "1.3"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "tls-min-version": "1.3"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### tls-strict-ciphers
Restrict accepted TLS ciphers to:

- ECDHE_ECDSA_WITH_AES_128_GCM_SHA256
- ECDHE_RSA_WITH_AES_128_GCM_SHA256
- ECDHE_ECDSA_WITH_AES_256_GCM_SHA384
- ECDHE_RSA_WITH_AES_256_GCM_SHA384
- ECDHE_ECDSA_WITH_CHACHA20_POLY1305
- ECDHE_RSA_WITH_CHACHA20_POLY1305


**Default:** `false`

| influxd flag           | Environment variable         | Configuration key    |
| :--------------------- | :--------------------------- | :------------------- |
| `--tls-strict-ciphers` | `INFLUXD_TLS_STRICT_CIPHERS` | `tls-strict-ciphers` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --tls-strict-ciphers
```

###### Environment variable
```sh
export INFLUXD_TLS_STRICT_CIPHERS=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
tls-strict-ciphers: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
tls-strict-ciphers = true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "tls-strict-ciphers": true
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### tracing-type
Enable tracing in InfluxDB and specifies the tracing type.
Tracing is disabled by default.

**Options:** `log`, `jaeger`

| influxd flag     | Environment variable   | Configuration key |
| :--------------- | :--------------------- | :---------------- |
| `--tracing-type` | `INFLUXD_TRACING_TYPE` | `tracing-type`    |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --tracing-type=log
```

###### Environment variable
```sh
export INFLUXD_TRACING_TYPE=log
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
tracing-type: log
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
tracing-type = "log"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "tracing-type": "log"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### ui-disabled
Disable the InfluxDB user interface (UI).
The UI is enabled by default.

**Default:** `false`

| influxd flag    | Environment variable  | Configuration key |
| :-------------- | :-------------------- | :---------------- |
| `--ui-disabled` | `INFLUXD_UI_DISABLED` | `ui-disabled`     |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --ui-disabled
```

###### Environment variable
```sh
export INFLUXD_UI_DISABLED=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
ui-disabled: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
ui-disabled = true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "ui-disabled": true
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### use-hashed-tokens
Enable storing hashed API tokens on disk. Token hashing is **enabled by
default in InfluxDB 2.9.0 and later**. In InfluxDB 2.8.0–2.8.x, token
hashing was available but disabled by default.

Storing hashed tokens increases security by storing API tokens as hashes on disk. When enabled, all unhashed tokens are converted to hashed tokens on every startup leaving no unhashed tokens on disk. Newly created tokens are also stored as hashes. Lost tokens must be replaced when token hashing is enabled because the hashing prevents them from being recovered.

If token hashing is disabled after being enabled, any hashed tokens on disk remain as hashed tokens. Newly created tokens are stored unhashed when token hashing is disabled. Hashed tokens on disk remain valid and usable even with token hashing disabled.

Hashed token support is available in versions 2.8.0 and newer. Downgrading to older versions is not recommended after enabling hashed tokens because the downgrade process deletes all stored hashed tokens. All hashed tokens must be replaced on a downgrade after hashed tokens are enabled.

To opt out of the default and continue storing tokens unhashed (for
example, to preserve compatibility with a possible downgrade to
InfluxDB 2.7 or earlier), set `use-hashed-tokens` to `false`.

**Default:** `true` _(in InfluxDB 2.9.0 and later; `false` in 2.8.x)_

| influxd flag    | Environment variable  | Configuration key |
| :-------------- | :-------------------- | :---------------- |
| `--use-hashed-tokens` | `INFLUXD_USE_HASHED_TOKENS` | `use-hashed-tokens`     |

###### influxd flag
<!--pytest.mark.skip-->

```sh
# Disable token hashing (opt out of the 2.9.0 default)
influxd --use-hashed-tokens=false
```

###### Environment variable
```sh
# Disable token hashing (opt out of the 2.9.0 default)
export INFLUXD_USE_HASHED_TOKENS=false
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
use-hashed-tokens: false
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
use-hashed-tokens = false
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "use-hashed-tokens": false
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### vault-addr
Specifies the address of the Vault server expressed as a URL and port.
For example: `https://127.0.0.1:8200/`.

| influxd flag   | Environment variable | Configuration key |
| :------------- | :------------------- | :---------------- |
| `--vault-addr` | `VAULT_ADDR`         | `vault-addr`      |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --vault-addr=https://127.0.0.1:8200/
```

###### Environment variable
```sh
export VAULT_ADDR=https://127.0.0.1:8200/
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
vault-addr: https://127.0.0.1:8200/
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
vault-addr = "https://127.0.0.1:8200/"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "vault-addr": "https://127.0.0.1:8200/"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### vault-cacert
Specifies the path to a PEM-encoded CA certificate file on the local disk.
This file is used to verify the Vault server's SSL certificate.
**This setting takes precedence over the [`--vault-capath`](#vault-capath) setting.**

| influxd flag     | Environment variable | Configuration key |
| :--------------- | :------------------- | :---------------- |
| `--vault-cacert` | `VAULT_CACERT`       | `vault-cacert`    |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd  --vault-cacert=/path/to/ca.pem
```

###### Environment variable
```sh
export VAULT_CACERT=/path/to/ca.pem
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
vault-cacert: /path/to/ca.pem
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
vault-cacert = "/path/to/ca.pem"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "vault-cacert": "/path/to/ca.pem"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### vault-capath
Specifies the path to a directory of PEM-encoded CA certificate files on the local disk.
These certificates are used to verify the Vault server's SSL certificate.

| influxd flag     | Environment variable | Configuration key |
| :--------------- | :------------------- | :---------------- |
| `--vault-capath` | `VAULT_CAPATH`       | `vault-capath`    |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --vault-capath=/path/to/certs/
```

###### Environment variable
```sh
export VAULT_CAPATH=/path/to/certs/
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
vault-capath: /path/to/certs/
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
vault-capath = "/path/to/certs/"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "vault-capath": "/path/to/certs/"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### vault-client-cert
Specifies the path to a PEM-encoded client certificate on the local disk.
This file is used for TLS communication with the Vault server.

| influxd flag          | Environment variable | Configuration key   |
| :-------------------- | :------------------- | :------------------ |
| `--vault-client-cert` | `VAULT_CLIENT_CERT`  | `vault-client-cert` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --vault-client-cert=/path/to/client_cert.pem
```

###### Environment variable
```sh
export VAULT_CLIENT_CERT=/path/to/client_cert.pem
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
vault-client-cert: /path/to/client_cert.pem
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
vault-client-cert = "/path/to/client_cert.pem"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "vault-client-cert": "/path/to/client_cert.pem"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### vault-client-key
Specifies the path to an unencrypted, PEM-encoded private key on disk which
corresponds to the matching client certificate.

| influxd flag         | Environment variable | Configuration key  |
| :------------------- | :------------------- | :----------------- |
| `--vault-client-key` | `VAULT_CLIENT_KEY`   | `vault-client-key` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --vault-client-key=/path/to/private_key.pem
```

###### Environment variable
```sh
export VAULT_CLIENT_KEY=/path/to/private_key.pem
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
vault-client-key: /path/to/private_key.pem
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
vault-client-key = "/path/to/private_key.pem"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "vault-client-key": "/path/to/private_key.pem"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### vault-max-retries
Specifies the maximum number of retries when encountering a 5xx error code.
The default is 2 (for three attempts in total). Set this to 0 or less to disable retrying.

**Default:** `2`  

| influxd flag          | Environment variable | Configuration key   |
| :-------------------- | :------------------- | :------------------ |
| `--vault-max-retries` | `VAULT_MAX_RETRIES`  | `vault-max-retries` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --vault-max-retries=2
```

###### Environment variable
```sh
export VAULT_MAX_RETRIES=2
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
vault-max-retries: 2
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
vault-max-retries = 2
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "vault-max-retries": 2
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### vault-client-timeout
Specifies the Vault client timeout.

**Default:** `60s`  

| influxd flag             | Environment variable   | Configuration key      |
| :----------------------- | :--------------------- | :--------------------- |
| `--vault-client-timeout` | `VAULT_CLIENT_TIMEOUT` | `vault-client-timeout` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --vault-client-timeout=60s
```

###### Environment variable
```sh
export VAULT_CLIENT_TIMEOUT=60s
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
vault-client-timeout: 60s
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
vault-client-timeout = "60s"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "vault-client-timeout": "60s"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### vault-skip-verify
Skip certificate verification when communicating with Vault.
_Setting this variable voids [Vault's security model](https://www.vaultproject.io/docs/internals/security.html)
and is **not recommended**._

**Default:** `false`

| influxd flag          | Environment variable | Configuration key   |
| :-------------------- | :------------------- | :------------------ |
| `--vault-skip-verify` | `VAULT_SKIP_VERIFY`  | `vault-skip-verify` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --vault-skip-verify
```

###### Environment variable
```sh
export VAULT_SKIP_VERIFY=true
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
vault-skip-verify: true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
vault-skip-verify = true
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "vault-skip-verify": true
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### vault-tls-server-name
Specifies the name to use as the Server Name Indication (SNI) host when connecting via TLS.

| influxd flag              | Environment variable    | Configuration key       |
| :------------------------ | :---------------------- | :---------------------- |
| `--vault-tls-server-name` | `VAULT_TLS_SERVER_NAME` | `vault-tls-server-name` |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --vault-tls-server-name=secure.example.com
```

###### Environment variable
```sh
export VAULT_TLS_SERVER_NAME=secure.example.com
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
vault-tls-server-name: secure.example.com
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
vault-tls-server-name = "secure.example.com"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "vault-tls-server-name": "secure.example.com"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}

---

### vault-token
Specifies the Vault token use when authenticating with Vault.

| influxd flag    | Environment variable | Configuration key |
| :-------------- | :------------------- | :---------------- |
| `--vault-token` | `VAULT_TOKEN`        | `vault-token`     |

###### influxd flag
<!--pytest.mark.skip-->

```sh
influxd --vault-token=exAmple-t0ken-958a-f490-c7fd0eda5e9e
```

###### Environment variable
```sh
export VAULT_TOKEN=exAmple-t0ken-958a-f490-c7fd0eda5e9e
```

###### Configuration file
{{< code-tabs-wrapper >}}
{{% code-tabs %}}
[YAML](#)
[TOML](#)
[JSON](#)
{{% /code-tabs %}}
{{% code-tab-content %}}
```yml
vault-token: exAmple-t0ken-958a-f490-c7fd0eda5e9e
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```toml
vault-token = "exAmple-t0ken-958a-f490-c7fd0eda5e9e"
```
{{% /code-tab-content %}}
{{% code-tab-content %}}
```json
{
  "vault-token": "exAmple-t0ken-958a-f490-c7fd0eda5e9e"
}
```
{{% /code-tab-content %}}
{{< /code-tabs-wrapper >}}
