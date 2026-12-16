Configure thread allocation, memory settings, and other parameters to optimize {{% product-name %}} performance
based on your workload characteristics.

- [Best practices](#best-practices)
- [General monitoring principles](#general-monitoring-principles)
- [Essential settings for performance](#essential-settings-for-performance)
- [Common performance issues](#common-performance-issues)
- [Configuration examples by workload](#configuration-examples-by-workload)
- [Thread allocation details](#thread-allocation-details)
{{% show-in "enterprise" %}}
- [Enterprise mode-specific tuning](#enterprise-mode-specific-tuning)
{{% /show-in %}}
- [Memory tuning](#memory-tuning)
- [Advanced tuning options](#advanced-tuning-options)
- [Startup optimization](#startup-optimization)
- [Monitoring and validation](#monitoring-and-validation)
- [Common performance issues](#common-performance-issues-1)

## Best practices

1. **Start with monitoring**: Understand your current bottlenecks before tuning
2. **Change one parameter at a time**: Isolate the impact of each change
3. **Test with production-like workloads**: Use realistic data and query patterns
4. **Document your configuration**: Keep track of what works for your workload
5. **Plan for growth**: Leave headroom for traffic increases
6. **Regular review**: Periodically reassess as workloads evolve

## General monitoring principles

Before tuning performance, establish baseline metrics to identify bottlenecks:

### Key metrics to monitor

1. **CPU usage per core**
   - Monitor individual core utilization to identify thread pool imbalances
   - Watch for cores at 100% while others are idle (indicates thread allocation issues)
   - Use `top -H` or `htop` to view per-thread CPU usage

2. **Memory consumption**
   - Track heap usage vs available RAM
   - Monitor query execution memory pool utilization
   - Watch for OOM errors or excessive swapping

3. **IO and network**
   - Measure write throughput (points/second)
   - Track query response times
   - Monitor object store latency for cloud deployments
   - Check disk IO wait times with `iostat`

{{% show-in "enterprise" %}}
On clusters running the upgraded storage engine (the default for new
clusters in 3.11+), use these thresholds:

| Metric | Good | Warning | Action |
|:-------|:-----|:--------|:-------|
| Cache hit rate | >80% | <60% | Increase `--file-cache-size` or `--file-cache-recency` |
| Rows read vs returned ratio | <100:1 | >1000:1 | Add more selective predicates |
| WAL file count | <50 | >100 | Increase `--wal-flush-concurrency` |
| Gen0 file count | <100 | >200 | Increase `--compactor-input-size-budget` |

For background on how these metrics relate to the storage engine's
internals, see
[Storage engine](/influxdb3/enterprise/reference/internals/storage-engine/).
{{% /show-in %}}

### Establish baselines

```bash
# Monitor CPU per thread
top -H -p $(pgrep influxdb3)

# Track memory usage
free -h
watch -n 1 "free -h"

# Check IO wait
iostat -x 1
```

> [!Tip]
> For comprehensive metrics monitoring, see [Monitor metrics](/influxdb3/version/admin/monitor-metrics/).

## Essential settings for performance

{{% show-in "enterprise" %}}
Use the following to tune performance in _all-in-one_ deployments:

> [!Note]
> For specialized cluster nodes (ingest-only, query-only, etc.), see [Configure specialized cluster nodes](/influxdb3/version/admin/clustering/) for mode-specific optimizations.
{{% /show-in %}}

{{% show-in "core" %}}
### Thread allocation (`--num-io-threads`) {#thread-allocation-num-io-threads}
{{% /show-in %}}

{{% show-in "enterprise" %}}
### Thread allocation (`--num-io-threads`, `--num-datafusion-threads`) {#thread-allocation-num-io-threads-num-datafusion-threads}
{{% /show-in %}}

{{% show-in "enterprise" %}}<span id="thread-allocation-num-io-threads-datafusion-num-threads"></span>{{% /show-in %}}

{{% show-in "core" %}}
**IO threads** handle HTTP requests and line protocol parsing. If you omit
`--num-io-threads`, InfluxDB uses the parallelism available to the process.

**DataFusion threads** process queries. If you omit
`--num-datafusion-threads`, InfluxDB uses the detected CPU count without
subtracting the IO threads.
{{% /show-in %}}

{{% show-in "enterprise" %}}
**IO threads** handle HTTP requests and line protocol parsing. **Default: 2** (often insufficient).
**DataFusion threads** process queries and snapshots.

> [!Note]
> {{% product-name %}} automatically allocates remaining cores to DataFusion after reserving IO threads. You can configure both thread pools explicitly by setting the `--num-io-threads` and `--num-datafusion-threads` options.
{{% /show-in %}}

{{% show-in "enterprise" %}}
> [!Important]
> #### Thread defaults on the upgraded storage engine
>
> The 2-IO-thread default and the manual thread-allocation guidance in this
> section apply to Parquet-engine clusters (clusters that started on 3.10 or
> earlier that have not run the storage engine upgrade).
> On clusters running the upgraded storage engine (the default for new
> clusters), the IO and DataFusion
> runtimes each default to the licensed core count, and thread counts set
> above the licensed core count are capped with a startup warning.
> An at-home license always runs 1 IO thread and 1 DataFusion thread.
{{% /show-in %}}

{{% show-in "core" %}}
By default, the IO and DataFusion runtimes each use all available cores.
A thread count lower than the number of cores gives that runtime fewer threads
than the default.
Set `--num-io-threads` or `--num-datafusion-threads` only when you want to
restrict a runtime--for example, on a host that also runs other services.
{{% /show-in %}}

{{% show-in "enterprise" %}}
```bash
# Write-heavy: More IO threads, adequate DataFusion
influxdb3 --num-io-threads=12 serve \
  --num-datafusion-threads=20 \
  --node-id=node0 --cluster-id=cluster0 \
  --object-store=file --data-dir=~/.influxdb3

# Query-heavy: Fewer IO threads, more DataFusion
influxdb3 --num-io-threads=4 serve \
  --num-datafusion-threads=28 \
  --node-id=node0 --cluster-id=cluster0 \
  --object-store=file --data-dir=~/.influxdb3
```
{{% /show-in %}}

{{% show-in "enterprise" %}}
> [!Warning]
> #### Increase IO threads for concurrent writers
>
> If you have multiple concurrent writers (for example, Telegraf agents), the default of 2 IO threads can bottleneck write performance.
{{% /show-in %}}

### Memory pool (--exec-mem-pool-size)

Controls memory for query execution.
Default: 20% of RAM.

{{% show-in "core" %}}
```bash
# Increase for query-heavy workloads
influxdb3 serve \
  --exec-mem-pool-size=90% \
  --node-id=node0 \
  --object-store=file --data-dir=~/.influxdb3

# Decrease if experiencing memory pressure
influxdb3 serve \
  --exec-mem-pool-size=60% \
  --node-id=node0 \
  --object-store=file --data-dir=~/.influxdb3
```
{{% /show-in %}}

{{% show-in "enterprise" %}}
```bash
# Increase for query-heavy workloads
influxdb3 serve \
  --exec-mem-pool-size=90% \
  --node-id=node0 --cluster-id=cluster0 \
  --object-store=file --data-dir=~/.influxdb3

# Decrease if experiencing memory pressure
influxdb3 serve \
  --exec-mem-pool-size=60% \
  --node-id=node0 --cluster-id=cluster0 \
  --object-store=file --data-dir=~/.influxdb3
```
{{% /show-in %}}

### Data file cache (--file-cache-size)

Caches frequently accessed data files in memory.

{{% show-in "core" %}}
```bash
# Enable caching for better query performance
influxdb3 serve \
  --file-cache-size=4gb \
  --node-id=node0 \
  --object-store=file --data-dir=~/.influxdb3
```
{{% /show-in %}}

{{% show-in "enterprise" %}}
```bash
# Enable caching for better query performance
influxdb3 serve \
  --file-cache-size=4GB \
  --node-id=node0 --cluster-id=cluster0 \
  --object-store=file --data-dir=~/.influxdb3
```
{{% /show-in %}}

### WAL flush interval (--wal-flush-interval)

Controls write latency vs throughput. Default: 1s.

{{% show-in "core" %}}
```bash
# Reduce latency for real-time data
influxdb3 serve \
  --wal-flush-interval=100ms \
  --node-id=node0 \
  --object-store=file --data-dir=~/.influxdb3
```
{{% /show-in %}}

{{% show-in "enterprise" %}}
```bash
# Reduce latency for real-time data
influxdb3 serve \
  --wal-flush-interval=100ms \
  --node-id=node0 --cluster-id=cluster0 \
  --object-store=file --data-dir=~/.influxdb3
```
{{% /show-in %}}

## Common performance issues

### High write latency

**Symptoms:** Increasing write response times, timeouts, points dropped

**Solutions:**
1. Increase [IO threads](#thread-allocation-num-io-threads{{% show-in "enterprise" %}}-num-datafusion-threads{{% /show-in %}}){{% show-in "enterprise" %}} (default is only 2 on Parquet-engine clusters){{% /show-in %}}
2. Reduce [WAL flush interval](#wal-flush-interval-wal-flush-interval) (from 1s to 100ms)
3. Check disk IO performance

### Slow query performance

**Symptoms:** Long execution times, high memory usage, query timeouts

**Solutions:**
1. {{% show-in "enterprise" %}}Increase [DataFusion threads](#thread-allocation-num-io-threads-num-datafusion-threads)
2. {{% /show-in %}}Increase [execution memory pool](#memory-pool-exec-mem-pool-size) (to 90%)
3. Enable [data file caching](#data-file-cache-file-cache-size)

### Memory pressure

**Symptoms:** OOM errors, swapping, high memory usage

**Solutions:**
1. Reduce [execution memory pool](#memory-pool-exec-mem-pool-size) (to 60%)
2. Lower snapshot threshold (`--force-snapshot-mem-size=70%`)

### CPU bottlenecks

**Symptoms:** 100% CPU utilization, uneven thread usage{{% show-in "enterprise" %}} (only 2 cores for writes){{% /show-in %}}

**Solutions:**
{{% show-in "core" %}}1. Rebalance [thread allocation](#thread-allocation-num-io-threads{{% show-in "enterprise" %}}-num-datafusion-threads{{% /show-in %}})
2. Check if a `--num-io-threads` setting limits write parsing to a few cores (remove the setting or increase it){{% /show-in %}}
{{% show-in "enterprise" %}}1. Rebalance [thread allocation](#thread-allocation-num-io-threads{{% show-in "enterprise" %}}-num-datafusion-threads{{% /show-in %}})
2. Check if only 2 cores are used for write parsing (increase IO threads){{% /show-in %}}

{{% show-in "enterprise" %}}
> [!Important]
> #### "My ingesters are only using 2 cores"
> 
> Increase `--num-io-threads` to 8-16+ for ingest nodes. For dedicated ingest nodes with `--mode=ingest`, see [Configure ingest nodes](/influxdb3/version/admin/clustering/#configure-ingest-nodes).
> On the upgraded storage engine, IO threads default to the licensed core count, so an ingester that uses only 2 cores usually has a `--num-io-threads` value carried over from its Parquet configuration.
> Remove the setting. See [Reset thread counts before you upgrade](/influxdb3/enterprise/reference/internals/storage-engine/#reset-thread-counts-before-you-upgrade).
{{% /show-in %}}

{{% show-in "enterprise" %}}
The following issues are specific to the
[upgraded storage engine](/influxdb3/enterprise/reference/internals/storage-engine/)
(the default for new clusters in 3.11+).

### High WAL file count (upgraded storage engine)

**Symptoms:** `system.pt_ingest_wal` shows many accumulated files

**Possible causes:** Merge operations falling behind write rate,
insufficient flush concurrency, object storage latency.

**Solutions:**
1. Increase flush concurrency: `--wal-flush-concurrency=8`
2. Increase WAL flush interval to create larger, fewer files:
   `--wal-flush-interval=5s`
3. Increase the WAL buffer size so each flush produces a larger file:
   `--wal-buffer-size=30MB`
4. Check object storage performance and connectivity.

### High cache miss rate (upgraded storage engine)

**Symptoms:** `cache_stats` from the query telemetry endpoint shows >40%
miss rate

**Possible causes:** Cache size too small for working set, cache recency
window too narrow, random access patterns across time ranges.

**Solutions:**
1. Increase cache size: `--file-cache-size=16GB`
2. Extend cache recency window: `--file-cache-recency=24h`
3. Extend eviction timeout: `--file-cache-evict-after=48h`

### Slow compaction (upgraded storage engine)

**Symptoms:** Gen0 file count continues to grow

**Possible causes:** Compaction budget too low for write volume, high
write rate overwhelming compaction, snapshot size too large creating
oversized Gen0 files.

**Solutions:**
1. Increase the compaction input size budget:
   `--compactor-input-size-budget=12GB`
2. Reduce snapshot size to create smaller, more frequent Gen0 files:
   `--snapshot-size=125MB`
3. For distributed deployments, add a dedicated compactor node
   (`--mode=compact`).

### Query node lag (upgraded storage engine)

**Symptoms:** Query nodes return stale data

**Possible causes:** Replication falling behind, network latency to
object storage, insufficient replica concurrency.

**Solutions:**
1. Increase replication concurrency: `--wal-replica-steady-concurrency=8`
2. Reduce the replication polling interval: `--replication-interval=100ms`
3. Increase replica queue length: `--wal-replica-queue-length=200`

For a full list of replication options, see
[Storage engine configuration reference](/influxdb3/enterprise/reference/storage-engine-config-options/#replication-query-nodes).
{{% /show-in %}}

## Configuration examples by workload

{{% show-in "enterprise" %}}
> [!Important]
> The thread settings in these examples apply only to the Parquet storage engine.
> On the [upgraded storage engine](/influxdb3/enterprise/reference/internals/storage-engine/)
> (the default for new clusters starting on 3.11+), omit `--num-io-threads`
> and `--num-datafusion-threads` so both runtimes default to the licensed core count.
> Lower values can limit ingest and compaction throughput.
{{% /show-in %}}

### Write-heavy workloads (>100k points/second)

{{% show-in "core" %}}
```bash
# 32-core system, high ingest rate
influxdb3 serve \
  --exec-mem-pool-size=80% \
  --wal-flush-interval=100ms \
  --node-id=node0 \
  --object-store=file \
  --data-dir=~/.influxdb3
```
{{% /show-in %}}

{{% show-in "enterprise" %}}
```bash
# Parquet storage engine only; on the upgraded engine, omit thread options
# 32-core system, high ingest rate
influxdb3 --num-io-threads=12 serve \
  --num-datafusion-threads=20 \
  --exec-mem-pool-size=80% \
  --wal-flush-interval=100ms \
  --node-id=node0 \
  --cluster-id=cluster0 \
  --object-store=file \
  --data-dir=~/.influxdb3
```
{{% /show-in %}}

### Query-heavy workloads (complex analytics)

{{% show-in "core" %}}
```bash
# 32-core system, analytical queries
influxdb3 serve \
  --exec-mem-pool-size=90% \
  --file-cache-size=2gb \
  --node-id=node0 \
  --object-store=file \
  --data-dir=~/.influxdb3
```
{{% /show-in %}}

{{% show-in "enterprise" %}}
```bash
# Parquet storage engine only; on the upgraded engine, omit thread options
# 32-core system, analytical queries
influxdb3 --num-io-threads=4 serve \
  --num-datafusion-threads=28 \
  --exec-mem-pool-size=90% \
  --file-cache-size=2GB \
  --node-id=node0 \
  --cluster-id=cluster0 \
  --object-store=file \
  --data-dir=~/.influxdb3
```
{{% /show-in %}}

### Mixed workloads (real-time dashboards)

{{% show-in "core" %}}
```bash
# 32-core system, balanced operations
influxdb3 serve \
  --exec-mem-pool-size=70% \
  --file-cache-size=1gb \
  --node-id=node0 \
  --object-store=file \
  --data-dir=~/.influxdb3
```
{{% /show-in %}}

{{% show-in "enterprise" %}}
```bash
# Parquet storage engine only; on the upgraded engine, omit thread options
# 32-core system, balanced operations
influxdb3 --num-io-threads=8 serve \
  --num-datafusion-threads=24 \
  --exec-mem-pool-size=70% \
  --file-cache-size=1GB \
  --node-id=node0 \
  --cluster-id=cluster0 \
  --object-store=file \
  --data-dir=~/.influxdb3
```
{{% /show-in %}}

## Thread allocation details

### Calculate optimal thread counts

{{% show-in "core" %}}
You don't need to calculate thread counts.
By default, the IO and DataFusion runtimes each use all available cores.
{{% /show-in %}}

{{% show-in "enterprise" %}}
Use this formula as a starting point:

```
Total cores = N
Concurrent writers = W
Query complexity factor = Q (1-10, where 10 is most complex)

IO threads = min(W + 2, N * 0.4)
DataFusion threads = N - IO threads
```
{{% /show-in %}}

{{% show-in "enterprise" %}}
> [!Important]
> This formula and the following example configurations apply only to the
> Parquet storage engine.
> On the [upgraded storage engine](/influxdb3/enterprise/reference/storage-engine-config-options/),
> leave both thread options unset.
{{% /show-in %}}

### Example configurations by system size

#### Small system (4 cores, 16&nbsp;GB RAM)

{{% show-in "core" %}}
```bash
# Balanced configuration
influxdb3 serve \
  --exec-mem-pool-size=10GB \
  --file-cache-size=500mb \
  --node-id=node0 \
  --object-store=file \
  --data-dir=~/.influxdb3
```
{{% /show-in %}}

{{% show-in "enterprise" %}}
```bash
# Parquet storage engine only; on the upgraded engine, omit thread options
# Balanced configuration
influxdb3 --num-io-threads=2 serve \
  --exec-mem-pool-size=10GB \
  --file-cache-size=500MB \
  --node-id=node0 \
  --cluster-id=cluster0 \
  --object-store=file \
  --data-dir=~/.influxdb3
```
{{% /show-in %}}

#### Medium system (16 cores, 64&nbsp;GB RAM)

{{% show-in "core" %}}
```bash
# Write-optimized configuration
influxdb3 serve \
  --exec-mem-pool-size=45GB \
  --file-cache-size=2gb \
  --node-id=node0 \
  --object-store=file \
  --data-dir=~/.influxdb3
```
{{% /show-in %}}

{{% show-in "enterprise" %}}
```bash
# Parquet storage engine only; on the upgraded engine, omit thread options
# Write-optimized configuration
influxdb3 --num-io-threads=6 serve \
  --num-datafusion-threads=10 \
  --exec-mem-pool-size=45GB \
  --file-cache-size=2GB \
  --node-id=node0 \
  --cluster-id=cluster0 \
  --object-store=file \
  --data-dir=~/.influxdb3
```
{{% /show-in %}}

#### Large system (64 cores, 256&nbsp;GB RAM)

{{% show-in "core" %}}
```bash
# Query-optimized configuration
influxdb3 serve \
  --exec-mem-pool-size=200GB \
  --file-cache-size=10gb \
  --object-store-connection-limit=200 \
  --node-id=node0 \
  --object-store=file \
  --data-dir=~/.influxdb3
```
{{% /show-in %}}

{{% show-in "enterprise" %}}
```bash
# Parquet storage engine only; on the upgraded engine, omit thread options
# Query-optimized configuration
influxdb3 --num-io-threads=8 serve \
  --num-datafusion-threads=56 \
  --exec-mem-pool-size=200GB \
  --file-cache-size=10GB \
  --object-store-connection-limit=200 \
  --node-id=node0 \
  --cluster-id=cluster0 \
  --object-store=file \
  --data-dir=~/.influxdb3
```
{{% /show-in %}}

{{% show-in "enterprise" %}}
## Enterprise mode-specific tuning

> [!Important]
> The thread settings in this section apply only to the Parquet storage engine.
> On the [upgraded storage engine](/influxdb3/enterprise/reference/internals/storage-engine/)
> (the default for new clusters starting on 3.11+), leave `--num-io-threads`
> and `--num-datafusion-threads` unset on every node.
> Both runtimes default to the licensed core count.
> See [Reset thread counts before you upgrade](/influxdb3/enterprise/reference/internals/storage-engine/#reset-thread-counts-before-you-upgrade).

### Ingest mode optimization

Dedicated ingest nodes require significant IO threads:

```bash
# High-throughput ingester (96 cores)
influxdb3 --num-io-threads=24 serve \
  --mode=ingest \
  --num-cores=96 \
  --num-datafusion-threads=72 \
  --force-snapshot-mem-size=90% \
  --node-id=ingester0 \
  --cluster-id=cluster0 \
  --object-store=file \
  --data-dir=~/.influxdb3
```

> [!Warning]
> On Parquet-engine clusters, without explicitly setting `--num-io-threads`,
> a 96-core ingester uses only 2 cores for parsing line protocol, wasting 94% of
> available CPU for ingest operations.
> On the upgraded storage engine, IO threads already default to the licensed
> core count.

### Query mode optimization

Query nodes should maximize DataFusion threads:

```bash
# Query-optimized node (64 cores)
influxdb3 --num-io-threads=4 serve \
  --mode=query \
  --num-cores=64 \
  --num-datafusion-threads=60 \
  --exec-mem-pool-size=90% \
  --file-cache-size=4GB \
  --node-id=query0 \
  --cluster-id=cluster0 \
  --object-store=file \
  --data-dir=~/.influxdb3
```

### Compactor mode optimization

> [!Warning]
> A compactor configured with these thread counts falls behind on the upgraded
> storage engine.
> See [Dedicated compactor on the upgraded storage engine](/influxdb3/enterprise/admin/clustering/#dedicated-compactor-on-the-upgraded-storage-engine).

On Parquet-engine clusters, compaction is DataFusion-intensive:

```bash
# Dedicated compactor (32 cores)
influxdb3 --num-io-threads=2 serve \
  --mode=compact \
  --num-cores=32 \
  --num-datafusion-threads=30 \
  --node-id=compactor0 \
  --cluster-id=cluster0 \
  --object-store=file \
  --data-dir=~/.influxdb3

# Note: --compaction-row-limit option is not yet released in v3.5.0
# Uncomment when available in a future release:
# --compaction-row-limit=1000000 \
```
{{% /show-in %}}

## Memory tuning

### Execution memory pool

Configure the query execution memory pool:

```bash
# Absolute value with a unit suffix
--exec-mem-pool-size=8gb

# Percentage of available RAM
--exec-mem-pool-size=80%  # 80% of system RAM
```

**Guidelines:**
- **Write-heavy**: 60-70% (leave room for OS cache)
- **Query-heavy**: 80-90% (maximize query memory)
- **Mixed**: 70% (balanced approach)

### Data file cache configuration

Cache frequently accessed data files:

```bash
# Set cache size
--file-cache-size=2gb

# Configure cache behavior
--parquet-mem-cache-prune-interval=1m \
--parquet-mem-cache-prune-percentage=20
```

### WAL and snapshot tuning

Control memory pressure from write buffers:

```bash
# Force snapshot when memory usage exceeds threshold
--force-snapshot-mem-size=80%

# Configure WAL rotation
--wal-flush-interval=10s \
--wal-files-per-snapshot=100
```

## Advanced tuning options

{{% show-in "enterprise" %}}
### Specialized cluster nodes

For performance optimizations using dedicated ingest, query, compaction, or processing nodes, see [Configure specialized cluster nodes](/influxdb3/version/admin/clustering/).
{{% /show-in %}}

For less common performance optimizations and detailed configuration options, see:

### DataFusion engine tuning

<!-- DEV-ONLY FLAGS: DO NOT DOCUMENT --datafusion-runtime-type IN PRODUCTION DOCS
     This flag will be removed in InfluxDB 3.5 Enterprise.
     Only multi-thread mode should be used (which is the default).
     The current-thread option is deprecated and will be removed.
     Future editors: Keep this commented out. -->

<!-- DEV-ONLY FLAGS: DO NOT DOCUMENT TOKIO RUNTIME FLAGS IN PRODUCTION DOCS
     --datafusion-runtime-max-blocking-threads and --datafusion-runtime-thread-priority
     are advanced tokio runtime configurations that should not be exposed to end users.
     Future editors: Remove these tokio runtime flags from production documentation. -->

Advanced DataFusion runtime parameters:
- [`--datafusion-config`](/influxdb3/version/reference/cli/influxdb3/serve/#datafusion-config)

### HTTP and network tuning

Request size and network optimization:
- [`--max-http-request-size`](/influxdb3/version/reference/cli/influxdb3/serve/#max-http-request-size) - For large batches (default: 10 MB)
- [`--http-bind`](/influxdb3/version/reference/cli/influxdb3/serve/#http-bind) - Bind address

### Object store optimization

Performance tuning for cloud object stores:
- [`--object-store-connection-limit`](/influxdb3/version/reference/cli/influxdb3/serve/#object-store-connection-limit) - Connection pool size
- [`--object-store-max-retries`](/influxdb3/version/reference/cli/influxdb3/serve/#object-store-max-retries) - Retry configuration
- [`--object-store-http2-only`](/influxdb3/version/reference/cli/influxdb3/serve/#object-store-http2-only) - Force HTTP/2

### Complete configuration reference

For all available configuration options, see:
- [CLI serve command reference](/influxdb3/version/reference/cli/influxdb3/serve/)
- [Configuration options](/influxdb3/version/reference/config-options/)

## Startup optimization

Server startup time scales with the number of
[snapshots](/influxdb3/version/admin/backup-restore/#file-structure)
stored in the object store.
Snapshots accumulate over time and are not automatically deleted.

Without checkpointing, the server loads individual snapshots on startup.
The number of snapshots is determined by the lookback window
([`gen1-lookback-duration`](/influxdb3/version/reference/config-options/#gen1-lookback-duration),
default 1 month) divided by
[`gen1-duration`](/influxdb3/version/reference/config-options/#gen1-duration)
(default 10 minutes), with a minimum of 100.
With default settings, a long-running server can accumulate up to ~4,320
snapshots, causing slow restarts.

Two configuration options reduce startup time:

- [`--checkpoint-interval`](/influxdb3/version/reference/config-options/#checkpoint-interval)--
  periodically consolidates snapshot metadata into monthly checkpoints.
  On startup, the server loads one to two checkpoints per calendar month,
  then loads only snapshots created since the last checkpoint.
- [`--gen1-lookback-duration`](/influxdb3/version/reference/config-options/#gen1-lookback-duration)--
  limits how far back the server loads gen1 file index metadata on startup.
  Files outside this window still exist in object storage but are not indexed.

> [!Note]
> Enabling checkpointing does not delete old snapshots.
> They remain in object storage but are no longer needed for startup.

### Recommended checkpoint intervals

| Scenario | Recommended interval |
| :------- | :------------------- |
| Production servers | `1h` |
| Development / testing | `10m` |

### Enable checkpoint creation

<!-- pytest.mark.skip -->
```bash
influxdb3 serve --checkpoint-interval 1h
```

For all checkpoint configuration options, see
[checkpoint-interval](/influxdb3/version/reference/config-options/#checkpoint-interval).

## Monitoring and validation

### Monitor thread utilization

```bash
# Linux: View per-thread CPU usage
top -H -p $(pgrep influxdb3)

# Monitor specific threads
watch -n 1 "ps -eLf | grep influxdb3 | head -20"
```

### Check performance metrics

Monitor key indicators:

```sql
-- Query system.threads table (Enterprise)
SELECT * FROM system.threads
WHERE cpu_usage > 90
ORDER BY cpu_usage DESC;

-- Check write throughput
SELECT
  count(*) as points_written,
  max(timestamp) - min(timestamp) as time_range
FROM your_measurement
WHERE timestamp > now() - INTERVAL '1 minute';
```

### Validate configuration

Verify your tuning changes:

```bash
# Check effective configuration
influxdb3 serve --help-all | grep -E "num-io-threads|num-datafusion-threads"

# Monitor memory usage
free -h
watch -n 1 "free -h"

# Check IO wait
iostat -x 1
```

## Common performance issues

### High write latency

**Symptoms:**
- Increasing write response times
- Timeouts from write clients
- Points dropped or rejected

**Solutions:**
{{% show-in "core" %}}1. Remove any `--num-io-threads` setting that's lower than the number of cores
2. Reduce batch sizes in writers
3. Increase WAL flush frequency
4. Check disk IO performance{{% /show-in %}}
{{% show-in "enterprise" %}}1. Increase IO threads: `--num-io-threads=16`
2. Reduce batch sizes in writers
3. Increase WAL flush frequency
4. Check disk IO performance{{% /show-in %}}

### Slow query performance

**Symptoms:**
- Long query execution times
- High memory usage during queries
- Query timeouts

**Solutions:**
{{% show-in "core" %}}1. Increase execution memory pool: `--exec-mem-pool-size=90%`
2. Enable data file caching: `--file-cache-size=4GB`
3. Optimize query patterns (smaller time ranges, fewer fields){{% /show-in %}}
{{% show-in "enterprise" %}}1. Increase DataFusion threads: `--num-datafusion-threads=30`
2. Increase execution memory pool: `--exec-mem-pool-size=90%`
3. Enable data file caching: `--file-cache-size=4GB`
4. Optimize query patterns (smaller time ranges, fewer fields){{% /show-in %}}

### Memory pressure

**Symptoms:**
- Out of memory errors
- Frequent garbage collection
- System swapping

**Solutions:**
1. Reduce execution memory pool: `--exec-mem-pool-size=60%`
2. Lower snapshot threshold: `--force-snapshot-mem-size=70%`
3. Decrease cache sizes
4. Add more RAM or reduce workload

### CPU bottlenecks

**Symptoms:**
- 100% CPU utilization
- Uneven thread pool usage
- Performance plateaus

**Solutions:**
1. Rebalance thread allocation based on workload
2. Add more CPU cores
3. Optimize client batching
4. {{% show-in "enterprise" %}}Distribute workload across specialized nodes{{% /show-in %}}