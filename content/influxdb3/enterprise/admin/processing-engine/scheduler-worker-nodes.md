---
title: Create a multi-node PE cluster
seotitle: Create a multi-node cluster for the Processing Engine
description: >
  Run the InfluxDB 3 Enterprise Processing Engine on multiple nodes: one
  scheduler node that starts trigger runs, and one or more worker nodes that
  run the plugins.
menu:
  influxdb3_enterprise:
    name: Create a multi-node PE cluster (3.13+)
    parent: Manage the Processing Engine
weight: 203
metadata: [InfluxDB 3 Enterprise v3.13+]
related:
  - /influxdb3/enterprise/admin/processing-engine/multiple-process-nodes/
  - /influxdb3/enterprise/admin/processing-engine/standalone-process-node/
  - /influxdb3/enterprise/admin/processing-engine/plugin-repository/
  - /influxdb3/enterprise/admin/clustering/
  - /influxdb3/enterprise/admin/node-lifecycle/
influxdb3/enterprise/tags: [processing engine, plugins, clustering, configuration]
---

Run the Processing Engine on multiple nodes when plugins need more CPU or memory than one process node provides.
One _scheduler node_ starts the trigger runs, and one or more _worker nodes_ run the plugins.

This page is for operators who run `influxdb3 serve`.
To create triggers and install packages, see [Run plugins in a cluster](/influxdb3/enterprise/plugins/#run-plugins-in-a-cluster).

> [!Important]
> #### Requires {{% product-name %}} 3.13.0 or later
>
> Earlier versions don't have the `pe-scheduler` and `pe-worker` modes.
> To run the Processing Engine on more than one node in 3.12, see [Run multiple process nodes](/influxdb3/enterprise/admin/processing-engine/multiple-process-nodes/).
>
> To run the Processing Engine on one node in either version, see [Configure a standalone process node](/influxdb3/enterprise/admin/processing-engine/standalone-process-node/).

## How scheduler and worker nodes work

- **Scheduler node** (`--mode pe-scheduler`): Starts each trigger run and sends it to a worker node.
  Doesn't run plugins.
- **Worker node** (`--mode pe-worker`): Runs the plugins.
  Plugins query data through a query node and write data through an ingest node.

The scheduler node sends each run to the next worker node in turn.
You can't assign a trigger to a specific worker node.

### Run exactly one scheduler node

Each scheduler node starts every trigger.
If a cluster has two scheduler nodes, each trigger runs twice for the same write or scheduled time.
{{% product-name %}} doesn't prevent this or warn you about it.

The following nodes are also scheduler nodes:

- A node with `process` or `all` in its `--mode`.
  `process` is the same as `pe-scheduler,pe-worker`.
- An ingest, query, or compact node with `--plugin-dir` or `INFLUXDB3_PLUGIN_DIR` set.

> [!Warning]
> #### Docker, DEB, and RPM installs set a plugin directory
>
> The official Docker image and the DEB and RPM packages set a plugin directory by default, which makes every ingest, query, and compact node a scheduler node.
> Remove the setting from those nodes.
> See [Disable in Docker deployments](/influxdb3/enterprise/admin/processing-engine/enable-disable/#disable-in-docker-deployments) and [Disable in systemd deployments](/influxdb3/enterprise/admin/processing-engine/enable-disable/#disable-in-systemd-deployments-debrpm).

## Plan the cluster

<!-- VERIFY before publishing: this page assumes that a pe-scheduler node starts without --plugin-dir.
     On main at ac1c9fbcfc (2026-12-29) it doesn't: the node exits with
     "requires a configured plugin dir for the python environment". -->

The following example cluster runs each node on its own host:

| Node ID              | `--mode`       | `--plugin-dir` | `--internode-bind-addr` |
| :------------------- | :------------- | :------------- | :---------------------- |
| `ingest0`            | `ingest`       | Don't set      | Required                |
| `query0`             | `query`        | Don't set      | Required                |
| `compact0`           | `compact`      | Don't set      | Not required            |
| `scheduler0`         | `pe-scheduler` | Not required   | Required                |
| `worker0`, `worker1` | `pe-worker`    | Required       | Required                |

- **Network**: The scheduler node and the worker nodes connect to each other on the internode port.
  The worker nodes also connect to the ingest and query nodes.
- **Internode security**: If the cluster uses `--internode-jwt-primary` or the `--internode-tls-*` options, set them on the scheduler node and every worker node.
- **Number of worker nodes**: All plugins on a node share one Python interpreter, which runs Python code on one CPU core at a time.
  To run more CPU-heavy plugins at the same time, add worker nodes instead of cores.
  A trigger that doesn't run asynchronously runs one call at a time, no matter how many worker nodes you have.

## Start the nodes

Start the worker nodes before the scheduler node.
A scheduler node that ran before can't start again unless at least one worker node is running.

1. Start the ingest, query, and compact nodes as shown in [Start the nodes](/influxdb3/enterprise/admin/processing-engine/standalone-process-node/#start-the-nodes) for a standalone process node.
   Don't start the process node from that example.

2. Start each worker node:

   ```bash { placeholders="PLUGIN_DIR|WORKER_HOST" }
   influxdb3 serve ... \
     --mode pe-worker \
     --plugin-dir PLUGIN_DIR \
     --internode-bind-addr 0.0.0.0:8083 \
     --conn-info WORKER_HOST:8083
   ```

3. Start the scheduler node:

   ```bash { placeholders="SCHEDULER_HOST" }
   influxdb3 serve ... \
     --mode pe-scheduler \
     --internode-bind-addr 0.0.0.0:8083 \
     --conn-info SCHEDULER_HOST:8083
   ```

In these examples, `...` stands for the options that every node in the cluster needs, such as the cluster ID, a unique node ID, and the object store.
See [Basic multi-node setup](/influxdb3/enterprise/get-started/multi-server/#basic-multi-node-setup).

Replace the following:

- {{% code-placeholder-key %}}`PLUGIN_DIR`{{% /code-placeholder-key %}}: the plugin directory on the worker node
- {{% code-placeholder-key %}}`WORKER_HOST`{{% /code-placeholder-key %}}, {{% code-placeholder-key %}}`SCHEDULER_HOST`{{% /code-placeholder-key %}}: the host name or IP address that other nodes use to reach the node

## Verify the cluster

1. Check the startup log of each node for its role:

   - Scheduler node: `this node runs the scheduler only`
   - Worker node: `this node is a trigger worker only`

   A node that logs `this node runs the scheduler and a trigger worker` is an extra scheduler node.
   See [Run exactly one scheduler node](#run-exactly-one-scheduler-node).

2. Check that the scheduler node logs `trigger worker joined this scheduler's set` for each worker node.

3. Query `system.nodes` as shown in [Verify the cluster](/influxdb3/enterprise/admin/processing-engine/standalone-process-node/#verify-the-cluster) for a standalone process node.
   The scheduler node and every worker node have the state `running` and a `conn_info` address.
   Both roles have the mode `[process]`, so use the startup log to tell them apart.

## Set up the worker nodes

Any worker node can run any trigger, so every worker node must have the same plugin files and Python packages.

- **Plugin files**: Each worker node downloads the plugins that come from a [plugin repository](/influxdb3/enterprise/admin/processing-engine/plugin-repository/).
  Copy any other plugin files to the plugin directory on every worker node.
- **Python packages**: See [Install packages in a cluster](/influxdb3/enterprise/plugins/#install-packages-in-a-cluster).
  To limit or disable installs, see [Manage Python packages](/influxdb3/enterprise/admin/processing-engine/manage-python-packages/).

## Route requests to the scheduler node

Only the scheduler node answers calls to request triggers.
Worker nodes reject them.
If you use a load balancer, see [Route requests in 3.13 and later](/influxdb3/enterprise/plugins/#route-requests-3-13).

## Set Processing Engine options

Set the following options on the scheduler node.
Worker nodes ignore them.

- `--async-trigger-concurrency-limit` (default `8`): Limits the concurrent runs of each asynchronous trigger across all worker nodes.
  A new value applies to new triggers, and to an existing trigger the next time it's enabled.
- [`--trigger-retry-max-attempts`](/influxdb3/enterprise/reference/config-options/#trigger-retry-max-attempts)
- [`--processing-engine-restart-state-snapshot-interval`](/influxdb3/enterprise/reference/config-options/#processing-engine-restart-state-snapshot-interval)

Set the following options to the same value on the scheduler node and every worker node:

- [`--trigger-work-silence-timeout`](/influxdb3/enterprise/reference/config-options/#trigger-work-silence-timeout)
- [`--plugin-repo`](/influxdb3/enterprise/reference/config-options/#plugin-repo)
- [`--plugin-dir-only`](/influxdb3/enterprise/reference/config-options/#plugin-dir-only)
- [`--restrict-plugin-triggers-to`](/influxdb3/enterprise/reference/config-options/#restrict-plugin-triggers-to)
- [`--plugin-package-allowlist`](/influxdb3/enterprise/reference/config-options/#plugin-package-allowlist): Worker nodes use the allowlist file from the scheduler node.
  A worker node without this option doesn't check installs.

Set [`--disable-package-management`](/influxdb3/enterprise/admin/processing-engine/manage-python-packages/#disable-package-management) on every worker node.

## Manage the nodes

### Add a worker node

1. Give the new node the same plugin files and Python packages as the other worker nodes.
   See [Set up the worker nodes](#set-up-the-worker-nodes).
   To install packages before the node receives runs, start it without `--internode-bind-addr` and `--conn-info`, and then stop it.
2. Start the node as shown in [Start the nodes](#start-the-nodes), with a new node ID.

The scheduler node starts to use the new worker node within a few seconds.

### Stop a worker node

Stop the node with [`influxdb3 stop node`](/influxdb3/enterprise/reference/cli/influxdb3/stop/node/).
The scheduler node sends new runs to the other worker nodes.

A run that was in progress usually starts again on another worker node within a few seconds.
Sometimes the scheduler node waits for [`--trigger-work-silence-timeout`](/influxdb3/enterprise/reference/config-options/#trigger-work-silence-timeout) (default `60s`) first, and then the run fails.
Whether a failed run starts again depends on the trigger's [error handling](/influxdb3/enterprise/plugins/#configure-error-handling-for-a-trigger).

### Recover from a worker node crash

After a worker node crashes, `system.nodes` still shows it as `running`, and the scheduler node still sends runs to it.
Each of those runs waits for `--trigger-work-silence-timeout` (default `60s`), and then fails.

Restart the worker node with the same node ID.
The node can wait about a minute before it starts, until its previous claim on the node ID expires.

If you can't restart the node, stop it from another node.
See [Stop a node whose process is already gone](/influxdb3/enterprise/admin/node-lifecycle/#stop-a-node-whose-process-is-already-gone).
Add `--no-wait` to the command, because a crashed node can't confirm that it stopped.
The scheduler node then stops sending runs to the crashed node.

### Restart or move the scheduler node

While the scheduler node is down, no triggers run.
No other node takes over.

Start the scheduler node again with the same `--node-id`, on the same host or a new one.
The scheduler node saves its state in object storage under its node ID.
After it starts, it starts the runs that it missed.
A scheduler node with a new node ID skips them.

After a crash, the node can wait about a minute before it starts, until its previous claim on the node ID expires.
Around a restart, a run can repeat or fail.
Whether a failed run starts again depends on the trigger's [error handling](/influxdb3/enterprise/plugins/#configure-error-handling-for-a-trigger).

> [!Important]
> #### Keep enough WAL files to cover scheduler downtime
>
> The scheduler node reads the writes that it missed from the WAL files of the ingest nodes.
> On the [upgraded storage engine](/influxdb3/enterprise/reference/internals/storage-engine/) (the default for new clusters), ingest nodes keep about 50 seconds of WAL files.
> The scheduler node skips older writes.
> To keep more, set [`--wal-snapshots-to-keep`](/influxdb3/enterprise/reference/storage-engine-config-options/#wal) (default `5`) on every ingest node.
> For example, `60` keeps up to about 10 minutes.

## Convert process nodes from 3.12 {#convert-process-nodes}

In 3.12, you can [run multiple process nodes](/influxdb3/enterprise/admin/processing-engine/multiple-process-nodes/), and `--node-spec` selects the node that starts each trigger's runs.
In 3.13, `--node-spec` has no effect and every process node is a scheduler node, so each trigger runs once for each process node.
You don't need to create the triggers again.

If your cluster has only one process node, you don't need to convert it.

If your cluster has more than one process node, convert them when you [upgrade the cluster](/influxdb3/enterprise/admin/upgrade/#upgrade-a-multi-node-cluster).
After you upgrade the query nodes, do the following:

1. Choose the process node to use as the scheduler node.
   Keep its node ID, so that it keeps its saved state.
2. Stop all process nodes.
3. Start the other process nodes on the new version as [worker nodes](#start-the-nodes).
   Make sure that each one has the same [plugin files and Python packages](#set-up-the-worker-nodes).
4. Start the scheduler node on the new version, as shown in [Start the nodes](#start-the-nodes).
5. Wait about a minute for the missed runs to finish.
   Runs that write data can fail while the ingest nodes restart.
6. Upgrade the compact nodes, and then the ingest nodes.

A node that ran `ingest` mode can't start without it, so you can't convert it to a dedicated scheduler or worker node.
Remove `process` and `--plugin-dir` from that node, and start a worker node with a new node ID instead.

## Troubleshoot

Plugin errors appear in the log of the scheduler node, not the worker node, in lines that contain `trigger execution failed`.
Look for the following messages there too, unless noted:

- **Each trigger runs more than once for the same event**: The cluster has more than one scheduler node.
  See [Run exactly one scheduler node](#run-exactly-one-scheduler-node).
- **`requires a configured plugin dir for the python environment`** (on the node that doesn't start): The worker node has no plugin directory.
  Set `--plugin-dir`.
- **`attempt to calculate the remainder with a divisor of zero`**: The scheduler node restarted while no worker node was running.
  Start a worker node, and then start the scheduler node.
- **`no callback endpoint registered for the submitting scheduler`, and no triggers run**: The scheduler node has no internode address.
  Set `--internode-bind-addr` on the scheduler node.
  If the message appears only for a few seconds after a restart, you don't need to do anything.
- **`remote node does not have conn info` with the ID of a worker node**: The worker node has no internode address, so it doesn't receive runs.
  Set `--internode-bind-addr` on the worker node.
- **`no trigger worker is addressable; holding trigger work`**: No worker node is running, so runs wait.
  Start a worker node.
- **`did not answer a work submission` or `stopped reporting progress`**: A worker node crashed.
  See [Recover from a worker node crash](#recover-from-a-worker-node-crash).
- **`trigger work declined by its worker` repeats**: No worker node has the plugin file.
  See [Set up the worker nodes](#set-up-the-worker-nodes).
- **`ModuleNotFoundError` in some runs**: A worker node doesn't have a Python package.
  See [Set up the worker nodes](#set-up-the-worker-nodes).
- **`WAL object <path> is no longer available`**: A run started after the WAL file that it needs was deleted, so the plugin doesn't process those writes.
  Recover crashed worker nodes.
  If the trigger still can't keep up with the writes, see [Control trigger execution](/influxdb3/enterprise/plugins/#control-trigger-execution).
- **`holds no data for database`**: A worker node ran a WAL trigger before it loaded the definition of a new table.
  The run fails, and `--error-behavior retry` doesn't start it again.
  See [Create tables and columns before you write to them](/influxdb3/enterprise/plugins/#create-tables-and-columns-before-you-write-to-them).

For errors that contain `Cannot query` or `Cannot write`, see [Plugin query and write errors](/influxdb3/enterprise/admin/processing-engine/standalone-process-node/#plugin-query-and-write-errors).
