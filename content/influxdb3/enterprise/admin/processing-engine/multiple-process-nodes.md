---
title: Run multiple process nodes
seotitle: Run the Processing Engine on multiple process nodes
description: >
  Run the InfluxDB 3 Enterprise Processing Engine on two or more process nodes:
  learn how nodes share trigger runs, start and verify the nodes, and add, stop,
  and recover process nodes.
menu:
  influxdb3_enterprise:
    name: Run multiple process nodes
    parent: Manage the Processing Engine
weight: 203
related:
  - /influxdb3/enterprise/admin/processing-engine/standalone-process-node/
  - /influxdb3/enterprise/admin/processing-engine/plugin-repository/
  - /influxdb3/enterprise/admin/clustering/
  - /influxdb3/enterprise/admin/node-lifecycle/
influxdb3/enterprise/tags: [processing engine, plugins, clustering, configuration]
---

Run two or more process nodes when plugins need more CPU or memory than one process node provides.
The process nodes share the trigger runs.

This page is for operators who run `influxdb3 serve`.
To create triggers and install packages, see [Run plugins in a cluster](/influxdb3/enterprise/plugins/#run-plugins-in-a-cluster).

We recommend [standalone process nodes](/influxdb3/enterprise/admin/processing-engine/standalone-process-node/), which run only `process` mode, no matter how many process nodes you use.

> [!Important]
> #### Requires {{% product-name %}} 3.12.0 or later
>
> Before 3.12.0, process nodes don't share trigger runs, and a WAL trigger runs only on the node that receives the write.

## How process nodes share trigger runs

`process` nodes always have both a scheduler and a worker; they can't be separated:

- **Scheduler**: Starts trigger runs and sends each run to a worker.
- **Worker**: Runs the plugin.

A trigger's [`--node-spec`](/influxdb3/enterprise/reference/cli/influxdb3/create/trigger/#options) selects the process node whose scheduler starts the trigger's runs.
It doesn't select the node that runs the plugin.
The scheduler sends each run to the next process node in turn, including its own node.
It sends runs only to process nodes that set `--internode-bind-addr`.

Each trigger type works as follows:

- **WAL triggers** (`table:` or `all_tables`): The scheduler reads the WAL files of every ingest node from object storage.
  It starts one run for each WAL file that contains rows for the trigger, and sends each run to the next process node.
- **Schedule triggers** (`every:` or `cron:`): The scheduler starts one run at each scheduled time, and sends each run to the next process node.
- **Request triggers** (`request:`): The process node in `--node-spec` receives the call to `/api/v3/engine/<path>`.
  Its scheduler sends the run to the next process node, and then the node that received the call returns the plugin's response.

### Always set `--node-spec` to one process node {#set-node-spec-to-one-process-node}

Always specify `--node-spec`, and always specify a single process node.

Schedulers work independently.
They don't coordinate with each other or remove duplicate runs.
If `--node-spec` selects more than one process node, each of those schedulers reads the same WAL files and follows the same schedule, so the plugin runs more than once for the same event.
The default, `all`, selects every process node.

For example, in a cluster with three process nodes, `--node-spec` has the following results:

| `--node-spec`             | Schedulers that start runs | Plugin runs for each WAL file or scheduled time |
| :------------------------ | :------------------------- | :---------------------------------------------- |
| `nodes:process0`          | `process0`                 | 1                                               |
| `nodes:process0,process1` | `process0` and `process1`  | 2                                               |
| `all` (default)           | All three                  | 3                                               |

One scheduler is enough to process the writes from every ingest node and to use every process node.
If the process node in `--node-spec` is down, no other scheduler takes over.
See [Restart or replace a process node](#restart-or-replace-a-process-node).

## Plan the cluster

The following example cluster runs each node on its own host:

| Node ID                | `--mode`  | `--plugin-dir` | `--internode-bind-addr` |
| :--------------------- | :-------- | :------------- | :---------------------- |
| `ingest0`              | `ingest`  | Don't set      | Required                |
| `query0`               | `query`   | Don't set      | Required                |
| `compact0`             | `compact` | Don't set      | Not required            |
| `process0`, `process1` | `process` | Required       | Required                |

- **Network**: The process nodes connect to each other, and to the ingest and query nodes, on the internode port.
- **Internode security**: If the cluster uses `--internode-jwt-primary` or the `--internode-tls-*` options, set them on every process node.
  Otherwise, a run on another process node can finish, but the scheduler doesn't get the result and counts the run as failed.
- **Number of process nodes**: All plugins on a node share one Python interpreter, which runs Python code on one CPU core at a time.
  To run more CPU-heavy plugins at the same time, add process nodes instead of cores.
- **Synchronous triggers**: By default, a scheduler starts one run of a trigger at a time, no matter how many process nodes you have.
  To run a trigger on several nodes at once, create the trigger with [`--run-asynchronous`](/influxdb3/enterprise/plugins/#control-trigger-execution).

> [!Warning]
> #### Docker, DEB, and RPM installs set a plugin directory
>
> A node with a plugin directory is a process node, regardless of its `--mode`.
> Its scheduler starts runs for every trigger that uses `--node-spec all`, and its worker receives runs from other process nodes.
> The official Docker image and the DEB and RPM packages set a plugin directory by default.
> Remove the setting from ingest, query, and compact nodes.
> See [Disable in Docker deployments](/influxdb3/enterprise/admin/processing-engine/enable-disable/#disable-in-docker-deployments) and [Disable in systemd deployments](/influxdb3/enterprise/admin/processing-engine/enable-disable/#disable-in-systemd-deployments-debrpm).

## Start the nodes

1. Start the ingest, query, and compact nodes as shown in [Start the nodes](/influxdb3/enterprise/admin/processing-engine/standalone-process-node/#start-the-nodes) for a standalone process node.
   Don't start the process node from that example.

2. Start each process node with a unique node ID:

   ```bash { placeholders="NODE_ID|PLUGIN_DIR|PROCESS_HOST" }
   influxdb3 serve ... \
     --node-id NODE_ID \
     --mode process \
     --plugin-dir PLUGIN_DIR \
     --internode-bind-addr 0.0.0.0:8083 \
     --conn-info PROCESS_HOST:8083
   ```

In this example, `...` stands for the options that every node in the cluster needs, such as the cluster ID and the object store.
See [Basic multi-node setup](/influxdb3/enterprise/get-started/multi-server/#basic-multi-node-setup).

Replace the following:

- {{% code-placeholder-key %}}`NODE_ID`{{% /code-placeholder-key %}}: the node ID, such as `process0` or `process1` in the example cluster
- {{% code-placeholder-key %}}`PLUGIN_DIR`{{% /code-placeholder-key %}}: the plugin directory on the process node
- {{% code-placeholder-key %}}`PROCESS_HOST`{{% /code-placeholder-key %}}: the host name or IP address that other nodes use to reach the process node

> [!Warning]
> #### Set the internode address on every process node
>
> If the process node in a trigger's `--node-spec` has no internode address, the other process nodes refuse the runs that it sends.
> Each refused run fails, and by default it doesn't run again.

## Verify the cluster

1. Query `system.nodes` as shown in [Verify the cluster](/influxdb3/enterprise/admin/processing-engine/standalone-process-node/#verify-the-cluster) for a standalone process node.
   Every process node has the mode `[process]`, the state `running`, and a unique `conn_info` address.
   A node with `process` in its mode that shouldn't run plugins has a plugin directory set.

2. After you create a trigger, check that the log of the process node in its `--node-spec` contains `trigger worker joined this scheduler's set` for each of the other process nodes.

## Set up each process node

Any process node can run any trigger, so every process node needs the same plugin files and Python packages.

- **Plugin files**: Each process node downloads `gh:` plugins from the [plugin repository](/influxdb3/enterprise/admin/processing-engine/plugin-repository/) itself, so every process node must be able to reach the repository.
  Copy any other plugin files to the plugin directory on every process node.
- **Python packages**: Install each package on every process node.
  See [Install packages in a cluster](/influxdb3/enterprise/plugins/#install-packages-in-a-cluster).

If a process node is missing something, the result depends on what's missing:

| Missing                                          | Result                                                       |
| :----------------------------------------------- | :----------------------------------------------------------- |
| Plugin file on the process node in `--node-spec` | Runs on that node fail with `Plugin not found`.              |
| Plugin file on another process node              | The node declines the run, and another process node runs it. |
| Access to the `gh:` plugin                       | Runs on that node fail.                                      |
| Python package                                   | Runs on that node fail with `ModuleNotFoundError`.           |

A node that declines a run doesn't receive runs of that trigger for `--trigger-work-silence-timeout` (default `60s`).
After you copy the file to the node, it can take that long to receive runs.

## Set Processing Engine options

Each scheduler applies the following options to the runs that it starts, wherever the plugins run.
Set each option to the same value on every process node:

- `--async-trigger-concurrency-limit` (default unlimited): Limits how many runs of each asynchronous trigger a scheduler has in progress at once across all process nodes.
- [`--trigger-retry-max-attempts`](/influxdb3/enterprise/reference/config-options/#trigger-retry-max-attempts) (default `5`)
- [`--trigger-work-silence-timeout`](/influxdb3/enterprise/reference/config-options/#trigger-work-silence-timeout) (default `60s`)

Each process node applies the following options only to its own downloads, installs, and requests.
Set them to the same value on every process node:

- [`--plugin-repo`](/influxdb3/enterprise/reference/config-options/#plugin-repo)
- [`--plugin-dir-only`](/influxdb3/enterprise/reference/config-options/#plugin-dir-only)
- [`--restrict-plugin-triggers-to`](/influxdb3/enterprise/reference/config-options/#restrict-plugin-triggers-to): The process node that receives the request to create a trigger checks this option.
  Other process nodes can still run the trigger.
- [`--plugin-package-allowlist`](/influxdb3/enterprise/reference/config-options/#plugin-package-allowlist) (3.12.3 and later)
- [`--disable-package-management`](/influxdb3/enterprise/admin/processing-engine/manage-python-packages/#disable-package-management)

## Manage the nodes

When a process node stops, crashes, or restarts, runs can fail.
Use `--error-behavior retry` for triggers that must process every write or scheduled time.
See [Choose the error behavior](/influxdb3/enterprise/plugins/#choose-the-error-behavior).

### Add a process node to a standalone cluster {#add-a-process-node}

A standalone process node usually has no internode address.
Add the address before you start another process node:

1. Restart the existing process node with `--internode-bind-addr` and `--conn-info`.
   Keep its node ID.
2. Check that each trigger's `--node-spec` [selects one process node](#set-node-spec-to-one-process-node).
   A trigger that uses the default `--node-spec all` runs once more for each process node that you add.
   You can't change `--node-spec`, so delete the trigger and [create it again](/influxdb3/enterprise/plugins/#create-a-trigger-in-a-cluster).
3. Give the new node the same plugin files as the existing process node.
4. Start the new node as shown in [Start the nodes](#start-the-nodes), with a new node ID.
5. Install the same Python packages on the new node.
   To install packages before the node receives runs, first start it without `--internode-bind-addr` and `--conn-info`, install the packages, and then restart it with both options.

The schedulers start to use the new node within a few seconds.

If the cluster already has more than one process node with an internode address, start at step 2.

### Stop a process node

1. If triggers select the node in `--node-spec`, [move them to another node](#restart-or-replace-a-process-node) or plan for them not to run while the node is down.
2. Stop the node with [`influxdb3 stop node`](/influxdb3/enterprise/reference/cli/influxdb3/stop/node/).

The schedulers on the other nodes send new runs to the remaining process nodes.
A run that was in progress on the stopped node starts again on another process node.

### Recover from a process node crash

After a process node crashes, `system.nodes` still shows it as `running`, and the other schedulers still send runs to it.
Each of those runs waits for `--trigger-work-silence-timeout` (default `60s`), and then fails.
A synchronous trigger starts no other runs while it waits.

Restart the node with the same node ID.

If you can't restart the node, stop it from another node.
See [Stop a node whose process is already gone](/influxdb3/enterprise/admin/node-lifecycle/#stop-a-node-whose-process-is-already-gone).
Add `--no-wait` to the command, because a crashed node can't confirm that it stopped.
The schedulers then send no new runs to the crashed node.
A run that is already waiting for the node still takes up to `--trigger-work-silence-timeout` to fail.

### Restart or replace a process node

While a process node is down, triggers that select only that node in `--node-spec` don't run, and calls to its request triggers fail.

Start the node again with the same `--node-id`, on the same host or a new one.
The node saves its state in object storage under its node ID.
After the node starts, its scheduler starts the runs that it missed.
For limits after a long outage, see [Known issues](/influxdb3/enterprise/release-notes/#processing-engine-known-issues).

> [!Warning]
> #### Missed runs can fail after a restart
>
> For about a second after a process node starts, the other process nodes can refuse the runs that its scheduler sends.
> The result depends on the trigger's error behavior:
>
> - `retry`: The refused runs start again.
> - `log` (default): The refused runs are lost.
> - `disable`: The first refused run disables the trigger.
>
> Before a planned restart, disable the triggers that use `disable`, and enable them after the node starts.

To move a trigger to another scheduler, delete the trigger and create it again with the new node ID in `--node-spec`.
The new trigger doesn't process writes from before you created it.

## Troubleshoot

Plugin errors appear in the log of the process node in the trigger's `--node-spec`, not the node that ran the plugin, in lines that contain `trigger execution failed`.
Look for the following messages there too:

- **Each WAL or schedule trigger runs more than once for the same event**: More than one scheduler starts the trigger's runs.
  See [Always set `--node-spec` to one process node](#set-node-spec-to-one-process-node).
- **`no callback endpoint registered for the submitting scheduler`**: The process node in `--node-spec` has no internode address.
  Set `--internode-bind-addr` on that node.
  If the message appears only for about a second after a restart, see [Restart or replace a process node](#restart-or-replace-a-process-node).
- **One process node receives no runs**: The node has no `conn_info` address in `system.nodes`.
  Set `--internode-bind-addr` on the node.
- **`trigger work declined by its worker`**: A process node doesn't have the plugin file, or it hasn't loaded a new trigger yet.
  Another process node runs the plugin.
  If the message repeats, see [Set up each process node](#set-up-each-process-node).
- **`Plugin not found` in some runs**: The process node in `--node-spec` doesn't have the plugin file.
  Copy the file to that node.
- **`ModuleNotFoundError` in some runs**: A process node doesn't have a Python package.
  Install the package on every process node.
- **`did not answer a work submission` or `stopped reporting progress`**: A process node crashed.
  See [Recover from a process node crash](#recover-from-a-process-node-crash).
- **`holds no data for database`**: A process node ran a WAL trigger before it loaded the definition of a new table.
  The run fails, and `--error-behavior retry` doesn't start it again.
  See [Create tables and columns before you write to them](/influxdb3/enterprise/plugins/#create-tables-and-columns-before-you-write-to-them).

For errors that contain `Cannot query` or `Cannot write`, see [Plugin query and write errors](/influxdb3/enterprise/admin/processing-engine/standalone-process-node/#plugin-query-and-write-errors).
