# Telegraf 1.41 configuration upgrade guide

What changes in Telegraf 1.41.0 that can affect a running deployment, where each change lives in
the source, how to tell whether a configuration is affected, and the edit to make. Written for
operators and for tools that update configuration files on their behalf.

Facts come from the Telegraf 1.41.0 source (commit hashes in section 10) and were verified with
`telegraf config check` and `telegraf config migrate` on a 1.41.0 build, with 1.40.2 as the
baseline.

***

## 1. Start here

**No plugin and no configuration option is removed in 1.41.0.** A configuration that loads on
1.40 loads unchanged on 1.41. Every 1.41 change is behavioral: a new default, how a listener
binds, how a privileged command runs, how configuration files are found, or the shape of emitted
metrics. The configuration loader cannot see any of it, so:

| Tool                                      | Flags the 1.41 changes?                                                                                          | Run it anyway?                                                                  |
| :---------------------------------------- | :--------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------ |
| `telegraf config check --config <file>`   | No. All 1.41 changes load and initialize cleanly.                                                                | Yes. It reports plugins and options removed in 1.30, 1.35 and 1.40 (section 8). |
| `telegraf config migrate --config <file>` | No. 1.40 and 1.41 ship the same migrations (3 general, 17 plugin, 38 plugin-option); none targets a 1.41 change. | Yes, for a configuration written for a release older than 1.40.                 |

The one configuration deprecation new in 1.41, `tls_allowed_dns_names` (section 7.1), is a
warning until 1.50 and is not rewritten by `config migrate`.

```bash
telegraf config check --config telegraf.conf --config-directory telegraf.d   # initializes, never starts
telegraf config migrate --config telegraf.conf                               # writes telegraf.conf.migrated
```

About `config migrate`: it never edits the input; the `.migrated` output has **no comments**, keys
sorted alphabetically and floats reformatted (`90.0` becomes `9e+01`); plugins removed without a
replacement (`outputs.amon`, `inputs.aerospike`, `inputs.snmp_legacy`) are dropped with a printed
notice; `--force` overwrites an existing `.migrated` file.

***

## 2. Index by plugin

| Plugin or setting                                                                                                                                                                                    | Section | Change                                           |
| :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------ | :----------------------------------------------- |
| `[agent] skip_processors_after_aggregators`                                                                                                                                                          | 3.1     | Default is now `true`                            |
| `--config` / `--config-directory` flags                                                                                                                                                              | 4.1     | No fallback to default locations                 |
| systemd, SysV init, Windows service definitions                                                                                                                                                      | 4.2     | Default paths removed                            |
| `inputs.socket_listener`                                                                                                                                                                             | 5.1     | vsock CID bound as written                       |
| `outputs.prometheus_client`                                                                                                                                                                          | 5.2     | vsock CID bound as written                       |
| `inputs.riemann_listener`                                                                                                                                                                            | 5.3     | New `max_message_size`, default 4MiB             |
| `inputs.nftables`                                                                                                                                                                                    | 5.4     | New `nft` arguments; sudoers                     |
| `inputs.fail2ban`, `inputs.ipmi_sensor`, `inputs.nsd`, `inputs.openntpd`, `inputs.opensmtpd`, `inputs.pf`, `inputs.processes`, `inputs.smart`, `inputs.smartctl`, `inputs.unbound`, `inputs.varnish` | 5.5     | OpenBSD: `use_sudo` runs `doas`                  |
| `outputs.sql`                                                                                                                                                                                        | 5.6     | `batch_transactions` default is now `true`       |
| `outputs.groundwork`                                                                                                                                                                                 | 5.7     | `default_service_state` applies more widely      |
| `outputs.stackdriver`                                                                                                                                                                                | 5.8     | `metric_histogram` matches sent as distributions |
| `processors.starlark`, `aggregators.starlark`                                                                                                                                                        | 5.9     | New state file format                            |
| `inputs.nvidia_smi`                                                                                                                                                                                  | 6.1     | New `uuid` tag                                   |
| `inputs.mongodb`                                                                                                                                                                                     | 6.2     | Tags removed from two measurements               |
| `inputs.kube_inventory`                                                                                                                                                                              | 6.3     | Leaked tags removed                              |
| `inputs.cisco_telemetry_mdt`                                                                                                                                                                         | 6.4     | More metrics, `row_number` tag                   |
| `outputs.parquet`                                                                                                                                                                                    | 6.5     | New file names                                   |
| `inputs.amd_rocm_smi`                                                                                                                                                                                | 6.6     | Full string values                               |
| `inputs.vsphere`                                                                                                                                                                                     | 6.7     | Powered-off VMs reported                         |
| Any listener with `tls_allowed_dns_names`                                                                                                                                                            | 7.1     | Deprecated; use `tls_allowed_clients`            |

***

## 3. Agent-wide configuration changes

### 3.1 `skip_processors_after_aggregators` defaults to `true` (#19959)

**Source.** `5ee64e046`: `agent/agent.go`, `config/config.go`, `cmd/telegraf/agent.conf`.

**What changed.** Through 1.40, processors ran twice: before aggregation and again on the metrics
aggregators emit, and 1.40 warned at startup that the default would flip. 1.41 flips it and drops
the warning:

```go
if cfg.Agent.SkipProcessorsAfterAggregators == nil {
    cfg.Agent.SkipProcessorsAfterAggregators = new(!cfg.Agent.SkipProcessorsBeforeAggregators)
}
```

The default is `true` unless `skip_processors_before_aggregators = true`, in which case processors
run only after aggregation. Both set to `true` fails at load:
`cannot set both skip_processors_before_aggregators and skip_processors_after_aggregators as true`.

**Affected.** Configurations with at least one processor and one aggregator that leave the option
unset. Nothing warns after the upgrade.

**Action.** To keep the old behavior:

```toml
[agent]
  skip_processors_after_aggregators = false
```

***

## 4. Startup and service changes

Not TOML edits. These change how Telegraf finds the TOML.

### 4.1 Default locations only when no `--config` or `--config-directory` is given (#20314)

**Source.** `68b135a75`: `cmd/telegraf/telegraf.go` (`getConfigFiles`), `telegraf_posix.go`,
`telegraf_windows.go`, `config/config.go` (`GetDefaultConfigPath` removed).

**What changed.** A `--config-directory` without `*.conf` files used to fall back to the default
locations. Resolution is now one of two modes:

- **Flags given:** exactly those paths load. An unreadable directory fails startup. No file found
  fails with `no configuration files found in "<flags>"`.
- **No flags:** the first existing entry wins: `$TELEGRAF_CONFIG_PATH` (path or URL), then
  `${HOME}/.telegraf/telegraf.conf` (not on Windows), then `/etc/telegraf/telegraf.conf` plus
  `/etc/telegraf/telegraf.d/*.conf` (Windows: `%ProgramFiles%\Telegraf\telegraf.conf` plus
  `%ProgramFiles%\Telegraf\telegraf.d\`). A missing default directory is ignored, an unreadable one
  logs a warning. Nothing found fails with `no configuration files found in default locations "..."`.

`--watch-config` follows the same resolution.

**Action.** Point every `--config` at a file and every `--config-directory` at a directory holding
at least one `.conf`, or drop both flags.

### 4.2 Service definitions no longer pass the default paths (#20271)

**Source.** `05d7d7049`: `scripts/telegraf.service`, `scripts/init.sh`,
`cmd/telegraf/commands/service_windows.go`, `commands/global.go`.

```diff
-ExecStart=/usr/bin/telegraf -config /etc/telegraf/telegraf.conf -config-directory /etc/telegraf/telegraf.d $TELEGRAF_OPTS
+ExecStart=/usr/bin/telegraf $TELEGRAF_OPTS
```

`init.sh` drops the same two flags. `telegraf service install` on Windows no longer injects
`--config "%ProgramFiles%\Telegraf\telegraf.conf"`; a service installed without arguments uses the
default locations in 4.1, which now include `%ProgramFiles%\Telegraf\telegraf.d`. Existing Windows
services keep their arguments.

**Consequences.** With an empty `TELEGRAF_OPTS` the same files load as before and
`TELEGRAF_CONFIG_PATH` is now honored. With `-config` or `-config-directory` in `TELEGRAF_OPTS`,
the packaged defaults **no longer load alongside**.

**Action.** To keep loading the packaged files next to custom ones:

```sh
# /etc/default/telegraf
TELEGRAF_OPTS="-config /etc/telegraf/telegraf.conf -config-directory /etc/telegraf/telegraf.d -config-directory /opt/my-telegraf-configs"
```

***

## 5. Plugin configuration changes

### 5.1 `inputs.socket_listener`: a `vsock://` address binds the CID written (#19774)

**Source.** `c5224702b`: `plugins/common/socket/stream.go` (`setupVsock`).

**What changed.** The CID in `vsock://<cid>:<port>` was ignored and the local CID bound. The
listener now calls `vsock.ListenContextID(cid, port)`; a CID not belonging to the machine fails at
startup with `listening on CID <cid> failed: ...`. The CID is mandatory and numeric:
`vsock://:8094` fails with `failed to parse CID`. Removing the CID is **not** an option for this
plugin (it is for 5.2).

**Action.** Use the machine's own CID (on a guest, the CID the hypervisor assigned it):

```toml
[[inputs.socket_listener]]
  service_address = "vsock://<local-cid>:8094"
```

### 5.2 `outputs.prometheus_client`: a `vsock://` address binds the CID written (#19854)

**Source.** `eeeea7138`: `plugins/outputs/prometheus_client/prometheus_client.go`.

**What changed.** Same fix as 5.1 for the metrics endpoint, except an address without a CID keeps
binding the local context ID:

```go
if cidStr == "" { return vsock.Listen(uint32(port), nil) }                 // listen = "vsock://:9273"
listener, err := vsock.ListenContextID(uint32(cid), uint32(port), nil)      // explicit CID, must be local
```

**Action.** Either `listen = "vsock://:9273"` (old behavior) or a CID that belongs to the machine.

### 5.3 `inputs.riemann_listener`: messages above `max_message_size` are rejected (#19918)

**Source.** `d7783e79e`: `plugins/inputs/riemann_listener/riemann_listener.go`.

**What changed.** The plugin allocated whatever size the client's length header announced. New
option `max_message_size` (a size, default `4MiB`) is checked first; a larger announcement gets the
Riemann error response `Message too large`, the debug line
`Message size <n> exceeds the maximum of <max>`, and the connection is closed.

**Action.** Only if clients send larger messages:

```toml
[[inputs.riemann_listener]]
  max_message_size = "16MiB"
```

### 5.4 `inputs.nftables`: new `nft` arguments; update sudoers (#19503)

**Source.** `a6abe79b3`: `plugins/inputs/nftables/nftables.go`, `types.go`.

**What changed.** To avoid dumping set contents the plugin now runs
`nft [--terse] --json list table <table>`, and `nft --version` at start when `include` contains
`sets` (`--terse` is used when sets are not included, or when nft >= 1.1.7). With `use_sudo = true`
the command is `sudo nft --terse --json list table filter`. A sudoers rule that matches the old
argument list exactly no longer matches.

**Action.** Allow `nft` with any arguments, as the plugin README does:

```text
telegraf ALL=(root) NOPASSWD: /usr/bin/nft *
```

### 5.5 OpenBSD: `use_sudo` runs `doas(1)`; `nsd` and `unbound` run as their service users (#19853)

**Source.** `4d736a5c7`: new `plugins/common/sudo/sudo.go` (`Binary()` returns `doas` on OpenBSD,
`sudo` elsewhere) used by `fail2ban`, `ipmi_sensor`, `nsd`, `openntpd`, `opensmtpd`, `pf`,
`processes`, `smart`, `smartctl`, `unbound`, `varnish`. `nsd` prepends `-u _nsd`, `unbound`
prepends `-u _unbound`. Other platforms are unchanged; the remaining `use_sudo` plugins
(`iptables`, `ipset`, `nftables`, `lvm`, `intel_rdt`, `turbostat`) are Linux-only.

**Action (OpenBSD).** Add a `doas.conf(5)` rule per plugin with `use_sudo = true`, for example:

```text
permit nopass _telegraf as _unbound cmd /usr/sbin/unbound-control
permit nopass _telegraf as _nsd cmd /usr/sbin/nsd-control
permit nopass _telegraf cmd /usr/local/sbin/smartctl
```

### 5.6 `outputs.sql`: `batch_transactions` defaults to `true` (#19949)

**Source.** `de2980854`: `plugins/outputs/sql/sql.go` (`BatchTx: true`).

**What changed.** Metrics with the same table and columns are written in one transaction with a
prepared statement; a failed prepare or execute rolls back and returns `prepare failed: ...` or
`execution failed: ...`.

**Action.** If the database or driver lacks transactions or prepared statements:

```toml
[[outputs.sql]]
  batch_transactions = false
```

### 5.7 `outputs.groundwork`: `default_service_state` applies whenever no status can be computed (#19868)

**Source.** `899a57880`: `plugins/outputs/groundwork/groundwork.go`.

**What changed.** A service with no `status` tag or field and no thresholds on any metric keeps
`default_service_state` (default `SERVICE_OK`). Before, text-only metrics became
`SERVICE_UNKNOWN` and numeric metrics without thresholds were always `SERVICE_OK`.

**Action.** To restore `SERVICE_UNKNOWN` for text-only services (this now also applies to numeric
metrics without thresholds; give those a status or thresholds to keep `SERVICE_OK`):

```toml
[[outputs.groundwork]]
  default_service_state = "SERVICE_UNKNOWN"
```

### 5.8 `outputs.stackdriver`: `metric_histogram` matches are sent as distributions (#20127)

**Source.** `77248dbe5`: `plugins/outputs/stackdriver/stackdriver.go` (`sendBatch`).

**What changed.** The histogram branch tested the metric's own type, so a metric matched by
`metric_histogram` but not typed histogram went out as per-field cumulative series
(`<name>_sum/histogram`, `<name>_count/histogram`). It now tests the type after the filters apply,
so a match goes out as one `<name>/histogram` distribution. A match without `sum` and `count`
fields is dropped with an error.

**Action.** Move dashboards and alerts to the distribution, or narrow `metric_histogram` so it no
longer matches metrics lacking `sum` and `count`.

### 5.9 `processors.starlark`, `aggregators.starlark`: new state file format (#19856)

**Source.** `e69ca5408`: `plugins/common/starlark/state.go` and siblings.

**What changed.** The persisted `state` is one JSON document of self-describing values
(`"<type-prefix>:<value>"` strings; containers as lists led by the type prefix, for example
`["L","i:42",["T","s:foo","n:"]]`), supporting `None`, `bool`, `int`, `float`, `string`,
`bytes`, `time`, `duration`, `list`, `tuple`, `set`, `dict` and metrics, nested at most 64 levels.
1.41 reads state written by earlier releases; earlier releases cannot read the new format.

**Affected.** `[agent] statefile` set and a starlark plugin that uses `state`.

**Action.** Back up the state file before upgrading; a downgrade needs it.

***

## 6. Metric-shape changes (queries, dashboards, alerts; no configuration edit)

### 6.1 `inputs.nvidia_smi`: `uuid` tag on `nvidia_smi_process` (#19923)

`ed69ecbcb`, `schema_v12/parser.go`, `schema_v13/parser.go`. Each process metric carries the GPU
`uuid`, so same-named processes on different GPUs no longer collapse into one series. Cardinality
grows by at most the GPU count. `tagexclude = ["uuid"]` restores the old shape and its overwrites.

### 6.2 `inputs.mongodb`: tags no longer leak between stats measurements (#20144)

`337db3f9f`, `mongodb_data.go`. `mongodb_shard_stats` loses `collection` and `db_name`;
`mongodb_top_stats` loses `db_name` and its `hostname` becomes the server address instead of a
shard host. No fallback.

### 6.3 `inputs.kube_inventory`: endpoint tags no longer leak between endpoints (#20267)

`fbe78a935`, `endpoint.go`. `kubernetes_endpoint` series lose `hostname`, `node_name`,
`<targetRef kind>` tags and `port` values that belonged to a previous endpoint or port. No fallback.

### 6.4 `inputs.cisco_telemetry_mdt`: every NX-OS EVENT-LIST entry is emitted (#19952)

`221637e4d`, `parser.go`. Each event becomes a metric with a 0-based `row_number` tag; with
`include_delete_field = true` the `delete` flag is its own field per row. Expect a higher metric
rate from EVENT-LIST payloads.

### 6.5 `outputs.parquet`: unique file names (#19558)

`c59635336`, `parquet.go`. Files are `<measurement>-<YYYYMMDDhhmmss>-<uuid-v6>.parquet`, created
with `O_EXCL`, never renamed or reused; rotation opens a new file. Update globs that matched
`<measurement>-<YYYY-MM-DD>-<unix-seconds>.parquet`.

### 6.6 `inputs.amd_rocm_smi`: full `card_series`, `card_model`, `card_vendor` strings (#20310)

`bfee65c37`, `amd_rocm_smi.go`. The whole trimmed value is kept, so
`Advanced Micro Devices, Inc. [AMD/ATI]` replaces `Advanced`. Update filters on these fields.

### 6.7 `inputs.vsphere`: VMs that are not powered on are discovered (#19291)

`8c3c7e84b`, `endpoint.go`. Powered-off VMs and templates appear in `vsphere_vm` with their
`vm_property_include` properties, once per object and collection, even without performance data.

***

## 7. Deprecations active in 1.41

### 7.1 New: `tls_allowed_dns_names` gives way to `tls_allowed_clients` (#20260)

**Source.** `7c08f6fe3`: `plugins/common/tls/server.go`, `certificate.go`, `server.conf`. Applies
to every plugin with the TLS server options (`inputs.influxdb_listener`,
`inputs.http_listener_v2`, `inputs.socket_listener`, `outputs.prometheus_client`, and others).

```go
TLSAllowedDNSNames []string `toml:"tls_allowed_dns_names" deprecated:"1.41.0;1.50.0;use 'tls_allowed_clients' with 'dns' prefix instead"`
TLSAllowedClients  []string `toml:"tls_allowed_clients"`
```

`tls_allowed_clients` takes `<kind>:<expression>` entries with kinds `cn`, `org`, `unit`,
`issuer`, `sn`, `dns`, `email`, `ip`, `uri`. Expressions are glob patterns (the `namepass`
syntax) except `ip`, which takes addresses or CIDR ranges. A client is accepted when any entry
matches. 1.41 logs `DeprecationWarning: Option "tls_allowed_dns_names" ... will be removed in
1.50.0` per plugin instance. `config migrate` does not rewrite it.

```toml
tls_allowed_dns_names = ["telegraf-client.example.internal"]     # before
tls_allowed_clients   = ["dns:telegraf-client.example.internal"] # after
```

### 7.2 Options that already warned in 1.40 and still warn in 1.41

They load, log a deprecation line, and are not rewritten by `config migrate`.

| Plugin                                 | Option                               | Deprecated | Removal                       | Replacement                                             |
| :------------------------------------- | :----------------------------------- | :--------- | :---------------------------- | :------------------------------------------------------ |
| `inputs.http_response`                 | `bearer_token`                       | 1.39.0     | 1.45.0                        | `token`                                                 |
| `inputs.net`                           | `ignore_protocol_stats`              | 1.37.0     | 1.45.0                        | none, ignored                                           |
| `inputs.openweathermap`                | `query_style`                        | 1.39.1     | 1.45.0                        | none, ignored                                           |
| `inputs.sqlserver`                     | `use_deprecated_adal_authentication` | 1.40.0     | 2.0.0                         | MSAL authentication                                     |
| `inputs.mqtt_consumer`, `outputs.mqtt` | `client_trace`                       | 1.37.0     | 1.45.0                        | `log_level = "trace"`                                   |
| `outputs.kafka`                        | `metric_name_header`                 | 1.39.0     | 1.45.0                        | `headers`                                               |
| any plugin filter                      | `fieldpass`, `fielddrop`             | 1.29.0     | marked 1.40.0, still accepted | `fieldinclude`, `fieldexclude` (migrate rewrites these) |

### 7.3 Listing deprecated plugins in a build

```bash
telegraf plugins inputs --deprecated
telegraf plugins outputs --deprecated
```

***

## 8. What `config migrate` rewrites (configurations older than 1.40)

Implementation and before/after test cases: `migrations/<name>/` in the Telegraf repository. On
1.40 and 1.41 the old names fail to load with
`configuration specified the fields [...] but they were not used` (options) or
`DeprecationError: Plugin "..." deprecated since version ... and removed` (plugins).

**Plugins replaced** (removed in 1.30 unless noted): `inputs.cassandra` and `inputs.jolokia` ->
`inputs.jolokia2_agent`; `inputs.httpjson` -> `inputs.http` with the `json` parser; `inputs.io` ->
`inputs.diskio`; `inputs.kafka_consumer_legacy` -> `inputs.kafka_consumer`; `inputs.tcp_listener`,
`inputs.udp_listener` -> `inputs.socket_listener`; `outputs.riemann_legacy` -> `outputs.riemann`;
`inputs.cisco_telemetry_gnmi` -> `inputs.gnmi` (1.35); `inputs.http_listener` ->
`inputs.influxdb_listener` (1.35); `inputs.KNXListener` -> `inputs.knx_listener` (1.35);
`inputs.logparser` -> `inputs.tail` with the `grok` parser (1.35); `inputs.sflow` ->
`inputs.netflow`, `protocol = "sflow v5"` (1.40); `outputs.amqp` (old `url`, `database`,
`retention_policy`, `precision` rewritten). **Dropped with a notice, no replacement:**
`inputs.snmp_legacy` (1.30), `inputs.aerospike` (1.40), `outputs.amon` (1.40).

**General rewrites:** `ssl_ca`/`ssl_cert`/`ssl_key` -> `tls_ca`/`tls_cert`/`tls_key` in any
plugin (removed 1.35); `fieldpass`/`fielddrop` -> `fieldinclude`/`fieldexclude`;
`[agent] logtarget` -> `logformat`/`logfile`.

**Options rewritten per plugin** (removed in 1.35 unless noted):

| Plugin                                         | Old -> new                                                                                                    |
| :--------------------------------------------- | :------------------------------------------------------------------------------------------------------------ |
| `inputs.amqp_consumer`                         | `url` -> `brokers`                                                                                            |
| `inputs.cloudwatch`                            | `namespace` -> `namespaces`                                                                                   |
| `inputs.consul`                                | `datacentre` -> `datacenter`                                                                                  |
| `inputs.disk`                                  | `mountpoints` -> `mount_points` (1.30)                                                                        |
| `inputs.docker`                                | `container_names` -> `container_name_include`; `perdevice` -> `perdevice_include`; `total` -> `total_include` |
| `inputs.elasticsearch`                         | `http_timeout` -> `timeout`                                                                                   |
| `inputs.filecount`                             | `directory` -> `directories`                                                                                  |
| `inputs.gnmi`                                  | `enable_tls` -> `tls_enable`; `guess_path_tag` -> `path_guessing_strategy`                                    |
| `inputs.http`                                  | `bearer_token` -> `token_file`                                                                                |
| `inputs.http_listener_v2`                      | `port`, `path` -> `service_address`, `paths`                                                                  |
| `inputs.http_response`                         | `address` -> `urls`                                                                                           |
| `inputs.icinga2`                               | `object_type` -> `objects`                                                                                    |
| `inputs.influxdb_listener`                     | `max_line_size` dropped                                                                                       |
| `inputs.internet_speed`                        | `enable_file_download` -> `memory_saving_mode`                                                                |
| `inputs.kafka_consumer`                        | `connection_strategy = "defer"` -> `startup_error_behavior = "retry"` (1.40)                                  |
| `inputs.kube_inventory`, `inputs.kubernetes`   | `bearer_token_string` dropped; use `bearer_token` (file)                                                      |
| `inputs.mqtt_consumer`, `inputs.nats_consumer` | `metric_buffer` dropped (1.30)                                                                                |
| `inputs.nsq_consumer`                          | `server` -> `nsqd`                                                                                            |
| `inputs.ntpq`                                  | `dns_lookup` -> `options`                                                                                     |
| `inputs.openldap`                              | `ssl` -> `tls`; `ssl_ca` -> `tls_ca`                                                                          |
| `inputs.openstack`                             | `server_diagnotics` -> `enabled_services` (1.40)                                                              |
| `inputs.openweathermap`                        | `query_style` dropped                                                                                         |
| `inputs.procstat`                              | `pid_tag`, `cmdline_tag` -> `tag_with` (1.40); `supervisor_unit` -> `supervisor_units`                        |
| `inputs.rabbitmq`                              | `name` -> `tags.name`; `queues` -> `queue_name_include`                                                       |
| `inputs.smart`                                 | `path` -> `path_smartctl`                                                                                     |
| `inputs.sqlserver`                             | `azuredb`, `query_version` -> `database_type`                                                                 |
| `inputs.statsd`                                | `parse_data_dog_tags` -> `datadog_extensions`; `udp_packet_size` dropped                                      |
| `inputs.tail`                                  | `from_beginning` -> `initial_read_offset` (1.40)                                                              |
| `inputs.vsphere`                               | `force_discover_on_init` dropped                                                                              |
| `inputs.zookeeper`                             | `enable_tls` -> `tls_enable` (1.40)                                                                           |
| `outputs.influxdb`                             | `url` -> `urls` (1.30); `precision` dropped                                                                   |
| `outputs.kafka`                                | `ca`, `certificate`, `key` -> `tls_ca`, `tls_cert`, `tls_key`                                                 |
| `outputs.kinesis`                              | `partitionkey`, `use_random_partitionkey` -> `partition`                                                      |
| `outputs.librato`                              | `source_tag` -> `template`                                                                                    |
| `outputs.mqtt`                                 | `topic_prefix` -> `topic`                                                                                     |
| `outputs.remotefile`                           | `trace` -> `log_level = "trace"`                                                                              |
| `outputs.wavefront`                            | `host`, `port` -> `url`; `string_to_number` handled                                                           |

***

## 9. Checklist, configuration first

1. `telegraf config check` with the current binary and with 1.41; fix what it reports (section 8).
   `telegraf config migrate` if the configuration predates 1.40; review the comment-free
   `.migrated` file before adopting it.
2. `[agent]`: processors and aggregators both present? Decide `skip_processors_after_aggregators` (3.1).
3. Flags and services: `--config` / `--config-directory` paths hold files (4.1); `TELEGRAF_OPTS`,
   `TELEGRAF_CONFIG_PATH`, `/etc/default/telegraf`, Windows service arguments (4.2).
4. Listeners: vsock CIDs (5.1, 5.2); `inputs.riemann_listener` `max_message_size` (5.3);
   `tls_allowed_dns_names` -> `tls_allowed_clients` (7.1).
5. Privileged commands: `inputs.nftables` sudoers (5.4); OpenBSD `doas.conf` (5.5).
6. Outputs: `outputs.sql` (5.6), `outputs.groundwork` (5.7), `outputs.stackdriver` (5.8).
7. Back up starlark state files if `[agent] statefile` is set (5.9).
8. Queries, dashboards, alerts, ingest jobs: section 6.

***

## 10. Sources

Telegraf repository: <https://github.com/influxdata/telegraf>. Paths are relative to the
repository root; commits are on the 1.41 release line.

| PR                                                          | Commit      | Files                                                                                                  |
| :---------------------------------------------------------- | :---------- | :----------------------------------------------------------------------------------------------------- |
| [#19774](https://github.com/influxdata/telegraf/pull/19774) | `c5224702b` | `plugins/common/socket/stream.go`                                                                      |
| [#19854](https://github.com/influxdata/telegraf/pull/19854) | `eeeea7138` | `plugins/outputs/prometheus_client/prometheus_client.go`                                               |
| [#19918](https://github.com/influxdata/telegraf/pull/19918) | `d7783e79e` | `plugins/inputs/riemann_listener/riemann_listener.go`                                                  |
| [#19503](https://github.com/influxdata/telegraf/pull/19503) | `a6abe79b3` | `plugins/inputs/nftables/nftables.go`, `types.go`                                                      |
| [#19853](https://github.com/influxdata/telegraf/pull/19853) | `4d736a5c7` | `plugins/common/sudo/sudo.go` and the eleven plugins in 5.5                                            |
| [#19923](https://github.com/influxdata/telegraf/pull/19923) | `ed69ecbcb` | `plugins/inputs/nvidia_smi/schema_v12/parser.go`, `schema_v13/parser.go`                               |
| [#20144](https://github.com/influxdata/telegraf/pull/20144) | `337db3f9f` | `plugins/inputs/mongodb/mongodb_data.go`                                                               |
| [#20267](https://github.com/influxdata/telegraf/pull/20267) | `fbe78a935` | `plugins/inputs/kube_inventory/endpoint.go`                                                            |
| [#19952](https://github.com/influxdata/telegraf/pull/19952) | `221637e4d` | `plugins/inputs/cisco_telemetry_mdt/parser.go`                                                         |
| [#19558](https://github.com/influxdata/telegraf/pull/19558) | `c59635336` | `plugins/outputs/parquet/parquet.go`                                                                   |
| [#20310](https://github.com/influxdata/telegraf/pull/20310) | `bfee65c37` | `plugins/inputs/amd_rocm_smi/amd_rocm_smi.go`                                                          |
| [#20314](https://github.com/influxdata/telegraf/pull/20314) | `68b135a75` | `cmd/telegraf/telegraf.go`, `telegraf_posix.go`, `telegraf_windows.go`, `config/config.go`             |
| [#20271](https://github.com/influxdata/telegraf/pull/20271) | `05d7d7049` | `scripts/telegraf.service`, `scripts/init.sh`, `cmd/telegraf/commands/service_windows.go`, `global.go` |
| [#19959](https://github.com/influxdata/telegraf/pull/19959) | `5ee64e046` | `agent/agent.go`, `config/config.go`, `cmd/telegraf/agent.conf`                                        |
| [#19949](https://github.com/influxdata/telegraf/pull/19949) | `de2980854` | `plugins/outputs/sql/sql.go`                                                                           |
| [#20127](https://github.com/influxdata/telegraf/pull/20127) | `77248dbe5` | `plugins/outputs/stackdriver/stackdriver.go`                                                           |
| [#19868](https://github.com/influxdata/telegraf/pull/19868) | `899a57880` | `plugins/outputs/groundwork/groundwork.go`                                                             |
| [#19856](https://github.com/influxdata/telegraf/pull/19856) | `e69ca5408` | `plugins/common/starlark/state.go` and siblings                                                        |
| [#19291](https://github.com/influxdata/telegraf/pull/19291) | `8c3c7e84b` | `plugins/inputs/vsphere/endpoint.go`                                                                   |
| [#20260](https://github.com/influxdata/telegraf/pull/20260) | `7c08f6fe3` | `plugins/common/tls/server.go`, `certificate.go`, `server.conf`                                        |

Also: `CHANGELOG.md` (v1.41.0 "Important Changes"), `plugins/inputs/deprecations.go`,
`plugins/outputs/deprecations.go`, `config/deprecation.go` (how deprecations escalate to errors),
`migrations/`, and <https://docs.influxdata.com/telegraf/v1/commands/config/migrate/>.
