---
title: Recover a crashed node
seotitle: Recover a crashed or ungracefully stopped InfluxDB 3 Enterprise node
description: >
  Safely recover an InfluxDB 3 Enterprise node that crashed or was stopped
  without a graceful `stop node`: restart it with the same node ID, let it
  drain its write-ahead log (WAL), stop it gracefully, and then remove it.
menu:
  influxdb3_enterprise:
    parent: Administer InfluxDB
    name: Recover a crashed node
weight: 121
related:
  - /influxdb3/enterprise/admin/node-lifecycle/
  - /influxdb3/enterprise/reference/cli/influxdb3/stop/node/
  - /influxdb3/enterprise/reference/cli/influxdb3/remove/node/
  - /influxdb3/enterprise/reference/cli/influxdb3/show/nodes/
influxdb3/enterprise/tags: [clustering, nodes, recovery, wal]
---

Use this procedure to recover a node that stopped **ungracefully** — for
example, the process crashed, was killed (`kill -9`), or its container was
force-stopped.
It also applies to a node wedged in the `stopping` state.

> [!Note]
> This procedure applies to both the Parquet engine and the upgraded storage
> engine (the default for new clusters in {{< product-name >}} 3.11+).

## Why ungraceful stops put writes at risk

A node stores recently acknowledged writes in its write-ahead log (WAL) until it
captures them in a snapshot.
These buffered writes are the node's [_WAL tail_](/influxdb3/enterprise/reference/internals/durability/#wal-tail).
Run the [`influxdb3 stop node`](/influxdb3/enterprise/reference/cli/influxdb3/stop/node/)
command against a running node to save the WAL tail before the node reports a
`stopped` state.

A node that dies without a graceful stop skips that drain:

- Running `stop node` against the dead process cannot drain anything.
- [Removing the node](/influxdb3/enterprise/reference/cli/influxdb3/remove/node/)
  purges its object-store file paths, permanently deleting any acknowledged
  writes not covered by its last snapshot.
- Sending the process a bare `SIGTERM` (without calling `stop node`) does not
  force a WAL snapshot on the upgraded storage engine, so a plain process
  shutdown can also leave a
  [WAL tail](/influxdb3/enterprise/reference/internals/durability/#wal-tail)
  behind.

On clusters that have fully adopted the upgraded storage engine,
`remove node` refuses (HTTP 409) to remove a `stopped`
node that still has a
[WAL tail](/influxdb3/enterprise/reference/internals/durability/#wal-tail)
unless you pass `--force-finalize`.
Parquet clusters and clusters still mid-upgrade do **not** have this safeguard.
On those clusters, completing this recovery procedure before removal is the only
protection against losing the tail.

To determine which engine your cluster runs, start with how it was created:
new clusters on {{< product-name >}} 3.11+ default to the upgraded storage
engine, and clusters that started on 3.10 or earlier keep the Parquet engine
until you restart them with `--upgrade-pacha-tree`.
If you started a storage engine upgrade, confirm it finished—query
`system.upgrade_parquet_node` and check that every node reports `completed`.
See [Query system data](/influxdb3/enterprise/admin/query-system-data/#query-storage-engine-tables).

For more information about the upgraded storage engine, see
[Storage engine](/influxdb3/enterprise/reference/internals/storage-engine/).

## Recover the node

1. **Restart a server process with the same `--node-id`** (environment
   variable: `INFLUXDB3_NODE_ID`) and the same object store configuration.
   This is functionally the same as restarting the original node: on startup, WAL recovery replays the WAL files that were not drained, so the
   acknowledged writes are safe again.

   <!--pytest.mark.skip-->

   ```bash { placeholders="NODE_ID|CLUSTER_ID" }
   # Include your other server options, such as object store settings.
   influxdb3 serve \
     --node-id NODE_ID \
     --cluster-id CLUSTER_ID
   ```

   Replace the following in the examples on this page:

   - {{% code-placeholder-key %}}`CLUSTER_ID`{{% /code-placeholder-key %}}: the ID of your cluster
   - {{% code-placeholder-key %}}`NODE_ID`{{% /code-placeholder-key %}}: your server's node ID

2. **Stop the node gracefully** and wait for it to reach `stopped`.
   This drains the
   [WAL tail](/influxdb3/enterprise/reference/internals/durability/#wal-tail).
   How the node drains it depends on the storage engine:
   on the Parquet engine, the node persists the buffered writes to Parquet
   files; on the upgraded storage engine, it captures them in a WAL snapshot.

   <!-- VERIFY (eng/product review): Naming of the per-engine drain step.
        See the matching comment in the shared `stop node` CLI page -- both
        spots must stay in sync. "Parquet: WAL flush" was changed to
        persisting to Parquet files here on the reading that WAL flush is the
        constant --wal-flush-interval operation, not the step a graceful stop
        forces. -->

   <!--pytest.mark.skip-->

   ```bash { placeholders="NODE_ID" }
   influxdb3 stop node --node-id NODE_ID
   ```

   The command waits (up to `--timeout`, default `5m`) for the node to
   confirm the stop.

3. **Remove the node** if you intend to permanently remove it from the
   cluster.
   If you are recovering the node to keep using it, skip this step—after a
   graceful stop, you can start it again at any time.

   <!--pytest.mark.skip-->

   ```bash { placeholders="NODE_ID" }
   influxdb3 remove node --node-id NODE_ID
   ```

## If the node can't read a WAL file

On the upgraded storage engine in v3.12.4 and later (and v3.11.11 and later in
3.11), a node refuses to start if it can't read a WAL file that it needs to
replay.
Skipping the file would lose the acknowledged writes in it.
The startup error names the file and the cause.
Follow the steps for the error you see.

### `WAL recovery cannot read WAL file`

The object store request failed after retries.
The named file might not exist because the node also checks for files after the
newest one.

To restart the node after an object store access failure:

1. Restore access to the object store.
2. Restart the node.

### `WAL recovery cannot parse WAL file`

The file is corrupt.

If you have a copy of the corrupt file, use it to recover the node:

1. Restore the file from the copy.
2. Restart the node.

> [!Warning]
> Moving a corrupt file out of the `pt_wal/` prefix and restarting the node
> loses the writes in that file.
> If you can't restore the file, you can move it out of the prefix and restart
> the node.
> The node starts without the file.

### Resume node recovery

After the node starts successfully, continue with step 2 of
[Recover the node](#recover-the-node).

<!-- Confirm with the page owner how to verify WAL recovery after restart
     and whether readers should resume at step 2 for each path above. -->

## If the node cannot be brought back

If the node cannot be restarted (for example, its data is
unrecoverable or the hardware is gone) and you accept the possible loss of
writes not yet captured in a snapshot, use the
[`--force-finalize` option](/influxdb3/enterprise/reference/cli/influxdb3/remove/node/#force-removal-of-a-node-that-did-not-shut-down-cleanly)
to force the removal:

<!--pytest.mark.skip-->

```bash { placeholders="NODE_ID" }
influxdb3 remove node --node-id NODE_ID --force-finalize
```

> [!Warning]
> `--force-finalize` **can lose data**: it removes the node using
> whatever snapshot exists in object storage and permanently deletes any
> acknowledged writes not covered by that snapshot.
> If the node had finished snapshotting and only failed to report a clean
> stop, nothing is lost.
> Always attempt the [recovery procedure](#recover-the-node) first.

## Verify node status

At any point, check node states with
[`influxdb3 show nodes`](/influxdb3/enterprise/reference/cli/influxdb3/show/nodes/):

<!--pytest.mark.skip-->

```bash
influxdb3 show nodes
```
