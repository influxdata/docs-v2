---
title: Storage engine configuration reference
seotitle: Storage engine configuration reference for InfluxDB 3 Enterprise
description: >
  Complete reference for all configuration options available with the
  upgraded InfluxDB 3 Enterprise storage engine, including WAL, snapshot,
  compaction, caching, and replication settings.
menu:
  influxdb3_enterprise:
    name: Storage engine configuration
    parent: Reference
weight: 102
influxdb3/enterprise/tags: [storage, configuration, reference]
aliases:
  - /influxdb3/enterprise/performance-preview/configure/
related:
  - /influxdb3/enterprise/reference/internals/storage-engine/
  - /influxdb3/enterprise/admin/query-system-data/
  - /influxdb3/enterprise/reference/config-options/
  - /influxdb3/enterprise/admin/performance-tuning/
  - /influxdb3/enterprise/admin/distributed-compaction/
---

For background on the upgraded storage engine, see
[Storage engine](/influxdb3/enterprise/reference/internals/storage-engine/).

This page provides a complete reference for the upgraded storage engine
configuration options.

If an option is omitted, the server either derives a value from the existing
`influxdb3 serve` configuration or falls back to an engine-specific default
that balances resource usage and throughput.

Most of the options on this page are tuning options that do not appear in the
default `influxdb3 serve --help` output; use `--help-all` to list them.

> [!Important]
> #### The `pt-` option prefix was removed
>
> Upgraded storage engine options no longer use the `pt-` prefix—for example,
> `--pt-snapshot-size` is now `--snapshot-size`.
> There is no backward compatibility for the old option names:
> old `--pt-*` flags cause a startup error, and legacy `INFLUXDB3_PT_*` and
> `INFLUXDB3_ENTERPRISE_PT_*` environment variables are ignored.
>
> The server logs a warning at startup for each `INFLUXDB3_PT_*` or
> `INFLUXDB3_ENTERPRISE_PT_*` environment variable that is still set.
>
> The following options were folded into engine-agnostic options
> shared with the Parquet-based engine:
>
> - `--pt-wal-flush-interval` → [`--wal-flush-interval`](/influxdb3/enterprise/reference/config-options/#wal-flush-interval)
> - `--pt-wal-replication-interval` → [`--replication-interval`](/influxdb3/enterprise/reference/config-options/#replication-interval)
> - `--pt-file-cache-size` → [`--file-cache-size`](/influxdb3/enterprise/reference/config-options/#file-cache-size)
> - `--pt-file-cache-recency` → [`--file-cache-recency`](/influxdb3/enterprise/reference/config-options/#file-cache-recency)
> - `--pt-disable-data-file-cache` → [`--disable-file-cache`](/influxdb3/enterprise/reference/config-options/#disable-file-cache)
>
> For the complete old-to-new name table, see
> [Migrate from pt- option names](#migrate-from-pt-option-names).

> [!Note]
> #### Runtime defaults and thread counts
>
> On InfluxDB 3 Enterprise 3.11+ clusters running the upgraded storage engine, the IO and DataFusion
> runtimes each default to the licensed core count.
> Thread counts set above the licensed core count are capped with a startup
> warning.

- [General](#general)
- [Adaptive memory](#adaptive-memory)
- [WAL](#wal)
- [Snapshot](#snapshot)
- [Gen0](#gen0)
- [File cache](#file-cache)
- [Replication (query nodes)](#replication-query-nodes)
- [Compactor](#compactor)
- [L1-L4 level tuning](#l1-l4-level-tuning)
- [Example configurations](#example-configurations)
- [Downgrade options](#downgrade-options)
- [Migrate from pt- option names](#migrate-from-pt-option-names)

## General

| Option | Description | Default |
|:-------|:------------|:--------|
| [`--upgrade-pacha-tree`](/influxdb3/enterprise/reference/config-options/#upgrade-pacha-tree) | Migrate the cluster's existing Parquet data to the upgraded storage engine. New clusters default to the upgraded engine and do not need this flag. | `false` |
| `--engine-path-prefix` | Optional path prefix for all engine data (WAL and compaction generations). Max 32 characters. Must start and end with alphanumeric; inner characters allow `[a-zA-Z0-9._-]`. Shorter paths improve partitioning in object stores. | No prefix |
| `--max-total-columns` | Maximum total columns across the entire instance (distinct from the per-table [`--num-total-columns-per-table-limit`](/influxdb3/enterprise/reference/config-options/#num-total-columns-per-table-limit)). Must be at least 2. | `10,000,000` (10M) |
| `--enable-retention` | Enable retention enforcement. | `true` |
| `--disable-hybrid-query` | Disable hybrid query mode. During and after the storage engine upgrade, queries normally merge results across both Parquet and `.pt` files. Set this flag to query only `.pt` data. | `false` |
| `--enable-auto-dvc` | Enable automatic distinct value caching for `SHOW TAG VALUES` queries and the `tag_values()` SQL function. | Disabled |
| `--auto-dvc-max-cardinality` | Maximum cardinality for auto-created distinct value caches. Requires `--enable-auto-dvc`. | `100000` |
| `--auto-dvc-refresh-interval` | Background refresh interval for auto-created distinct value caches; minimum `1s`. Requires `--enable-auto-dvc`. | `10m` |
| `--upgrade-poll-interval` | Polling interval for storage engine upgrade status monitoring. See [Upgrade from Parquet](/influxdb3/enterprise/reference/internals/storage-engine/#upgrade-from-parquet). | `5s` |

### Engine path prefix

Use a short prefix to improve partitioning in object stores:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --engine-path-prefix mydata
```

Replace the following in the examples on this page:

- {{% code-placeholder-key %}}`CLUSTER_ID`{{% /code-placeholder-key %}}: the ID of your cluster
- {{% code-placeholder-key %}}`NODE_ID`{{% /code-placeholder-key %}}: your server's node ID

### Hybrid query mode

During and after the storage engine upgrade, hybrid query mode merges
results across both Parquet and `.pt` files.
Disable hybrid mode to query only `.pt` data:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --disable-hybrid-query
```

## Adaptive memory

By default, a node running the upgraded storage engine sizes its memory budgets
from the memory that is free in its machine or container, instead of from fixed
shares set at startup.
The node measures free memory at a regular interval and adjusts each budget, so
memory that one part of the node isn't using is available to another.
If the container's memory limit changes while the node runs, the budgets follow it.

When memory runs short, the node gives memory back in this order:

1. The data file cache evicts files, down to its configured size.
2. Queries are refused more memory.
   If free memory stays low for three seconds, the node cancels the query that
   holds the most memory.
3. Compaction admits less work at a time, down to a quarter of its budget.
   It slows down, but doesn't stop.
4. On query nodes, the replica buffer holds less, down to a quarter of its size,
   so queries see recent writes later.
5. Writes wait up to four seconds for memory, and then fail with HTTP `429`.

Data that the node has accepted is never dropped to free memory, and
the Processing Engine is never limited.

| Option | Description | Default |
|:-------|:------------|:--------|
| `--disable-adaptive-memory` | Turn adaptive memory off. The node keeps its query, compaction, and file cache budgets at the sizes set at startup. | `false` |
| `--adaptive-memory-interval` | How often the node measures free memory and adjusts its memory budgets. Accepts a duration from `10ms` to `1s`. A shorter interval reacts sooner to a sudden rise in memory use. Ignored with `--disable-adaptive-memory`. | `100ms` |
| `--reserved-memory-size` | Memory to leave free for other processes in the same machine or container. Provide a unit suffix or percentage of total memory. Queries, compaction, the file cache, and writes in flight don't grow into it. It doesn't limit data that the node has accepted or the Processing Engine. Ignored with `--disable-adaptive-memory`. | `0%` |

Each option also has an environment variable: `INFLUXDB3_DISABLE_ADAPTIVE_MEMORY`,
`INFLUXDB3_ADAPTIVE_MEMORY_INTERVAL`, and `INFLUXDB3_RESERVED_MEMORY_SIZE`.

### How adaptive memory changes other options

With adaptive memory on, the existing size options keep working, and
set where each budget starts or how far it can move.
You don't need to set any of them.
With `--disable-adaptive-memory`, each option is a fixed limit, as described in
its own section.

| Option | With adaptive memory |
|:-------|:---------------------|
| [`--exec-mem-pool-size`](/influxdb3/enterprise/reference/config-options/#exec-mem-pool-size) | The query memory budget that the node starts with. The budget then follows free memory, and can be larger or smaller. The node logs a warning at startup when you set this option. |
| [`--file-cache-size`](/influxdb3/enterprise/reference/config-options/#file-cache-size) | The smallest the data file cache gets. The cache grows beyond it while memory is free. |
| `--compactor-input-size-budget` | The most memory that compaction is given. Under memory pressure, compaction is given less, down to a quarter of this value. |
| `--replica-max-buffer-size` | The largest the replica buffer gets. Under memory pressure, the buffer is limited to less, down to a quarter of this value. |
| `--snapshot-size` and `--merge-threshold-size` | The largest values the node uses. On a node with less than about 6 GB of memory, or in a container that shrinks, the node uses smaller values so that the snapshot buffer stays within a quarter of the memory limit. |

`--max-concurrent-snapshots` and `--wal-buffer-size` aren't affected.

### What clients see

- **Writes**: when a write can't get memory within four seconds, the write API
  returns HTTP `429` with the following message:

  ```text
  not enough memory for the write; writes are temporarily rejected, retry shortly
  ```

  Retry the write.
  A write that the node has acknowledged is never dropped.
- **Queries**: a query that is refused memory, or cancelled to free memory,
  fails with a resources exhausted error.
  The error for a cancelled query begins with the following text:

  ```text
  Query cancelled because the node is short of memory
  ```

  Retry the query, or reduce the amount of data it reads.

### Reserve memory for other processes

If the node shares its machine or container with other processes, such as a
sidecar or a backup agent, reserve memory for them:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --reserved-memory-size 2GB
```

> [!Note]
> #### One node per container
>
> Each node budgets from the free memory it measures and doesn't know about
> other nodes.
> If several nodes share a machine, give each node its own container memory
> limit, or use `--disable-adaptive-memory`.

### Use fixed memory budgets

To keep the fixed budgets set by the size options:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --disable-adaptive-memory
```

With fixed budgets, the node doesn't refuse writes for memory and doesn't
cancel queries to free memory.
A node that needs more memory than its machine or container has is stopped by
the operating system.

### Monitor adaptive memory

The node reports what it measures and decides in the following metrics:

| Metric | Description |
|:-------|:------------|
| `influxdb3_mem_sample_bytes` | The memory limit and free memory that the node measured. |
| `influxdb3_mem_governor_bytes` | Free memory, the memory held back, and the target and minimum of each budget. |
| `influxdb3_mem_governor_changes_total` | The number of times each budget was raised or cut, and the number of writes that waited or were refused and queries that were cancelled. |
| `influxdb3_mem_pool_child_bytes` | The budget in force for each memory pool (`state="limit"`). |

## WAL

Configure Write-Ahead Log (WAL) behavior for durability and performance.

| Option | Description | Default |
|:-------|:------------|:--------|
| [`--wal-flush-interval`](/influxdb3/enterprise/reference/config-options/#wal-flush-interval) | Flush interval for the WAL. Shared with the Parquet-based engine (previously `--pt-wal-flush-interval`). | `1s` |
| `--wal-flush-concurrency` | WAL flush concurrency. | `max(io_threads - 2, 2)` |
| `--wal-buffer-size` | Maximum in-memory WAL buffer before a flush is triggered regardless of the flush interval. Increase this if WAL files are flushed before the interval elapses. | `15MB` |
| `--wal-snapshots-to-keep` | Number of snapshot manifests worth of WAL history to retain. Must be greater than 0. | `5` |

### WAL buffer size

The WAL buffer accumulates incoming writes before flushing to object storage.
Larger buffers reduce flush frequency and produce larger WAL files, but increase
memory usage:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --wal-buffer-size 30MB
```

### Flush interval and concurrency

Control how frequently the WAL flushes and how many workers run flushes in
parallel:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --wal-flush-interval 2s \
  --wal-flush-concurrency 8
```

### Write timestamp bounds

Reject writes with explicit point timestamps outside an acceptable window
around the time the server receives the request.
Lines without an explicit timestamp are exempt, and the bounds don't apply
to the `_internal` database.

| Option | Description | Default |
|:-------|:------------|:--------|
| [`--write-timestamp-max-past`](/influxdb3/enterprise/reference/config-options/#write-timestamp-max-past) | Reject explicit point timestamps older than this duration relative to the time the write request was received. | _Not set (disabled)_ |
| [`--write-timestamp-max-future`](/influxdb3/enterprise/reference/config-options/#write-timestamp-max-future) | Reject explicit point timestamps newer than this duration relative to the time the write request was received. | _Not set (disabled)_ |

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --write-timestamp-max-past 24h \
  --write-timestamp-max-future 10m
```

## Snapshot

Configure snapshot buffer behavior, which controls how WAL files are merged
into Gen0 files.

| Option | Description | Default |
|:-------|:------------|:--------|
| `--snapshot-size` | Maximum size of the active snapshot bucket before it is rotated for snapshotting. With [adaptive memory](#adaptive-memory), nodes with little memory use a smaller size. | `250MB` |
| `--snapshot-duration` | Time-based snapshot rotation trigger. Controls how often the ingester creates snapshots. Also used on query nodes as the bucket rotation interval for the replica buffer. | `10s` |
| `--max-concurrent-snapshots` | Maximum number of concurrent snapshot operations before applying backpressure to writers. | `5` |
| `--merge-threshold-size` | Maximum unmerged file size before triggering a merge operation. | `--snapshot-size` / 4 (62.5MB) |

### Snapshot size and duration

Control when snapshot rotation triggers:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --snapshot-size 500MB \
  --snapshot-duration 15s
```

### Merge threshold

Set the size threshold that triggers background merge operations.
Lower values result in more frequent merges:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --merge-threshold-size 125MB
```

## Gen0

Control the size of Gen0 files produced during merge operations.

| Option | Description | Default |
|:-------|:------------|:--------|
| `--gen0-max-rows-per-file` | Upper bound on rows per Gen0 file emitted during merge. | `10000000` (10M) |
| `--gen0-max-file-size` | Upper bound on bytes per Gen0 file emitted during merge. | `100MB` |

### Gen0 file size limits

Control the size of Gen0 files for query and compaction performance:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --gen0-max-rows-per-file 5000000 \
  --gen0-max-file-size 50MB
```

## File cache

Configure data file caching for query performance.

| Option | Description | Default |
|:-------|:------------|:--------|
| [`--file-cache-size`](/influxdb3/enterprise/reference/config-options/#file-cache-size) | Total data file cache budget, shared with the Parquet-based engine. During the storage engine upgrade with hybrid query enabled, the budget is split 50/50 between the two engine caches; otherwise, the active engine receives the full budget. Provide a unit suffix or percentage (bare numbers are rejected). Set to `0b` on dedicated ingest nodes. With [adaptive memory](#adaptive-memory), this is the smallest the cache gets. | `30%` to `60%`, depending on the node's memory (v3.12.3+; previously `20%`) |
| [`--disable-file-cache`](/influxdb3/enterprise/reference/config-options/#disable-file-cache) | Disable data file caching in both engines. Set to `true` on dedicated ingest nodes. | `false` |
| [`--file-cache-recency`](/influxdb3/enterprise/reference/config-options/#file-cache-recency) | Only cache files newer than this age. Pre-caching on all-in-one and query nodes is based on this value. Shared with the Parquet-based engine. | `3d` |
| `--file-cache-preload` | Controls when a node that doesn't compact preloads recent compacted data into its file cache. `recent` preloads at startup, before the node serves queries, and then the new files of each compaction checkpoint. The startup preload has no time limit and can take many minutes with a large cache. `skip-startup` skips the startup preload, so the node serves as soon as it reads the latest checkpoint; queries read from object storage and are slower until the cache fills. The new files of each compaction checkpoint are still preloaded. Available in v3.12.3 and later. | `recent` |
| `--file-cache-evict-after` | Evict cached files that have not been read within this duration. | `24h` |

> [!Note]
> #### Dedicated ingest nodes
> On dedicated ingest nodes (`--mode ingest`), disable the data file cache to avoid
> wasting memory on data that ingest nodes never query.
> Set `--file-cache-size 0b` or use `--disable-file-cache`.
> These options must be explicitly set—they are not applied automatically when
> `--mode ingest` is used.
> See [Disable caching on ingest nodes](#disable-caching-on-ingest-nodes) for an example.

> [!Important]
> #### In v3.11.6+: `--file-cache-size` is a hard limit
>
> In v3.11.6 and later, the upgraded storage engine enforces a hard cache limit.
> The budget includes cached files and files open in running queries.

When file access would exceed the budget, {{% product-name %}} fails the query.
The error identifies whether the budget is exhausted or a file exceeds the total budget:

```text
file access cache budget exhausted:
```

```text
file larger than the file access cache budget:
```

Flight (gRPC) clients receive a `RESOURCE_EXHAUSTED` error.
For HTTP queries in CSV, JSON, or JSON Lines format:

- Before v3.12.1, the response returns HTTP 200 and ends early.
- In v3.12.1 and later, a failure before the first row returns HTTP 429.
  A failure after the response starts still ends the response early.

Retry the query after other queries finish.
Set the cache size to accommodate the files accessed by concurrent queries.

### File cache size

Set the maximum size for the data file cache:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --file-cache-size 8GB
```

### Cache recency filter

Only cache files containing data within a recent time window:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --file-cache-recency 24h
```

### Disable caching on ingest nodes

For dedicated ingest nodes, disable the data file cache to save memory:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --mode ingest \
  --disable-file-cache
```

## Replication (query nodes)

Configure replication behavior for query nodes in distributed deployments.

| Option | Description | Default |
|:-------|:------------|:--------|
| [`--replication-interval`](/influxdb3/enterprise/reference/config-options/#replication-interval) | Polling interval to check for new WAL files to replicate from ingest nodes. Shared with the Parquet-based engine (previously `--pt-wal-replication-interval`). | `250ms` |
| `--wal-replica-recovery-concurrency` | Number of concurrent WAL file fetches during replica recovery or catchup. | `8` |
| `--wal-replica-steady-concurrency` | Number of concurrent WAL file fetches during steady-state replication. | `8` |
| `--wal-replica-queue-length` | Length of the queue between WAL file fetching and replica buffer merging (previously `--pt-wal-replica-queue-size`). | `100` |
| `--wal-replica-recovery-tail-skip-limit` | Number of consecutive missing WAL files before stopping replica recovery. | `128` |
| `--replica-gen0-load-concurrency` | Limit on the number of Gen0 files loaded concurrently when the replica starts. | `16` |
| `--replica-max-buffer-size` | Maximum replica buffer size. Requires a unit suffix or percentage. Used by query nodes to store WAL files replicated from ingest nodes. With [adaptive memory](#adaptive-memory), this is the largest the buffer gets. | 50% of available memory, capped at 16GB |

### Recovery concurrency

Control parallelism during query node recovery or catchup:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --mode query \
  --wal-replica-recovery-concurrency 16
```

### Steady-state replication

Configure ongoing replication performance:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --mode query \
  --wal-replica-steady-concurrency 4 \
  --wal-replica-queue-length 200
```

### Replica buffer size

Control the maximum buffer size for replicated data on query nodes:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --mode query \
  --replica-max-buffer-size 8GB
```

## Compactor

Configure background compaction behavior.
The compactor organizes data into fixed 24-hour UTC windows and progresses data
through four compaction levels (L1 through L4).

| Option | Description | Default |
|:-------|:------------|:--------|
| `--shard-count` | Target number of shards per compaction window. | `1` |
| `--compactor-input-size-budget` | Maximum total input bytes across all active compaction jobs. Acts as an admission control budget for the compactor scheduler. With [adaptive memory](#adaptive-memory), this is the most the compactor is given. | 50% of system memory at startup |
| `--compactor-import-batch-size` | Largest batch of staged data that one bulk import merge reads at once. Still capped at one quarter of `--compactor-input-size-budget`. Available in v3.12.1 and later. | `16gb` (v3.12.3+; previously `4gb`) |
| `--compactor-max-concurrent-conversions` | Maximum number of bulk import conversion jobs that run at once for uploads, and separately for a storage engine upgrade. Accepts `1` to `4096`. Available in v3.12.3 and later. | `64` |
| `--final-compaction-age` | Age threshold for final compaction. When all L1-L3 run sets in a window are older than this, a final compaction merges everything into L4. | `4h` (time-disjoint layout); `72h` (legacy layout) |
| `--compactor-cleanup-cooldown` | Cooldown after checkpoint publish before replaced files can be cleaned up. | `10min` |

> [!Note]
> **InfluxDB 3.10**: The `--pt-partition-count` option was renamed to
> `--pt-shard-count`; the option is now named `--shard-count`.

### Distributed compaction

{{% product-name %}} 3.12 adds beta support for running compaction across
multiple nodes instead of only on the compactor primary.
For an overview of the primary/worker model and how to enable it, see
[Distributed compaction](/influxdb3/enterprise/admin/distributed-compaction/).

| Option | Description | Default |
|:-------|:------------|:--------|
| [`--compactor-dispatch-target`](/influxdb3/enterprise/reference/config-options/#compactor-dispatch-target) | Where compactions run: `local` (the primary only), `remote` (other `compact`-mode nodes only), or `all` (both). Beta. | `local` |
| [`--compactor-dispatch-ack-timeout`](/influxdb3/enterprise/reference/config-options/#compactor-dispatch-ack-timeout) | How long a remote output-group dispatch can sit unacknowledged before the worker is declared unresponsive and its work redispatches elsewhere. | `5s` |

Workers are nodes running in `compact` mode that advertise an internode
address with `--internode-bind-addr` (and [`--conn-info`](/influxdb3/enterprise/reference/config-options/#conn-info)
if needed).
Set `--compactor-dispatch-target` to the same value on every compact node;
the primary reads its own value to decide where work goes.

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --mode compact \
  --compactor-dispatch-target remote
```

### Orphan sweep

The compactor's primary node periodically sweeps its output prefixes for
orphaned files (objects that no published state references) and records
them in a durable audit trail.

| Option | Description | Default |
|:-------|:------------|:--------|
| [`--compactor-sweep-interval`](/influxdb3/enterprise/reference/config-options/#compactor-sweep-interval) | Orphan-sweep cadence. Set to `off` to disable the scheduled sweep. | `7d` |
| [`--compactor-sweep-mode`](/influxdb3/enterprise/reference/config-options/#compactor-sweep-mode) | `armed` enqueues confirmed orphans for deletion; `dry-run` only records them in the audit trail. | `armed` |
| [`--compactor-sweep-grace`](/influxdb3/enterprise/reference/config-options/#compactor-sweep-grace) | Objects modified within this window before a pass's capture instant are never deletion candidates. Values below `6h` are raised to `6h`. | `24h` |
| [`--compactor-sweep-auto-resume`](/influxdb3/enterprise/reference/config-options/#compactor-sweep-auto-resume) | Resume an unfinished scheduled sweep pass after a restart instead of waiting a full interval. | `true` |
| [`--compactor-sweep-audit-retention`](/influxdb3/enterprise/reference/config-options/#compactor-sweep-audit-retention) | Retention for the sweep's audit-trail objects, expired at the start of each pass. | `7d` |

> [!Warning]
> #### Keep `--shard-count` at 1
>
> In InfluxDB 3.10, running the storage engine upgrade with more than one shard
> (`--shard-count` greater than `1`) can cause data loss and a bootstrap
> deadlock. Leave `--shard-count` at its default value of `1`.

### Compaction budget

Control total memory allocated to active compaction jobs:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --compactor-input-size-budget 8GB
```

### Final compaction age

Control when windows receive their final compaction into L4:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --final-compaction-age 48h
```

### Deferred snapshot query behavior

When a snapshot fails to compact, the compactor defers it and records it in
`system.pt_compaction_deferred_snapshots`.

In v3.12.4 and later (and v3.11.11 and later in 3.11), query nodes load the rows
of deferred snapshots at startup, so the rows stay queryable after a restart.
A `--mode all` node keeps the rows queryable until it restarts or its buffer
fills.

> [!Important]
> Until a deferred snapshot is compacted, its rows take precedence over compacted
> data and row deletes don't apply to them.
> Queries can return an older value or a deleted row from the snapshot.

### Deferred snapshot recovery

For how deferred snapshots affect query results, see
[Deferred snapshot query behavior](#deferred-snapshot-query-behavior).

`--recover-deferred-snapshots` returns deferred snapshots to compaction, but
only while every ingest node has fewer snapshots in flight than the recovery
in-flight limit.

| Option | Description | Default |
|:-------|:------------|:--------|
| `--recover-deferred-snapshots-in-flight-limit` | Number of snapshots an ingest node can have in flight before deferred snapshot recovery pauses. Valid values are `1` to `4096`, validated at startup. Applies to recovery only--compaction scheduling keeps the built-in limit of three. | `3` |

To set the limit through the environment, use
`INFLUXDB3_RECOVER_DEFERRED_SNAPSHOTS_IN_FLIGHT_LIMIT`.

If your ingest nodes snapshot faster than compaction completes batches, no node
drops below the default limit, so recovery never runs and
`deferred_snapshot_count` in
[`system.pt_compaction_ingest_nodes`](/influxdb3/enterprise/admin/query-system-data/#query-system-tables)
doesn't fall.
Raise the limit to let recovery proceed:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Include your other server options, such as object store settings.
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --recover-deferred-snapshots \
  --recover-deferred-snapshots-in-flight-limit 32
```

A higher limit increases snapshot lag while recovery runs.
Discovery lookahead and per-cycle feed limits are unchanged, so recovery can't
overwhelm the compaction pipeline.

## L1-L4 level tuning

For what these levels mean and how the time-disjoint compaction model uses
them, see
[Upgraded storage engine compaction](/influxdb3/enterprise/reference/internals/durability/#upgraded-storage-engine-compaction).

These per-level options apply within whichever compaction layout a cluster
is running.
Clusters using time-disjoint two-level compaction and clusters still on the
legacy four-level layout both use the same L1-L4 tunables—the layouts
organize the levels differently, but the options below configure each level
the same way in either case.

| Level | Role | Default tail target | Default file size | Promotion trigger |
|:------|:-----|:--------------------|:------------------|:------------------|
| **L1** | Ingest landing zone | 600MB | 25MB | 3 run sets |
| **L2** | First promotion tier | 1.2GB | 40MB | 3 run sets |
| **L3** | Second promotion tier | 2.5GB | 75MB | 4 run sets |
| **L4** | Terminal (fully compacted) | 50GB | 125MB | N/A |

### L1 options

| Option | Description | Default |
|:-------|:------------|:--------|
| `--l1-tail-target-size` | L1 tail run set target size. | `600MB` |
| `--l1-target-file-size` | L1 target file size. | `25MB` |
| `--l1-promotion-count` | Number of L1 run sets that triggers promotion to L2. | `3` |

### L2 options

| Option | Description | Default |
|:-------|:------------|:--------|
| `--l2-tail-target-size` | L2 tail run set target size. | `1.2GB` |
| `--l2-target-file-size` | L2 target file size. | `40MB` |
| `--l2-promotion-count` | Number of L2 run sets that triggers promotion to L3. | `3` |

### L3 options

| Option | Description | Default |
|:-------|:------------|:--------|
| `--l3-tail-target-size` | L3 tail run set target size. | `2.5GB` |
| `--l3-target-file-size` | L3 target file size. | `75MB` |
| `--l3-promotion-count` | Number of L3 run sets that triggers promotion to L4. | `4` |

### L4 options

| Option | Description | Default |
|:-------|:------------|:--------|
| `--l4-tail-target-size` | L4 tail run set target size. | `50GB` |
| `--l4-target-file-size` | L4 target file size. | `125MB` |

## Example configurations

### Development (minimal resources)

```bash
influxdb3 serve \
  --node-id dev01 \
  --cluster-id dev-cluster \
  --object-store file \
  --data-dir ~/.influxdb3 \
  --num-io-threads 2 \
  --file-cache-size 512MB \
  --wal-buffer-size 5MB \
  --snapshot-size 100MB
```

### Production all-in-one (8 cores, 32 GB RAM)

```bash
influxdb3 serve \
  --node-id prod01 \
  --cluster-id prod-cluster \
  --object-store s3 \
  --bucket S3_BUCKET \
  --aws-access-key-id AWS_ACCESS_KEY_ID \
  --aws-secret-access-key AWS_SECRET_ACCESS_KEY \
  --num-io-threads 8 \
  --file-cache-size 8GB \
  --wal-buffer-size 30MB \
  --snapshot-size 500MB \
  --wal-flush-concurrency 4
```

### High-throughput ingest node (16 cores)

```bash
influxdb3 serve \
  --node-id ingest01 \
  --cluster-id prod-cluster \
  --object-store s3 \
  --bucket S3_BUCKET \
  --aws-access-key-id AWS_ACCESS_KEY_ID \
  --aws-secret-access-key AWS_SECRET_ACCESS_KEY \
  --mode ingest \
  --num-io-threads 16 \
  --wal-buffer-size 50MB \
  --wal-flush-interval 2s \
  --wal-flush-concurrency 8 \
  --snapshot-size 1GB \
  --disable-file-cache
```

### Query-optimized node (16 cores)

```bash
influxdb3 serve \
  --node-id query01 \
  --cluster-id prod-cluster \
  --object-store s3 \
  --bucket S3_BUCKET \
  --aws-access-key-id AWS_ACCESS_KEY_ID \
  --aws-secret-access-key AWS_SECRET_ACCESS_KEY \
  --mode query \
  --num-io-threads 16 \
  --file-cache-size 16GB \
  --file-cache-recency 24h \
  --replica-max-buffer-size 8GB
```

### Dedicated compactor (8 cores)

```bash
influxdb3 serve \
  --node-id compact01 \
  --cluster-id prod-cluster \
  --object-store s3 \
  --bucket S3_BUCKET \
  --aws-access-key-id AWS_ACCESS_KEY_ID \
  --aws-secret-access-key AWS_SECRET_ACCESS_KEY \
  --mode compact \
  --num-io-threads 8 \
  --compactor-input-size-budget 12GB
```

## Downgrade options

The `influxdb3 downgrade-to-parquet` command reverts a cluster from the
upgraded storage engine back to standard Parquet storage.
For the downgrade procedure, see
[Downgrade to Parquet](/influxdb3/enterprise/reference/internals/storage-engine/#downgrade-to-parquet).

| Option | Description |
|:-------|:------------|
| `--cluster-id` | _(Required)_ Cluster identifier. |
| `--object-store` | _(Required)_ Object storage type (`file`, `s3`, `gcs`, `azure`). |
| `--data-dir` | Location of data files for a local (`file`) object store. |
| `--bucket` | Object store bucket name (for `s3`, `gcs`, `azure`). |
| `--dry-run` | Preview mode--list files that would be deleted without making changes. |
| `--yes` | Skip the confirmation prompt. |
| `--ignore-running` | Proceed even if nodes appear to be running. **Warning:** may cause data inconsistency if nodes are actively writing. |

## Migrate from pt- option names {#migrate-from-pt-option-names}

Use the following table to update startup scripts, Helm values, or systemd
environment files that use the removed `--pt-*` option names.
There are no aliases: old `--pt-*` flags cause a startup error, and legacy
`INFLUXDB3_PT_*` and `INFLUXDB3_ENTERPRISE_PT_*` environment variables are
ignored (the server logs a warning at startup for each one that is still set).

Environment variable names follow the option names—for example,
`INFLUXDB3_PT_SNAPSHOT_SIZE` becomes `INFLUXDB3_SNAPSHOT_SIZE`.
Any `--pt-*` option not listed below drops the `pt-` prefix without any
other change to its name.

| Old name | New name |
|:---------|:---------|
| `--pt-compactor-cleanup-cooldown` | `--compactor-cleanup-cooldown` |
| `--pt-compactor-input-size-budget` | `--compactor-input-size-budget` |
| `--pt-disable-data-file-cache` | [`--disable-file-cache`](/influxdb3/enterprise/reference/config-options/#disable-file-cache) (shared with the Parquet-based engine) |
| `--pt-disable-hybrid-query` | `--disable-hybrid-query` |
| `--pt-enable-auto-dvc` | `--enable-auto-dvc` |
| `--pt-enable-retention` | `--enable-retention` |
| `--pt-engine-path-prefix` | `--engine-path-prefix` |
| `--pt-file-cache-evict-after` | `--file-cache-evict-after` |
| `--pt-file-cache-recency` | [`--file-cache-recency`](/influxdb3/enterprise/reference/config-options/#file-cache-recency) (shared with the Parquet-based engine) |
| `--pt-file-cache-size` | [`--file-cache-size`](/influxdb3/enterprise/reference/config-options/#file-cache-size) (shared with the Parquet-based engine) |
| `--pt-final-compaction-age` | `--final-compaction-age` |
| `--pt-gen0-max-bytes-per-file` | `--gen0-max-file-size` |
| `--pt-gen0-max-rows-per-file` | `--gen0-max-rows-per-file` |
| `--pt-l1-promotion-count` | `--l1-promotion-count` |
| `--pt-l1-tail-target-bytes` | `--l1-tail-target-size` |
| `--pt-l1-target-file-bytes` | `--l1-target-file-size` |
| `--pt-l2-promotion-count` | `--l2-promotion-count` |
| `--pt-l2-tail-target-bytes` | `--l2-tail-target-size` |
| `--pt-l2-target-file-bytes` | `--l2-target-file-size` |
| `--pt-l3-promotion-count` | `--l3-promotion-count` |
| `--pt-l3-tail-target-bytes` | `--l3-tail-target-size` |
| `--pt-l3-target-file-bytes` | `--l3-target-file-size` |
| `--pt-l4-tail-target-bytes` | `--l4-tail-target-size` |
| `--pt-l4-target-file-bytes` | `--l4-target-file-size` |
| `--pt-max-columns` | `--max-total-columns` |
| `--pt-max-concurrent-snapshots` | `--max-concurrent-snapshots` |
| `--pt-merge-threshold-size` | `--merge-threshold-size` |
| `--pt-replica-gen0-load-concurrency` | `--replica-gen0-load-concurrency` |
| `--pt-replica-max-buffer-size` | `--replica-max-buffer-size` |
| `--pt-row-delete-min-age` | `--row-delete-min-age` |
| `--pt-shard-count` | `--shard-count` |
| `--pt-snapshot-duration` | `--snapshot-duration` |
| `--pt-snapshot-size` | `--snapshot-size` |
| `--pt-upgrade-poll-interval` | `--upgrade-poll-interval` |
| `--pt-wal-flush-concurrency` | `--wal-flush-concurrency` |
| `--pt-wal-flush-interval` | [`--wal-flush-interval`](/influxdb3/enterprise/reference/config-options/#wal-flush-interval) (shared with the Parquet-based engine) |
| `--pt-wal-max-buffer-size` | `--wal-buffer-size` |
| `--pt-wal-replica-queue-size` | `--wal-replica-queue-length` |
| `--pt-wal-replica-recovery-concurrency` | `--wal-replica-recovery-concurrency` |
| `--pt-wal-replica-recovery-tail-skip-limit` | `--wal-replica-recovery-tail-skip-limit` |
| `--pt-wal-replica-steady-concurrency` | `--wal-replica-steady-concurrency` |
| `--pt-wal-replication-interval` | [`--replication-interval`](/influxdb3/enterprise/reference/config-options/#replication-interval) (shared with the Parquet-based engine) |
| `--pt-wal-snapshots-to-keep` | `--wal-snapshots-to-keep` |
