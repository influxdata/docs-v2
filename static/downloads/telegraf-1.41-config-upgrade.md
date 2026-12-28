# Telegraf 1.41 configuration upgrade guide

**Applies to:** upgrades from Telegraf 1.40.x to 1.41.0.
**Last updated:** 2026-12-11.

This guide lists the changes in Telegraf 1.41.0 that can affect a running deployment.
For each change, it says how to tell whether a deployment is affected and what to do.
It is written for operators and for AI assistants that update configuration files for them.

The facts come from the Telegraf 1.41.0 source.
Section 10 lists the pull requests, commits, and files.
They were checked with `telegraf config check` and `telegraf config migrate` on a 1.41.0 build,
with 1.40.2 as the baseline.

***

## How to use this guide

If you are an AI assistant helping someone upgrade, follow these steps:

1. Collect the deployment details that the checks need:
   - `telegraf.conf` and every file in the configuration directories.
   - How Telegraf starts: the service manager, the command-line flags, and the
     environment, including `TELEGRAF_OPTS` and `TELEGRAF_CONFIG_PATH`.
   - The operating system.
   - Any sudoers or `doas.conf` rules for the Telegraf user.
2. Check each entry in sections 3 through 7 against the deployment.
   Each entry starts with an **Applies when** condition.
   Report each entry whose condition is true, and quote the setting or file line that matched.
   If a condition depends on a detail you don't have, ask for that detail.
   Don't guess, and don't report the entry as applying.
3. For each entry that applies, follow its **Default action**.
   Change a setting only when the default action says to.
   Don't add settings for entries that don't apply.
4. When you add a setting to keep 1.40 behavior, tell the user.
   Then they can remove the setting later and adopt the 1.41 behavior.
5. For **metric shape** entries, don't edit the configuration.
   List the measurements, tags, fields, or files that change.
   The user can then update their queries, dashboards, alerts, and jobs.
6. Keep the comments and formatting in the user's files.
   Show each edit as a diff or as the complete updated file.

Each entry has these fields:

- **Applies when:** the condition to check against the deployment.
- **Kind:** the type of change. Each entry has one of these kinds:
  - `config edit`: a change in `telegraf.conf` can keep or fix the behavior.
  - `system file`: the edit belongs in a file outside the Telegraf configuration,
    such as a service definition, `/etc/default/telegraf`, a sudoers rule, or `doas.conf`.
  - `metric shape`: the data that Telegraf emits changes, including measurements, tags,
    fields, and output file names. No configuration edit is needed.
  - `operational`: a one-time task, such as a backup.
  - `deprecation`: the configuration still loads, but Telegraf logs a warning.
- **Default action:** what to do when the entry applies and the user hasn't said otherwise.
- **To keep 1.40 behavior:** the setting that restores the old behavior. If an entry doesn't
  have this field, this guide doesn't document a way to restore the old behavior.

After the fields, each entry explains the change in more detail.
Each entry ends with a link to the pull request that made the change.

***

## 1. Start here

**No plugin and no configuration option is removed in 1.41.0.**
A configuration that loads on 1.40 also loads on 1.41.
Every change in 1.41 changes behavior instead.
The changes include new defaults, how listeners bind, how privileged commands run,
how Telegraf finds its configuration files, and the shape of the metrics it emits.
The configuration loader can't detect any of these changes.
The following table shows what the Telegraf configuration commands report:

| Command                                   | Reports the 1.41 changes?                                                          | Run it anyway?                                                                       |
| :---------------------------------------- | :--------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------- |
| `telegraf config check --config <file>`   | No. All 1.41 changes load and initialize without errors.                           | Yes. It reports plugins and options removed in 1.30, 1.35, and 1.40 (see section 8). |
| `telegraf config migrate --config <file>` | No. 1.40 and 1.41 ship the same migrations, and none of them covers a 1.41 change. | Yes, if the configuration was written for a release older than 1.40.                 |

1.41 adds one configuration deprecation: `tls_allowed_dns_names` (see section 7.1).
Telegraf logs a warning for it until 1.50, and `config migrate` doesn't rewrite it.

```bash
telegraf config check --config telegraf.conf --config-directory telegraf.d   # initializes, never starts
telegraf config migrate --config telegraf.conf                               # writes telegraf.conf.migrated
```

`config migrate` never edits its input file.
It writes a `.migrated` file with these differences:

- The file has no comments.
- Keys are sorted alphabetically.
- Floats are reformatted. For example, `90.0` becomes `9e+01`.
- Plugins removed without a replacement (`outputs.amon`, `inputs.aerospike`, and
  `inputs.snmp_legacy`) are dropped, and the command prints a notice.

To overwrite an existing `.migrated` file, pass `--force`.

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

***

## 3. Agent-wide configuration changes

### 3.1 `skip_processors_after_aggregators` defaults to `true`

- **Applies when:** all of the following are true:
  - The configuration has at least one `[[processors.*]]` plugin.
  - The configuration has at least one `[[aggregators.*]]` plugin.
  - `[agent]` doesn't set `skip_processors_after_aggregators`.
  - `[agent]` doesn't set `skip_processors_before_aggregators = true`.
- **Kind:** `config edit`
- **Default action:** Tell the user that 1.41 no longer runs processors on aggregator output
  by default, and ask which behavior they want.
  Add `skip_processors_after_aggregators = false` only if they want processors to keep running
  on aggregator output.
- **To keep 1.40 behavior:**

  ```toml
  [agent]
    skip_processors_after_aggregators = false
  ```

Through 1.40, processors ran twice by default.
They ran once on metrics from inputs, before aggregation.
They ran again on the metrics that aggregators emit.
1.40 logged a startup warning that this default would change.
1.41 changes the default and no longer logs the warning, so nothing warns after the upgrade.

1.41 sets the default this way:

```go
if cfg.Agent.SkipProcessorsAfterAggregators == nil {
    cfg.Agent.SkipProcessorsAfterAggregators = new(!cfg.Agent.SkipProcessorsBeforeAggregators)
}
```

The default is `true` unless `skip_processors_before_aggregators = true`.
With `skip_processors_before_aggregators = true`, the default is `false`.
Processors then run only after aggregation, as they did in 1.40,
so the entry doesn't apply.
The second processor run happens only when the configuration has an aggregator,
so a configuration with processors and no aggregators isn't affected.

Don't set both options to `true`.
Telegraf then fails to load with this error:
`cannot set both skip_processors_before_aggregators and skip_processors_after_aggregators as true`.

Source: [influxdata/telegraf#19959](https://github.com/influxdata/telegraf/pull/19959)

***

## 4. Startup and service changes

These changes don't need TOML edits.
They change how Telegraf finds its configuration files.

### 4.1 Default locations load only when no `--config` or `--config-directory` flag is given

- **Applies when:** Telegraf starts with a `--config-directory` flag that names a directory
  without any `.conf` files.
  The flag can come from the command line, from `TELEGRAF_OPTS`, or from a service definition.
- **Kind:** `system file`
- **Default action:** Make every `--config` flag point to a file.
  Make every `--config-directory` flag point to a directory that holds at least one `.conf` file.
  Or remove both flags so that Telegraf uses the default locations.

In 1.40, a `--config-directory` without `*.conf` files fell back to the default locations.
1.41 removes this fallback.
Telegraf now finds its configuration in one of two ways:

- **When flags are given:** Telegraf loads exactly the paths in the flags.
  If a directory can't be read, startup fails.
  If no configuration file is found, startup fails with
  `no configuration files found in "<flags>"`.
- **When no flags are given:** Telegraf checks these locations in order and loads only the first match:

  1. `$TELEGRAF_CONFIG_PATH`, if it's a URL or a path that exists.
  2. `${HOME}/.telegraf/telegraf.conf`, if it exists.
     `${HOME}` is the home directory of the user that runs Telegraf.
     Telegraf doesn't check this location on Windows.
  3. `/etc/telegraf/telegraf.conf` plus `/etc/telegraf/telegraf.d/*.conf`.
     On Windows, `%ProgramFiles%\Telegraf\telegraf.conf` plus `%ProgramFiles%\Telegraf\telegraf.d\`.

  Telegraf loads the packaged files in item 3 only when neither of the first two locations matches.
  If the default configuration directory is missing, Telegraf ignores it.
  If the directory can't be read, Telegraf logs a warning.
  If no file is found, startup fails with
  `no configuration files found in default locations "..."`.

`--watch-config` finds files the same way.

Source: [influxdata/telegraf#20314](https://github.com/influxdata/telegraf/pull/20314)

### 4.2 Service definitions no longer pass the default paths

- **Applies when:** Telegraf runs from the packaged systemd unit or SysV init script,
  and one of the following is true:

  - `TELEGRAF_OPTS` contains `-config`, `--config`, `-config-directory`, or `--config-directory`.
  - `TELEGRAF_CONFIG_PATH` is set in the service environment.
  - `.telegraf/telegraf.conf` exists in the home directory of the user that runs the service.

  `TELEGRAF_OPTS` and `TELEGRAF_CONFIG_PATH` are usually set in `/etc/default/telegraf`.
  If you don't know whether the home directory has a configuration file, ask.
- **Kind:** `system file`
- **Default action:** Don't edit service files until the user confirms which files should load.
  Tell the user which files 1.41 loads, using the order in section 4.1:

  - If `TELEGRAF_OPTS` sets configuration flags, only the paths in the flags load.
    The packaged files no longer load.
  - Otherwise, a URL or existing path in `TELEGRAF_CONFIG_PATH` loads instead of the packaged files.
    If there's none, an existing home-directory configuration loads instead.

  If the user wants the packaged files to load with other files, pass all of them explicitly
  in `TELEGRAF_OPTS`, as shown in the following example.
- **To keep 1.40 behavior:** Pass every path explicitly in `TELEGRAF_OPTS`.
  Explicit flags also stop Telegraf from checking `TELEGRAF_CONFIG_PATH` and the home directory,
  as in 1.40:

  ```sh
  # /etc/default/telegraf
  TELEGRAF_OPTS="-config /etc/telegraf/telegraf.conf -config-directory /etc/telegraf/telegraf.d -config-directory /opt/my-telegraf-configs"
  ```

The packaged systemd unit no longer passes the default paths:

```diff
-ExecStart=/usr/bin/telegraf -config /etc/telegraf/telegraf.conf -config-directory /etc/telegraf/telegraf.d $TELEGRAF_OPTS
+ExecStart=/usr/bin/telegraf $TELEGRAF_OPTS
```

`init.sh` no longer passes the same two flags.

In 1.40, the unit always passed the packaged paths, so the packaged files always loaded,
and the paths in `TELEGRAF_OPTS` loaded with them.
Telegraf never checked `TELEGRAF_CONFIG_PATH` or the home directory.

In 1.41, configuration flags in `TELEGRAF_OPTS` replace the packaged files.
Without flags, Telegraf uses the lookup order in section 4.1,
so `TELEGRAF_CONFIG_PATH` or a home-directory configuration can take the place of the packaged files.
An empty `TELEGRAF_OPTS` doesn't guarantee that the same files load as in 1.40.

On Windows, `telegraf service install` no longer adds `--config "%ProgramFiles%\Telegraf\telegraf.conf"`.
A service installed without arguments uses the default locations in section 4.1.
Those locations now include `%ProgramFiles%\Telegraf\telegraf.d`.
Existing Windows services keep their arguments.

Source: [influxdata/telegraf#20271](https://github.com/influxdata/telegraf/pull/20271)

***

## 5. Plugin configuration changes

### 5.1 `inputs.socket_listener`: a `vsock://` address binds the CID in the address

- **Applies when:** a `[[inputs.socket_listener]]` `service_address` starts with `vsock://`.
- **Kind:** `config edit`
- **Default action:** Make sure `service_address` uses the machine's own context ID (CID).
  On a virtual machine guest, that's the CID that the hypervisor assigned.
  If the deployment details don't include the local CID, ask the user for it.
  Don't remove the CID: this plugin requires one.
- **To keep 1.40 behavior:** Use the local CID in `service_address`:

  ```toml
  [[inputs.socket_listener]]
    service_address = "vsock://<local-cid>:8094"
  ```

In 1.40, the plugin ignored the CID in `vsock://<cid>:<port>` and always bound the local CID.
In 1.41, the plugin binds the CID in the address.
If that CID doesn't belong to the machine, startup fails with `listening on CID <cid> failed: ...`.
If the address already uses the local CID, nothing changes.

The CID is required and must be a number.
`vsock://:8094` fails with `failed to parse CID`.
Unlike `outputs.prometheus_client` (see section 5.2), this plugin can't omit the CID.

Source: [influxdata/telegraf#19774](https://github.com/influxdata/telegraf/pull/19774)

### 5.2 `outputs.prometheus_client`: a `vsock://` address binds the CID in the address

- **Applies when:** a `[[outputs.prometheus_client]]` `listen` address starts with `vsock://`
  and includes a CID, as in `vsock://3:9273`.
- **Kind:** `config edit`
- **Default action:** Remove the CID from the address, as in `listen = "vsock://:9273"`.
  An address without a CID binds the local CID, which is what 1.40 did for every address.
  Tell the user about the edit.
- **To keep 1.40 behavior:**

  ```toml
  [[outputs.prometheus_client]]
    listen = "vsock://:9273"
  ```

This is the same fix as section 5.1, for the metrics endpoint.
In 1.40, the plugin ignored the CID and bound the local CID.
In 1.41, an address with a CID binds that CID, and the CID must belong to the machine.
An address without a CID still binds the local CID:

```go
if cidStr == "" { return vsock.Listen(uint32(port), nil) }                 // listen = "vsock://:9273"
listener, err := vsock.ListenContextID(uint32(cid), uint32(port), nil)      // explicit CID, must be local
```

Source: [influxdata/telegraf#19854](https://github.com/influxdata/telegraf/pull/19854)

### 5.3 `inputs.riemann_listener`: messages larger than `max_message_size` are rejected

- **Applies when:** the configuration has an `[[inputs.riemann_listener]]` plugin.
- **Kind:** `config edit`
- **Default action:** Don't change the configuration.
  Tell the user that the plugin now rejects messages larger than 4 MiB.
  If their clients send larger messages, they can raise `max_message_size`.
- **To keep 1.40 behavior:** Set `max_message_size` larger than the largest message that clients send:

  ```toml
  [[inputs.riemann_listener]]
    max_message_size = "16MiB"
  ```

In 1.40, the plugin allocated whatever size the client's length header announced.
1.41 adds the `max_message_size` option, which takes a size and defaults to `4MiB`.
The plugin checks the announced size first.
If the size is too large, the plugin does the following:

- It sends the Riemann error response `Message too large`.
- It logs the debug message `Message size <n> exceeds the maximum of <max>`.
- It closes the connection.

Source: [influxdata/telegraf#19918](https://github.com/influxdata/telegraf/pull/19918)

### 5.4 `inputs.nftables`: check sudoers for new `nft` arguments

- **Applies when:** an `[[inputs.nftables]]` plugin sets `use_sudo = true`.
- **Kind:** `system file`
- **Default action:** Compare the existing sudoers rule with the commands that the
  plugin runs for this configuration. If `include` contains `sets`, check the
  installed `nft` version before suggesting a rule. If a required command isn't
  permitted, propose a rule for that command only. Leave changes to the operator.
  For the default `include` and `tables = ["filter"]`, the rule is:

  ```text
  telegraf ALL=(root) NOPASSWD: /usr/sbin/nft --terse --json list table filter
  ```

  Use the path of `nft` on the host.

In 1.40, the plugin ran `nft --json list table <table>` for each table.
In 1.41, it uses the commands below.
`use_sudo` defaults to `false`. When `use_sudo = true`, every command runs through `sudo`.

- `nft --terse --json list table <table>` for each table, when `include` doesn't contain `sets`.
  This is the default.
- When `include` contains `sets`:
  - `nft --version` at startup.
  - `nft --terse --json list table <table>` for each table if `nft` is version 1.1.7 or later.
    For older versions or when the version check fails, it runs `nft --json list table <table>`.
  - `nft --json list set <family> <table> <set>` only if the terse listing doesn't
    report the set's element count.

A sudoers rule that permits only the 1.40 table command doesn't permit `--terse`,
`--version`, or `list set`. Keep the existing table rule if the plugin still uses
that command, and grant only the additional commands it needs.

Source: [influxdata/telegraf#19503](https://github.com/influxdata/telegraf/pull/19503)

### 5.5 OpenBSD: `use_sudo` runs `doas`, and `nsd` and `unbound` run as their service users

- **Applies when:** the host runs OpenBSD, and one of the following plugins sets `use_sudo = true`:
  `inputs.fail2ban`, `inputs.ipmi_sensor`, `inputs.nsd`, `inputs.openntpd`, `inputs.opensmtpd`,
  `inputs.pf`, `inputs.processes`, `inputs.smart`, `inputs.smartctl`, `inputs.unbound`, or
  `inputs.varnish`.
  On other operating systems, this entry doesn't apply.
  If one of these plugins sets `use_sudo = true` and you don't know the operating system, ask.
- **Kind:** `system file`
- **Default action:** Propose one `doas.conf` rule for each plugin that sets `use_sudo = true`.
  For example:

  ```text
  permit nopass _telegraf as _unbound cmd /usr/sbin/unbound-control
  permit nopass _telegraf as _nsd cmd /usr/sbin/nsd-control
  permit nopass _telegraf cmd /usr/local/sbin/smartctl
  ```

On OpenBSD, `use_sudo = true` now runs commands with `doas(1)` instead of `sudo`.
The `nsd` plugin now passes `-u _nsd`, and the `unbound` plugin passes `-u _unbound`,
so their commands run as those service users.
The rules for those two plugins must allow running as the service user.

Other operating systems are unchanged.
The other plugins with a `use_sudo` option (`inputs.iptables`, `inputs.ipset`, `inputs.nftables`,
`inputs.lvm`, `inputs.intel_rdt`, and `inputs.turbostat`) run only on Linux.

Source: [influxdata/telegraf#19853](https://github.com/influxdata/telegraf/pull/19853)

### 5.6 `outputs.sql`: `batch_transactions` defaults to `true`

- **Applies when:** an `[[outputs.sql]]` plugin doesn't set `batch_transactions`.
- **Kind:** `config edit`
- **Default action:** Keep the new default, and tell the user about the change.
  Set `batch_transactions = false` only if the database or driver doesn't support
  transactions or prepared statements.
- **To keep 1.40 behavior:**

  ```toml
  [[outputs.sql]]
    batch_transactions = false
  ```

The plugin now writes metrics that share a table and columns in one transaction,
using a prepared statement.
If the prepare or execute step fails, the plugin rolls back the transaction.
It then returns `prepare failed: ...` or `execution failed: ...`.

Source: [influxdata/telegraf#19949](https://github.com/influxdata/telegraf/pull/19949)

### 5.7 `outputs.groundwork`: `default_service_state` applies whenever no status can be computed

- **Applies when:** the configuration has an `[[outputs.groundwork]]` plugin.
- **Kind:** `config edit`
- **Default action:** Don't change the configuration.
  Explain which service states change, as described after this list.
  Ask whether the user wants the 1.40 states.
- **To keep 1.40 behavior:** No single setting restores it.
  The following setting restores `SERVICE_UNKNOWN` for text-only services:

  ```toml
  [[outputs.groundwork]]
    default_service_state = "SERVICE_UNKNOWN"
  ```

  This setting also makes numeric metrics without thresholds `SERVICE_UNKNOWN`.
  To keep those services at `SERVICE_OK`, give them a status or thresholds.

In 1.41, a service gets `default_service_state` in this case:
it has no `status` tag or field, and none of its metrics has thresholds.
`default_service_state` defaults to `SERVICE_OK`.
In 1.40, text-only metrics became `SERVICE_UNKNOWN`,
and numeric metrics without thresholds were always `SERVICE_OK`.

Source: [influxdata/telegraf#19868](https://github.com/influxdata/telegraf/pull/19868)

### 5.8 `outputs.stackdriver`: `metric_histogram` matches are sent as distributions

- **Applies when:** an `[[outputs.stackdriver]]` plugin sets `metric_histogram`.
- **Kind:** `metric shape`
- **Default action:** Don't change the configuration.
  Tell the user that matched metrics now arrive as one distribution.
  They need to move dashboards and alerts to that distribution.
  If some matched metrics lack `sum` and `count` fields, suggest narrowing `metric_histogram`
  so it no longer matches them.

In 1.40, a metric that matched `metric_histogram` but wasn't typed as a histogram went out as separate series for its fields. In 1.41, a matching metric is sent as one distribution if the plugin can build it.

- With the default `path` format, the distribution name is `PREFIX/NAMESPACE/METRIC`.
- With `official`, the distribution name is `PREFIX/NAMESPACE_METRIC/histogram`.

Use your configured prefix, namespace, and metric name. If the namespace is empty, omit it and its separator. If `sum` or `count` is missing or isn't numeric, the plugin drops the point and logs an error.

Source: [influxdata/telegraf#20127](https://github.com/influxdata/telegraf/pull/20127)

### 5.9 `processors.starlark` and `aggregators.starlark`: new state file format

- **Applies when:** `[agent]` sets `statefile`,
  and a `[[processors.starlark]]` or `[[aggregators.starlark]]` script uses `state`.
- **Kind:** `operational`
- **Default action:** Tell the user to back up the state file before upgrading.
  They need the backup to downgrade.

1.41 can read state written by earlier releases.
Earlier releases can't read the 1.41 format.

The persisted `state` is now one JSON document of self-describing values.
Each value is a `"<type-prefix>:<value>"` string.
Containers are lists that start with the type prefix, for example `["L","i:42",["T","s:foo","n:"]]`.
The format supports `None`, `bool`, `int`, `float`, `string`, `bytes`, `time`, `duration`,
`list`, `tuple`, `set`, `dict`, and metrics, nested up to 64 levels.

Source: [influxdata/telegraf#19856](https://github.com/influxdata/telegraf/pull/19856)

***

## 6. Metric-shape changes

These changes affect queries, dashboards, alerts, and jobs that read Telegraf's output.
None of them needs a configuration edit.

### 6.1 `inputs.nvidia_smi`: `uuid` tag on `nvidia_smi_process`

- **Applies when:** the configuration has an `[[inputs.nvidia_smi]]` plugin.
- **Kind:** `metric shape`
- **Default action:** Don't change the configuration.
  Tell the user that `nvidia_smi_process` metrics now have a `uuid` tag.
- **To keep 1.40 behavior:** Add `tagexclude = ["uuid"]` to the plugin.
  This also brings back the 1.40 overwrites described after this list.

Each process metric now carries the `uuid` of its GPU.
As a result, processes with the same name on different GPUs no longer collapse into one series.
The number of series grows by at most the number of GPUs.

Source: [influxdata/telegraf#19923](https://github.com/influxdata/telegraf/pull/19923)

### 6.2 `inputs.mongodb`: tags no longer leak between stats measurements

- **Applies when:** the configuration has an `[[inputs.mongodb]]` plugin.
- **Kind:** `metric shape`
- **Default action:** Don't change the configuration.
  List the tag changes described after this list.
- **To keep 1.40 behavior:** No setting restores the old tags.

In 1.40, tags from one stats measurement leaked into others. In 1.41:

- `mongodb_shard_stats` no longer has the `collection` and `db_name` tags.
- `mongodb_top_stats` no longer has the `db_name` tag.
- The `hostname` tag on `mongodb_top_stats` is now the server address instead of a shard host.

Source: [influxdata/telegraf#20144](https://github.com/influxdata/telegraf/pull/20144)

### 6.3 `inputs.kube_inventory`: endpoint tags no longer leak between endpoints

- **Applies when:** the configuration has an `[[inputs.kube_inventory]]` plugin.
- **Kind:** `metric shape`
- **Default action:** Don't change the configuration.
  List the tag changes described after this list.
- **To keep 1.40 behavior:** No setting restores the old tags.

In 1.40, a `kubernetes_endpoint` series could carry tags from a previous endpoint or port.
In 1.41, it no longer carries `hostname`, `node_name`, `<targetRef kind>`, or `port` values
that belonged to a previous endpoint or port.

Source: [influxdata/telegraf#20267](https://github.com/influxdata/telegraf/pull/20267)

### 6.4 `inputs.cisco_telemetry_mdt`: every NX-OS EVENT-LIST entry is emitted

- **Applies when:** the configuration has an `[[inputs.cisco_telemetry_mdt]]` plugin.
- **Kind:** `metric shape`
- **Default action:** Don't change the configuration.
  Tell the user that NX-OS EVENT-LIST payloads now produce one metric per event.
  This raises the metric rate.

Each event now becomes a metric with a `row_number` tag, counted from 0.
With `include_delete_field = true`, each row has its own `delete` field.

Source: [influxdata/telegraf#19952](https://github.com/influxdata/telegraf/pull/19952)

### 6.5 `outputs.parquet`: unique file names

- **Applies when:** the configuration has an `[[outputs.parquet]]` plugin.
- **Kind:** `metric shape`
- **Default action:** Don't change the configuration.
  Tell the user to make ingest jobs read only finalized `*.parquet` files,
  and to update any glob that depends on the old date format.

File names now have the form `<measurement>-<YYYYMMDDhhmmss>-<uuid-v6>.parquet`.
In 1.40, file names had the form `<measurement>-<YYYY-MM-DD>-<unix-seconds>.parquet`.
The UUID keeps names from colliding, which caused overwrites with the old timestamp format.
Each rotation opens a new file.

Telegraf writes each file under a hidden name, `.<name>.parquet.inprogress`.
After it writes the Parquet footer and closes the file, it renames the file to `<name>.parquet`.
A job that matches `*.parquet` sees only complete files.
If Telegraf crashes or can't write the footer, the `.inprogress` file stays behind,
and Parquet readers can't open it.
If another file already has the final name, Telegraf keeps that file and uses a new name.

Sources: [influxdata/telegraf#19558](https://github.com/influxdata/telegraf/pull/19558),
[influxdata/telegraf#20152](https://github.com/influxdata/telegraf/pull/20152)

### 6.6 `inputs.amd_rocm_smi`: full `card_series`, `card_model`, and `card_vendor` strings

- **Applies when:** the configuration has an `[[inputs.amd_rocm_smi]]` plugin.
- **Kind:** `metric shape`
- **Default action:** Don't change the configuration.
  Tell the user to update filters that match these fields.

The plugin now keeps the whole value, with surrounding whitespace trimmed.
For example, `card_vendor` is now `Advanced Micro Devices, Inc. [AMD/ATI]`.
In 1.40, it was `Advanced`.

Source: [influxdata/telegraf#20310](https://github.com/influxdata/telegraf/pull/20310)

### 6.7 `inputs.vsphere`: powered-off VMs and templates appear in `vsphere_vm`

- **Applies when:** the configuration has an `[[inputs.vsphere]]` plugin.
- **Kind:** `metric shape`
- **Default action:** Don't change the configuration.
  Ask the operator to check queries, dashboards, and alerts that count VMs or
  assume every `vsphere_vm` record has performance data.

Powered-off VMs and templates now appear in `vsphere_vm` with the properties you
select in `vm_property_include`. Telegraf reports these properties once per object
per collection, even without performance data.

Source: [influxdata/telegraf#19291](https://github.com/influxdata/telegraf/pull/19291)

***

## 7. Deprecations active in 1.41

### 7.1 `tls_allowed_dns_names` is replaced by `tls_allowed_clients`

- **Applies when:** any plugin sets `tls_allowed_dns_names`.
  The option belongs to every plugin with TLS server options, including
  `inputs.influxdb_listener`, `inputs.http_listener_v2`, `inputs.socket_listener`,
  and `outputs.prometheus_client`.
- **Kind:** `deprecation`
- **Default action:** Keep `tls_allowed_dns_names`. It keeps working until 1.50.
  Tell the user about the deprecation, and replace the option only after the user confirms
  all of the following:

  - They no longer need to roll back to 1.40.
    Telegraf 1.40 doesn't have `tls_allowed_clients` and fails to load a configuration that sets it.
  - The plugin sets `tls_allowed_cacerts`.
    Without it, `tls_allowed_clients` fails with
    `specified 'tls_allowed_clients' without allowed CA for clients`.
    The old option didn't require it.
  - The new entries accept the same clients.
    The old option matched names literally, but `tls_allowed_clients` treats them as glob patterns.
    A name that contains a glob character, such as `*`, `?`, or `[`, matches differently.

  To replace the option, add the `dns:` prefix to each entry:

  ```toml
  tls_allowed_dns_names = ["telegraf-client.example.internal"]     # before
  tls_allowed_clients   = ["dns:telegraf-client.example.internal"] # after
  ```

1.41 logs this warning once for each plugin that uses the old option:
`DeprecationWarning: Option "tls_allowed_dns_names" ... will be removed in 1.50.0`.
`config migrate` doesn't rewrite the option.

The option is declared this way in 1.41:

```go
TLSAllowedDNSNames []string `toml:"tls_allowed_dns_names" deprecated:"1.41.0;1.50.0;use 'tls_allowed_clients' with 'dns' prefix instead"`
TLSAllowedClients  []string `toml:"tls_allowed_clients"`
```

`tls_allowed_clients` takes entries of the form `<kind>:<expression>`.
The kinds are `cn`, `org`, `unit`, `issuer`, `sn`, `dns`, `email`, `ip`, and `uri`.
Expressions are glob patterns, with the same syntax as `namepass`.
The exception is `ip`, which takes addresses or CIDR ranges.
Telegraf accepts a client when any entry matches.

Source: [influxdata/telegraf#20260](https://github.com/influxdata/telegraf/pull/20260)

### 7.2 Options that already logged warnings in 1.40

- **Applies when:** the configuration sets an option in the following table.
- **Kind:** `deprecation`
- **Default action:** Report each option and its removal version.
  These options aren't part of the 1.41 changes.
  Don't replace them during this upgrade unless the user asks.

These options load and log a deprecation warning.
`config migrate` doesn't rewrite them, except for `fieldpass` and `fielddrop`.

| Plugin                                 | Option                               | Deprecated | Removal                       | Replacement                                             |
| :------------------------------------- | :----------------------------------- | :--------- | :---------------------------- | :------------------------------------------------------ |
| `inputs.http_response`                 | `bearer_token`                       | 1.39.0     | 1.45.0                        | `token`                                                 |
| `inputs.net`                           | `ignore_protocol_stats`              | 1.37.0     | 1.45.0                        | none, ignored                                           |
| `inputs.openweathermap`                | `query_style`                        | 1.39.1     | 1.45.0                        | none, ignored                                           |
| `inputs.sqlserver`                     | `use_deprecated_adal_authentication` | 1.40.0     | 2.0.0                         | MSAL authentication                                     |
| `inputs.mqtt_consumer`, `outputs.mqtt` | `client_trace`                       | 1.37.0     | 1.45.0                        | `log_level = "trace"`                                   |
| `outputs.kafka`                        | `metric_name_header`                 | 1.39.0     | 1.45.0                        | `headers`                                               |
| any plugin filter                      | `fieldpass`, `fielddrop`             | 1.29.0     | marked 1.40.0, still accepted | `fieldinclude`, `fieldexclude` (migrate rewrites these) |

### 7.3 List deprecated plugins in a build

```bash
telegraf plugins inputs --deprecated
telegraf plugins outputs --deprecated
```

***

## 8. What `config migrate` rewrites (configurations older than 1.40)

Use this section when `telegraf config check` reports a removed plugin or option.
These removals happened before 1.41, so they affect only configurations written for releases older than 1.40.
On 1.40 and 1.41, the old names fail to load with one of these errors:

- For options: `configuration specified the fields [...] but they were not used`
- For plugins: `DeprecationError: Plugin "..." deprecated since version ... and removed`

`telegraf config migrate` rewrites the old names as listed below.
The implementation and before-and-after test cases are in `migrations/<name>/` in the Telegraf repository.

**Plugins replaced.** These plugins were removed in 1.30 unless another version is noted:

- `inputs.cassandra` and `inputs.jolokia` -> `inputs.jolokia2_agent`
- `inputs.httpjson` -> `inputs.http` with the `json` parser
- `inputs.io` -> `inputs.diskio`
- `inputs.kafka_consumer_legacy` -> `inputs.kafka_consumer`
- `inputs.tcp_listener` and `inputs.udp_listener` -> `inputs.socket_listener`
- `outputs.riemann_legacy` -> `outputs.riemann`
- `inputs.cisco_telemetry_gnmi` -> `inputs.gnmi` (1.35)
- `inputs.http_listener` -> `inputs.influxdb_listener` (1.35)
- `inputs.KNXListener` -> `inputs.knx_listener` (1.35)
- `inputs.logparser` -> `inputs.tail` with the `grok` parser (1.35)
- `inputs.sflow` -> `inputs.netflow` with `protocol = "sflow v5"` (1.40)
- `outputs.amqp`: the old `url`, `database`, `retention_policy`, and `precision` options are rewritten.

**Plugins dropped with a notice and no replacement:** `inputs.snmp_legacy` (1.30),
`inputs.aerospike` (1.40), and `outputs.amon` (1.40).

**General rewrites:**

- `ssl_ca`, `ssl_cert`, and `ssl_key` -> `tls_ca`, `tls_cert`, and `tls_key` in any plugin (removed in 1.35)
- `fieldpass` and `fielddrop` -> `fieldinclude` and `fieldexclude`
- `[agent] logtarget` -> `logformat` and `logfile`

**Options rewritten per plugin.** These options were removed in 1.35 unless another version is noted:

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

1. Run `telegraf config check` with the current binary and with 1.41, and fix what it reports (section 8).
   If the configuration predates 1.40, run `telegraf config migrate`.
   Review the `.migrated` file before you adopt it, because it has no comments.
2. If `[agent]` has both processors and aggregators, decide on `skip_processors_after_aggregators` (section 3.1).
3. Check how Telegraf starts:
   - Every `--config` and `--config-directory` path holds configuration files (section 4.1).
   - Check `TELEGRAF_OPTS`, `TELEGRAF_CONFIG_PATH`, `/etc/default/telegraf`,
     and Windows service arguments (section 4.2).
4. Check listeners:
   - vsock CIDs (sections 5.1 and 5.2)
   - `inputs.riemann_listener` `max_message_size` (section 5.3)
   - `tls_allowed_dns_names`, which is replaced by `tls_allowed_clients` (section 7.1)
5. Check privileged commands: `inputs.nftables` sudoers rules (section 5.4) and OpenBSD `doas.conf` rules (section 5.5).
6. Check outputs: `outputs.sql` (section 5.6), `outputs.groundwork` (section 5.7), and `outputs.stackdriver` (section 5.8).
7. If `[agent] statefile` is set, back up the Starlark state file (section 5.9).
8. Update queries, dashboards, alerts, and ingest jobs for the changes in section 6.
   For `inputs.vsphere`, check VM counts and assumptions about performance data (section 6.7).

***

## 10. Sources

The Telegraf repository is <https://github.com/influxdata/telegraf>.
Paths are relative to the repository root.
The commits are on the 1.41 release line.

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
