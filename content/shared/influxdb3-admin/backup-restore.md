<!-- Allow leading shortcode -->
{{% product-name %}} persists all data and metadata to object storage.
How you back up and restore that data depends on your storage engine:

{{% show-in "enterprise" %}}
- **Enterprise on the upgraded storage engine** (the default for new
  clusters, or after running the storage engine upgrade with
  `--upgrade-pacha-tree`): use the
  built-in [`influxdb3` backup and restore commands](#back-up-and-restore-with-the-influxdb3-cli)
  or [HTTP API](#back-up-and-restore-with-the-http-api).
  This is the recommended path on the upgraded engine.
- **Enterprise on the Parquet engine** (clusters that started on 3.10 or
  earlier that have not run the storage engine upgrade): use the
  [manual object-storage procedure](#manual-backup-process) to copy object storage
  files in a specific order.
{{% /show-in %}}
{{% show-in "core" %}}
{{% product-name %}} does not include built-in backup and restore commands.
Back up and restore your data with the [manual object-storage procedure](#manual-backup-process),
which copies object storage files in a specific order to ensure consistency.
{{% /show-in %}}

## Supported object storage

InfluxDB 3 supports the following object storage backends for data persistence:

- **File system** (local directory)
- **AWS S3** and S3-compatible storage ([MinIO](/influxdb3/version/object-storage/minio/))
- **Azure Blob Storage**
- **Google Cloud Storage**
 
> [!Note]
> Backup and restore procedures don't apply to memory-based [object stores](/influxdb3/version/reference/config-options/#object-store).

## File structure

{{% show-in "core" %}}

| Location                                  | Description                                                                                   |
| ----------------------------------------- | --------------------------------------------------------------------------------------------- |
| `<node_id>/`                              | Root directory for all node state                                                             |
| `<node_id>/_catalog_checkpoint`           | Legacy catalog file; present only on installations that started before 3.4                                                                 |
| `<node_id>/catalog/`                      | Catalog log files tracking catalog state changes                                              |
| `<node_id>/wal/`                          | [Write-ahead log files](/influxdb3/version/reference/internals/durability/#write-ahead-log-wal-persistence) containing written data                                                 |
| `<node_id>/snapshots/`                    | Snapshot files summarizing persisted [Parquet files](/influxdb3/version/reference/internals/durability/#parquet-storage)                                            |
| `<node_id>/dbs/<db>/<table>/<date>/`      | [Parquet files](/influxdb3/version/reference/internals/durability/#parquet-storage) organized by [database](/influxdb3/version/admin/databases/), [table](/influxdb3/version/admin/tables/), and time |
| `<node_id>/table-snapshots/<db>/<table>/` | Table snapshot files (regenerated on restart, optional for backup)                            |

{{% /show-in %}}
{{% show-in "enterprise" %}}

| Location                                  | Description                                                                                                                                                                                           |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cluster files**                         |                                                                                                                                                                                                       |
| `<cluster_id>/_catalog_checkpoint`        | Legacy catalog file; present only on installations that started before 3.4                                                                                                                                                                         |
| `<cluster_id>/catalog/`                   | Catalog log files tracking catalog state changes                                                                                                                                                      |
| `<cluster_id>/commercial_license`         | Commercial [license](/influxdb3/version/admin/license/) file (if applicable)                                                                                                                       |
| `<cluster_id>/trial_or_home_license`      | Trial or home [license](/influxdb3/version/admin/license/) file (if applicable)                                                                                                                       |
| `<cluster_id>/enterprise`                 | Enterprise configuration file                                                                                                                                                                         |
| **Node files**                            |                                                                                                                                                                                                       |
| `<node_id>/wal/`                          | [Write-ahead log files](/influxdb3/version/reference/internals/durability/#write-ahead-log-wal-persistence) containing written data                                                                   |
| `<node_id>/snapshots/`                    | Snapshot files                                                                                                                                                                                        |
| `<node_id>/dbs/<db>/<table>/<date>/`      | [Parquet files](/influxdb3/version/reference/internals/durability/#parquet-storage) organized by [database](/influxdb3/version/admin/databases/), [table](/influxdb3/version/admin/tables/), and time |
| `<node_id>/table-snapshots/<db>/<table>/` | Table snapshot files (regenerated on restart, optional for backup)                                                                                                                                    |
| **Compactor node additional files**       |                                                                                                                                                                                                       |
| `<node_id>/cs`                            | Compaction summary files                                                                                                                                                                              |
| `<node_id>/cd`                            | Compaction detail files                                                                                                                                                                               |
| `<node_id>/c`                             | Generation detail and [Parquet files](/influxdb3/version/reference/internals/durability/#parquet-storage)                                                                                             |
{{% /show-in %}}

{{% show-in "enterprise" %}}
## Back up and restore with the influxdb3 CLI

On the upgraded storage engine, {{% product-name %}} provides built-in
`influxdb3` backup and restore
commands. Before you use them, ensure the following:

- The cluster uses the upgraded storage engine (the default for new
  clusters; older clusters must first run the
  [storage engine upgrade](/influxdb3/version/reference/config-options/#upgrade-pacha-tree)).
- You run the commands against any node that acts as the **compactor**, including `mode=all`.
- You authenticate with an **admin token** or as an **admin user**.

> [!Note]
> #### Availability and node-role requirements
>
> - The backup and restore commands and endpoints are available **only when the
>   storage engine upgrade is enabled**. On the default Parquet engine, the
>   backup endpoints return `404`.
> - Backup and restore run on a node running **compaction**. Query-only nodes return
>   `503` and ingest-only nodes return `404`.

The backup and restore subcommands map to the
`/api/v3/enterprise/backup[/{name}]` and `/api/v3/enterprise/restore[/{id}]` HTTP
API endpoints. For complete command syntax and flags, see the
[`influxdb3` CLI reference](/influxdb3/version/reference/cli/influxdb3/).
For HTTP requests, see the
[HTTP API examples](#back-up-and-restore-with-the-http-api).

### Create a backup

Use `influxdb3 create backup` to create a full backup:

```bash
influxdb3 create backup --name base
```

If you omit `--name`, {{% product-name %}} generates one from a UTC timestamp.

> [!Note]
> - `create backup` **refuses to overwrite an existing backup name** unless
>   you pass `--force`.
> - **A backup only includes data already persisted to object storage**--your
>   most recent writes may still be buffered and not yet captured. See
>   [What a backup includes](#what-a-backup-includes).

#### What a backup includes

A backup captures data already persisted to object storage. Writes still
buffered in memory and not yet flushed to the
[write-ahead log (WAL)](/influxdb3/version/reference/internals/durability/#write-ahead-log-wal-persistence)
aren't included.

To minimize the window of unpersisted writes before a backup, use the default
[`no_sync=false`](/influxdb3/version/write-data/http-api/v3-write-lp/#use-no_sync-for-immediate-write-responses)
write behavior, which acknowledges writes only after WAL persistence completes.
For the full ingest and persistence path, see
[InfluxDB 3 internals: durability](/influxdb3/version/reference/internals/durability/).

In v3.12.3 and later, the compactor pauses file deletes while a backup runs,
so it doesn't delete files that the backup still has to copy.
If a backup stops without finishing, deletes resume after about 5 minutes.
A backup that can't renew its hold in object storage for 4 minutes stops and
fails with a `backup hold lapsed` error.
The `influxdb3_compactor_backup_deletes_held` metric is `1` while deletes are
paused.

### Create an incremental backup

An incremental backup captures only the data that changed since its parent
backup, which saves time and storage space compared to a full backup. Each
incremental backup names the backup it chains from with `--parent`.

`create backup` returns as soon as the backup starts, not when it finishes.
`influxdb3 status backup` reports `in_progress`, `completed`, or `failed`.
Check that a backup's status is `completed` before creating a child
incremental backup that names it as `--parent`:

```bash
# Full backup first
influxdb3 create backup --name base

# Wait for it to complete before using it as a parent
influxdb3 status backup --name base

# Then create an incremental, naming its parent
influxdb3 create backup --name inc-1 --incremental --parent base

# Wait for inc-1 to complete before chaining the next incremental off it
influxdb3 status backup --name inc-1
influxdb3 create backup --name inc-2 --incremental --parent inc-1
```

To restore an incremental backup, select the backup at the desired cutoff.
InfluxDB follows its parent chain back to the full backup automatically.

> [!Warning]
> On InfluxDB 3 Enterprise v3.11.11 and v3.12.4, an in-place incremental
> restore can report `completed` and still omit rows that were persisted in
> the selected incremental backup and awaiting compaction at the cutoff.
> Query the restored data and verify that the expected rows are present.

Deleting an incremental backup also deletes every incremental backup that
depends on it:

```bash
influxdb3 delete backup --name inc-1 --incremental
```

> [!Caution]
> Deleting an incremental backup with `--incremental` deletes it and all of
> its child incremental backups. This can remove multiple backups at once.

### Inspect and manage backups

| Command | Description |
| ------- | ----------- |
| `influxdb3 status backup` | Show the status of a backup |
| `influxdb3 show backups`  | List existing backups |
| `influxdb3 delete backup` | Delete a backup |
| `influxdb3 cancel backup` | Cancel an in-progress backup |

### Restore from a backup

Use `influxdb3 create restore` to start a restore, and the related commands to
monitor or cancel it:

```bash
influxdb3 create restore --backup base
```

To restore from an incremental backup, pass its name--the restore walks the
chain of parent backups automatically:

```bash
influxdb3 create restore --backup inc-2
```

| Command | Description |
| ------- | ----------- |
| `influxdb3 create restore`  | Start a restore from a backup |
| `influxdb3 status restore`  | Show the status of a restore |
| `influxdb3 show restores`   | List restores |
| `influxdb3 cancel restore`  | Cancel an in-progress restore |

A restore is **asynchronous** and runs **in place on the live cluster**--no
restart required. **Only one restore can run at a time across the cluster**;
concurrent restore attempts return `409`.

Restore is a **point-in-time rollback**, not an additive merge: it restores
the catalog, copies the backup's files, and writes a new checkpoint above the
existing checkpoint sequence. Rolling back also truncates the WAL down to the
backup's watermark, so a subsequent node restart doesn't replay and resurrect
the rolled-back writes.

Restore is **not a full pre-clean** of post-backup object storage output.
It removes newer transient and pre-compaction artifacts--PachaTree
snapshots, `gen0` files, PachaTree WAL files, and newer compactor
checkpoints. But already-**compacted** post-backup files (compactor run-set
files and their indexes) stay in object storage, unreferenced by the
restored catalog, pending later garbage collection rather than immediate
deletion. A restore also discards any persisted compactor delete queue newer
than the restored checkpoint, so stale cleanup work can't delete files the
restored state still references.

> [!Note]
> #### Scripting a restore
>
> `influxdb3 create restore` and `influxdb3 status restore` print
> human-readable text only--neither supports `--format json`. To script a
> restore, call the HTTP API directly: `POST /api/v3/enterprise/restore`
> returns `202` with a JSON body containing `restore_id`, which you poll with
> `GET /api/v3/enterprise/restore/{id}`.

> [!Warning]
> #### Verify pending row deletes after a restore {#row-deletes-may-persist-across-restores}
>
> Incremental backups created by InfluxDB 3 Enterprise v3.11.11 or v3.12.4
> can omit row-delete requests that were pending at the backup cutoff.
> When you restore such a backup chain into a fresh object store, rows targeted
> by those requests can reappear.
> A newer restore binary can't recover delete state missing from the backup chain.

### Disaster recovery

To recover into a new object store, copy the backup directory
`{cluster_id}/backups/{name}/` into an empty object store that uses the **same
cluster ID and node ID** as the original deployment, then restart the node(s).
For an incremental restore, copy the full backup and every incremental in the
selected backup's parent chain.
After restoring, query for rows targeted by any deletes that were pending at
the backup cutoff.

## Back up and restore with the HTTP API

Use the Enterprise HTTP API to script these operations against a compactor node.
For request parameters and response schemas, see the
[Backup and restore API reference](/influxdb3/enterprise/api/backup-and-restore/).
The [CLI requirements](#back-up-and-restore-with-the-influxdb3-cli) for the
storage engine, node role, and authentication also apply to these endpoints.
In the following examples, set `HOST_URL` to the compactor node URL and
`AUTH_TOKEN` to an admin token:

```bash
export HOST_URL="http://localhost:8181"
export AUTH_TOKEN="YOUR_ADMIN_TOKEN"
```

### Create and inspect backups with the API

Send `type: full` to create a full backup.
The request returns HTTP `202` immediately with the resolved backup name and
`in_progress` status:

```bash
curl --request POST "$HOST_URL/api/v3/enterprise/backup" \
  --header "Authorization: Bearer $AUTH_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{"type":"full","name":"base"}'
```

```json
{"backup_name":"base","status":"in_progress"}
```

Poll the backup by name until its `status` is `completed` before using it as
an incremental backup's parent. The status endpoint can return `404` before
the backup is visible.

```bash
curl --request GET "$HOST_URL/api/v3/enterprise/backup/base" \
  --header "Authorization: Bearer $AUTH_TOKEN"
```

When the full backup finishes, the response has `status: completed`:

```json
{
  "name": "base",
  "type": "full",
  "status": "completed",
  "created_at": "2026-10-03T10:00:00Z",
  "completed_at": "2026-10-03T10:02:00Z",
  "total_files": 128,
  "total_size_bytes": 524288000,
  "incrementals": []
}
```

Create an incremental backup with `type: incremental` and the completed
parent's name:

```bash
curl --request POST "$HOST_URL/api/v3/enterprise/backup" \
  --header "Authorization: Bearer $AUTH_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{"type":"incremental","name":"inc-1","parent":"base"}'
```

The `202` response acknowledges the request. The server checks the parent in
the background. If the parent is missing, the incremental backup might never
appear. Check the parent and poll `GET /api/v3/enterprise/backup/inc-1` until
the incremental backup reports `completed`.
To list all full backups and their incremental chains, request the collection:

```bash
curl --request GET "$HOST_URL/api/v3/enterprise/backup" \
  --header "Authorization: Bearer $AUTH_TOKEN"
```

### Restore and inspect restores with the API

Pass a completed full or incremental backup name to start a restore.
The request returns HTTP `202` with a `restore_id` for status checks:

```bash
curl --request POST "$HOST_URL/api/v3/enterprise/restore" \
  --header "Authorization: Bearer $AUTH_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{"backup_name":"inc-1"}'
```

```json
{"restore_id":"af664658-3b40-4909-87f1-3aaec9cba304","status":"in_progress"}
```

Set `RESTORE_ID` to the returned ID and use it to check status.
The endpoint can return `404` before the restore is visible.

```bash
curl --request GET \
  "$HOST_URL/api/v3/enterprise/restore/$RESTORE_ID" \
  --header "Authorization: Bearer $AUTH_TOKEN"
```

The status response reports the source `backup_name`, progress counts, and
`in_progress`, `completed`, or `failed` status.
For an in-place incremental restore on InfluxDB 3 Enterprise v3.11.11 or
v3.12.4, verify the restored rows even when the status is `completed`.
To request cancellation while the restore is running, send a separate
`DELETE` request. An accepted cancellation returns HTTP `204` with no body.
A completed or unknown restore returns `404`.

```bash
curl --request DELETE \
  "$HOST_URL/api/v3/enterprise/restore/$RESTORE_ID" \
  --header "Authorization: Bearer $AUTH_TOKEN"
```

To list restores, request the restore collection:

```bash
curl --request GET "$HOST_URL/api/v3/enterprise/restore" \
  --header "Authorization: Bearer $AUTH_TOKEN"
```

### Delete or cancel backups with the API

Run these examples only after you finish using the backups. Deleting the
full backup also deletes its incremental chain. To delete an incremental
backup and its descendants while keeping its parent, add
`?incremental=true`:

```bash
curl --request DELETE \
  "$HOST_URL/api/v3/enterprise/backup/inc-1?incremental=true" \
  --header "Authorization: Bearer $AUTH_TOKEN"
```

To delete the full backup and any remaining incremental backups, delete
the parent by name:

```bash
curl --request DELETE "$HOST_URL/api/v3/enterprise/backup/base" \
  --header "Authorization: Bearer $AUTH_TOKEN"
```

Both delete responses include a `deleted_incrementals` array with the names
removed by the cascade. The array excludes the backup named in the request.

To cancel a separate in-progress backup, send its name in the JSON body of
`DELETE /api/v3/enterprise/backup`:

```bash
curl --request DELETE "$HOST_URL/api/v3/enterprise/backup" \
  --header "Authorization: Bearer $AUTH_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{"name":"backup-in-progress"}'
```

{{% /show-in %}}

## Manual backup process

Use this manual object-storage procedure to back up {{% product-name %}}
{{% show-in "enterprise" %}}running on the Parquet engine—clusters
that started on 3.10 or earlier that have not run the storage engine upgrade
(`--upgrade-pacha-tree`){{% /show-in %}}.
It copies object storage files in a specific order to ensure consistency.

> [!Important]
> Copy files in the recommended order to reduce risk of creating inconsistent backups. Perform backups during downtime or minimal load periods when possible.

{{% show-in "core" %}}

**Recommended backup order:**
1. Snapshots directory
2. Database (dbs) directory
3. WAL directory
4. Catalog directory
5. Catalog checkpoint file (only on installations that started before 3.4)

{{< tabs-wrapper >}}
{{% tabs %}}
[File system](#)
[S3](#)
{{% /tabs %}}
{{% tab-content %}}
<!-- BEGIN File system backup -->

```bash { placeholders="NODE_ID" }
#!/bin/bash
NODE_ID="NODE_ID"
DATA_DIR="/path/to/data"
BACKUP_DIR="/backup/$(date +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"

# Copy in recommended order
cp -r $DATA_DIR/${NODE_ID}/snapshots "$BACKUP_DIR/"
cp -r $DATA_DIR/${NODE_ID}/dbs "$BACKUP_DIR/"
cp -r $DATA_DIR/${NODE_ID}/wal "$BACKUP_DIR/"
cp -r $DATA_DIR/${NODE_ID}/catalog "$BACKUP_DIR/"
# Present only on installations that started before 3.4
if [ -f "$DATA_DIR/${NODE_ID}/_catalog_checkpoint" ]; then
  cp "$DATA_DIR/${NODE_ID}/_catalog_checkpoint" \
    "$BACKUP_DIR/"
fi

echo "Backup completed to $BACKUP_DIR"
```

Replace {{% code-placeholder-key %}}`NODE_ID`{{% /code-placeholder-key %}} with your [node ID](/influxdb3/version/reference/config-options/#node-id).

> [!Note]
> This example works with Docker containers that use volume mounts for data persistence. Adjust the `DATA_DIR` path to match your volume mount configuration.

<!-- END File system backup -->
{{% /tab-content %}}
{{% tab-content %}}
<!-- BEGIN S3 backup -->

```bash { placeholders="NODE_ID|SOURCE_BUCKET|BACKUP_BUCKET" }
#!/bin/bash
NODE_ID="NODE_ID"
SOURCE_BUCKET="SOURCE_BUCKET"
BACKUP_BUCKET="BACKUP_BUCKET"
BACKUP_PREFIX="backup-$(date +%Y%m%d-%H%M%S)"

# Copy in recommended order
aws s3 sync s3://${SOURCE_BUCKET}/${NODE_ID}/snapshots \
  s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${NODE_ID}/snapshots/

aws s3 sync s3://${SOURCE_BUCKET}/${NODE_ID}/dbs \
  s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${NODE_ID}/dbs/

aws s3 sync s3://${SOURCE_BUCKET}/${NODE_ID}/wal \
  s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${NODE_ID}/wal/

aws s3 sync s3://${SOURCE_BUCKET}/${NODE_ID}/catalog \
  s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${NODE_ID}/catalog/

# Present only on installations that started before 3.4
aws s3 sync s3://${SOURCE_BUCKET}/${NODE_ID}/ \
  s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${NODE_ID}/ \
  --exclude "*" --include "_catalog_checkpoint"

echo "Backup completed to s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}"
```

Replace the following:
- {{% code-placeholder-key %}}`NODE_ID`{{% /code-placeholder-key %}}: your [node ID](/influxdb3/version/reference/config-options/#node-id)
- {{% code-placeholder-key %}}`SOURCE_BUCKET`{{% /code-placeholder-key %}}: your InfluxDB data bucket
- {{% code-placeholder-key %}}`BACKUP_BUCKET`{{% /code-placeholder-key %}}: your backup destination bucket

<!-- END S3 backup -->
{{% /tab-content %}}
{{< /tabs-wrapper >}}
{{% /show-in %}}

{{% show-in "enterprise" %}}

**Recommended backup order:**
1. Compactor node directories (cs, cd, c)
2. All nodes' snapshots, dbs, wal directories
3. Cluster catalog and, if present, the legacy catalog checkpoint file
4. License files

{{< tabs-wrapper >}}
{{% tabs %}}
[S3](#)
[File system](#)
{{% /tabs %}}
{{% tab-content %}}
<!-- BEGIN S3 backup -->

```bash { placeholders="CLUSTER_ID|COMPACTOR_NODE|NODE1|NODE2|NODE3|SOURCE_BUCKET|BACKUP_BUCKET" }
#!/bin/bash
CLUSTER_ID="CLUSTER_ID"
COMPACTOR_NODE="COMPACTOR_NODE"
DATA_NODES=("NODE1" "NODE2" "NODE3")
SOURCE_BUCKET="SOURCE_BUCKET"
BACKUP_BUCKET="BACKUP_BUCKET"
BACKUP_PREFIX="backup-$(date +%Y%m%d-%H%M%S)"

# 1. Backup compactor node first
echo "Backing up compactor node..."
aws s3 sync s3://${SOURCE_BUCKET}/${COMPACTOR_NODE}/cs \
  s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${COMPACTOR_NODE}/cs/

aws s3 sync s3://${SOURCE_BUCKET}/${COMPACTOR_NODE}/cd \
  s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${COMPACTOR_NODE}/cd/

aws s3 sync s3://${SOURCE_BUCKET}/${COMPACTOR_NODE}/c \
  s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${COMPACTOR_NODE}/c/

# 2. Backup all nodes (including compactor)
ALL_NODES=("${DATA_NODES[@]}" "$COMPACTOR_NODE")
for NODE_ID in "${ALL_NODES[@]}"; do
  echo "Backing up node: ${NODE_ID}"
  aws s3 sync s3://${SOURCE_BUCKET}/${NODE_ID}/snapshots \
    s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${NODE_ID}/snapshots/
  
  aws s3 sync s3://${SOURCE_BUCKET}/${NODE_ID}/dbs \
    s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${NODE_ID}/dbs/
  
  aws s3 sync s3://${SOURCE_BUCKET}/${NODE_ID}/wal \
    s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${NODE_ID}/wal/
done

# 3. Backup cluster catalog
echo "Backing up cluster catalog..."
aws s3 sync s3://${SOURCE_BUCKET}/${CLUSTER_ID}/catalog \
  s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${CLUSTER_ID}/catalog/

# Present only on installations that started before 3.4
aws s3 sync s3://${SOURCE_BUCKET}/${CLUSTER_ID}/ \
  s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${CLUSTER_ID}/ \
  --exclude "*" --include "_catalog_checkpoint"

aws s3 cp s3://${SOURCE_BUCKET}/${CLUSTER_ID}/enterprise \
  s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${CLUSTER_ID}/

# 4. Backup license files (may not exist)
aws s3 cp s3://${SOURCE_BUCKET}/${CLUSTER_ID}/commercial_license \
  s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${CLUSTER_ID}/ 2>/dev/null || true

aws s3 cp s3://${SOURCE_BUCKET}/${CLUSTER_ID}/trial_or_home_license \
  s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${CLUSTER_ID}/ 2>/dev/null || true

echo "Backup completed to s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}"
```

Replace the following:
- {{% code-placeholder-key %}}`CLUSTER_ID`{{% /code-placeholder-key %}}: your [cluster ID](/influxdb3/version/reference/config-options/#cluster-id)
- {{% code-placeholder-key %}}`COMPACTOR_NODE`{{% /code-placeholder-key %}}: your [compactor](/influxdb3/version/get-started/multi-server/#high-availability-with-a-dedicated-compactor) node ID
- {{% code-placeholder-key %}}`NODE1`, `NODE2`, `NODE3`{{% /code-placeholder-key %}}: your data [node IDs](/influxdb3/version/reference/config-options/#node-id)
- {{% code-placeholder-key %}}`SOURCE_BUCKET`{{% /code-placeholder-key %}}: your InfluxDB data bucket
- {{% code-placeholder-key %}}`BACKUP_BUCKET`{{% /code-placeholder-key %}}: your backup destination bucket

<!-- END S3 backup -->
{{% /tab-content %}}
{{% tab-content %}}
<!-- BEGIN File system backup -->

```bash { placeholders="CLUSTER_ID|COMPACTOR_NODE|NODE1|NODE2|NODE3" }
#!/bin/bash
CLUSTER_ID="CLUSTER_ID"
COMPACTOR_NODE="COMPACTOR_NODE"
DATA_NODES=("NODE1" "NODE2" "NODE3")
DATA_DIR="/path/to/data"
BACKUP_DIR="/backup/$(date +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"

# 1. Backup compactor node first
echo "Backing up compactor node..."
cp -r $DATA_DIR/${COMPACTOR_NODE}/cs "$BACKUP_DIR/${COMPACTOR_NODE}/"
cp -r $DATA_DIR/${COMPACTOR_NODE}/cd "$BACKUP_DIR/${COMPACTOR_NODE}/"
cp -r $DATA_DIR/${COMPACTOR_NODE}/c "$BACKUP_DIR/${COMPACTOR_NODE}/"

# 2. Backup all nodes
ALL_NODES=("${DATA_NODES[@]}" "$COMPACTOR_NODE")
for NODE_ID in "${ALL_NODES[@]}"; do
  echo "Backing up node: ${NODE_ID}"
  mkdir -p "$BACKUP_DIR/${NODE_ID}"
  cp -r $DATA_DIR/${NODE_ID}/snapshots "$BACKUP_DIR/${NODE_ID}/"
  cp -r $DATA_DIR/${NODE_ID}/dbs "$BACKUP_DIR/${NODE_ID}/"
  cp -r $DATA_DIR/${NODE_ID}/wal "$BACKUP_DIR/${NODE_ID}/"
done

# 3. Backup cluster catalog
echo "Backing up cluster catalog..."
mkdir -p "$BACKUP_DIR/${CLUSTER_ID}"
cp -r $DATA_DIR/${CLUSTER_ID}/catalog "$BACKUP_DIR/${CLUSTER_ID}/"
# Present only on installations that started before 3.4
if [ -f "$DATA_DIR/${CLUSTER_ID}/_catalog_checkpoint" ]; then
  cp "$DATA_DIR/${CLUSTER_ID}/_catalog_checkpoint" \
    "$BACKUP_DIR/${CLUSTER_ID}/"
fi
cp $DATA_DIR/${CLUSTER_ID}/enterprise "$BACKUP_DIR/${CLUSTER_ID}/"

# 4. Backup license files (if they exist)
[ -f "$DATA_DIR/${CLUSTER_ID}/commercial_license" ] && \
  cp $DATA_DIR/${CLUSTER_ID}/commercial_license "$BACKUP_DIR/${CLUSTER_ID}/"
[ -f "$DATA_DIR/${CLUSTER_ID}/trial_or_home_license" ] && \
  cp $DATA_DIR/${CLUSTER_ID}/trial_or_home_license "$BACKUP_DIR/${CLUSTER_ID}/"

echo "Backup completed to $BACKUP_DIR"
```

Replace the following:
- {{% code-placeholder-key %}}`CLUSTER_ID`{{% /code-placeholder-key %}}: your [cluster ID](/influxdb3/version/reference/config-options/#cluster-id)
- {{% code-placeholder-key %}}`COMPACTOR_NODE`{{% /code-placeholder-key %}}: your [compactor](/influxdb3/version/get-started/multi-server/#high-availability-with-a-dedicated-compactor) node ID
- {{% code-placeholder-key %}}`NODE1`, `NODE2`, `NODE3`{{% /code-placeholder-key %}}: your data [node IDs](/influxdb3/version/reference/config-options/#node-id)

<!-- END File system backup -->
{{% /tab-content %}}
{{< /tabs-wrapper >}}
{{% /show-in %}}

## Manual restore process

Use this manual object-storage procedure to restore {{% product-name %}}
{{% show-in "enterprise" %}}running on the Parquet engine—clusters
that started on 3.10 or earlier that have not run the storage engine upgrade
(`--upgrade-pacha-tree`){{% /show-in %}}.

> [!Warning]
> Restoring overwrites existing data. Always verify you have correct backups before proceeding.

{{% show-in "core" %}}

**Recommended restore order:**
1. Catalog checkpoint file (only on installations that started before 3.4)
2. Catalog directory
3. WAL directory
4. Database (dbs) directory
5. Snapshots directory

#### File system restore example

```bash { placeholders="NODE_ID|BACKUP_DATE" }
#!/bin/bash
NODE_ID="NODE_ID"
BACKUP_DIR="/backup/BACKUP_DATE"
DATA_DIR="/path/to/data"

# 1. Stop InfluxDB
systemctl stop influxdb3-{{< product-key >}} || docker stop influxdb3-{{< product-key >}}

# 2. Optional: Clear existing data for clean restore
rm -rf ${DATA_DIR}/${NODE_ID}/*

# 3. Restore in reverse order of backup
mkdir -p ${DATA_DIR}/${NODE_ID}
# Present only on installations that started before 3.4
if [ -f "${BACKUP_DIR}/_catalog_checkpoint" ]; then
  cp "${BACKUP_DIR}/_catalog_checkpoint" \
    "${DATA_DIR}/${NODE_ID}/"
fi
cp -r ${BACKUP_DIR}/catalog ${DATA_DIR}/${NODE_ID}/
cp -r ${BACKUP_DIR}/wal ${DATA_DIR}/${NODE_ID}/
cp -r ${BACKUP_DIR}/dbs ${DATA_DIR}/${NODE_ID}/
cp -r ${BACKUP_DIR}/snapshots ${DATA_DIR}/${NODE_ID}/

# 4. Set correct permissions (important for Docker)
chown -R influxdb:influxdb ${DATA_DIR}/${NODE_ID}

# 5. Start InfluxDB
systemctl start influxdb3-{{< product-key >}} || docker start influxdb3-{{< product-key >}}
```

Replace the following:
- {{% code-placeholder-key %}}`NODE_ID`{{% /code-placeholder-key %}}: your [node ID](/influxdb3/version/reference/config-options/#node-id)
- {{% code-placeholder-key %}}`BACKUP_DATE`{{% /code-placeholder-key %}}: backup directory timestamp (for example, 20240115-143022)

#### S3 restore example

```bash { placeholders="NODE_ID|BACKUP_DATE|BACKUP_BUCKET|TARGET_BUCKET" }
#!/bin/bash
NODE_ID="NODE_ID"
BACKUP_BUCKET="BACKUP_BUCKET"
BACKUP_PREFIX="backup-BACKUP_DATE"
TARGET_BUCKET="TARGET_BUCKET"

# 1. Stop InfluxDB
# Implementation depends on your deployment method

# 2. Optional: Clear existing data for clean restore
aws s3 rm s3://${TARGET_BUCKET}/${NODE_ID} --recursive

# 3. Restore from backup
aws s3 sync s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${NODE_ID}/ \
  s3://${TARGET_BUCKET}/${NODE_ID}/

# 4. Start InfluxDB
# Implementation depends on your deployment method
```

Replace the following:
- {{% code-placeholder-key %}}`NODE_ID`{{% /code-placeholder-key %}}: your node ID
- {{% code-placeholder-key %}}`BACKUP_DATE`{{% /code-placeholder-key %}}: backup timestamp
- {{% code-placeholder-key %}}`BACKUP_BUCKET`{{% /code-placeholder-key %}}: bucket containing backup
- {{% code-placeholder-key %}}`TARGET_BUCKET`{{% /code-placeholder-key %}}: target bucket for restoration
{{% /show-in %}}

{{% show-in "enterprise" %}}

**Recommended restore order:**
1. Cluster catalog and, if present, the legacy catalog checkpoint file
2. License files
3. All nodes' snapshots, dbs, wal directories
4. Compactor node directories (cs, cd, c)


#### S3 restore example

```bash { placeholders="CLUSTER_ID|COMPACTOR_NODE|NODE1|NODE2|NODE3|BACKUP_DATE|BACKUP_BUCKET|TARGET_BUCKET" }
#!/bin/bash
CLUSTER_ID="CLUSTER_ID"
COMPACTOR_NODE="COMPACTOR_NODE"
DATA_NODES=("NODE1" "NODE2" "NODE3")
BACKUP_BUCKET="BACKUP_BUCKET"
BACKUP_PREFIX="backup-BACKUP_DATE"
TARGET_BUCKET="TARGET_BUCKET"

# 1. Stop all InfluxDB 3 Enterprise nodes
# Implementation depends on your orchestration

# 2. Restore cluster catalog and license first
# Present only on installations that started before 3.4
aws s3 sync s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${CLUSTER_ID}/ \
  s3://${TARGET_BUCKET}/${CLUSTER_ID}/ \
  --exclude "*" --include "_catalog_checkpoint"

aws s3 sync s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${CLUSTER_ID}/catalog \
  s3://${TARGET_BUCKET}/${CLUSTER_ID}/catalog/

aws s3 cp s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${CLUSTER_ID}/enterprise \
  s3://${TARGET_BUCKET}/${CLUSTER_ID}/

# Restore license files if they exist
aws s3 cp s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${CLUSTER_ID}/commercial_license \
  s3://${TARGET_BUCKET}/${CLUSTER_ID}/ 2>/dev/null || true

aws s3 cp s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${CLUSTER_ID}/trial_or_home_license \
  s3://${TARGET_BUCKET}/${CLUSTER_ID}/ 2>/dev/null || true

# 3. Restore all nodes
ALL_NODES=("${DATA_NODES[@]}" "$COMPACTOR_NODE")
for NODE_ID in "${ALL_NODES[@]}"; do
  echo "Restoring node: ${NODE_ID}"
  aws s3 sync s3://${BACKUP_BUCKET}/${BACKUP_PREFIX}/${NODE_ID}/ \
    s3://${TARGET_BUCKET}/${NODE_ID}/
done

# 4. Start InfluxDB Enterprise nodes
# Start in order: data nodes, compactor
```

Replace the following:
- {{% code-placeholder-key %}}`CLUSTER_ID`{{% /code-placeholder-key %}}: your [cluster ID](/influxdb3/version/reference/config-options/#cluster-id)
- {{% code-placeholder-key %}}`COMPACTOR_NODE`{{% /code-placeholder-key %}}: your [compactor](/influxdb3/version/get-started/multi-server/#high-availability-with-a-dedicated-compactor) node ID
- {{% code-placeholder-key %}}`NODE1`, `NODE2`, `NODE3`{{% /code-placeholder-key %}}: your data [node IDs](/influxdb3/version/reference/config-options/#node-id)
- {{% code-placeholder-key %}}`BACKUP_DATE`{{% /code-placeholder-key %}}: backup timestamp
- {{% code-placeholder-key %}}`BACKUP_BUCKET`{{% /code-placeholder-key %}}: bucket containing backup
- {{% code-placeholder-key %}}`TARGET_BUCKET`{{% /code-placeholder-key %}}: target bucket for restoration

#### File system restore example

```bash { placeholders="CLUSTER_ID|COMPACTOR_NODE|NODE1|NODE2|NODE3|BACKUP_DATE" }
#!/bin/bash
CLUSTER_ID="CLUSTER_ID"
COMPACTOR_NODE="COMPACTOR_NODE"
DATA_NODES=("NODE1" "NODE2" "NODE3")
BACKUP_DIR="/backup/BACKUP_DATE"
DATA_DIR="/path/to/data"

# 1. Stop all InfluxDB 3 Enterprise nodes
# Implementation depends on your deployment method

# 2. Optional: Clear existing data
ALL_NODES=("${DATA_NODES[@]}" "$COMPACTOR_NODE")
for NODE_ID in "${ALL_NODES[@]}"; do
  rm -rf ${DATA_DIR}/${NODE_ID}/*
done
rm -rf ${DATA_DIR}/${CLUSTER_ID}/*

# 3. Restore cluster catalog and license
mkdir -p ${DATA_DIR}/${CLUSTER_ID}
# Present only on installations that started before 3.4
if [ -f "${BACKUP_DIR}/${CLUSTER_ID}/_catalog_checkpoint" ]; then
  cp "${BACKUP_DIR}/${CLUSTER_ID}/_catalog_checkpoint" \
    "${DATA_DIR}/${CLUSTER_ID}/"
fi
cp -r ${BACKUP_DIR}/${CLUSTER_ID}/catalog ${DATA_DIR}/${CLUSTER_ID}/
cp ${BACKUP_DIR}/${CLUSTER_ID}/enterprise ${DATA_DIR}/${CLUSTER_ID}/

# Restore license files if they exist
[ -f "${BACKUP_DIR}/${CLUSTER_ID}/commercial_license" ] && \
  cp ${BACKUP_DIR}/${CLUSTER_ID}/commercial_license ${DATA_DIR}/${CLUSTER_ID}/
[ -f "${BACKUP_DIR}/${CLUSTER_ID}/trial_or_home_license" ] && \
  cp ${BACKUP_DIR}/${CLUSTER_ID}/trial_or_home_license ${DATA_DIR}/${CLUSTER_ID}/

# 4. Restore all nodes
for NODE_ID in "${ALL_NODES[@]}"; do
  echo "Restoring node: ${NODE_ID}"
  mkdir -p ${DATA_DIR}/${NODE_ID}
  cp -r ${BACKUP_DIR}/${NODE_ID}/* ${DATA_DIR}/${NODE_ID}/
done

# 5. Set correct permissions
# NOTE: Adjust 'influxdb:influxdb' to match your actual deployment user/group configuration.
chown -R influxdb:influxdb ${DATA_DIR}

# 6. Start InfluxDB Enterprise nodes
# Start in order: data nodes, compactor
```

Replace the following:
- {{% code-placeholder-key %}}`CLUSTER_ID`{{% /code-placeholder-key %}}: your [cluster ID](/influxdb3/version/reference/config-options/#cluster-id)
- {{% code-placeholder-key %}}`COMPACTOR_NODE`{{% /code-placeholder-key %}}: your [compactor](/influxdb3/version/get-started/multi-server/#high-availability-with-a-dedicated-compactor) node ID
- {{% code-placeholder-key %}}`NODE1`, `NODE2`, `NODE3`{{% /code-placeholder-key %}}: your data [node IDs](/influxdb3/version/reference/config-options/#node-id)
- {{% code-placeholder-key %}}`BACKUP_DATE`{{% /code-placeholder-key %}}: backup directory timestamp
{{% /show-in %}}

## Recovery expectations

> [!Warning]
> Recovery succeeds to a consistent point in time, which is the **latest snapshot included** in the backup. Data written after that snapshot may not be present if its WAL was deleted after the backup. Any Parquet files without a snapshot reference are ignored.

## Object storage features and backup planning

### Versioning

If your object storage provider supports it, consider enabling short-term object versioning on the object store backing {{% product-name %}} — typically 1–2 days — to protect against errant writes or accidental deletions.
With versioning enabled, the object store retains distinct versions of each updated object, which can be used to recover from these incidents.

{{% product-name %}} writes mostly immutable Parquet files and rarely updates existing objects, so versioning helps most with recovering specific accidentally deleted files.
If many files are affected at once, recovering them through individual version restores becomes impractical.

Versioning costs grow with object update frequency.
{{% product-name %}}'s compaction process generates new Parquet files over time, so each compaction pass adds to the retained version count in a versioned bucket.
Use the shortest retention window that meets your recovery needs, and treat versioning as a short-window safety net rather than a long-term backup substitute.

### Periodic backups

Provider-side features like versioning, soft delete, and point-in-time recovery protect against many failure modes but do **not** replace backups.
Periodic backups to a separate object store remain the only predictable, repeatable way to recover from:

- Corruption or compromise of the primary object store.
- Accidental or malicious deletion of data.
- Bad data written into the primary store (a replica of bad data is not a valid recovery point).

The [backup process](#manual-backup-process) above is provider-agnostic — you can use any provider-native tool to copy to a separate bucket, container, or account, as long as you preserve the documented directory structure and file ordering.
Schedule copies during low-load periods or downtime windows when possible.

{{% show-in "enterprise" %}}
> [!Note]
> Restoring to a different bucket, container, or storage account requires a new license — see [Licensing and disaster recovery](#licensing-and-disaster-recovery) below for binding details and DR planning.
{{% /show-in %}}

{{% show-in "enterprise" %}}
## Licensing and disaster recovery

> [!Important]
> License files are tied to the complete object store configuration and the cluster ID, not just the bucket or container name.
> Changing any component of your object store configuration or restoring to a different cluster invalidates your license.

License binding varies by cloud provider:

| Provider | License bound to |
| -------- | ---------------- |
| **AWS S3** | Endpoint + bucket name + region + cluster ID |
| **Azure Blob Storage** | Storage account name + container name + cluster ID |
| **Google Cloud Storage** | GCS base URL + bucket name + cluster ID |
| **File storage** | Exact file path + cluster ID |

For disaster recovery planning:

- **Pre-provision a DR license**: Request a license for your DR storage configuration before an incident occurs.
- **Contact support for migrations**: If you need to restore to a different storage account, endpoint, bucket, or cluster, [contact InfluxData Support](https://support.influxdata.com/s/contactsupport) to obtain a new license.
{{% /show-in %}}

## Containerized deployments

When running {{% product-name %}} in containers:
- **Volume consistency**: Use the same volume mounts for backup and restore operations
- **File permissions**: Ensure container user can read restored files (use `chown` if needed)
- **Backup access**: Mount a backup directory to copy files from containers to the host
{{% show-in "enterprise" %}}- **Node coordination**: Stop and start all Enterprise nodes (querier, ingester, compactor) in the correct order{{% /show-in %}}

## Excluded files

Files in `<node_id>/table-snapshots/` are intentionally excluded from backup:
- These files are periodically overwritten
- They regenerate automatically on server restart
- Including them doesn't harm but increases backup size unnecessarily

## Backup timing

- Perform backups during downtime or minimal load periods
- Copying files while the database is active may create inconsistent backups
- Consider using filesystem or storage snapshots if available
- Compression is optional but recommended for long-term storage
