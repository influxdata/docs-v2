---
title: Configure specialized cluster nodes
seotitle: Configure InfluxDB 3 Enterprise cluster nodes for optimal performance
description: >
  Learn how to configure specialized nodes in your InfluxDB 3 Enterprise cluster
  for ingest, query, compaction, and processing workloads with optimal thread allocation.
menu:
  influxdb3_enterprise:
    parent: Administer InfluxDB
    name: Configure specialized cluster nodes
weight: 100
related:
  - /influxdb3/enterprise/admin/node-lifecycle/
  - /influxdb3/enterprise/admin/performance-tuning/
  - /influxdb3/enterprise/reference/internals/runtime-architecture/
  - /influxdb3/enterprise/reference/config-options/
  - /influxdb3/enterprise/admin/query-system-data/
influxdb3/enterprise/tags: [clustering, performance, tuning, ingest, threads]
prepend: |
  > [!Note]
  > Thread allocation on this page applies to the Parquet storage engine.
  > If your cluster runs the upgraded storage engine (the default for new
  > clusters in InfluxDB 3 Enterprise 3.11+), see the
  > [storage engine configuration reference](/influxdb3/enterprise/reference/storage-engine-config-options/)
  > instead.
---

Optimize performance for specific workloads in your {{% product-name %}} cluster
by configuring specialized nodes in distributed deployments.
Assign specific modes and thread allocations to nodes to maximize
cluster efficiency.

## Specialize nodes for specific workloads

In an {{% product-name %}} cluster, you can dedicate nodes to specific tasks:

- **Ingest nodes**: Optimized for high-throughput data ingestion
- **Query nodes**: Maximized for complex analytical queries
- **Compactor nodes**: Dedicated to data compaction and optimization
- **Process nodes**: Run Processing Engine plugins.
  We recommend a standalone process node.
  See [Configure a standalone process node](/influxdb3/enterprise/admin/processing-engine/standalone-process-node/).

> [!Note]
> #### Single-node deployments don't use specialized nodes
>
> A single-node deployment runs every mode on one node with `--mode=all`, the default.
> To set up a single node, see [Set up {{% product-name %}}](/influxdb3/enterprise/get-started/setup/).
> To grow a single node into a cluster, see [From single-node to specialized cluster](#from-single-node-to-specialized-cluster).

## Configure node modes

Pass the `--mode` parameter when starting the node to specify its capabilities:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
# Single mode
influxdb3 serve --cluster-id CLUSTER_ID --node-id NODE_ID --mode=ingest

# Multiple modes
influxdb3 serve --cluster-id CLUSTER_ID --node-id NODE_ID --mode=ingest,query

# All modes (default, for single-node Enterprise only)
influxdb3 serve --cluster-id CLUSTER_ID --node-id NODE_ID --mode=all
```

Replace the following in the examples on this page:

- {{% code-placeholder-key %}}`CLUSTER_ID`{{% /code-placeholder-key %}}: the ID of your cluster
- {{% code-placeholder-key %}}`NODE_ID`{{% /code-placeholder-key %}}: your server's node ID

Available modes:

- `all`: All capabilities enabled (single-node Enterprise deployments only)
- `ingest`: Data ingestion and line protocol parsing
- `query`: Query execution and data retrieval
- `compact`: Background compaction and optimization
- `process`: Runs Processing Engine plugins in response to triggers.
  Requires [`--plugin-dir`](/influxdb3/enterprise/reference/config-options/#plugin-dir).
  In a cluster, we recommend a [standalone process node](#standalone-process-node-recommended).
  Start it with `--mode=process` and `--plugin-dir`.
  Setting `--plugin-dir` enables `process` mode on any node, even if `--mode` doesn't list `process`.
  Don't set `--plugin-dir` on nodes that shouldn't run plugins.

> [!Note]
> #### Nodes without query mode refuse data queries (Parquet engine)
>
> A node that doesn't run `query` mode returns `405 Method Not Allowed` for data queries.
> System table queries still work.
> The upgraded storage engine already behaves this way.

> [!Warning]
> #### Don't use all mode in a multi-node cluster
>
> Use `all` mode for **single-node** Enterprise deployments only.
> Some cluster features such as replication and catalog refresh aren't designed to work with `all`-mode nodes.
> In a multi-node cluster, use explicit modes (`ingest`, `query`, `compact`, `process`).
> With the Parquet engine, assign `compact` to exactly one node.
> With the upgraded storage engine, one compact node at a time holds the compactor lease, and with [distributed compaction](/influxdb3/enterprise/admin/distributed-compaction/) the other compact nodes can run compaction jobs.

## Allocate threads by node type

> [!Important]
> With the [upgraded storage engine](/influxdb3/enterprise/reference/internals/storage-engine/)
> (the default for new clusters starting on 3.11+), leave both thread options
> unset: the IO and DataFusion runtimes each default to the licensed core count.
> The thread allocation guidance in this section applies only to the Parquet
> storage engine.
> See the [storage engine configuration reference](/influxdb3/enterprise/reference/storage-engine-config-options/).

### Critical concept: Thread pools

Every node has two thread pools that must be properly configured:

1. **IO threads**: Parse line protocol, handle HTTP requests
2. **DataFusion threads**: Execute queries, create data snapshots (convert [WAL data](/influxdb3/enterprise/reference/internals/durability/#write-ahead-log-wal-persistence) to Parquet files), perform compaction

> [!Note]
> Even specialized nodes need both thread types. Ingest nodes use DataFusion threads
> for creating data snapshots that convert [WAL data](/influxdb3/enterprise/reference/internals/durability/#write-ahead-log-wal-persistence) to Parquet files, and query nodes use IO threads for handling requests.

## Configure ingest nodes

Ingest nodes handle high-volume data writes and require significant IO thread allocation
for line protocol parsing.

### Example medium ingester (32 cores)

```bash
influxdb3 \
  --num-io-threads=12 \
  serve \
  --num-cores=32 \
  --num-datafusion-threads=20 \
  --exec-mem-pool-size=60% \
  --mode=ingest \
  --node-id=ingester-01
```

**Configuration rationale:**

- **12 IO threads**: Handle multiple concurrent writers (Telegraf agents, applications)
- **20 DataFusion threads**: Required for data snapshot operations that convert buffered writes to Parquet files
- **60% memory pool**: Balance between write buffers and data snapshot operations

### Monitor ingest performance

Key metrics for ingest nodes:

```bash
# Monitor IO thread utilization
top -H -p $(pgrep influxdb3) | grep io_worker

# Check write request counts by endpoint
curl -s http://localhost:8181/metrics | grep 'http_requests_total.*write'

# Check overall HTTP request metrics
curl -s http://localhost:8181/metrics | grep 'http_requests_total'

# Monitor WAL size
du -sh /path/to/data/wal/
```

> [!Important]
>
> #### Scale IO threads with concurrent writers
>
> If you see only 2 CPU cores at 100% on a large ingester, increase
> `--num-io-threads`.
> Each concurrent writer can utilize approximately one IO thread.

## Configure query nodes

Query nodes execute complex analytical queries and need maximum DataFusion threads.

### Analytical query node (64 cores)

<!-- DEV-ONLY FLAGS: DO NOT DOCUMENT --datafusion-runtime-type IN PRODUCTION DOCS
     This flag will be removed in future versions.
     Only multi-thread mode should be used (which is the default).
     The current-thread option is deprecated and will be removed.
     Future editors: Keep this commented out or remove the flag entirely. -->

```bash
influxdb3 \
  --num-io-threads=4 \
  serve \
  --num-cores=64 \
  --num-datafusion-threads=60 \
  --exec-mem-pool-size=90% \
  --file-cache-size=8GB \
  --mode=query \
  --node-id=query-01 \
  --cluster-id=prod-cluster
```

**Configuration rationale:**

- **4 IO threads**: Minimal, just for HTTP request handling
- **60 DataFusion threads**: Maximum parallelism for query execution
- **90% memory pool**: Maximize memory for complex aggregations
- **8&nbsp;GB Parquet cache**: Keep frequently accessed data in memory

### Real-time query node (32 cores)

```bash
influxdb3 \
  --num-io-threads=6 \
  serve \
  --num-cores=32 \
  --num-datafusion-threads=26 \
  --exec-mem-pool-size=80% \
  --file-cache-size=4GB \
  --mode=query \
  --node-id=query-02
```

### Optimize query settings

You can configure `datafusion` properties for additional tuning of query nodes:

```bash { placeholders="CLUSTER_ID|NODE_ID" }
influxdb3 serve \
  --cluster-id CLUSTER_ID --node-id NODE_ID \
  --datafusion-config "datafusion.execution.batch_size:16384,datafusion.execution.target_partitions:60" \
  --mode=query
```

## Configure compactor nodes

Compactor nodes optimize stored data through background compaction processes.

> [!Warning]
> Only **one** compactor node can run per cluster.
> Multiple compactors writing compacted data to the same location will cause data corruption.
> Any node mode that includes compaction (`compact` or `all`) counts toward this limit.

### Dedicated compactor (32 cores)

> [!Important]
> This example applies only to the Parquet storage engine.
> On the [upgraded storage engine](/influxdb3/enterprise/reference/internals/storage-engine/)
> (the default for new clusters starting on 3.11+), leave both thread options unset.
> A compactor configured with these thread counts falls behind on the
> upgraded storage engine.
> See [Dedicated compactor on the upgraded storage engine](#dedicated-compactor-on-the-upgraded-storage-engine).

```bash
influxdb3 \
  --num-io-threads=2 \
  serve \
  --num-cores=32 \
  --num-datafusion-threads=30 \
  --compaction-gen2-duration=24h \
  --compaction-check-interval=5m \
  --mode=compact \
  --node-id=compactor-01 \
  --cluster-id=prod-cluster

# Note: --compaction-row-limit option is not yet released in v3.5.0
# Uncomment when available in a future release:
# --compaction-row-limit=2000000 \
```

**Configuration rationale (Parquet storage engine):**

- **2 IO threads**: Minimal
- **30 DataFusion threads**: Maximum threads for sort/merge operations
- **24h gen2 duration**: Time-based compaction strategy

### Dedicated compactor on the upgraded storage engine

On the upgraded storage engine, leave both thread options unset on compact nodes.
The IO and DataFusion runtimes each default to the licensed core count:

```bash
influxdb3 serve \
  --mode=compact \
  --node-id=compactor-01 \
  --cluster-id=prod-cluster
```

If a thread option must stay set, set both `--num-io-threads` and
`--num-datafusion-threads` to the node's licensed core count, which equals the
default.
Lower values can leave the compactor using fewer cores than the node is
licensed for.
If your cluster was upgraded from the Parquet engine, check that thread options
from your Parquet configuration haven't carried over.
See [Reset thread counts before you upgrade](/influxdb3/enterprise/reference/internals/storage-engine/#reset-thread-counts-before-you-upgrade).

For other compactor options, see
[Storage engine configuration](/influxdb3/enterprise/reference/storage-engine-config-options/#compactor).

### Tune compaction parameters

You can adjust compaction strategies to balance performance and resource usage:

```bash
# Configure compaction strategy
--compaction-multipliers=4,8,16 \
--compaction-max-num-files-per-plan=100
```

### Distributed compaction

On the upgraded storage engine, you can spread compaction work across every compact node in the cluster instead of running it only on the lease holder.
For setup and tuning guidance, see [Distributed compaction](/influxdb3/enterprise/admin/distributed-compaction/).

## Configure a process node

A _process node_ is a node that runs the Processing Engine (`process` mode).
It runs plugins in response to triggers.
You can run the Processing Engine in one of two architectures:

| Architecture                                                        | Process node `--mode`                              | Recommendation      |
| :------------------------------------------------------------------ | :------------------------------------------------- | :------------------ |
| [Standalone process node](#standalone-process-node-recommended)     | `process`                                          | **Recommended**     |
| [Mixed process node](#mixed-process-node-not-recommended)           | `process` and one or more of `ingest`, `query`, `compact` | Not recommended |

> [!Important]
> #### Use a standalone process node
>
> We recommend a standalone process node for every cluster.
> A standalone process node runs only the Processing Engine, so plugins don't compete with ingest, query, or compaction for CPU and memory.
> You can also restart the process node, or limit its resources, without affecting the other nodes.

- [Requirements for every process node](#requirements-for-every-process-node)
- [Standalone process node (recommended)](#standalone-process-node-recommended)
- [Mixed process node (not recommended)](#mixed-process-node-not-recommended)

### Requirements for every process node

The following rules apply to every architecture:

- **Set `--plugin-dir` on the process node**:
  `--mode` with `process` and no [`--plugin-dir`](/influxdb3/enterprise/reference/config-options/#plugin-dir) fails at startup.
  Put your plugin files in that directory.
- **Don't set `--plugin-dir` on other nodes**:
  Setting `--plugin-dir` or `INFLUXDB3_PLUGIN_DIR` adds `process` mode to a node, regardless of its `--mode` setting.
  The official Docker image sets `INFLUXDB3_PLUGIN_DIR=/plugins`; on containers that shouldn't run the Processing Engine, unset it with `-e INFLUXDB3_UNSET_VARS=INFLUXDB3_PLUGIN_DIR`.
- **Don't use `all` mode**: In a cluster, list the process node's modes explicitly.
- **Set `--internode-bind-addr` on the nodes that plugins reach**:
  A plugin's `influxdb3_local.query()` call runs on a node with `query` mode.
  Its `influxdb3_local.write()` calls and log messages go to a node with `ingest` mode.
  If the process node doesn't run one of those modes itself, it reaches another node over the internode protocol, and every node with that mode needs `--internode-bind-addr`.
  If a node binds to a wildcard address such as `0.0.0.0`, set [`--conn-info`](/influxdb3/enterprise/reference/config-options/#conn-info) to an address that the process node can reach.
- **Create triggers on the process node**:
  In 3.12, also set `--node-spec nodes:<process-node-id>` on every trigger.
  In 3.13 and later, `--node-spec` has no effect.
- **Follow the instructions for your version to use more than one node**:
  - **3.13 and later**: [Create a multi-node PE cluster](/influxdb3/enterprise/admin/processing-engine/scheduler-worker-nodes/)
  - **3.12**: [Run multiple process nodes](/influxdb3/enterprise/admin/processing-engine/multiple-process-nodes/)
- **Send Processing Engine requests to the process node**:
  Send trigger creation, package installation, and request trigger calls (`/api/v3/engine/<path>`) to the process node.
  Other nodes return `405 Current node mode does not use the processing engine`.

### Standalone process node (recommended)

A standalone process node runs only in `process` mode.
It doesn't store writes or answer data queries.
We recommend this architecture for clusters.

- Start the process node with `--mode=process` and `--plugin-dir`.
- Start every ingest node and every query node with `--internode-bind-addr`.
- Use {{% product-name %}} 3.12.0 or later. On earlier versions, WAL triggers on a standalone process node never run.

```bash
influxdb3 serve \
  --plugin-dir=/path/to/plugins \
  --mode=process \
  --node-id=process0 \
  --cluster-id=prod-cluster
```

For the complete setup, see [Configure a standalone process node](/influxdb3/enterprise/admin/processing-engine/standalone-process-node/).

### Mixed process node (not recommended)

A mixed process node runs `process` mode together with one or more of `ingest`, `query`, or `compact`.

> [!Warning]
> #### Use a standalone process node instead
>
> On a mixed process node, plugins compete with ingest, query, or compaction for CPU and memory.
> Restarting the node interrupts all of these workloads.
> We recommend a standalone process node unless you can't add a node to the cluster.
> See [Standalone process node](#standalone-process-node-recommended).

If you run a mixed process node, follow the [requirements for every process node](#requirements-for-every-process-node), and:

1. Add `process` to the node's `--mode` list and set `--plugin-dir`.
2. If the node doesn't run `query`, restart every query node with `--internode-bind-addr`.
3. If the node doesn't run `ingest`, restart every ingest node with `--internode-bind-addr`.
4. Create each trigger on the mixed process node.
   In 3.12, also set `--node-spec nodes:PROCESS_NODE_ID`.
   Replace `PROCESS_NODE_ID` with the mixed process node's ID.

For an example of writing plugin results to ingest nodes over HTTP, see the reference architecture's [`plugins/_writeback.py` helper](https://github.com/influxdata/influxdb3-ref-network-telemetry/blob/main/plugins/_writeback.py).

## Multi-mode configurations

Some deployments benefit from nodes handling multiple responsibilities.

### Ingest + Query node (48 cores)

```bash
influxdb3 \
  --num-io-threads=12 \
  serve \
  --num-cores=48 \
  --num-datafusion-threads=36 \
  --exec-mem-pool-size=75% \
  --mode=ingest,query \
  --node-id=hybrid-01
```

### Query + Compact node (32 cores)

```bash
influxdb3 \
  --num-io-threads=4 \
  serve \
  --num-cores=32 \
  --num-datafusion-threads=28 \
  --mode=query,compact \
  --node-id=qc-01
```

## Cluster architecture examples

### Small cluster (3 nodes)

> [!Note]
> Only one node per cluster can run compaction.
> In this example, Node 1 handles ingest, query, and compaction while Nodes 2–3 handle ingest and query only.

```yaml
# Node 1: Ingest, query, and compactor
mode: ingest,query,compact
cores: 32
io_threads: 8
datafusion_threads: 24
---
# Node 2: Ingest and query (no compaction)
mode: ingest,query
cores: 32
io_threads: 8
datafusion_threads: 24
---
# Node 3: Ingest and query (no compaction)
mode: ingest,query
cores: 32
io_threads: 8
datafusion_threads: 24
```

### Medium cluster (6 nodes)

```yaml
# Nodes 1-2: Ingesters
mode: ingest
cores: 48
io_threads: 16
datafusion_threads: 32
---
# Nodes 3-4: Query nodes
mode: query
cores: 48
io_threads: 4
datafusion_threads: 44
---
# Node 5: Compactor (only one compactor per cluster)
mode: compact
cores: 32
io_threads: 4
datafusion_threads: 28
---
# Node 6: Process node
mode: process
cores: 32
io_threads: 4
datafusion_threads: 28
```

### Large cluster (10+ nodes)

```yaml
# Nodes 1-4: High-throughput ingesters
mode: ingest
cores: 96
io_threads: 20
datafusion_threads: 76
---
# Nodes 5-8: Query nodes
mode: query
cores: 64
io_threads: 4
datafusion_threads: 60
---
# Node 9: Dedicated compactor (only one compactor per cluster)
mode: compact
cores: 32
io_threads: 2
datafusion_threads: 30
---
# Node 10: Process node
mode: process
cores: 32
io_threads: 6
datafusion_threads: 26
```

## Scale your cluster

### Vertical scaling limitations

{{< product-name >}} uses a shared-nothing architecture where ingest nodes handle all writes. To maximize ingest performance:

- **Scale IO threads with concurrent writers**: Each concurrent writer can utilize approximately one IO thread for line protocol parsing
- **Use high-core machines**: Line protocol parsing is CPU-intensive and benefits from more cores
- **Deploy multiple ingest nodes**: Run several ingest nodes behind a load balancer to distribute write load
- **Optimize batch sizes**: Configure clients to send larger batches to reduce per-request overhead

### Scale queries horizontally

Query nodes can scale horizontally since they all access the same object store:

```bash
# Add query nodes as needed
for i in {1..10}; do
  influxdb3 \
    --num-io-threads=4 \
    serve \
    --num-cores=32 \
    --num-datafusion-threads=28 \
    --mode=query \
    --node-id=query-$i &
done
```

## Monitor performance

### Node-specific metrics

Monitor specialized nodes differently based on their role:

#### Ingest nodes

```sql
-- Monitor write activity through parquet file creation
SELECT
  table_name,
  count(*) as files_created,
  sum(row_count) as total_rows,
  sum(size_bytes) as total_bytes
FROM system.parquet_files
WHERE max_time > extract(epoch from now() - INTERVAL '5 minutes') * 1000000000
GROUP BY table_name;
```

> [!Note]
> On the legacy Parquet storage engine, `system.parquet_files` lists only Gen1
> files, including compacted Gen1 files that haven't been cleaned up.
> It doesn't list compacted generations.
> For more information, see [Gen1 file cleanup](/influxdb3/enterprise/admin/gen1-file-cleanup/).

#### Query nodes

```sql
-- Monitor query performance
SELECT
  count(*) as query_count,
  avg(execute_duration) as avg_execute_time,
  max(max_memory) as max_memory_bytes
FROM system.queries
WHERE issue_time > now() - INTERVAL '5 minutes'
  AND success = true;
```

#### Compactor nodes

```sql
-- Monitor compaction progress
SELECT
  event_type,
  event_status,
  count(*) as event_count,
  avg(event_duration) as avg_duration
FROM system.compaction_events
WHERE event_time > now() - INTERVAL '1 hour'
GROUP BY event_type, event_status
ORDER BY event_count DESC;
```

### Monitor cluster-wide metrics

```bash
# Check node health via HTTP endpoints
for node in ingester-01:8181 query-01:8181 compactor-01:8181; do
  echo "Node: $node"
  curl -s "http://$node/health"
done

# Monitor metrics from each node
for node in ingester-01:8181 query-01:8181 compactor-01:8181; do
  echo "=== Metrics from $node ==="
  curl -s "http://$node/metrics" | grep -E "(cpu_usage|memory_usage|http_requests_total)"
done

# Query system tables for cluster-wide monitoring
curl -X POST "http://query-01:8181/api/v3/query_sql" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "q": "SELECT * FROM system.queries WHERE issue_time > now() - INTERVAL '\''5 minutes'\'' ORDER BY issue_time DESC LIMIT 10",
    "db": "sensors"
  }'
```

> [!Tip]
>
> ### Extend monitoring with plugins
>
> Enhance your cluster monitoring capabilities using the InfluxDB 3 processing engine. The [InfluxDB 3 plugins library](https://github.com/influxdata/influxdb3_plugins) includes several monitoring and alerting plugins:
>
> - **System metrics collection**: Collect CPU, memory, disk, and network statistics
> - **Threshold monitoring**: Monitor metrics with configurable thresholds and alerting
> - **Multi-channel notifications**: Send alerts via Slack, Discord, SMS, WhatsApp, and webhooks
> - **Anomaly detection**: Identify unusual patterns in your data
> - **Deadman checks**: Detect missing data streams
>
> For complete plugin documentation and setup instructions, see [Process data in InfluxDB 3 Enterprise](/influxdb3/enterprise/get-started/process/).

### Monitor and respond to performance issues

Use the [monitoring queries](#monitor-cluster-wide-metrics) to identify the following patterns and their solutions:

#### High CPU with low throughput (Ingest nodes)

**Detection query:**

```sql
-- Check for high failed query rate indicating parsing issues
SELECT
  count(*) as total_queries,
  sum(CASE WHEN success = true THEN 1 ELSE 0 END) as successful_queries,
  sum(CASE WHEN success = false THEN 1 ELSE 0 END) as failed_queries
FROM system.queries
WHERE issue_time > now() - INTERVAL '5 minutes';
```

**Symptoms:**

- Only 2 CPU cores at 100% on large machines
- High write latency despite available resources
- Failed queries due to parsing timeouts

**Solution:** Increase IO threads (see [Ingest node issues](#ingest-node-issues))

#### Memory pressure alerts (Query nodes)

**Detection query:**

```sql
-- Monitor queries with high memory usage or failures
SELECT
  avg(max_memory) as avg_memory_bytes,
  max(max_memory) as peak_memory_bytes,
  sum(CASE WHEN success = false THEN 1 ELSE 0 END) as failed_queries
FROM system.queries
WHERE issue_time > now() - INTERVAL '5 minutes'
  AND query_type = 'sql';
```

**Symptoms:**

- Queries failing with out-of-memory errors
- High memory usage approaching pool limits
- Slow query execution times

**Solution:** Increase memory pool or optimize queries (see [Query node issues](#query-node-issues))

#### Compaction falling behind (Compactor nodes)

**Detection query:**

```sql
-- Check compaction event frequency and success rate
SELECT
  event_type,
  count(*) as event_count,
  sum(CASE WHEN event_status = 'success' THEN 1 ELSE 0 END) as successful_events
FROM system.compaction_events
WHERE event_time > now() - INTERVAL '1 hour'
GROUP BY event_type;
```

**Symptoms:**

- Decreasing compaction event frequency
- Growing number of small Parquet files
- Increasing query times due to file fragmentation

**Solution:** For nodes using the Parquet-backed storage engine, increase DataFusion threads on your single compactor node (see [Compactor node issues](#compactor-node-issues)).

On the upgraded storage engine, check that neither thread option is set below the compact node's licensed core count (see [Compactor node issues](#compactor-node-issues)), and refer to the [storage engine configuration reference](/influxdb3/enterprise/reference/storage-engine-config-options/) for other tuning guidance.

## Troubleshoot node configurations

### Ingest node issues

**Problem**: Low throughput despite available CPU

```bash
# Check: Are only 2 cores busy?
top -H -p $(pgrep influxdb3)

# Solution: Increase IO threads
--num-io-threads=16
```

**Problem**: Data snapshot creation affecting ingest

```bash
# Check: DataFusion threads at 100% during data snapshots to Parquet
# Solution: Reserve more DataFusion threads for snapshot operations
--num-datafusion-threads=40
```

### Query node issues

**Problem**: Slow queries despite resources

```bash
# Check: Memory pressure
free -h

# Solution: Increase memory pool
--exec-mem-pool-size=90%
```

**Problem**: Poor cache hit rates

```bash
# Solution: Increase Parquet cache
--file-cache-size=10GB
```

### Compactor node issues

**Problem**: Compaction falling behind

On the upgraded storage engine, if the compactor falls behind while CPU
utilization on the compact node stays low, check whether either thread option
is set below the licensed core count:

```bash
# Check: Are only 1-2 cores busy on the compact node?
top -H -p $(pgrep influxdb3)

# Solution: Remove both thread settings so they default to the licensed core
# count, or set both to the licensed core count (for example, on a 4-core node)
--num-io-threads=4
--num-datafusion-threads=4
```

On Parquet-engine clusters, compaction runs on DataFusion threads:

```bash
# Check: Compaction queue length
# Solution: Increase threads on the single compactor node (only one compactor is allowed per cluster)
--num-datafusion-threads=30
```

## Best practices

1. **Start with monitoring**: Understand bottlenecks before specializing nodes
2. **Test mode combinations**: Some workloads benefit from multi-mode nodes
3. **Plan for failure**: Ensure redundancy in critical node types
4. **Document your topology**: Keep clear records of node configurations
5. **Regular rebalancing**: Adjust thread allocation as workloads evolve
6. **Capacity planning**: Monitor trends and scale proactively

## Migrate to specialized nodes

### From single-node to specialized cluster

> [!Note]
> `all` mode is only for single-node Enterprise deployments.

When scaling a single `all` node cluster to a multi-node cluster:

- Replace the `all` node with nodes that have explicit, specialized modes
- Assign `compact` mode to exactly one node that uses the same node-id as the `all` node being replaced

```bash
# Phase 1: Single-node deployment
influxdb3 serve \
  --node-id=node0 \
  --cluster-id=my-cluster \
  --mode=all \
  --num-io-threads=8

# Phase 2: Scale to multi-node cluster
# Stop the all-mode node and start specialized nodes.
# The compact node MUST use the same --node-id as the replaced all-mode node.

# Compact node: reuses the same node-id as the replaced all-mode node
influxdb3 serve \
  --node-id=node0 \
  --cluster-id=my-cluster \
  --mode=compact

# Ingest and query node
influxdb3 serve \
  --node-id=node1 \
  --cluster-id=my-cluster \
  --mode=ingest,query \
  --num-io-threads=8

# Phase 3: Full specialization (optional)
# Dedicated ingest node
influxdb3 serve \
  --node-id=node1 \
  --cluster-id=my-cluster \
  --mode=ingest \
  --num-io-threads=16

# Dedicated query node
influxdb3 serve \
  --node-id=node2 \
  --cluster-id=my-cluster \
  --mode=query \
  --num-io-threads=4
```

## Manage configurations

<!--
### Use configuration files

Create node-specific configuration files:

```toml
# ingester.toml
node-id = "ingester-01"
cluster-id = "prod"
mode = "ingest"
num-cores = 96
num-io-threads = 20
num-datafusion-threads = 76

# query.toml
node-id = "query-01"
cluster-id = "prod"
mode = "query"
num-cores = 64
num-io-threads = 4
num-datafusion-threads = 60
```

Launch with configuration:
```bash
influxdb3 serve --config ingester.toml
```
-->

### Configure using environment variables

```bash
# Set environment variables for node type
export INFLUXDB3_MODE=ingest
export INFLUXDB3_NUM_IO_THREADS=20
export INFLUXDB3_NUM_DATAFUSION_THREADS=76

influxdb3 serve --node-id=$HOSTNAME --cluster-id=prod
```
